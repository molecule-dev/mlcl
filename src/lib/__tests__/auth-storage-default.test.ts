/**
 * What a scaffolded app's auth token storage must be.
 *
 * The browser factory defaults to the package's persistent browser adapter.
 * The generated bond passes authConfig directly so an explicit storage choice
 * survives composition. Cookie-backed flagship apps select memory storage.
 * These checks keep default persistence and explicit storage choices separate.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { buildCapabilityMap, CAPABILITY_MAP_PATH, renderCapabilityMap } from '../capability-map.js'
import type { InjectionPlan } from '../injector.js'
import { synthesizeAppProjectFiles } from '../injector.js'
import { getRawRegistry, loadRegistry } from '../registry.js'

const LIB = join(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = join(LIB, '..', '..')
const TEMPLATES = join(ROOT, 'templates')

/** Every scaffolded app-config file: the base template + each flagship's config.ts. */
function authConfigFiles(): string[] {
  const files: string[] = []
  const base = join(TEMPLATES, 'app', 'shared', 'config.ts.tpl')
  if (existsSync(base)) files.push(base)
  const appsDir = join(TEMPLATES, 'apps')
  if (existsSync(appsDir)) {
    for (const app of readdirSync(appsDir)) {
      const cfg = join(appsDir, app, 'app', 'src', 'config.ts')
      if (existsSync(cfg)) files.push(cfg)
    }
  }
  return files
}

/** The `authConfig` object literal of one config file, as written. */
function authConfigBlock(file: string): string {
  const text = readFileSync(file, 'utf8')
  const start = text.indexOf('export const authConfig')
  if (start < 0) return ''
  const end = text.indexOf('\n}', start)
  return end < 0 ? text.slice(start) : text.slice(start, end)
}

/**
 * A synchronous store, evaluated the way the browser offers one — the reload test
 * writes through it with one adapter and reads with a second (the read a reload makes).
 */
const memoryStorage = (): {
  raw: Map<string, string>
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
} => {
  const raw = new Map<string, string>()
  return {
    raw,
    getItem: (key) => raw.get(key) ?? null,
    setItem: (key, value) => {
      raw.set(key, value)
    },
    removeItem: (key) => {
      raw.delete(key)
    },
  }
}

const mockJWT = (expSecondsFromNow: number): string =>
  `header.${Buffer.from(
    JSON.stringify({ sub: 'u1', exp: Math.floor(Date.now() / 1000) + expSecondsFromNow }),
  ).toString('base64')}.signature`

