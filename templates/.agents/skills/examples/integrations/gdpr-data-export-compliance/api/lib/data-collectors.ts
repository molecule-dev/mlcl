import { getLogger } from '@molecule/api-bond'
import type { DataCategory } from '@molecule/api-compliance'
import type { DataCollector } from '@molecule/api-compliance-gdpr'
import { deleteById, deleteMany, findById, findMany, updateById } from '@molecule/api-database'

const logger = getLogger()

/**
 * YOUR app tables that hold a user's data, by GDPR category. Every table listed
 * here must key the owner by a snake_case `user_id` column. ADAPT this to the
 * app: a table it does not have is skipped (nothing to export or erase), but a
 * table it has and does NOT list is silently left out of the export AND left
 * behind by the erasure.
 *
 * `billing` is exported but never erased — it is a legal-obligation category
 * (tax/accounting retention), see `legalObligationCategories` in the bond.
 */
export const APP_TABLES: Partial<Record<DataCategory, readonly string[]>> = {
  content: ['posts', 'comments', 'attachments'],
  communications: ['notifications'],
  preferences: ['user_settings'],
  billing: ['orders'],
}

/** Categories that are exported but never erased (legal retention). */
export const RETAINED_CATEGORIES: DataCategory[] = ['billing']

/**
 * The order `deleteUserData()` must run in. The provider erases categories in
 * the order it is given, and `profile` (the `users` row) must go LAST: app rows
 * that reference the user are removed first, and the credentials before the
 * profile, so a failure part-way never leaves a live login on an erased profile.
 */
export const ERASURE_ORDER: DataCategory[] = [
  ...(Object.keys(APP_TABLES) as DataCategory[]).filter((c) => !RETAINED_CATEGORIES.includes(c)),
  ...RETAINED_CATEGORIES,
  'authentication',
  'profile',
]

/** A failure that only means "this app has no such table" (Postgres, MySQL, SQLite/PGlite/D1). */
function isMissingTableError(error: unknown): boolean {
  const record =
    typeof error === 'object' && error !== null
      ? (error as { code?: unknown; errno?: unknown })
      : null
  if (record?.code === '42P01' || record?.code === 'ER_NO_SUCH_TABLE' || record?.errno === 1146) {
    return true
  }
  const message = error instanceof Error ? error.message : String(error)
  return /no such table|unknown table|relation ".*" does not exist|table ".*" does not exist/i.test(
    message,
  )
}

const PAGE = 1000

/**
 * Every row of `table` owned by `userId`. Paged, because `findMany` without a
 * limit is still capped by the store's default LIMIT — an export that stops at
 * the cap is an incomplete Art. 15/20 answer that looks complete.
 */
async function allRowsFor(
  table: string,
  userId: string,
): Promise<Record<string, unknown>[] | null> {
  const rows: Record<string, unknown>[] = []
  try {
    for (let offset = 0; ; offset += PAGE) {
      const page = await findMany(table, {
        where: [{ field: 'user_id', operator: '=', value: userId }],
        orderBy: [{ field: 'id', direction: 'asc' }],
        limit: PAGE,
        offset,
      })
      rows.push(...page)
      if (page.length < PAGE) return rows
    }
  } catch (error) {
    if (isMissingTableError(error)) return null
    throw error
  }
}

/** One collector per category: the GDPR provider keys the export by category, so a second collector would overwrite the first. */
function appTablesCollector(category: DataCategory, tables: readonly string[]): DataCollector {
  const collector: DataCollector = {
    category,
    collect: async (userId) => {
      const data: Record<string, Record<string, unknown>[]> = {}
      for (const table of tables) {
        const rows = await allRowsFor(table, userId)
        if (rows) data[table] = rows
      }
      return data
    },
  }
  if (!RETAINED_CATEGORIES.includes(category)) {
    collector.delete = async (userId) => {
      for (const table of tables) {
        try {
          await deleteMany(table, [{ field: 'user_id', operator: '=', value: userId }])
        } catch (error) {
          // A table the app does not have holds nothing to erase. Any OTHER
          // failure rejects, and deleteUserData() fails loudly instead of
          // reporting an erasure that did not happen.
          if (!isMissingTableError(error)) throw error
        }
      }
    }
  }
  return collector
}

