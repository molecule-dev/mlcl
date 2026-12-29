import { generateKeyPairSync } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  createTestApp,
  type TestApp,
  type TestHttpClient,
  type TestResponse,
} from '@molecule/api-testing'

import { create } from '../server.js'

/** Credentials accepted by {@link TestApiHandle.signupUser}. */
export interface TestSignupInput {
  email: string
  password: string
  username?: string
  name?: string
}

/** Normalized user payload returned by `POST /api/users`. */
export interface TestSignedUpUser {
  id: string
  email?: string
  username?: string
  name?: string
}

/** Options for {@link TestApiHandle.assertLogoutRevokes}. */
export interface AssertLogoutRevokesOptions {
  /** Bearer access token returned by `signupUser()` or `POST /api/users/log-in`. */
  accessToken?: string
  /** Client performing the logout call (defaults to the root handle client). */
  client?: TestHttpClient
  /** Logout endpoint path (defaults to `'/api/users/logout'`). */
  logoutPath?: string
  /** Protected endpoint checked before and after logout (defaults to `'/api/users/me'`). */
  protectedPath?: string
}

/**
 * Handle returned by {@link startTestApi} for real-HTTP API integration tests.
 *
 * Every HTTP method (`get`, `post`, `put`, `patch`, `delete`, `request`) returns
 * a typed `TestResponse<T>` with `{ status, ok, body, headers, text, setCookies }`.
 *
 * IMPORTANT: `signupUser()` and `POST /api/users/log-in` mutate the cookie jar of
 * whichever `TestHttpClient` sends the request (defaulting to this root handle).
 * Whenever a test exercises anonymous vs authenticated actors or multiple users,
 * call `api.createClient()` to create a separate `TestHttpClient` (imported from
 * `@molecule/api-testing`) for each distinct actor instead of reusing the root handle.
 */
export interface TestApiHandle extends TestHttpClient {
  /** Current running {@link TestApp} instance (reassigned on {@link restart}). */
  app: TestApp
  /**
   * Temporary SQLite database path preserved across {@link restart} calls until
   * {@link cleanup}. Applied via `SQLITE_PATH` when the API uses SQLite.
   */
  readonly dbPath: string
  /**
   * Create an independent {@link TestHttpClient} (`import type { TestHttpClient } from '@molecule/api-testing'`)
   * against the active server with its own isolated cookie jar.
   * Call `api.createClient()` once per distinct actor (for example an anonymous visitor,
   * an owner, and a second user) so signing up or logging in on one client never mutates
   * another actor's session. Pass `{ cookies: false, headers }` to freeze captured
   * credentials for revocation checks. Re-create clients after calling {@link restart},
   * which binds a new ephemeral port.
   */
  createClient: TestApp['createClient']
  /**
   * Register a user via `POST /api/users` on the given {@link TestHttpClient}
   * (defaults to the root client).
   *
   * Note: `signupUser()` (like `POST /api/users/log-in`) stores session cookies on
   * `client`'s cookie jar. Pass a dedicated `api.createClient()` instance per actor
   * when a test also performs anonymous or multi-user requests.
   */
  signupUser(
    input: TestSignupInput,
    client?: TestHttpClient,
  ): Promise<{
    response: TestResponse<{
      user?: TestSignedUpUser
      props?: TestSignedUpUser
      accessToken?: string
    }>
    user: TestSignedUpUser | undefined
    accessToken: string | undefined
  }>
  /**
   * Prove server-side session revocation on logout using a captured credential on
   * an independent client with `cookies: false` so client-side cookie clearing alone
   * cannot mask missing server revocation.
   *
   * Throws unless:
   * 1. `GET <protectedPath>` with the captured credential returns `200` before logout.
   * 2. `POST <logoutPath>` succeeds (`2xx`).
   * 3. Replaying the same captured credential to `GET <protectedPath>` returns `401`.
   */
  assertLogoutRevokes(tokenOrOptions?: string | AssertLogoutRevokesOptions): Promise<{
    before: TestResponse<unknown>
    logout: TestResponse<unknown>
    after: TestResponse<unknown>
  }>
  /**
   * Close the HTTP server + DB pool and boot a fresh server against the same {@link dbPath}.
   * Any client previously created via {@link createClient} points at the old port and
   * must be re-acquired after `restart()`.
   */
  restart(): Promise<TestApp>
  /** Close server + DB pool, restore env vars, and delete the temporary directory. */
  cleanup(): Promise<void>
}