describe('the scaffolded app keeps its session across a reload', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('passes config directly to the package factory in one import', () => {
    const plan: InjectionPlan = {
      molecule: '@molecule/app-auth',
      moleculePackage: {
        name: '@molecule/app-auth',
        version: '1.0.0',
        type: 'core',
        routes: [],
        tables: [],
        exports: [],
        path: '/tmp/test-app',
      },
      files: [],
      dependencies: [],
      migrations: [],
      bondSetup: null,
      conflicts: [],
    }
    const files = synthesizeAppProjectFiles(
      [plan],
      ['@molecule/app-auth'],
      '/tmp/test-app',
      loadRegistry(),
    )
    const bond = files.find((f) => f.targetPath.endsWith('bonds/auth-default.ts'))
    const content = bond?.content ?? ''

    // One statement, names sorted the way the scaffold's simple-import-sort sorts
    // them. A second `from '@molecule/app-auth'` import is what this replaced
    // (extraImports used to be emitted unconditionally), and the scaffold's own
    // lint rejects it.
    expect(content).toContain("import { createJWTAuthClient, setClient } from '@molecule/app-auth'")
    expect(content.match(/from '@molecule\/app-auth'/g)).toHaveLength(1)
    expect(content).toContain('createJWTAuthClient(authConfig)')
    expect(content).not.toMatch(/^\s+storage:/m)
  })

  it('keeps the generated auth bond header compact while preserving full session guidance in the capability map', () => {
    const plan: InjectionPlan = {
      molecule: '@molecule/app-auth',
      moleculePackage: {
        name: '@molecule/app-auth',
        version: '1.0.0',
        type: 'core',
        routes: [],
        tables: [],
        exports: [],
        path: '/tmp/test-app',
      },
      files: [],
      dependencies: [],
      migrations: [],
      bondSetup: null,
      conflicts: [],
    }
    const files = synthesizeAppProjectFiles(
      [plan],
      ['@molecule/app-auth', '@molecule/app-react'],
      '/tmp/test-app',
      loadRegistry(),
    )
    const content = files.find((f) => f.targetPath.endsWith('bonds/auth-default.ts'))?.content ?? ''

    // Bond file carries a compact header pointing at local config and the installed contract.
    expect(content).toContain('Declared capability: @molecule/app-auth')
    expect(content).toContain('Local config: authConfig (../config.js).')
    expect(content).toContain('UseAuthResult')
    expect(content).toContain(CAPABILITY_MAP_PATH)
    expect(content).toContain("read_package_doc({ name: '@molecule/app-auth' })")
    expect(content).not.toContain('Swap to a different')
    expect(Buffer.byteLength(content, 'utf8')).toBeLessThan(1_500)

    // Compact capability map indexes the package and lookup pointer; full behavioral rules stay in detail: 'full' / registry metadata.
    const authEntries = buildCapabilityMap(getRawRegistry(), [
      { name: '@molecule/app-auth', workspace: 'app' },
      { name: '@molecule/app-react', workspace: 'app' },
    ])
    const compactMap = renderCapabilityMap(authEntries)
    expect(compactMap).toContain("read_package_doc({ name: '@molecule/app-auth', symbols:")
    expect(compactMap).toContain('Binding: `@molecule/app-react`')
    const map = renderCapabilityMap(authEntries, { detail: 'full' })
    expect(map).toContain("the app's ONE session store")
    expect(map).toContain('`useAuth()` from `@molecule/app-react`')
    expect(map).toContain('`state.status`')
    expect(map).toContain('`validateSession()`')
    expect(map).toContain('`tokenKey`')
    expect(map).toContain('starts restoration even when the app entry omits `initialize()`')
    expect(map).toContain('A stored token and cached user restore synchronously')
    expect(map).toContain('A visitor without a session candidate is signed out immediately')
    expect(map).toContain('Token-only and cookie-only restores are asynchronous')
    expect(map).toContain('`AuthProvider` holds children only while the session is loading')
    expect(map).toContain('HTTP 401/403 clears it by default')
    expect(map).not.toContain('a 4xx clears it')
  })

  it('writes no browser-storage module of its own — the app imports the package export', () => {
    const plan: InjectionPlan = {
      molecule: '@molecule/app-auth',
      moleculePackage: {
        name: '@molecule/app-auth',
        version: '1.0.0',
        type: 'core',
        routes: [],
        tables: [],
        exports: [],
        path: '/tmp/test-app',
      },
      files: [],
      dependencies: [],
      migrations: [],
      bondSetup: null,
      conflicts: [],
    }
    const files = synthesizeAppProjectFiles(
      [plan],
      ['@molecule/app-auth'],
      '/tmp/test-app',
      loadRegistry(),
    )

    // The hand-rolled copy is gone: no generated file targets `browser-storage.ts`,
    // and nothing imports a relative module that does not exist.
    expect(files.map((f) => f.targetPath).filter((p) => p.endsWith('browser-storage.ts'))).toEqual(
      [],
    )
    expect(files.some((f) => (f.content ?? '').includes('../browser-storage.js'))).toBe(false)
    expect(existsSync(join(TEMPLATES, 'app', 'shared', 'browser-storage.ts.tpl'))).toBe(false)
  })

  it('keeps an extraImport from a DIFFERENT package as its own import', () => {
    // The merge above is scoped to the bond's own package. A synthetic core whose
    // extraImport points at another module must still emit that import, or the
    // optimisation would silently drop a real dependency.
    const plan: InjectionPlan = {
      molecule: '@molecule/app-auth',
      moleculePackage: {
        name: '@molecule/app-auth',
        version: '1.0.0',
        type: 'core',
        routes: [],
        tables: [],
        exports: [],
        path: '/tmp/test-app',
      },
      files: [],
      dependencies: [],
      migrations: [],
      bondSetup: null,
      conflicts: [],
    }
    const registry = loadRegistry().map((p) =>
      p.name === '@molecule/app-auth'
        ? {
            ...p,
            molecule: {
              ...p.molecule,
              defaultBondSetup: {
                factory: 'createJWTAuthClient',
                setter: 'setClient',
                configImport: 'authConfig',
                extraImports: [
                  { names: ['createBrowserStorageAdapter'], from: '@molecule/app-auth' },
                  { names: ['get', 'set'], from: '@molecule/app-storage' },
                ],
                configExtend: ['storage: createBrowserStorageAdapter()'],
              },
            },
          }
        : p,
    )
    const files = synthesizeAppProjectFiles(
      [plan],
      ['@molecule/app-auth'],
      '/tmp/test-app',
      registry as ReturnType<typeof loadRegistry>,
    )
    const content = files.find((f) => f.targetPath.endsWith('bonds/auth-default.ts'))?.content ?? ''

    expect(content).toContain(
      "import { createBrowserStorageAdapter, createJWTAuthClient, setClient } from '@molecule/app-auth'",
    )
    expect(content).toContain("import { get, set } from '@molecule/app-storage'")
  })

  it('keeps the signed-in session when the app is reloaded', async () => {
    const local = memoryStorage()
    vi.stubGlobal('localStorage', local)

    const { createBrowserStorageAdapter, createJWTAuthClient } = await import('@molecule/app-auth')
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({ accessToken: mockJWT(3600), user: { id: 'u1', email: 'a@b.c' } }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const firstPage = createJWTAuthClient({
      baseURL: '/api',
      storage: createBrowserStorageAdapter({ storage: local }),
    })
    await firstPage.login({ email: 'a@b.c', password: 'pw' })
    expect(firstPage.isAuthenticated()).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    // The reload: a new client over the same browser store, and no request — the
    // token the first page stored is what puts the user back.
    const reloaded = createJWTAuthClient({
      baseURL: '/api',
      storage: createBrowserStorageAdapter({ storage: local }),
    })
    await reloaded.initialize()

    expect(reloaded.isAuthenticated()).toBe(true)
    expect(reloaded.getUser()).toMatchObject({ email: 'a@b.c' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    firstPage.destroy()
    reloaded.destroy()
  })

  it('survives an unusable store instead of failing the login', async () => {
    vi.stubGlobal('localStorage', undefined)
    const { createBrowserStorageAdapter } = await import('@molecule/app-auth')
    const adapter = createBrowserStorageAdapter()

    expect(() => adapter.setItem('molecule:auth:accessToken', 'tok')).not.toThrow()
    expect(adapter.getItem('molecule:auth:accessToken')).toBe('tok')
  })
})

describe('scaffolded auth token storage (M1-1 / L1-1)', () => {
  it('no scaffolded authConfig names a Web Storage area of its own', () => {
    const offenders = authConfigFiles().filter((f) =>
      /storage\s*:\s*(globalThis\.|window\.)?(localStorage|sessionStorage)/.test(
        authConfigBlock(f),
      ),
    )
    expect(
      offenders,
      `these scaffold configs hardcode the token store (use createBrowserStorageAdapter from @molecule/app-auth instead):\n${offenders.join(
        '\n',
      )}`,
    ).toEqual([])
  })

  it('the flagship templates keep the token in memory explicitly, beside their httpOnly cookie session', () => {
    const appsDir = join(TEMPLATES, 'apps')
    const configs = readdirSync(appsDir)
      .map((app) => join(appsDir, app, 'app', 'src', 'config.ts'))
      .filter((cfg) => existsSync(cfg) && authConfigBlock(cfg).length > 0)
    const offenders = configs.filter(
      (cfg) => !/storage\s*:\s*'memory'\s+as\s+const/.test(authConfigBlock(cfg)),
    )
    expect(
      offenders,
      `these flagship configs do not pin auth token storage to 'memory'; their API sets an httpOnly session cookie, and omitting storage now takes the package's Web Storage default:\n${offenders.join(
        '\n',
      )}`,
    ).toEqual([])
  })

  it('the base template keeps the token in memory explicitly for the Molecule user resource', () => {
    // The base template's storage line is generated; this fixture is its byte-pinned output for
    // the registry user-resource contract (auth-contract.test.ts compares it to a real copy).
    const rendered = join(LIB, '__tests__', 'fixtures', 'default-auth-config.txt')
    expect(authConfigBlock(rendered)).toMatch(/storage\s*:\s*'memory'\s+as\s+const/)
  })

  it('actually checks a meaningful number of config files (guard against a broken glob)', () => {
    // If this drops to ~0 the tests above are vacuously passing — fail loudly instead.
    expect(authConfigFiles().length).toBeGreaterThan(50)
  })
})
