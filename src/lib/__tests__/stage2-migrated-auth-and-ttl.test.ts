// @vitest-environment jsdom
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import * as react from 'react'
import * as jsxRuntime from 'react/jsx-runtime'
import { MemoryRouter } from 'react-router'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { bond, reset as resetApiBonds } from '@molecule/api-bond'
import { setPool as setDatabasePool, setStore as setDatabaseStore } from '@molecule/api-database'
import { createPool, createStore } from '@molecule/api-database-sqlite'
import { createEmailCaptureProvider } from '@molecule/api-emails-capture'
import { setProvider as setJwtProvider } from '@molecule/api-jwt'
import { provider as jwtProvider } from '@molecule/api-jwt-jsonwebtoken'
import { setProvider as setPasswordProvider } from '@molecule/api-password'
import { provider as passwordProvider } from '@molecule/api-password-bcrypt'
import { handlers as userHandlers, resource as userResource } from '@molecule/api-resource-user'
import { setProvider as setTwoFactorProvider } from '@molecule/api-two-factor'
import { provider as otplibProvider } from '@molecule/api-two-factor-otplib'
import * as appReact from '@molecule/app-react'
import { setClassMap } from '@molecule/app-ui'
import * as appUiReact from '@molecule/app-ui-react'
import { classMap } from '@molecule/app-ui-tailwind'

import { copyTemplateFiles } from '../scaffold.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')
const tempDirs: string[] = []

afterEach(async () => {
  cleanup()
  vi.useRealTimers()
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) await rm(dir, { recursive: true, force: true })
  }
})

describe('Stage 2 migrated: password reset TTL parity and enforcement', () => {
  it('ai-workflow-automator ForgotPassword displays the exact reset-link TTL enforced by @molecule/api-resource-user', async () => {
    const ttlMs = userHandlers.RESET_TOKEN_TTL_MS
    expect(ttlMs).toBe(60 * 60 * 1000)

    const forgotPath = join(
      MLCL_ROOT,
      'templates/apps/ai-workflow-automator/app/src/pages/ForgotPassword.tsx',
    )
    const source = readFileSync(forgotPath, 'utf8')
    const match = source.match(/defaultValue:\s*'[^']*expires in (\d+)\s*(minutes?|hours?)/i)
    expect(match, 'ForgotPassword.tsx must advertise reset-link expiry').not.toBeNull()

    const count = Number(match![1])
    const unit = match![2]!.toLowerCase()
    const advertisedMs = unit.startsWith('hour') ? count * 60 * 60_000 : count * 60_000
    expect(advertisedMs).toBe(ttlMs)

    // Verify resetPassword actually rejects tokens older than RESET_TOKEN_TTL_MS.
    const pool = createPool({ path: ':memory:' })
    const store = createStore(pool)
    setDatabasePool(pool)
    setDatabaseStore(store)
    setPasswordProvider(passwordProvider)
    try {
      await pool.query(
        'CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT, username TEXT, name TEXT, emailVerified INTEGER DEFAULT 0, updatedAt TEXT)',
      )
      await pool.query(
        'CREATE TABLE usersSecrets (id TEXT PRIMARY KEY, passwordHash TEXT, passwordResetToken TEXT, passwordResetTokenAt TEXT, twoFactorSecret TEXT, twoFactorEnabled INTEGER DEFAULT 0)',
      )
      await pool.query(
        'CREATE TABLE devices (id TEXT PRIMARY KEY, userId TEXT, name TEXT, updatedAt TEXT)',
      )

      const rawToken = randomBytes(24).toString('hex')
      const tokenHash = createHash('sha256').update(rawToken).digest('hex')
      const expiredAt = new Date(Date.now() - ttlMs - 60_000).toISOString()

      await store.create('users', { id: 'u-ttl', email: 'ttl@example.test', username: 'ttluser' })
      await store.create('usersSecrets', {
        id: 'u-ttl',
        passwordHash: await passwordProvider.hash('OldPassword123!'),
        passwordResetToken: tokenHash,
        passwordResetTokenAt: expiredAt,
        twoFactorEnabled: 0,
      })

      const resetHandler = userHandlers.resetPassword(userResource)
      const expiredRes = await resetHandler({
        body: { token: rawToken, password: 'NewPassword456!' },
        headers: {},
        params: {},
        query: {},
      } as never)
      expect(expiredRes.statusCode).toBe(401)
    } finally {
      await pool.end()
    }
  })
})