let cachedTestKeys: { privateKey: string; publicKey: string } | null = null

function getEphemeralJwtKeys(): { privateKey: string; publicKey: string } {
  if (!cachedTestKeys) {
    const { privateKey, publicKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    })
    cachedTestKeys = { privateKey, publicKey }
  }
  return cachedTestKeys
}

function isModuleNotFound(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const code = (error as NodeJS.ErrnoException).code
  return code === 'ERR_MODULE_NOT_FOUND' || code === 'MODULE_NOT_FOUND'
}

/**
 * Close the active database pool (resetting SQLite's lazy singleton when installed).
 * Distinguishes an absent database package from an actual pool shutdown error.
 */
async function closeActiveDatabasePool(): Promise<void> {
  const sqlitePkg = '@molecule/api-database-sqlite'
  let sqlite: { closeDefaultPool?: () => Promise<void> } | null = null
  try {
    sqlite = (await import(sqlitePkg)) as { closeDefaultPool?: () => Promise<void> }
  } catch (error) {
    if (!isModuleNotFound(error)) throw error
  }
  if (typeof sqlite?.closeDefaultPool === 'function') {
    await sqlite.closeDefaultPool()
    return
  }

  const dbPkg = '@molecule/api-database'
  type DbModule = {
    hasPool?: () => boolean
    getPool?: () => { end?: () => Promise<void> }
  }
  let db: DbModule | null = null
  try {
    db = (await import(dbPkg)) as DbModule
  } catch (error) {
    if (!isModuleNotFound(error)) throw error
  }
  if (db?.hasPool?.()) {
    await db.getPool?.().end?.()
  }
}

/**
 * Boot the real API server on an ephemeral loopback port with ephemeral RSA JWT
 * keys and a temporary `SQLITE_PATH` (isolated per test when using SQLite;
 * non-SQLite databases use their configured connection).
 *
 * Designed for per-test isolation (`beforeEach` / `afterEach`):
 * - Every request returns `TestResponse<T>` (`{ status, ok, body, headers, text, setCookies }`)
 * - `api.createClient({ headers, cookies })` creates an isolated `TestHttpClient` (`import type { TestHttpClient } from '@molecule/api-testing'`) per actor
 * - `api.signupUser(input, client?)` registers a user and mutates `client`'s cookie jar (always pass a separate `api.createClient()` for each actor when testing anonymous vs authenticated or multi-user flows)
 * - `api.assertLogoutRevokes(accessToken)` verifies server-side token/session revocation (`401`)
 * - `api.restart()` reboots server + DB pool against the same `dbPath` (re-acquire clients afterward)
 * - `api.cleanup()` tears down server, pool, env vars, and temp directory (also runs on failed startup)
 *
 * @example
 * ```ts
 * import type { TestHttpClient } from '@molecule/api-testing'
 * import { startTestApi } from '../test-utils/testServer.js'
 *
 * const api = await startTestApi()
 * const anon: TestHttpClient = api.createClient()
 * const author: TestHttpClient = api.createClient()
 * const other: TestHttpClient = api.createClient()
 * // signupUser / POST /api/users/log-in mutates that client's cookie jar only:
 * await api.signupUser({ email: 'author@example.com', password: 'Password123!' }, author)
 * await api.signupUser({ email: 'other@example.com', password: 'Password123!' }, other)
 * // `anon` remains unauthenticated while `author` and `other` keep separate sessions.
 * ```
 */
