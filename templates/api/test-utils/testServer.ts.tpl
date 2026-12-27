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

/** Handle returned by {@link startTestApi} for real-HTTP + temp-SQLite API integration tests. */
export interface TestApiHandle extends TestHttpClient {
  /** Current running {@link TestApp} instance (reassigned on {@link restart}). */
  app: TestApp
  /** Temporary SQLite database path preserved across {@link restart} calls until {@link cleanup}. */
  readonly dbPath: string
  /** Create an isolated HTTP client (separate cookie jar) against the active server. */
  createClient: TestApp['createClient']
  /** Register a user via `POST /api/users` on the given client (defaults to the root client). */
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
  /** Close the HTTP server + DB pool and boot a fresh server against the same {@link dbPath}. */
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

/** Close the active database pool (resetting SQLite's lazy singleton when installed). */
async function closeActiveDatabasePool(): Promise<void> {
  const sqlitePkg = '@molecule/api-database-sqlite'
  try {
    const sqlite = (await import(sqlitePkg)) as { closeDefaultPool?: () => Promise<void> }
    if (typeof sqlite.closeDefaultPool === 'function') {
      await sqlite.closeDefaultPool()
      return
    }
  } catch (_error) {
    // Not a SQLite project — fall through to generic database pool cleanup.
  }
  const dbPkg = '@molecule/api-database'
  try {
    const db = (await import(dbPkg)) as {
      hasPool?: () => boolean
      getPool?: () => { end?: () => Promise<void> }
    }
    if (db.hasPool?.()) {
      await db.getPool?.().end?.()
    }
  } catch (_error) {
    // No database package installed.
  }
}

/**
 * Boot the real API server on an ephemeral loopback port against an isolated
 * temp SQLite database with ephemeral RSA JWT keys.
 *
 * Designed for per-test isolation (`beforeEach` / `afterEach`):
 * - `api.get` / `api.post` / `api.patch` / `api.delete` persist cookies automatically
 * - `api.createClient()` creates an independent user session for 403 ownership tests
 * - `api.restart()` closes server + DB pool and reboots against the same `dbPath`
 * - `api.cleanup()` tears down server, pool, env vars, and temp directory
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

  process.env.NODE_ENV = 'test'
  process.env.SQLITE_PATH = dbPath
  if (!process.env.JWT_PRIVATE_KEY || !process.env.JWT_PUBLIC_KEY) {
    const keys = getEphemeralJwtKeys()
    process.env.JWT_PRIVATE_KEY = keys.privateKey
    process.env.JWT_PUBLIC_KEY = keys.publicKey
  }

  await closeActiveDatabasePool()
  let activeApp = await createTestApp(await create(0))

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
        await closeActiveDatabasePool()
        for (const [key, value] of Object.entries(savedEnv)) {
          if (value === undefined) delete process.env[key]
          else process.env[key] = value
        }
        rmSync(tempDir, { recursive: true, force: true })
      }
    },
  }

  return handle
}