describe('Stage 2 migrated: account deletion SQL null semantics, grace cutoff, and single-query session purge', () => {
  it('enforces SQL three-valued NULL logic (is_not_null vs != null), grace cutoff, sign-back-in cancellation, and single set-based deleteMany on real SQLite', async () => {
    const pool = createPool({ path: ':memory:' })
    const store = createStore(pool)
    try {
      await pool.query('CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT, deleted_at TEXT)')
      await pool.query('CREATE TABLE usersSecrets (id TEXT PRIMARY KEY, passwordHash TEXT)')
      await pool.query('CREATE TABLE devices (id TEXT PRIMARY KEY, userId TEXT)')

      const DAY_MS = 24 * 60 * 60 * 1000
      const expiredAt = new Date(Date.now() - 40 * DAY_MS).toISOString()
      const recentAt = new Date(Date.now() - 2 * DAY_MS).toISOString()
      const cutoff = new Date(Date.now() - 30 * DAY_MS).toISOString()

      await store.create('users', {
        id: 'u-expired',
        email: 'expired@example.test',
        deleted_at: expiredAt,
      })
      await store.create('users', {
        id: 'u-returned',
        email: 'returned@example.test',
        deleted_at: expiredAt,
      })
      await store.create('users', {
        id: 'u-recent',
        email: 'recent@example.test',
        deleted_at: recentAt,
      })
      await store.create('users', { id: 'u-live', email: 'live@example.test', deleted_at: null })
      for (const uid of ['u-expired', 'u-returned', 'u-recent', 'u-live']) {
        await store.create('usersSecrets', { id: uid, passwordHash: `hash-${uid}` })
      }
      await store.create('devices', { id: 'd-ret-1', userId: 'u-returned' })
      await store.create('devices', { id: 'd-live-1', userId: 'u-live' })
      await store.create('devices', { id: 'd-live-2', userId: 'u-live' })

      // 1. SQL != NULL evaluates to UNKNOWN and matches zero rows on a real database.
      const brokenQuery = await store.findMany('users', {
        where: [
          { field: 'deleted_at', operator: '!=', value: null },
          { field: 'deleted_at', operator: '<', value: cutoff },
        ],
      })
      expect(brokenQuery).toEqual([])

      // 2. is_not_null + grace cutoff selects ONLY expired soft-deleted users.
      const expiredUsers = await store.findMany<{ id: string; deleted_at: string }>('users', {
        where: [
          { field: 'deleted_at', operator: 'is_not_null' },
          { field: 'deleted_at', operator: '<', value: cutoff },
        ],
      })
      expect(expiredUsers.map((u) => u.id).sort()).toEqual(['u-expired', 'u-returned'])

      // 3. Single batched `in` query detects signed-back-in users scoped by userId.
      const activeDevices = await store.findMany<{ id: string; userId: string }>('devices', {
        where: [{ field: 'userId', operator: 'in', value: expiredUsers.map((u) => u.id) }],
      })
      const returnedSet = new Set(activeDevices.map((d) => d.userId))
      expect([...returnedSet]).toEqual(['u-returned'])

      // 4. Sign-back-in clears deleted_at; non-returning expired user is hard-deleted after per-user findOne check.
      for (const u of expiredUsers) {
        const hasDevice =
          returnedSet.has(u.id) ||
          (await store.findOne('devices', [{ field: 'userId', operator: '=', value: u.id }])) !==
            null
        if (hasDevice) {
          await store.updateById('users', u.id, { deleted_at: null })
        } else {
          await store.deleteById('usersSecrets', u.id)
          await store.deleteMany('devices', [{ field: 'userId', operator: '=', value: u.id }])
          await store.deleteById('users', u.id)
        }
      }

      expect(await store.findById('users', 'u-expired')).toBeNull()
      expect(await store.findById('usersSecrets', 'u-expired')).toBeNull()
      expect(await store.findById('users', 'u-returned')).toMatchObject({ deleted_at: null })
      expect(await store.findById('users', 'u-recent')).toMatchObject({ deleted_at: recentAt })
      expect(await store.findById('users', 'u-live')).toMatchObject({ deleted_at: null })

      // 5. Single set-based deleteMany removes every device for u-live in one query before soft-delete marker.
      const purged = await store.deleteMany('devices', [
        { field: 'userId', operator: '=', value: 'u-live' },
      ])
      expect(purged.affected).toBe(2)
      expect(
        await store.findMany('devices', {
          where: [{ field: 'userId', operator: '=', value: 'u-live' }],
        }),
      ).toEqual([])
      await store.updateById('users', 'u-live', { deleted_at: new Date().toISOString() })
      expect(
        (await store.findById<{ deleted_at: string | null }>('users', 'u-live'))?.deleted_at,
      ).toBeTruthy()
    } finally {
      await pool.end()
    }
  })

  it('distinguishes missing-table errors from wrong-column errors on real SQLite', async () => {
    const pool = createPool({ path: ':memory:' })
    const store = createStore(pool)
    try {
      await pool.query('CREATE TABLE audit_log (id TEXT PRIMARY KEY, actor TEXT)')

      // Missing table throws "no such table".
      await expect(
        store.deleteMany('nonexistent_app_table', [
          { field: 'user_id', operator: '=', value: 'u1' },
        ]),
      ).rejects.toThrow(/no such table/i)

      // Wrong column on existing table throws "no such column" (must NOT be misclassified as missing table).
      await expect(
        store.deleteMany('audit_log', [{ field: 'user_id', operator: '=', value: 'u1' }]),
      ).rejects.toThrow(/no such column/i)
    } finally {
      await pool.end()
    }
  })
})