export async function startTestApi(): Promise<TestApiHandle> {
  const tempDir = mkdtempSync(join(tmpdir(), 'molecule-api-test-'))
  const dbPath = join(tempDir, 'test.db')
  const savedEnv = {
    NODE_ENV: process.env.NODE_ENV,
    SQLITE_PATH: process.env.SQLITE_PATH,
    JWT_PRIVATE_KEY: process.env.JWT_PRIVATE_KEY,
    JWT_PUBLIC_KEY: process.env.JWT_PUBLIC_KEY,
  }

  const restoreEnvAndTempDir = (): void => {
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    rmSync(tempDir, { recursive: true, force: true })
  }

  process.env.NODE_ENV = 'test'
  process.env.SQLITE_PATH = dbPath
  if (!process.env.JWT_PRIVATE_KEY || !process.env.JWT_PUBLIC_KEY) {
    const keys = getEphemeralJwtKeys()
    process.env.JWT_PRIVATE_KEY = keys.privateKey
    process.env.JWT_PUBLIC_KEY = keys.publicKey
  }

  let activeApp: TestApp
  try {
    await closeActiveDatabasePool()
    const appOrServer = await create(0)
    try {
      activeApp = await createTestApp(appOrServer)
    } catch (error) {
      if (
        appOrServer &&
        typeof appOrServer === 'object' &&
        'listening' in appOrServer &&
        appOrServer.listening &&
        typeof appOrServer.close === 'function'
      ) {
        await new Promise<void>((resolve) => appOrServer.close(() => resolve()))
      }
      throw error
    }
  } catch (error) {
    await closeActiveDatabasePool().catch(() => undefined)
    restoreEnvAndTempDir()
    throw error
  }

  const handle: TestApiHandle = {
    get app() {
      return activeApp
    },
    set app(next: TestApp) {
      activeApp = next
    },
    dbPath,
    get baseUrl() {
      return activeApp.baseUrl
    },
    request: (method, path, options) => activeApp.request(method, path, options),
    get: (path, options) => activeApp.get(path, options),
    post: (path, body, options) => activeApp.post(path, body, options),
    put: (path, body, options) => activeApp.put(path, body, options),
    patch: (path, body, options) => activeApp.patch(path, body, options),
    delete: (path, options) => activeApp.delete(path, options),
    getCookies: () => activeApp.getCookies(),
    clearCookies: () => activeApp.clearCookies(),
    createClient: (options) => activeApp.createClient(options),
    async signupUser(input, client = activeApp) {
      // Mutates `client`'s cookie jar with the newly registered session (use `api.createClient()`
      // per distinct actor to avoid leaking cookies onto anonymous or other-user requests).
      const response = await client.post<{
        user?: TestSignedUpUser
        props?: TestSignedUpUser
        accessToken?: string
      }>('/api/users', input)
      return {
        response,
        user: response.body?.user ?? response.body?.props,
        accessToken: response.body?.accessToken,
      }
    },
    async assertLogoutRevokes(tokenOrOptions) {
      const opts: AssertLogoutRevokesOptions =
        typeof tokenOrOptions === 'string'
          ? { accessToken: tokenOrOptions }
          : (tokenOrOptions ?? {})
      const client = opts.client ?? activeApp
      const logoutPath = opts.logoutPath ?? '/api/users/logout'
      const protectedPath = opts.protectedPath ?? '/api/users/me'

      const capturedHeaders: Record<string, string> = {}
      if (opts.accessToken) {
        capturedHeaders.Authorization = `Bearer ${opts.accessToken}`
      } else {
        const cookies = client.getCookies()
        const pairs = Object.entries(cookies).map(([name, value]) => `${name}=${value}`)
        if (pairs.length === 0) {
          throw new Error(
            'assertLogoutRevokes requires an accessToken or an authenticated cookie session on client.',
          )
        }
        capturedHeaders.Cookie = pairs.join('; ')
      }

      const captured = activeApp.createClient({ cookies: false, headers: capturedHeaders })
      const before = await captured.get(protectedPath)
      if (before.status !== 200) {
        throw new Error(
          `assertLogoutRevokes: expected ${protectedPath} to return 200 before logout, got ${before.status}`,
        )
      }

      const logout = await client.post(
        logoutPath,
        undefined,
        opts.accessToken ? { headers: { Authorization: `Bearer ${opts.accessToken}` } } : undefined,
      )
      if (!logout.ok) {
        throw new Error(
          `assertLogoutRevokes: expected ${logoutPath} to succeed (2xx), got ${logout.status}`,
        )
      }

      const after = await captured.get(protectedPath)
      if (after.status !== 401) {
        throw new Error(
          `assertLogoutRevokes: expected revoked credential on ${protectedPath} to return 401 after logout, got ${after.status}`,
        )
      }

      return { before, logout, after }
    },
    async restart() {
      await activeApp.close()
      await closeActiveDatabasePool()
      activeApp = await createTestApp(await create(0))
      return activeApp
    },
    async cleanup() {
      try {
        await activeApp.close()
      } finally {
        try {
          await closeActiveDatabasePool()
        } finally {
          restoreEnvAndTempDir()
        }
      }
    },
  }

  return handle
}
