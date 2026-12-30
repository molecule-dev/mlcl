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
  accessToken?: string
  client?: TestHttpClient
  logoutPath?: string
  protectedPath?: string
}

/**
 * Handle returned by {@link startTestApi} for real-HTTP API integration tests.
 * Requests return `TestResponse<T>` (`{ status, ok, body, headers, text, setCookies }`).
 * Call `api.createClient()` (`import type { TestHttpClient } from '@molecule/api-testing'`)
 * per distinct actor so cookie jar mutations never bleed across users; re-acquire after `restart()`.
 */
export interface TestApiHandle extends TestHttpClient {
  app: TestApp
  readonly dbPath: string
  createClient: TestApp['createClient']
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
  /** Prove server-side logout revocation (200 before -> 2xx logout -> 401 replay with `cookies: false`). */
  assertLogoutRevokes(tokenOrOptions?: string | AssertLogoutRevokesOptions): Promise<{
    before: TestResponse<unknown>
    logout: TestResponse<unknown>
    after: TestResponse<unknown>
  }>
  /** Reboot server + DB pool against the same {@link dbPath} with fresh in-memory rate-limit buckets (re-acquire clients afterward). */
  restart(): Promise<TestApp>
  /** Re-bond a fresh in-memory rate-limit provider so repeated auth/write tests do not bleed counters. */
  resetRateLimits(): Promise<void>
  /** Close server + DB pool, reset in-memory rate-limit buckets, restore env vars, and delete the temporary directory. */
  cleanup(): Promise<void>
}

let cachedTestKeys: { privateKey: string; publicKey: string } | null = null
let lastIsolatedRateLimitProvider: unknown = null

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

  let rateLimit: RateLimitModule | null = null
  let memory: MemoryRateLimitModule | null = null
  try {
    rateLimit = (await import(rateLimitPkg)) as RateLimitModule
    memory = (await import(memoryPkg)) as MemoryRateLimitModule
  } catch (error) {
    if (isModuleNotFound(error)) return
    throw error
  }
  if (
    typeof rateLimit?.setProvider !== 'function' ||
    typeof memory?.createProvider !== 'function'
  ) {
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
 * isolated in-memory rate-limit buckets, and a temp `SQLITE_PATH`. Use
 * `api.createClient()` per actor (isolated cookie jar) and call `api.cleanup()`
 * in `afterEach`.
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
    await isolateMemoryRateLimitProvider()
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
    await isolateMemoryRateLimitProvider().catch(() => undefined)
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
      const nextServer = await create(0)
      await isolateMemoryRateLimitProvider()
      activeApp = await createTestApp(nextServer)
      return activeApp
    },
    async resetRateLimits() {
      await isolateMemoryRateLimitProvider(true)
    },
    async cleanup() {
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
          }
        }
      }
    },
  }

  return handle
}