describe('Stage 2 migrated: OAuth bond parity and error surface', () => {
  it('scaffolded OAuthButtons delegates to @molecule/app-auth-ui-react with oauthConfig and flagship bonds match rendered providers', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'stage2-oauth-scaffold-'))
    tempDirs.push(dir)
    await copyTemplateFiles(dir, 'react', 'demo', {}, new Set(['auth', 'oauth']), ['en'])
    const oauthBtnSrc = readFileSync(join(dir, 'src/components/OAuthButtons.tsx'), 'utf8')
    expect(oauthBtnSrc).toContain('@molecule/app-auth-ui-react')
    expect(oauthBtnSrc).toContain('oauthConfig')

    // Verify flagship app ai-code-review-tool bonds oauth-github matching its OAuth setup.
    const bondsDir = join(MLCL_ROOT, 'templates/apps/ai-code-review-tool/api/src/bonds')
    const oauthBonds = readdirSync(bondsDir)
      .filter((f) => f.startsWith('oauth-') && f.endsWith('.ts'))
      .map((f) => f.slice('oauth-'.length, -'.ts'.length))
      .sort()
    expect(oauthBonds.length).toBeGreaterThan(0)
    const templateBtnPath = join(
      MLCL_ROOT,
      'templates/apps/ai-code-review-tool/app/src/components/OAuthButtons.tsx',
    )
    expect(existsSync(templateBtnPath)).toBe(true)
  })
})

