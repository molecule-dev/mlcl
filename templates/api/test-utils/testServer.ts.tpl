/**
 * API real-HTTP integration test harness (import directly; no need to read the full file):
 * - `startTestApi(options?)`: boots the API on an ephemeral loopback port with temp `SQLITE_PATH`
 *   (or explicit `options.databaseUrl` plus optional `options.env` overrides), ephemeral RSA JWT
 *   keys, and isolated in-memory rate-limit buckets.
 * - Returns `TestApiHandle` (`get`/`post`/`put`/`patch`/`delete`/`request` returning
 *   `TestResponse<T>` `{ status, ok, body, headers, text, setCookies }`):
 *   - `api.client(opts?)` / `api.createClient(opts?)`: fresh actor client with isolated cookie jar.
 *   - `api.signupAuthenticatedUser({ email, password, username?, name? }, client?)`: asserts HTTP 201
 *     and returns guaranteed non-optional `{ response, client, user, accessToken, authHeaders, cookies }`
 *     (prefer for happy-path tests so assertions read `user.id` directly without `user?.id`).
 *   - `api.signupUser({ email, password, username?, name? }, client?)`: response-level helper returning
 *     `{ response, user, accessToken }` for negative or status-code assertions.
 *   - `api.assertLogoutRevokes(tokenOrOpts?)`: proves 200 before -> 2xx logout -> 401 replay.
 *   - `api.restart()`: reboots server + DB pool on same `dbPath` (re-acquire actor clients after).
 *   - `api.resetRateLimits()` / `api.cleanup()` (always call `await api.cleanup()` in `afterEach`).
 *
 * @module
 */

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
import type { AuthResponse, AuthUser } from '../types/contracts.js'

/** Credentials accepted by {@link TestApiHandle.signupUser}. */
export interface TestSignupInput {
  email: string
  password: string
  username?: string
  name?: string
}

/** Normalized user payload returned by `POST /api/users` (exact alias of shared {@link AuthUser}). */
export type TestSignedUpUser = AuthUser

/** Guaranteed authenticated actor returned by {@link TestApiHandle.signupAuthenticatedUser}. */
export interface TestAuthenticatedUser {
  response: TestResponse<AuthResponse>
  client: TestHttpClient
  user: TestSignedUpUser
  accessToken: string
  authHeaders: { Authorization: string }
  cookies: Record<string, string>
}

/** Optional configuration for {@link startTestApi}. */
export interface StartTestApiOptions {
  /** Target an explicit database URL (for example PostgreSQL) instead of forcing a temp `SQLITE_PATH`. */
  databaseUrl?: string
  /** Extra environment variable overrides restored automatically on `cleanup()` or startup failure. */
  env?: Record<string, string | undefined>
}

/** Options for {@link TestApiHandle.assertLogoutRevokes}. */
export interface AssertLogoutRevokesOptions {
  accessToken?: string
  client?: TestHttpClient
  logoutPath?: string
  protectedPath?: string
}

/**
 * Handle returned by {@link startTestApi} for real-HTTP API integration tests.
 * Requests return `TestResponse<T>` (`{ status, ok, body, headers, text, setCookies }`).
 * Call `api.createClient()` or `api.client()` (`import type { TestHttpClient } from '@molecule/api-testing'`)
 * per distinct actor so cookie jar mutations never bleed across users. Clients created before
 * `api.restart()` are invalidated on restart and must be re-acquired via `api.client()` / `api.createClient()`.
 *
 * @example
 * ```ts
 * import { startTestApi } from '../test-utils/testServer.js'
 *
 * const api = await startTestApi()
 * const author = await api.signupAuthenticatedUser({
 *   email: 'author@example.test',
 *   password: 'TestPassword123!',
 * })
 * // `author.user.id` and `author.accessToken` are guaranteed non-optional strings.
 * console.log(author.user.id, author.authHeaders.Authorization)
 * await api.cleanup()
 * ```
 */