type UserRow = {
  id: string
  createdAt?: unknown
  updatedAt?: unknown
  username?: string | null
  name?: string | null
  email?: string | null
  emailVerified?: boolean
  avatar?: string | null
  bio?: string | null
  twoFactorEnabled?: boolean
  oauthServer?: string | null
  planKey?: string | null
  planExpiresAt?: unknown
}

/** Profile: the framework `users` row. */
const profileCollector: DataCollector = {
  category: 'profile',
  collect: async (userId) => {
    const user = await findById<UserRow>('users', userId)
    if (!user) return null
    // An explicit allow-list: `oauthId` / `oauthData` are left out because the
    // OAuth provider's data can carry access tokens. Add columns you add to `users`.
    return {
      id: user.id,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      username: user.username ?? null,
      name: user.name ?? null,
      email: user.email ?? null,
      emailVerified: user.emailVerified ?? false,
      avatar: user.avatar ?? null,
      bio: user.bio ?? null,
      twoFactorEnabled: user.twoFactorEnabled ?? false,
      signInProvider: user.oauthServer ?? null,
      planKey: user.planKey ?? null,
      planExpiresAt: user.planExpiresAt ?? null,
    }
  },
  delete: async (userId) => {
    // Strip every identifying column FIRST, so the person is erased even when the
    // row itself has to stay: a retained `billing` row (an order kept for tax law)
    // may still reference this id through a foreign key.
    await updateById('users', userId, {
      username: null,
      name: null,
      email: null,
      avatar: null,
      bio: null,
      oauthServer: null,
      oauthId: null,
      oauthData: null,
    })
    try {
      await deleteById('users', userId)
    } catch (error) {
      logger.warn(
        'gdpr erasure: users row kept anonymized (still referenced by retained records)',
        {
          userId,
          error: error instanceof Error ? error.message : String(error),
        },
      )
    }
  },
}

/** Authentication: sessions/devices and credentials. Exported as metadata only — never secrets. */
const authenticationCollector: DataCollector = {
  category: 'authentication',
  collect: async (userId) => {
    const devices = await findMany<{
      id: string
      name?: string | null
      createdAt?: unknown
      updatedAt?: unknown
      pushPlatform?: string | null
      hasPushSubscription?: boolean | null
    }>('devices', { where: [{ field: 'userId', operator: '=', value: userId }], limit: PAGE })
    // Password hashes, 2FA secrets and push keys are NOT exported: handing a
    // credential to whoever holds the session is a security hole, not portability.
    return {
      devices: devices.map((device) => ({
        id: device.id,
        name: device.name ?? null,
        createdAt: device.createdAt,
        lastSeenAt: device.updatedAt,
        pushPlatform: device.pushPlatform ?? null,
        pushEnabled: device.hasPushSubscription === true,
      })),
    }
  },
  delete: async (userId) => {
    // `usersSecrets.id` IS the user id (password hash, 2FA secret, reset token);
    // it has no ON DELETE CASCADE, so deleting `users` alone would leave it behind.
    await deleteById('usersSecrets', userId)
    // `devices` is keyed by camelCase `userId`. Deleting the rows also signs the
    // user out everywhere — the session that requested the erasure included.
    await deleteMany('devices', [{ field: 'userId', operator: '=', value: userId }])
  },
}

/** Every collector the compliance bond is created with. */
export const dataCollectors: DataCollector[] = [
  profileCollector,
  authenticationCollector,
  ...(Object.entries(APP_TABLES) as Array<[DataCategory, readonly string[]]>).map(
    ([category, tables]) => appTablesCollector(category, tables),
  ),
]