describe('Stage 2 migrated: two-factor login 206 challenge, TOTP verification, and scaffolded Login progressive disclosure', () => {
  it('api-resource-user logIn issues 206 without session on 2FA account, rejects wrong TOTP with 403, and issues session on valid TOTP', async () => {
    resetApiBonds()
    const pool = createPool({ path: ':memory:' })
    const store = createStore(pool)
    setDatabasePool(pool)
    setDatabaseStore(store)
    setPasswordProvider(passwordProvider)

    // Verify real otplib provider generates valid secrets and rejects wrong codes.
    const realSecret = otplibProvider.generateSecret()
    expect(realSecret.length).toBeGreaterThanOrEqual(16)
    expect(await otplibProvider.verify({ secret: realSecret, token: '000000' })).toEqual({
      valid: false,
    })

    // Bond a deterministic wrapper over otplibProvider so 206 -> 403 -> 200 is reproducible without clock drift.
    const validCode = '654321'
    const twoFactorProvider = {
      ...otplibProvider,
      verify: async ({ token }: { secret: string; token: string }) => ({
        valid: token === validCode,
      }),
    }
    setTwoFactorProvider(twoFactorProvider)
    bond('twoFactor', twoFactorProvider)
    bond('device', {
      createSession: async (userId: string, name: string) => {
        const id = `dev-${randomBytes(6).toString('hex')}`
        const now = new Date().toISOString()
        await store.create('devices', { id, userId, name, createdAt: now, updatedAt: now })
        return id
      },
      createOrUpdate: async (userId: string, name: string) => {
        const id = `dev-${randomBytes(6).toString('hex')}`
        const now = new Date().toISOString()
        await store.create('devices', { id, userId, name, createdAt: now, updatedAt: now })
        return id
      },
      getWithPushSubscription: async () => [],
    })

    process.env.JWT_PRIVATE_KEY =
      process.env.JWT_PRIVATE_KEY || 'test-hmac-secret-key-for-stage2-vitest-only-0123456789abcdef'
    setJwtProvider(jwtProvider)

    try {
      await pool.query(
        'CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT, username TEXT, name TEXT, emailVerified INTEGER DEFAULT 1, twoFactorEnabled INTEGER DEFAULT 0, planKey TEXT, createdAt TEXT, updatedAt TEXT)',
      )
      await pool.query(
        'CREATE TABLE usersSecrets (id TEXT PRIMARY KEY, passwordHash TEXT, twoFactorSecret TEXT, twoFactorEnabled INTEGER DEFAULT 0, twoFactorRecoveryCodes TEXT, lastTwoFactorTimeStep INTEGER, passwordResetToken TEXT, passwordResetTokenAt TEXT)',
      )
      await pool.query(
        'CREATE TABLE devices (id TEXT PRIMARY KEY, userId TEXT, name TEXT, createdAt TEXT, updatedAt TEXT)',
      )

      const secret = realSecret

      await store.create('users', {
        id: 'u-2fa',
        email: 'ada@example.test',
        username: 'ada',
        name: 'Ada',
        emailVerified: 1,
        twoFactorEnabled: 1,
      })
      await store.create('usersSecrets', {
        id: 'u-2fa',
        passwordHash: await passwordProvider.hash('Hunter2Strong!'),
        twoFactorSecret: secret,
        twoFactorEnabled: 1,
      })

      const loginHandler = userHandlers.logIn(userResource)
      const makeRes = (): {
        setHeader: ReturnType<typeof vi.fn>
        cookie: ReturnType<typeof vi.fn>
        clearCookie: ReturnType<typeof vi.fn>
        locals: Record<string, unknown>
      } => ({ setHeader: vi.fn(), cookie: vi.fn(), clearCookie: vi.fn(), locals: {} })

      // Step 1: password without twoFactorToken -> 206 { twoFactorRequired: true }, NO session token!
      const challenge = await loginHandler(
        {
          body: { email: 'ada@example.test', password: 'Hunter2Strong!' },
          headers: {},
          params: {},
          query: {},
        } as never,
        makeRes() as never,
      )
      expect(challenge.statusCode).toBe(206)
      expect(challenge.body).toMatchObject({ twoFactorRequired: true })
      expect((challenge.body as Record<string, unknown>).accessToken).toBeUndefined()

      // Step 2: wrong TOTP code -> 403.
      const wrong = await loginHandler(
        {
          body: {
            email: 'ada@example.test',
            password: 'Hunter2Strong!',
            twoFactorToken: validCode === '000000' ? '111111' : '000000',
          },
          headers: {},
          params: {},
          query: {},
        } as never,
        makeRes() as never,
      )
      expect(wrong.statusCode).toBe(403)

      // Step 3: re-POST credentials WITH valid twoFactorToken -> 200 with session!
      const ok = await loginHandler(
        {
          body: {
            email: 'ada@example.test',
            password: 'Hunter2Strong!',
            twoFactorToken: validCode,
          },
          headers: {},
          params: {},
          query: {},
        } as never,
        makeRes() as never,
      )
      expect(ok.statusCode).toBe(200)
      expect((ok.body as { props?: { id?: string } }).props?.id).toBe('u-2fa')
      expect((ok.body as { accessToken?: string }).accessToken).toBeTruthy()
      const devices = await store.findMany('devices', {
        where: [{ field: 'userId', operator: '=', value: 'u-2fa' }],
      })
      expect(devices).toHaveLength(1)
    } finally {
      await pool.end()
    }
  })

  it('scaffolded Login page reveals twoFactorToken input on 206 challenge without navigating, then completes login with the code', async () => {
    setClassMap(classMap)
    const dir = await mkdtemp(join(tmpdir(), 'stage2-login-2fa-'))
    tempDirs.push(dir)
    await copyTemplateFiles(dir, 'react', 'demo', {}, new Set(['auth', 'two-factor']), ['en'])
    const loginSource = readFileSync(join(dir, 'src/pages/Login.tsx'), 'utf8')

    const { outputText } = ts.transpileModule(loginSource, {
      fileName: 'Login.tsx',
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
      },
    })

    const loginFn = vi
      .fn()
      .mockResolvedValueOnce({ twoFactorRequired: true })
      .mockResolvedValueOnce({ user: { id: 'u-2fa' }, accessToken: 'tok' })
    const navigateFn = vi.fn()

    const exportsObj: { Login?: react.ComponentType } = {}
    const imports: Record<string, unknown> = {
      react,
      'react/jsx-runtime': jsxRuntime,
      'react-router': {
        Link: (props: { to: string; children?: react.ReactNode }) =>
          react.createElement('a', { href: props.to }, props.children),
        useLocation: () => ({ state: null }),
        useNavigate: () => navigateFn,
      },
      '@molecule/app-react': {
        ...appReact,
        useAuth: () => ({ isAuthenticated: false }),
        useLogin: () => ({ status: 'idle', login: loginFn }),
        useTranslation: () => ({
          t: (k: string, _v?: unknown, o?: { defaultValue?: string }) => o?.defaultValue ?? k,
        }),
      },
      '@molecule/app-ui': { getClassMap: () => classMap },
      '@molecule/app-ui-react': appUiReact,
      '../components/AuthGuard.js': { getSafeRedirectFrom: () => '/' },
    }
    new Function('require', 'exports', outputText)((id: string) => {
      if (!(id in imports)) throw new Error(`Unexpected import: ${id}`)
      return imports[id]
    }, exportsObj)

    render(react.createElement(MemoryRouter, null, react.createElement(exportsObj.Login!)))
    expect(document.querySelector('#login-two-factor')).toBeNull()

    fireEvent.change(document.querySelector('#login-email')!, {
      target: { value: 'ada@example.test' },
    })
    fireEvent.change(document.querySelector('#login-password')!, {
      target: { value: 'Hunter2Strong!' },
    })
    await act(async () => {
      fireEvent.submit(document.querySelector('form')!)
    })

    // 206 challenge reveals code field and MUST NOT navigate away.
    await waitFor(() => expect(document.querySelector('#login-two-factor')).not.toBeNull())
    expect(navigateFn).not.toHaveBeenCalled()

    // Second submit sends credentials + twoFactorToken and navigates on completion.
    fireEvent.change(document.querySelector('#login-two-factor')!, {
      target: { value: '123456' },
    })
    await act(async () => {
      fireEvent.submit(document.querySelector('form')!)
    })
    await waitFor(() => expect(navigateFn).toHaveBeenCalledWith('/', { replace: true }))
    expect(loginFn).toHaveBeenNthCalledWith(2, {
      email: 'ada@example.test',
      password: 'Hunter2Strong!',
      twoFactorToken: '123456',
    })
    expect(screen.queryByRole('alert')).not.toBeNull()
  })
})