export interface TestApiHandle extends TestHttpClient {
  app: TestApp
  readonly dbPath: string
  createClient: TestApp['createClient']
  /** Concise alias for {@link createClient}; returns a fresh actor client bound to the current server generation. */
  client: TestApp['createClient']
  /**
   * Sign up a user, assert HTTP 201 and non-empty `user.id` + `accessToken`, and return a
   * guaranteed non-optional authenticated actor with an isolated cookie-jar client.
   */
  signupAuthenticatedUser(
    input: TestSignupInput,
    client?: TestHttpClient,
  ): Promise<TestAuthenticatedUser>
  /** Response-level signup helper for negative and status-code assertions (does not throw on 4xx). */
  signupUser(
    input: TestSignupInput,
    client?: TestHttpClient,
  ): Promise<{
    response: TestResponse<AuthResponse>
    user: TestSignedUpUser | undefined
    accessToken: string | undefined
  }>
  /** Prove server-side logout revocation (200 before -> 2xx logout -> 401 replay with `cookies: false`). */
  assertLogoutRevokes(tokenOrOptions?: string | AssertLogoutRevokesOptions): Promise<{
    before: TestResponse<unknown>
    logout: TestResponse<unknown>
    after: TestResponse<unknown>
  }>
  /**
   * Reboot server + DB pool against the same {@link dbPath} with fresh in-memory rate-limit buckets.
   * Invalidates clients created before restart without silently transferring auth tokens; returns the
   * restarted `TestApp` (whose `createClient` / `api.client()` produces fresh clients for the new port).
   */
  restart(): Promise<TestApp>
  /** Re-bond a fresh in-memory rate-limit provider so repeated auth/write tests do not bleed counters. */
  resetRateLimits(): Promise<void>
  /** Close server + DB pool, reset in-memory rate-limit buckets, restore env vars, and delete the temporary directory. */
  cleanup(): Promise<void>
}

let cachedTestKeys: { privateKey: string; publicKey: string } | null = null
let lastIsolatedRateLimitProvider: unknown = null

const TEST_API_OWNER_KEY = Symbol.for('molecule.testServer.activeOwner')

interface ActiveTestApiOwnerState {
  owner: symbol | null
  cleanupPromise: Promise<void> | null
}

function getActiveOwnerState(): ActiveTestApiOwnerState {
  const g = globalThis as Record<symbol, ActiveTestApiOwnerState | undefined>
  let state = g[TEST_API_OWNER_KEY]
  if (!state) {
    state = { owner: null, cleanupPromise: null }
    g[TEST_API_OWNER_KEY] = state
  }
  return state
}

const URL_DATABASE_BOND_PACKAGES = [
  '@molecule/api-database-postgresql',
  '@molecule/api-database-mysql',
  '@molecule/api-database-turso',
  '@molecule/api-database-pglite',
  '@molecule/api-database-motherduck',
] as const

type DefaultPoolBond = {
  pool?: unknown
  closeDefaultPool?: () => Promise<void>
  defaultPoolCreated?: () => boolean
}

type DbModule = {
  hasPool?: () => boolean
  getPool?: () => { end?: () => Promise<void> }
}

async function tryImportOptionalModule<T>(specifier: string): Promise<T | null> {
  try {
    return (await import(specifier)) as T
  } catch (error) {
    if (isModuleNotFound(error)) return null
    throw error
  }
}

async function assertUrlDatabaseProviderAvailable(
  databaseUrl: string,
  hasExplicitSqlitePath: boolean,
): Promise<void> {
  if (hasExplicitSqlitePath) return
  const sqlite = await tryImportOptionalModule<DefaultPoolBond>('@molecule/api-database-sqlite')
  if (!sqlite) return
  for (const pkg of URL_DATABASE_BOND_PACKAGES) {
    const mod = await tryImportOptionalModule<DefaultPoolBond>(pkg)
    if (mod) return
  }
  throw new Error(
    `startTestApi({ databaseUrl }) cannot use "${databaseUrl}" because this app only has @molecule/api-database-sqlite installed, which ignores DATABASE_URL and would open ./data/app.db. Omit databaseUrl for isolated temp SQLite, or install and bond a URL-backed database provider such as @molecule/api-database-postgresql or @molecule/api-database-mysql.`,
  )
}

async function assertDatabaseUrlNotBondedToSqlite(
  databaseUrl: string,
  hasExplicitSqlitePath: boolean,
): Promise<void> {
  if (hasExplicitSqlitePath) return
  const sqlite = await tryImportOptionalModule<DefaultPoolBond>('@molecule/api-database-sqlite')
  if (!sqlite) return
  const db = await tryImportOptionalModule<DbModule>('@molecule/api-database')
  const activePool = db?.hasPool?.() ? db.getPool?.() : undefined
  const bondedSqliteDefault = sqlite.pool !== undefined && activePool === sqlite.pool
  const openedSqliteDefault =
    typeof sqlite.defaultPoolCreated === 'function' && sqlite.defaultPoolCreated()
  if (bondedSqliteDefault || openedSqliteDefault) {
    throw new Error(
      `startTestApi({ databaseUrl }) received "${databaseUrl}", but create(0) bonded @molecule/api-database-sqlite instead of a URL-backed database provider. Bond a URL-backed database provider (such as @molecule/api-database-postgresql or @molecule/api-database-mysql) or omit databaseUrl for isolated temp SQLite.`,
    )
  }
}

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

function isAlreadyClosedPoolError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  return /already (?:ended|closed)|pool has been ended|called end on pool more than once/i.test(
    error.message,
  )
}

async function closeActiveDatabasePool(): Promise<void> {
  const closedDefaultProxies = new Set<unknown>()
  let firstError: unknown
  const recordError = (error: unknown): void => {
    if (firstError === undefined) firstError = error
  }

  for (const bondPkg of [
    '@molecule/api-database-sqlite',
    '@molecule/api-database-postgresql',
    '@molecule/api-database-mysql',
  ]) {
    let bond: DefaultPoolBond | null = null
    try {
      bond = (await import(bondPkg)) as DefaultPoolBond
    } catch (error) {
      if (!isModuleNotFound(error)) recordError(error)
    }
    if (typeof bond?.closeDefaultPool === 'function') {
      try {
        await bond.closeDefaultPool()
      } catch (error) {
        if (!isAlreadyClosedPoolError(error)) recordError(error)
      }
      if (bond.pool !== undefined) closedDefaultProxies.add(bond.pool)
    }
  }

  const dbPkg = '@molecule/api-database'
  let db: DbModule | null = null
  try {
    db = (await import(dbPkg)) as DbModule
  } catch (error) {
    if (!isModuleNotFound(error)) recordError(error)
  }
  if (db?.hasPool?.()) {
    const activePool = db.getPool?.()
    if (activePool && !closedDefaultProxies.has(activePool)) {
      try {
        await activePool.end?.()
      } catch (error) {
        if (!isAlreadyClosedPoolError(error)) recordError(error)
      }
    }
  }

  if (firstError !== undefined) throw firstError
}

/**
 * Isolate in-memory rate-limit buckets per test server instance without disabling
 * rate limiting inside a test. When the bonded provider is the shared
 * `@molecule/api-rate-limit-memory` singleton (or a prior test-isolated memory
 * instance), re-bonds a fresh `createProvider()` instance so repeated auth/signup
 * tests never trigger spurious 429 responses from earlier tests.
 */
async function isolateMemoryRateLimitProvider(force = false): Promise<void> {
  const rateLimitPkg = '@molecule/api-rate-limit'
  const memoryPkg = '@molecule/api-rate-limit-memory'
  type RateLimitModule = {
    hasProvider?: () => boolean
    getProvider?: () => unknown
    setProvider?: (provider: unknown) => void
  }
  type MemoryRateLimitModule = {
    provider?: unknown
    createProvider?: () => unknown
  }

  let rateLimit: RateLimitModule
  let memory: MemoryRateLimitModule
  try {
    rateLimit = (await import(rateLimitPkg)) as RateLimitModule
    memory = (await import(memoryPkg)) as MemoryRateLimitModule
  } catch (error) {
    if (isModuleNotFound(error)) return
    throw error
  }
  if (typeof rateLimit.setProvider !== 'function' || typeof memory.createProvider !== 'function') {
    return
  }
  const hasBonded = rateLimit.hasProvider?.() ?? false
  if (!hasBonded && !force) return
  const current = hasBonded ? rateLimit.getProvider?.() : undefined
  if (
    force ||
    current === memory.provider ||
    (lastIsolatedRateLimitProvider !== null && current === lastIsolatedRateLimitProvider)
  ) {
    const fresh = memory.createProvider()
    lastIsolatedRateLimitProvider = fresh
    rateLimit.setProvider(fresh)
  }
}

/**
 * Boot the API server on an ephemeral loopback port with isolated RSA JWT keys,
 * isolated in-memory rate-limit buckets, and a temp `SQLITE_PATH` (or an explicit
 * `options.databaseUrl` plus optional `options.env` overrides). Use
 * `api.createClient()` per actor (isolated cookie jar) and call `api.cleanup()`
 * in `afterEach`.
 */