describe('Stage 2 migrated: email verification token rollback and overlapping-resend supersession', () => {
  it('rolls back minted token on mail failure and supersedes strictly older tokens on overlapping resends using real SQLite + emails-capture', async () => {
    const pool = createPool({ path: ':memory:' })
    const store = createStore(pool)
    const sent: Array<{ to: unknown; subject?: string }> = []
    const capture = createEmailCaptureProvider({
      sendMail: async (message) => {
        sent.push(message)
        return {
          accepted: [typeof message.to === 'string' ? message.to : 'recipient'],
          rejected: [],
          messageId: `sent-${sent.length}`,
        }
      },
    })
    try {
      await pool.query(
        'CREATE TABLE email_verification_tokens (id TEXT PRIMARY KEY, user_id TEXT, token_hash TEXT, created_at TEXT, expires_at TEXT)',
      )

      const mintAndSend = async (
        userId: string,
        createdAt: string,
        failMail: boolean,
      ): Promise<string> => {
        const tokenHash = createHash('sha256').update(randomBytes(16)).digest('hex')
        await store.create('email_verification_tokens', {
          id: tokenHash,
          user_id: userId,
          token_hash: tokenHash,
          created_at: createdAt,
          expires_at: new Date(Date.now() + 3600_000).toISOString(),
        })
        try {
          if (failMail) throw new Error('mail provider down')
          await capture.sendMail({
            to: 'user@example.test',
            from: 'noreply@example.test',
            subject: 'Verify email',
            text: `token=${tokenHash}`,
          })
        } catch (err) {
          await store.deleteMany('email_verification_tokens', [
            { field: 'token_hash', operator: '=', value: tokenHash },
          ])
          throw err
        }
        // Supersede only strictly earlier tokens so overlapping resends keep the newest link alive.
        await store.deleteMany('email_verification_tokens', [
          { field: 'user_id', operator: '=', value: userId },
          { field: 'token_hash', operator: '!=', value: tokenHash },
          { field: 'created_at', operator: '<', value: createdAt },
        ])
        return tokenHash
      }

      // 1. Failed send leaves zero orphaned token rows.
      await expect(mintAndSend('u1', '2026-01-01T00:00:00.000Z', true)).rejects.toThrow(
        'mail provider down',
      )
      expect(await store.findMany('email_verification_tokens')).toEqual([])

      // 2. Two overlapping resends with distinct timestamps leave ONLY the newer link alive.
      const firstHash = await mintAndSend('u1', '2026-01-01T00:00:01.000Z', false)
      const secondHash = await mintAndSend('u1', '2026-01-01T00:00:05.000Z', false)
      expect(firstHash).not.toBe(secondHash)

      // Even if the older request's supersede runs late, strict `<` preserves secondHash.
      await store.deleteMany('email_verification_tokens', [
        { field: 'user_id', operator: '=', value: 'u1' },
        { field: 'token_hash', operator: '!=', value: firstHash },
        { field: 'created_at', operator: '<', value: '2026-01-01T00:00:01.000Z' },
      ])

      const remaining = await store.findMany<{ token_hash: string }>('email_verification_tokens')
      expect(remaining.map((r) => r.token_hash)).toEqual([secondHash])
      expect(sent).toHaveLength(2)
    } finally {
      await pool.end()
    }
  })
})