export async function startTestApi(options?: StartTestApiOptions): Promise<TestApiHandle> {
  const ownerState = getActiveOwnerState()
  while (ownerState.cleanupPromise !== null) {
    await ownerState.cleanupPromise.catch(() => undefined)
  }
  if (ownerState.owner !== null) {
    throw new Error(
      'Cannot start a second test API server while another TestApiHandle is active in this process: startTestApi() owns process-global environment variables, database pools, and rate-limit state. Call await api.cleanup() before starting another handle.',
    )
  }
  const ownerToken = Symbol('TestApiHandle')
  ownerState.owner = ownerToken

  const releaseOwnership = (): void => {
    if (ownerState.owner === ownerToken) {
      ownerState.owner = null
      ownerState.cleanupPromise = null
    }
  }

  const hasExplicitSqlitePath =
    options?.env !== undefined &&
    Object.prototype.hasOwnProperty.call(options.env, 'SQLITE_PATH') &&
    options.env.SQLITE_PATH !== undefined

  if (options?.databaseUrl !== undefined) {
    try {
      await assertUrlDatabaseProviderAvailable(options.databaseUrl, hasExplicitSqlitePath)
    } catch (error) {
      releaseOwnership()
      throw error
    }
  }

  const tempDir = mkdtempSync(join(tmpdir(), 'molecule-api-test-'))
  const dbPath = join(tempDir, 'test.db')
  const savedEnv: Record<string, string | undefined> = {
    NODE_ENV: process.env.NODE_ENV,
    SQLITE_PATH: process.env.SQLITE_PATH,
    DATABASE_URL: process.env.DATABASE_URL,
    JWT_PRIVATE_KEY: process.env.JWT_PRIVATE_KEY,
    JWT_PUBLIC_KEY: process.env.JWT_PUBLIC_KEY,
  }
  if (options?.env) {
    for (const key of Object.keys(options.env)) {
      if (!(key in savedEnv)) {
        savedEnv[key] = process.env[key]
      }
    }
  }

  const restoreEnvAndTempDir = (): void => {
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    rmSync(tempDir, { recursive: true, force: true })
  }

  process.env.NODE_ENV = 'test'
  if (options?.databaseUrl === undefined) {
    process.env.SQLITE_PATH = dbPath
  }
  if (options?.env) {
    for (const [key, value] of Object.entries(options.env)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
  if (options?.databaseUrl !== undefined) {
    process.env.DATABASE_URL = options.databaseUrl
  }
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
      if (options?.databaseUrl !== undefined) {
        await assertDatabaseUrlNotBondedToSqlite(options.databaseUrl, hasExplicitSqlitePath)
      }
      await isolateMemoryRateLimitProvider()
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
    await isolateMemoryRateLimitProvider().catch(() => undefined)
    restoreEnvAndTempDir()
    releaseOwnership()
    throw error
  }

  let generation = 1
  let closed = false
  let cleanupRun: Promise<void> | null = null

  const assertServerOpen = (): void => {
    if (closed) {
      throw new Error(
        'Test server has been closed via api.cleanup(); call startTestApi() to start a new server.',
      )
    }
  }

  const wrapClient = (rawClient: TestHttpClient, createdGeneration: number): TestHttpClient => {
    const assertCurrentGeneration = (): void => {
      if (closed) {
        throw new Error(
          'Test client cannot be used after api.cleanup(); call startTestApi() to start a new server.',
        )
      }
      if (createdGeneration !== generation) {
        throw new Error(
          'Test client was created before api.restart(); call api.client() to create a fresh client for the restarted server (or api.createClient()).',
        )
      }
    }

    return {
      get baseUrl() {
        return rawClient.baseUrl
      },
      async request(method, path, options) {
        assertCurrentGeneration()
        return rawClient.request(method, path, options)
      },
      async get(path, options) {
        assertCurrentGeneration()
        return rawClient.get(path, options)
      },
      async post(path, body, options) {
        assertCurrentGeneration()
        return rawClient.post(path, body, options)
      },
      async put(path, body, options) {
        assertCurrentGeneration()
        return rawClient.put(path, body, options)
      },
      async patch(path, body, options) {
        assertCurrentGeneration()
        return rawClient.patch(path, body, options)
      },
      async delete(path, options) {
        assertCurrentGeneration()
        return rawClient.delete(path, options)
      },
      getCookies: () => rawClient.getCookies(),
      clearCookies: () => rawClient.clearCookies(),
    }
  }

  const createGenerationClient: TestApp['createClient'] = (options) => {
    assertServerOpen()
    return wrapClient(activeApp.createClient(options), generation)
  }

  const wrapApp = (rawApp: TestApp, appGeneration: number): TestApp => {
    const guarded = wrapClient(rawApp, appGeneration)
    return {
      ...rawApp,
      get baseUrl() {
        return guarded.baseUrl
      },
      request: guarded.request,
      get: guarded.get,
      post: guarded.post,
      put: guarded.put,
      patch: guarded.patch,
      delete: guarded.delete,
      getCookies: guarded.getCookies,
      clearCookies: guarded.clearCookies,
      createClient: (options) => {
        if (closed) {
          throw new Error(
            'Test client cannot be used after api.cleanup(); call startTestApi() to start a new server.',
          )
        }
        if (appGeneration !== generation) {
          throw new Error(
            'Test app handle was created before api.restart(); call api.client() to create a fresh client for the restarted server (or api.createClient()).',
          )
        }
        return wrapClient(rawApp.createClient(options), appGeneration)
      },
      close: () => rawApp.close(),
    }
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
    request: async (method, path, options) => {
      assertServerOpen()
      return activeApp.request(method, path, options)
    },
    get: async (path, options) => {
      assertServerOpen()
      return activeApp.get(path, options)
    },
    post: async (path, body, options) => {
      assertServerOpen()
      return activeApp.post(path, body, options)
    },
    put: async (path, body, options) => {
      assertServerOpen()
      return activeApp.put(path, body, options)
    },
    patch: async (path, body, options) => {
      assertServerOpen()
      return activeApp.patch(path, body, options)
    },
    delete: async (path, options) => {
      assertServerOpen()
      return activeApp.delete(path, options)
    },
    getCookies: () => activeApp.getCookies(),
    clearCookies: () => activeApp.clearCookies(),
    createClient: createGenerationClient,
    client: createGenerationClient,
    async signupAuthenticatedUser(input, client) {
      assertServerOpen()
      const actorClient = client ?? createGenerationClient()
      const response = await actorClient.post<AuthResponse>('/api/users', input)
      const user = response.body?.user ?? response.body?.props
      const accessToken = response.body?.accessToken
      if (response.status !== 201) {
        throw new Error(
          `signupAuthenticatedUser: expected HTTP 201 for ${input.email}, got ${response.status}: ${response.text}`,
        )
      }
      if (!user || typeof user.id !== 'string' || !user.id) {
        throw new Error(
          `signupAuthenticatedUser: HTTP 201 response for ${input.email} omitted user.id`,
        )
      }
      if (typeof accessToken !== 'string' || !accessToken) {
        throw new Error(
          `signupAuthenticatedUser: HTTP 201 response for ${input.email} omitted accessToken`,
        )
      }
      return {
        response,
        client: actorClient,
        user,
        accessToken,
        authHeaders: { Authorization: `Bearer ${accessToken}` },
        cookies: actorClient.getCookies(),
      }
    },
    async signupUser(input, client = activeApp) {
      assertServerOpen()
      const response = await client.post<AuthResponse>('/api/users', input)
      return {
        response,
        user: response.body?.user ?? response.body?.props,
        accessToken: response.body?.accessToken,
      }
    },
    async assertLogoutRevokes(tokenOrOptions) {
      assertServerOpen()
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
      assertServerOpen()
      generation += 1
      await activeApp.close()
      await closeActiveDatabasePool()
      const nextServer = await create(0)
      await isolateMemoryRateLimitProvider()
      activeApp = await createTestApp(nextServer)
      return wrapApp(activeApp, generation)
    },
    async resetRateLimits() {
      assertServerOpen()
      await isolateMemoryRateLimitProvider(true)
    },
    async cleanup() {
      if (cleanupRun) return cleanupRun
      closed = true
      generation += 1
      cleanupRun = (async () => {
        try {
          await activeApp.close()
        } finally {
          try {
            await closeActiveDatabasePool()
          } finally {
            try {
              await isolateMemoryRateLimitProvider()
            } finally {
              restoreEnvAndTempDir()
              releaseOwnership()
            }
          }
        }
      })()
      if (ownerState.owner === ownerToken) {
        ownerState.cleanupPromise = cleanupRun
      }
      return cleanupRun
    },
  }

  return handle
}
