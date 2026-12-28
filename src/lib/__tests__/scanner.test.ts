/**
 * Comprehensive test suite for the mlcl CLI scanner.
 *
 * Tests inferPackageType, scanPackage, and findMoleculePackages using
 * real packages from the monorepo as fixtures, plus temporary fixtures
 * for edge cases.
 *
 * @module
 */

import { existsSync, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Project } from 'ts-morph'
import { afterAll, describe, expect, it } from 'vitest'

import { resolvePackageDirectory } from '../scaffold.js'
import {
  findMoleculePackages,
  inferPackageType,
  registryPackageSrc,
  scanExports,
  scanForRoutes,
  scanForTables,
  scanPackage,
  tablesCreatedBySql,
  validatePackagePlacement,
} from '../scanner.js'

// ---------------------------------------------------------------------------
// Real package paths (used as fixtures)
// ---------------------------------------------------------------------------
const PACKAGES_ROOT = join(import.meta.dirname, '..', '..', '..', '..', 'molecule', 'packages')
const LOGGER_PATH = join(PACKAGES_ROOT, 'api', 'core', 'logger')
const GITHUB_OAUTH_PATH = join(PACKAGES_ROOT, 'api', 'bonds', 'oauth', 'github')
const USER_PATH = join(PACKAGES_ROOT, 'api', 'resources', 'user')
const DEVICE_PATH = join(PACKAGES_ROOT, 'api', 'resources', 'device')
const ACTIVITY_FEED_PATH = join(PACKAGES_ROOT, 'api', 'resources', 'activity-feed')
const PROJECT_PATH = join(PACKAGES_ROOT, 'api', 'resources', 'project')
const GRADE_PATH = join(PACKAGES_ROOT, 'api', 'resources', 'grade')
const CORS_PATH = join(PACKAGES_ROOT, 'api', 'middleware', 'cors')
const PASSWORD_PATH = join(PACKAGES_ROOT, 'api', 'core', 'password')
const BOND_PATH = join(PACKAGES_ROOT, 'api', 'infrastructure', 'bond')

it('preserves the full names of package-owned SQL tables', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'quoted-migration-'))
  try {
    const setup = join(directory, 'src', '__setup__')
    await mkdir(setup, { recursive: true })
    const sqlFile = join(setup, 'shares.sql')
    const sql = `-- CREATE TABLE distractor (id text);
CREATE TABLE IF NOT EXISTS "public"."resource-shares" (id text);
CREATE TABLE IF NOT EXISTS "resource-share-links" (id text);`
    await writeFile(sqlFile, sql)
    expect(tablesCreatedBySql(sql)).toEqual(['resource-shares', 'resource-share-links'])
    expect(await scanForTables(directory)).toEqual([
      { name: 'resource-shares', sqlFile },
      { name: 'resource-share-links', sqlFile },
    ])
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

// The real-molecule-package tests need the molecule SIBLING checkout, which a
// standalone mlcl clone (its own CI) does not have — same posture as the
// egress suite's guard: skipped there rather than failed; the workspace run
// covers them.
const hasMoleculeSibling = existsSync(PACKAGES_ROOT)
const itWithSibling = hasMoleculeSibling ? it : it.skip

// ---------------------------------------------------------------------------
// Temporary fixtures for edge cases
// ---------------------------------------------------------------------------
const tempDirs: string[] = []

async function createTempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), `scanner-test-${prefix}-`))
  tempDirs.push(dir)
  return dir
}

afterAll(async () => {
  for (const dir of tempDirs) {
    await rm(dir, { recursive: true, force: true })
  }
})

// ============================================================================
// inferPackageType
// ============================================================================
describe('inferPackageType', () => {
  it('returns "core" for paths containing /core/', () => {
    expect(inferPackageType('/packages/api/core/logger')).toBe('core')
  })

  it('returns "bond" for paths containing /bonds/', () => {
    expect(inferPackageType('/packages/api/bonds/oauth/github')).toBe('bond')
  })

  it('returns "resource" for paths containing /resources/', () => {
    expect(inferPackageType('/packages/api/resources/user')).toBe('resource')
  })

  it('returns "middleware" for paths containing /middleware/', () => {
    expect(inferPackageType('/packages/api/middleware/cors')).toBe('middleware')
  })

  it('returns "utility" for paths containing /utilities/', () => {
    expect(inferPackageType('/packages/api/utilities/validation')).toBe('utility')
  })

  it('returns "infrastructure" for paths containing /infrastructure/', () => {
    expect(inferPackageType('/packages/api/infrastructure/bond')).toBe('infrastructure')
  })

  it('returns "utility" as default for unknown paths', () => {
    expect(inferPackageType('/some/random/path/package')).toBe('utility')
  })
})

// ============================================================================
// scanPackage
// ============================================================================
describe('scanPackage', () => {
  // --------------------------------------------------------------------------
  // Core package (logger)
  // --------------------------------------------------------------------------
  describe('core package (logger)', () => {
    itWithSibling('scans name, version, and type correctly', async () => {
      const result = await scanPackage(LOGGER_PATH)
      expect(result.name).toBe('@molecule/api-logger')
      // Read the real manifest rather than hardcoding — this asserts the scanner
      // REPORTS the version, which a fleet bump must not invalidate.
      const manifest = JSON.parse(readFileSync(join(LOGGER_PATH, 'package.json'), 'utf-8'))
      expect(result.version).toBe(manifest.version)
      expect(result.type).toBe('core')
    })

    itWithSibling('has no routes (core packages do not produce routes)', async () => {
      const result = await scanPackage(LOGGER_PATH)
      expect(result.routes).toEqual([])
    })

    itWithSibling('has no tables', async () => {
      const result = await scanPackage(LOGGER_PATH)
      expect(result.tables).toEqual([])
    })

    itWithSibling('has a src path', async () => {
      const result = await scanPackage(LOGGER_PATH)
      expect(result.srcPath).toBe(join(LOGGER_PATH, 'src'))
    })

    itWithSibling('has molecule metadata from package.json', async () => {
      const result = await scanPackage(LOGGER_PATH)
      expect(result.molecule).toBeDefined()
      expect(result.molecule!.type).toBe('core')
      expect(result.molecule!.category).toBe('logger')
      expect(result.molecule!.label).toBe('Logger')
    })
  })

  // --------------------------------------------------------------------------
  // Bond package (oauth-github)
  // --------------------------------------------------------------------------
  describe('bond package (oauth-github)', () => {
    itWithSibling('scans name and type correctly', async () => {
      const result = await scanPackage(GITHUB_OAUTH_PATH)
      expect(result.name).toBe('@molecule/api-oauth-github')
      expect(result.type).toBe('bond')
    })

    itWithSibling('has README.md content', async () => {
      const result = await scanPackage(GITHUB_OAUTH_PATH)
      expect(result.moleculeMd).toBeDefined()
      expect(result.moleculeMd!.length).toBeGreaterThan(0)
    })

    itWithSibling('has molecule metadata from package.json', async () => {
      const result = await scanPackage(GITHUB_OAUTH_PATH)
      expect(result.molecule).toBeDefined()
      expect(result.molecule!.type).toBe('provider')
      expect(result.molecule!.category).toBe('auth')
      expect(result.molecule!.implements).toBe('@molecule/api-oauth')
      expect(result.molecule!.secrets).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'OAUTH_GITHUB_CLIENT_ID' }),
          expect.objectContaining({ name: 'OAUTH_GITHUB_CLIENT_SECRET' }),
        ]),
      )
    })

    itWithSibling('has no routes (bonds do not produce routes)', async () => {
      const result = await scanPackage(GITHUB_OAUTH_PATH)
      expect(result.routes).toEqual([])
    })
  })

  // --------------------------------------------------------------------------
  // Resource package (user)
  // --------------------------------------------------------------------------
  describe('resource package (user)', () => {
    itWithSibling('scans name and type correctly', async () => {
      const result = await scanPackage(USER_PATH)
      expect(result.name).toBe('@molecule/api-resource-user')
      expect(result.type).toBe('resource')
    })

    itWithSibling('has routes parsed from routes.ts', async () => {
      const result = await scanPackage(USER_PATH)
      expect(result.routes.length).toBeGreaterThan(0)
    })

    itWithSibling('has tables from SQL setup files', async () => {
      const result = await scanPackage(USER_PATH)
      expect(result.tables.length).toBeGreaterThanOrEqual(2)
      const tableNames = result.tables.map((t) => t.name)
      expect(tableNames).toContain('users')
      expect(tableNames).toContain('usersSecrets')
    })

    itWithSibling('has exports from index.ts', async () => {
      const result = await scanPackage(USER_PATH)
      expect(result.exports.length).toBeGreaterThan(0)
    })

    itWithSibling('has molecule metadata', async () => {
      const result = await scanPackage(USER_PATH)
      expect(result.molecule).toBeDefined()
      expect(result.molecule!.type).toBe('resource')
      expect(result.molecule!.category).toBe('auth')
    })

    itWithSibling('has README.md content', async () => {
      const result = await scanPackage(USER_PATH)
      expect(result.moleculeMd).toBeDefined()
    })
  })

  // --------------------------------------------------------------------------
  // Resource package (device)
  // --------------------------------------------------------------------------
  describe('resource package (device)', () => {
    itWithSibling('scans name and type correctly', async () => {
      const result = await scanPackage(DEVICE_PATH)
      expect(result.name).toBe('@molecule/api-resource-device')
      expect(result.type).toBe('resource')
    })

    itWithSibling('has routes parsed from routes.ts', async () => {
      const result = await scanPackage(DEVICE_PATH)
      expect(result.routes.length).toBeGreaterThan(0)
    })

    itWithSibling('has tables from SQL setup', async () => {
      const result = await scanPackage(DEVICE_PATH)
      const tableNames = result.tables.map((t) => t.name)
      expect(tableNames).toContain('devices')
    })
  })

  // --------------------------------------------------------------------------
  // Middleware package (cors)
  // --------------------------------------------------------------------------
  describe('middleware package (cors)', () => {
    itWithSibling('scans name and type correctly', async () => {
      const result = await scanPackage(CORS_PATH)
      expect(result.name).toBe('@molecule/api-middleware-cors')
      expect(result.type).toBe('middleware')
    })

    itWithSibling('has no routes', async () => {
      const result = await scanPackage(CORS_PATH)
      expect(result.routes).toEqual([])
    })

    itWithSibling('has molecule metadata', async () => {
      const result = await scanPackage(CORS_PATH)
      expect(result.molecule).toBeDefined()
      expect(result.molecule!.type).toBe('middleware')
      expect(result.molecule!.alwaysInclude).toBe(true)
    })
  })

  // --------------------------------------------------------------------------
  // molecule metadata edge cases
  // --------------------------------------------------------------------------
  describe('molecule metadata', () => {
    itWithSibling('reads molecule metadata from package.json when present', async () => {
      const result = await scanPackage(LOGGER_PATH)
      expect(result.molecule).toBeDefined()
      expect(result.molecule!.label).toBe('Logger')
    })

    it('returns undefined molecule when package.json has no molecule field', async () => {
      const dir = await createTempDir('no-molecule')
      await writeFile(
        join(dir, 'package.json'),
        JSON.stringify({
          name: '@molecule/test-no-molecule',
          version: '0.0.1',
        }),
      )
      const result = await scanPackage(dir)
      expect(result.molecule).toBeUndefined()
    })
  })
})

// ============================================================================
// findMoleculePackages
// ============================================================================
describe('findMoleculePackages', () => {
  itWithSibling('finds all packages under packages/api', async () => {
    const apiDir = join(PACKAGES_ROOT, 'api')
    const packages = await findMoleculePackages(apiDir)
    // There are many packages across core, bonds, infrastructure, resources, middleware, utilities
    expect(packages.length).toBeGreaterThanOrEqual(50)

    // Every result is a package directory that actually exists on disk — the
    // claim the loop makes. (`typeof pkg === 'string'` was all it asserted, and
    // the signature is `Promise<string[]>`, so it could not fail.)
    for (const pkg of packages) {
      expect(existsSync(pkg), `${pkg} must be a directory that was found`).toBe(true)
    }
  })

  itWithSibling('finds packages under packages/app', async () => {
    const appDir = join(PACKAGES_ROOT, 'app')
    const packages = await findMoleculePackages(appDir)
    expect(packages.length).toBeGreaterThanOrEqual(50)
  })

  it('returns empty array for directory with no @molecule packages', async () => {
    const dir = await createTempDir('empty')
    const packages = await findMoleculePackages(dir)
    expect(packages).toEqual([])
  })

  it('does not go deeper than 4 levels', async () => {
    const dir = await createTempDir('depth')
    // Create a package at depth 5 (should NOT be found)
    const deepDir = join(dir, 'a', 'b', 'c', 'd', 'e')
    await mkdir(deepDir, { recursive: true })
    await writeFile(
      join(deepDir, 'package.json'),
      JSON.stringify({ name: '@molecule/deep-package', version: '1.0.0' }),
    )

    // Create a package at depth 4 (should be found)
    const shallowDir = join(dir, 'a', 'b', 'c', 'd')
    await writeFile(
      join(shallowDir, 'package.json'),
      JSON.stringify({ name: '@molecule/shallow-package', version: '1.0.0' }),
    )

    const packages = await findMoleculePackages(dir)
    const names = await Promise.all(
      packages.map(async (p) => {
        const { default: fs } = await import('node:fs')
        return JSON.parse(fs.readFileSync(join(p, 'package.json'), 'utf-8')).name
      }),
    )

    expect(names).toContain('@molecule/shallow-package')
    expect(names).not.toContain('@molecule/deep-package')
  })
})

// ============================================================================
// Route scanning (via scanPackage)
// ============================================================================
describe('route scanning', () => {
  itWithSibling('user resource has routes parsed from routes.ts', async () => {
    const result = await scanPackage(USER_PATH)
    const paths = result.routes.map((r) => `${r.method.toUpperCase()} ${r.path}`)

    expect(paths).toContain('POST /users')
    expect(paths).toContain('POST /users/log-in')
    expect(paths).toContain('GET /users/:id')
    expect(paths).toContain('PATCH /users/:id')
    expect(paths).toContain('DELETE /users/:id')
  })

  itWithSibling('user resource has optional routes for OAuth', async () => {
    const result = await scanPackage(USER_PATH)
    const oauthRoute = result.routes.find((r) => r.path === '/users/log-in/oauth')
    expect(oauthRoute).toBeDefined()
    expect(oauthRoute!.optional).toBe('oauth')
  })

  itWithSibling('user resource has optional routes for payments', async () => {
    const result = await scanPackage(USER_PATH)
    const paymentRoute = result.routes.find((r) => r.path === '/users/:id/verify-payment/:provider')
    expect(paymentRoute).toBeDefined()
    expect(paymentRoute!.optional).toBe('payments')
  })

  itWithSibling('device resource has routes parsed from routes.ts', async () => {
    const result = await scanPackage(DEVICE_PATH)
    const paths = result.routes.map((r) => `${r.method.toUpperCase()} ${r.path}`)

    expect(paths).toContain('GET /devices')
    expect(paths).toContain('GET /devices/:id')
    expect(paths).toContain('PATCH /devices/:id')
    expect(paths).toContain('DELETE /devices/:id')
  })

  itWithSibling('core package returns empty routes array', async () => {
    const result = await scanPackage(LOGGER_PATH)
    expect(result.routes).toEqual([])
  })

  itWithSibling('route objects have method, path, handler, and middlewares fields', async () => {
    const result = await scanPackage(DEVICE_PATH)
    // Non-vacuousness: every expect below is inside the loop, so a scan that
    // regressed to `routes: []` skipped the body and passed having asserted
    // nothing — the fields the title names were never checked.
    expect(result.routes.length).toBeGreaterThan(0)
    for (const route of result.routes) {
      expect(route).toHaveProperty('method')
      expect(route).toHaveProperty('path')
      expect(route).toHaveProperty('handler')
      expect(route).toHaveProperty('middlewares')
      expect(typeof route.method).toBe('string')
      expect(typeof route.path).toBe('string')
      expect(typeof route.handler).toBe('string')
      expect(Array.isArray(route.middlewares)).toBe(true)
    }
  })

  itWithSibling('device routes include correct middlewares', async () => {
    const result = await scanPackage(DEVICE_PATH)
    const queryRoute = result.routes.find((r) => r.handler === 'query')
    expect(queryRoute).toBeDefined()
    expect(queryRoute!.middlewares).toContain('auth')

    const readRoute = result.routes.find((r) => r.handler === 'read')
    expect(readRoute).toBeDefined()
    expect(readRoute!.middlewares).toContain('authUser')
  })

  // The three tests below scan SOURCE via scanForRoutes(), not scanPackage():
  // scanPackage prefers the registry's pre-computed routes, and now that
  // `sync-registry --scan-routes` keeps every resource's entry populated, a
  // scanPackage-based assertion would pass on registry data without ever
  // exercising the handler-map filter it exists to test.
  itWithSibling(
    'drops the shared `authenticate` middleware (not a handler-map key) to prevent boot crash',
    async () => {
      // activity-feed routes declare middlewares: ['authenticate'], but `authenticate`
      // is the GLOBAL auth (applied app-wide via verifyMiddleware()), not in the
      // resource's requestHandlerMap. Emitting `Activity.authenticate` was `undefined`
      // → "argument handler must be a function" → the whole API failed to boot. It must
      // be filtered out; the route handlers (real map keys) must remain.
      const routes = await scanForRoutes(join(ACTIVITY_FEED_PATH, 'src'))
      expect(routes.length).toBeGreaterThan(0)
      for (const route of routes) {
        expect(route.middlewares).not.toContain('authenticate')
      }
      expect(routes.find((r) => r.handler === 'feed')).toBeDefined()
      expect(routes.find((r) => r.handler === 'logActivity')).toBeDefined()
    },
  )

  itWithSibling(
    'drops `authenticate` while keeping the resource-local `authUser` on the same package (project)',
    async () => {
      // project mixes both on one routes.ts: create/list mark `authenticate`
      // (global), read/update/del mark `authUser` (a real map key). The filter
      // must be per-name, not per-file.
      const routes = await scanForRoutes(join(PROJECT_PATH, 'src'))
      const create = routes.find((r) => r.method === 'post' && r.path === '/projects')
      const read = routes.find((r) => r.method === 'get' && r.path === '/projects/:id')
      expect(create).toBeDefined()
      expect(read).toBeDefined()
      expect(create!.middlewares).toEqual([])
      expect(read!.middlewares).toEqual(['authUser'])
    },
  )

  itWithSibling(
    'keeps resource-local authorizers that ARE handler-map keys (authSelf in User map)',
    async () => {
      const routes = await scanForRoutes(join(USER_PATH, 'src'))
      const readUser = routes.find((r) => r.path === '/users/:id' && r.method === 'get')
      expect(readUser).toBeDefined()
      expect(readUser!.middlewares).toContain('authSelf') // authSelf IS in User's map → kept
    },
  )

  itWithSibling(
    'filters by map membership, not by name: grade keys its own `authenticate` authorizer and keeps it',
    async () => {
      // grade's requestHandlerMap has `authenticate: authenticate()` — a
      // resource-local authorizer that happens to share the global marker's
      // name. It is a real key, so `Grade.authenticate` resolves and must stay.
      const routes = await scanForRoutes(join(GRADE_PATH, 'src'))
      const list = routes.find((r) => r.method === 'get' && r.path === '/grades')
      expect(list).toBeDefined()
      expect(list!.middlewares).toEqual(['authenticate'])
    },
  )

  itWithSibling('user routes include correct middlewares', async () => {
    const result = await scanPackage(USER_PATH)
    const readRoute = result.routes.find((r) => r.method === 'get' && r.path === '/users/:id')
    expect(readRoute).toBeDefined()
    expect(readRoute!.middlewares).toContain('authSelf')

    const createRoute = result.routes.find((r) => r.method === 'post' && r.path === '/users')
    expect(createRoute).toBeDefined()
    expect(createRoute!.middlewares).toEqual(['rateLimitAuth'])
  })
})

// ============================================================================
// Table scanning (via scanPackage)
// ============================================================================
describe('table scanning', () => {
  itWithSibling('user resource has users and usersSecrets tables', async () => {
    const result = await scanPackage(USER_PATH)
    const tableNames = result.tables.map((t) => t.name)
    expect(tableNames).toContain('users')
    expect(tableNames).toContain('usersSecrets')
  })

  itWithSibling('user resource tables reference their SQL files', async () => {
    const result = await scanPackage(USER_PATH)
    // Non-vacuousness: the only expect is inside the loop, so `tables: []`
    // passed this test without checking a single sqlFile.
    expect(result.tables.length).toBeGreaterThan(0)
    for (const table of result.tables) {
      expect(table.sqlFile).toMatch(/\.sql$/)
    }
  })

  itWithSibling('device resource has devices table', async () => {
    const result = await scanPackage(DEVICE_PATH)
    const tableNames = result.tables.map((t) => t.name)
    expect(tableNames).toContain('devices')
  })

  itWithSibling('core package returns empty tables array', async () => {
    const result = await scanPackage(LOGGER_PATH)
    expect(result.tables).toEqual([])
  })

  itWithSibling('middleware package returns empty tables array', async () => {
    const result = await scanPackage(CORS_PATH)
    expect(result.tables).toEqual([])
  })
})

// ============================================================================
// Export scanning (via scanPackage)
// ============================================================================
describe('export scanning', () => {
  itWithSibling('logger package exports known names', async () => {
    const result = await scanPackage(LOGGER_PATH)
    // logger.ts exports: logger, setLogger, hasLogger
    // types.ts exports: LogLevel (type), Logger (interface)
    // The scanner follows star re-exports and picks up const/function/class/interface/type
    expect(result.exports).toContain('logger')
    expect(result.exports).toContain('setLogger')
    expect(result.exports).toContain('hasLogger')
  })

  itWithSibling('bond infrastructure package exports known names', async () => {
    const result = await scanPackage(BOND_PATH)
    // bond.ts exports: bond, get, require, unbond, isBonded
    expect(result.exports).toContain('bond')
    expect(result.exports).toContain('get')
    expect(result.exports).toContain('require')
    expect(result.exports).toContain('unbond')
    expect(result.exports).toContain('isBonded')
  })

  itWithSibling('github oauth bond exports known names', async () => {
    const result = await scanPackage(GITHUB_OAUTH_PATH)
    // provider.ts exports: serverName, verify
    // Note: `export type { ... } from` re-exports in types.ts are not captured
    // by the scanner's regex (it only follows `export *` and looks for
    // const/function/class/interface/type declarations)
    expect(result.exports).toContain('serverName')
    expect(result.exports).toContain('verify')
  })

  itWithSibling('password core exports known names', async () => {
    const result = await scanPackage(PASSWORD_PATH)
    // provider.ts exports: setProvider, getProvider, hasProvider, hash, compare
    expect(result.exports).toContain('hash')
    expect(result.exports).toContain('compare')
    expect(result.exports).toContain('setProvider')
  })

  itWithSibling('cors middleware exports known names', async () => {
    const result = await scanPackage(CORS_PATH)
    // cors.ts exports: cors, createCorsMiddleware
    expect(result.exports).toContain('cors')
    expect(result.exports).toContain('createCorsMiddleware')
  })

  itWithSibling('exports are deduplicated', async () => {
    const result = await scanPackage(LOGGER_PATH)
    const uniqueExports = [...new Set(result.exports)]
    expect(result.exports.length).toBe(uniqueExports.length)
  })

  it('resolves `export * from` to .tsx component modules, not just .ts', async () => {
    // app/features/* re-export their public API from .tsx files
    // (`export * from './Widget.js'` → Widget.tsx). Resolving only .ts used to leave
    // those exports unscanned and emit a bare '*' instead.
    const dir = await createTempDir('tsx-reexport')
    await writeFile(
      join(dir, 'index.ts'),
      `export * from './Widget.js'\nexport * from './helpers.js'\n`,
    )
    await writeFile(
      join(dir, 'Widget.tsx'),
      `export function Widget(): null { return null }\nexport interface WidgetProps { x: number }\n`,
    )
    await writeFile(join(dir, 'helpers.ts'), `export const helper = 1\n`)

    const exports = await scanExports(dir)
    expect(exports).toContain('Widget') // from the .tsx
    expect(exports).toContain('WidgetProps') // from the .tsx
    expect(exports).toContain('helper') // from the .ts (unchanged)
    expect(exports).not.toContain('*') // everything resolved — no placeholder
  })

  it('resolves `export * from` to JavaScript modules a package writes as .mjs', async () => {
    // A lint-config package keeps its rules and factory as JavaScript beside a typed index.
    const dir = await createTempDir('mjs-reexport')
    await writeFile(
      join(dir, 'index.ts'),
      `export * from './config.mjs'\nexport * from './types.js'\n`,
    )
    await writeFile(
      join(dir, 'config.mjs'),
      `export async function lintConfig() { return [] }\nexport const plugin = { rules: {} }\nexport default plugin\n`,
    )
    await writeFile(join(dir, 'types.ts'), `export interface LintOptions { strict: boolean }\n`)

    expect((await scanExports(dir)).sort()).toEqual(['LintOptions', 'lintConfig', 'plugin'])
  })

  it('resolves nested barrels, cycles, type aliases and namespaces using public export semantics', async () => {
    const dir = await createTempDir('nested-exports')
    await mkdir(join(dir, 'hooks'))
    await writeFile(join(dir, 'index.ts'), `export * from './hooks/index.js'`)
    await writeFile(
      join(dir, 'hooks/index.ts'),
      `export * from './values.js'
export type { Shape as PublicShape } from './values.js'
export * as helpers from './values.js'
export * from '../index.js'`,
    )
    await writeFile(
      join(dir, 'hooks/values.ts'),
      `// export const phantomComment = 1
const text = 'export function phantomString() {}'
export const { value: renamed } = { value: 1 }, second = 2
export let mutable = 3
export async function useValue() { return text }
export interface Shape { value: number }
export namespace PublicNamespace { export const privateMember = 1 }
export default function hiddenDefault() {}`,
    )
    expect((await scanExports(dir)).sort()).toEqual(
      [
        'PublicNamespace',
        'PublicShape',
        'Shape',
        'helpers',
        'mutable',
        'renamed',
        'second',
        'useValue',
      ].sort(),
    )
  })

  it('resolves extensionless directory barrels and type-only stars through TSX', async () => {
    const dir = await createTempDir('directory-exports')
    await mkdir(join(dir, 'views'))
    await writeFile(join(dir, 'index.ts'), `export * from './views'`)
    await writeFile(join(dir, 'views/index.ts'), `export type * from './Widget.js'`)
    await writeFile(join(dir, 'views/Widget.tsx'), `export interface WidgetProps { title: string }`)
    expect(await scanExports(dir)).toEqual(['WidgetProps'])
  })

  it('excludes ambient members, comments and export-shaped strings from the module surface', async () => {
    const dir = await createTempDir('public-scope-exports')
    await writeFile(
      join(dir, 'index.ts'),
      `/** export const commentOnly = 1 */
const note = 'export function stringOnly() {}'
declare global { namespace NodeJS { export interface ProcessEnv { NAME: string } } }
export const actual = note
export namespace helpers { export const nestedOnly = 1 }`,
    )
    expect((await scanExports(dir)).sort()).toEqual(['actual', 'helpers'])
  })

  it('marks nested unresolved and external stars unknown without reading dependency exports', async () => {
    const dir = await createTempDir('unknown-nested-exports')
    await mkdir(join(dir, 'nested'))
    await mkdir(join(dir, 'node_modules/external'), { recursive: true })
    await writeFile(join(dir, 'node_modules/external/index.d.ts'), `export const dependencyOnly: 1`)
    await writeFile(join(dir, 'index.ts'), `export * from './nested/index.js'`)
    await writeFile(
      join(dir, 'nested/index.ts'),
      `export const known = 1
export * from './missing.js'
export * from 'external'
export * as namespaceOnly from 'external'
export type { ExternalType as KnownAlias } from 'external'`,
    )
    expect((await scanExports(dir)).sort()).toEqual(['*', 'KnownAlias', 'known', 'namespaceOnly'])
  })

  it('does not follow a star outside the scanned source directory', async () => {
    const dir = await createTempDir('outside-exports')
    await mkdir(join(dir, 'src'))
    await writeFile(join(dir, 'outside.ts'), `export const outside = 1`)
    await writeFile(
      join(dir, 'src/index.ts'),
      `export const inside = 1; export * from '../outside.js'`,
    )
    expect((await scanExports(join(dir, 'src'))).sort()).toEqual(['*', 'inside'])
  })

  it('does not read a symlinked dependency outside the source boundary', async () => {
    const dir = await createTempDir('symlink-exports')
    await mkdir(join(dir, 'src'))
    await writeFile(join(dir, 'outside.ts'), `export const outside = 1`)
    await symlink(join(dir, 'outside.ts'), join(dir, 'src/linked.ts'))
    await writeFile(join(dir, 'src/index.ts'), `export * from './linked.js'`)
    expect(await scanExports(join(dir, 'src'))).toEqual(['*'])
  })

  it('does not parse an entry larger than the source byte budget', async () => {
    const dir = await createTempDir('oversized-exports')
    await writeFile(
      join(dir, 'index.ts'),
      `export const before = 1; /*${' '.repeat(8 * 1024 * 1024)}*/`,
    )
    expect(await scanExports(dir)).toEqual(['*'])
  })

  it('marks a bounded source graph incomplete instead of silently dropping remaining exports', async () => {
    const dir = await createTempDir('bounded-exports')
    await writeFile(
      join(dir, 'index.ts'),
      Array.from({ length: 260 }, (_, i) => `export * from './part${i}.js'`).join('\n'),
    )
    await Promise.all(
      Array.from({ length: 260 }, (_, i) =>
        writeFile(join(dir, `part${i}.ts`), `export const part${i} = ${i}`),
      ),
    )
    const names = await scanExports(dir)
    expect(names).toContain('*')
    expect(names).toContain('part0')
    expect(names).not.toContain('part259')
  })

  it('reads a star over another molecule package through packageSrc instead of marking it unknown', async () => {
    // A framework package re-exports its framework-neutral half
    // (`export * from '@molecule/app-ide-panel-logic'`); its names are the package's public API.
    const dir = await createTempDir('package-star')
    await mkdir(join(dir, 'neutral/src'), { recursive: true })
    await mkdir(join(dir, 'react/src'), { recursive: true })
    await writeFile(
      join(dir, 'neutral/src/index.ts'),
      `export const COMMANDS = []
export interface CommandDef { id: string }
export default 1
`,
    )
    await writeFile(
      join(dir, 'react/src/index.ts'),
      `export * from '@molecule/app-neutral'
export const Panel = 1
`,
    )
    const packageSrc = registryPackageSrc({ '@molecule/app-neutral': { path: 'neutral' } }, dir)
    expect((await scanExports(join(dir, 'react/src'), packageSrc)).sort()).toEqual([
      'COMMANDS',
      'CommandDef',
      'Panel',
    ])
  })

  it('keeps a package star unknown without a resolver, for an unregistered name, or when that source is absent', async () => {
    const dir = await createTempDir('package-star-unknown')
    await mkdir(join(dir, 'react/src'), { recursive: true })
    await writeFile(
      join(dir, 'react/src/index.ts'),
      `export * from '@molecule/app-neutral'
export * from '@molecule/app-other'
export * from 'external'
export const Panel = 1
`,
    )
    const src = join(dir, 'react/src')
    // app-neutral is registered but its directory does not exist (an mlcl-only checkout).
    const packageSrc = registryPackageSrc({ '@molecule/app-neutral': { path: 'neutral' } }, dir)
    expect((await scanExports(src)).sort()).toEqual(['*', 'Panel'])
    expect((await scanExports(src, packageSrc)).sort()).toEqual(['*', 'Panel'])
  })

  it('ends a re-export cycle between two packages with the names of both', async () => {
    const dir = await createTempDir('package-star-cycle')
    await mkdir(join(dir, 'a/src'), { recursive: true })
    await mkdir(join(dir, 'b/src'), { recursive: true })
    await writeFile(
      join(dir, 'a/src/index.ts'),
      `export * from '@molecule/app-b'
export const fromA = 1
`,
    )
    await writeFile(
      join(dir, 'b/src/index.ts'),
      `export * from '@molecule/app-a'
export const fromB = 1
`,
    )
    const packageSrc = registryPackageSrc(
      { '@molecule/app-a': { path: 'a' }, '@molecule/app-b': { path: 'b' } },
      dir,
    )
    expect((await scanExports(join(dir, 'a/src'), packageSrc)).sort()).toEqual(['fromA', 'fromB'])
  })

  for (const framework of ['react', 'vue']) {
    itWithSibling(
      `matches the compiler's complete public exports for the real ${framework} framework`,
      async () => {
        const dir = join(PACKAGES_ROOT, 'app/frameworks', framework, 'src')
        const project = new Project({
          skipAddingFilesFromTsConfig: true,
          compilerOptions: { noLib: true, types: [] },
        })
        project.addSourceFilesAtPaths(join(dir, '**/*.{ts,tsx}'))
        const expected = [
          ...project.getSourceFileOrThrow(join(dir, 'index.ts')).getExportedDeclarations().keys(),
        ]
        const scanned = await scanExports(dir)
        expect(scanned.sort()).toEqual(expected.filter((name) => name !== 'default').sort())
        expect(scanned).toContain('useAuth')
        expect(scanned).toContain('useHttp')
        expect(scanned).not.toContain('*')
      },
    )
  }
})

// ============================================================================
// Edge cases with temporary fixtures
// ============================================================================
describe('edge cases', () => {
  it('handles package with no src directory', async () => {
    const dir = await createTempDir('no-src')
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify({
        name: '@molecule/test-no-src',
        version: '0.0.1',
      }),
    )
    const result = await scanPackage(dir)
    expect(result.srcPath).toBeUndefined()
    expect(result.exports).toEqual([])
    expect(result.routes).toEqual([])
    expect(result.tables).toEqual([])
  })

  it('handles package with empty src directory', async () => {
    const dir = await createTempDir('empty-src')
    await mkdir(join(dir, 'src'))
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify({
        name: '@molecule/test-empty-src',
        version: '0.0.1',
      }),
    )
    const result = await scanPackage(dir)
    expect(result.srcPath).toBe(join(dir, 'src'))
    expect(result.exports).toEqual([])
    expect(result.routes).toEqual([])
  })

  it('throws when package.json is missing', async () => {
    const dir = await createTempDir('no-pkg-json')
    await expect(scanPackage(dir)).rejects.toThrow()
  })

  it('handles invalid molecule metadata gracefully', async () => {
    const dir = await createTempDir('invalid-molecule')
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify({
        name: '@molecule/test-invalid-molecule',
        version: '0.0.1',
        molecule: { invalid: 'data' },
      }),
    )
    const result = await scanPackage(dir)
    // Invalid metadata should result in undefined molecule (safeParse fails)
    expect(result.molecule).toBeUndefined()
  })

  it('findMoleculePackages ignores non-@molecule packages', async () => {
    const dir = await createTempDir('non-molecule')
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify({
        name: 'some-random-package',
        version: '1.0.0',
      }),
    )
    const packages = await findMoleculePackages(dir)
    expect(packages).toEqual([])
  })

  it('findMoleculePackages handles unreadable directories gracefully', async () => {
    // Pass a path that does not exist
    const packages = await findMoleculePackages('/nonexistent/path/that/does/not/exist')
    expect(packages).toEqual([])
  })
})

// ---------------------------------------------------------------------------
// validatePackagePlacement
// ---------------------------------------------------------------------------
describe('validatePackagePlacement', () => {
  it('returns null for correctly placed core package', () => {
    const result = validatePackagePlacement({
      name: '@molecule/api-database',
      version: '1.0.0',
      dependencies: {},
      peerDependencies: {},
      type: 'core',
      routes: [],
      tables: [],
      exports: [],
      path: '/repo/packages/api/core/database',
      molecule: { type: 'core', category: 'database', label: 'Database', secrets: [] },
    })
    expect(result).toBeNull()
  })

  it('returns null for correctly placed bond package', () => {
    const result = validatePackagePlacement({
      name: '@molecule/api-database-postgresql',
      version: '1.0.0',
      dependencies: {},
      peerDependencies: {},
      type: 'bond',
      routes: [],
      tables: [],
      exports: [],
      path: '/repo/packages/api/bonds/database/postgresql',
      molecule: { type: 'provider', category: 'database', label: 'PostgreSQL', secrets: [] },
    })
    expect(result).toBeNull()
  })

  it('returns warning for misplaced package (provider in frameworks/)', () => {
    const result = validatePackagePlacement({
      name: '@molecule/app-ui-react',
      version: '1.0.0',
      dependencies: {},
      peerDependencies: {},
      type: 'framework',
      routes: [],
      tables: [],
      exports: [],
      path: '/repo/packages/app/frameworks/react-ui',
      molecule: { type: 'provider', category: 'ui', label: 'React UI', secrets: [] },
    })
    expect(result).not.toBeNull()
    expect(result).toContain('molecule.type="provider"')
  })

  it('returns null for correctly placed framework package', () => {
    const result = validatePackagePlacement({
      name: '@molecule/app-ui-react',
      version: '1.0.0',
      dependencies: {},
      peerDependencies: {},
      type: 'framework',
      routes: [],
      tables: [],
      exports: [],
      path: '/repo/packages/app/frameworks/react-ui',
      molecule: { type: 'framework', category: 'ui', label: 'React UI', secrets: [] },
    })
    expect(result).toBeNull()
  })

  it('returns null for correctly placed native package', () => {
    const result = validatePackagePlacement({
      name: '@molecule/app-geolocation',
      version: '1.0.0',
      dependencies: {},
      peerDependencies: {},
      type: 'native',
      routes: [],
      tables: [],
      exports: [],
      path: '/repo/packages/app/native/geolocation',
      molecule: { type: 'native', category: 'geolocation', label: 'Geolocation', secrets: [] },
    })
    expect(result).toBeNull()
  })

  it('returns null when no molecule metadata present', () => {
    const result = validatePackagePlacement({
      name: '@molecule/api-test',
      version: '1.0.0',
      dependencies: {},
      peerDependencies: {},
      type: 'utility',
      routes: [],
      tables: [],
      exports: [],
      path: '/repo/packages/api/utilities/test',
    })
    expect(result).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// resolvePackageDirectory
// ---------------------------------------------------------------------------
describe('resolvePackageDirectory', () => {
  const ROOT = '/repo'

  it('resolves core package to correct directory', () => {
    expect(
      resolvePackageDirectory(ROOT, {
        name: 'api-database',
        type: 'core',
        stack: 'api',
        category: 'database',
      }),
    ).toBe('/repo/packages/api/core/database')
  })

  it('resolves provider/bond package to correct directory', () => {
    expect(
      resolvePackageDirectory(ROOT, {
        name: 'api-database-postgresql',
        type: 'provider',
        stack: 'api',
        category: 'database',
      }),
    ).toBe('/repo/packages/api/bonds/database/postgresql')
  })

  it('resolves resource package to correct directory', () => {
    expect(
      resolvePackageDirectory(ROOT, {
        name: 'api-resource-user',
        type: 'resource',
        stack: 'api',
        category: 'auth',
      }),
    ).toBe('/repo/packages/api/resources/user')
  })

  it('resolves middleware package to correct directory', () => {
    expect(
      resolvePackageDirectory(ROOT, {
        name: 'api-middleware-cors',
        type: 'middleware',
        stack: 'api',
        category: 'cors',
      }),
    ).toBe('/repo/packages/api/middleware/cors')
  })

  it('resolves utility package to correct directory', () => {
    expect(
      resolvePackageDirectory(ROOT, {
        name: 'api-utilities-jwt',
        type: 'utility',
        stack: 'api',
        category: 'jwt',
      }),
    ).toBe('/repo/packages/api/utilities/jwt')
  })

  it('resolves infrastructure package to correct directory', () => {
    expect(
      resolvePackageDirectory(ROOT, {
        name: 'api-bond',
        type: 'infrastructure',
        stack: 'api',
        category: 'bond',
      }),
    ).toBe('/repo/packages/api/infrastructure/bond')
  })

  it('resolves framework package to correct directory', () => {
    expect(
      resolvePackageDirectory(ROOT, {
        name: 'app-react',
        type: 'framework',
        stack: 'app',
        category: 'react',
      }),
    ).toBe('/repo/packages/app/frameworks/react')
  })

  it('resolves feature package to correct directory', () => {
    expect(
      resolvePackageDirectory(ROOT, {
        name: 'app-charts',
        type: 'feature',
        stack: 'app',
        category: 'charts',
      }),
    ).toBe('/repo/packages/app/features/charts')
  })

  it('resolves native package to correct directory', () => {
    expect(
      resolvePackageDirectory(ROOT, {
        name: 'app-geolocation',
        type: 'native',
        stack: 'app',
        category: 'geolocation',
      }),
    ).toBe('/repo/packages/app/native/geolocation')
  })

  it('throws on unknown type', () => {
    expect(() =>
      resolvePackageDirectory(ROOT, {
        name: 'test',
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        type: 'unknown' as any,
        stack: 'api',
        category: 'test',
      }),
    ).toThrow('Unknown package type')
  })

  it('drops an expressRouter whose package subpath (e.g. /express) is not exported by the installed package', async () => {
    const tmp = await mkdtemp(join(tmpdir(), 'mlcl-scanner-subpath-'))
    try {
      const legacyDir = join(tmp, 'pinned-old')
      await mkdir(join(legacyDir, 'dist'), { recursive: true })
      await writeFile(
        join(legacyDir, 'package.json'),
        JSON.stringify({
          name: '@molecule/api-resource-custom-pinned',
          version: '1.0.0',
          type: 'module',
          exports: {
            '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          },
          molecule: {
            type: 'resource',
            category: 'custom-pinned',
            label: 'Custom Pinned',
            expressRouter:
              "import { createCustomRouter } from '@molecule/api-resource-custom-pinned/express'\nexport default createCustomRouter()\n",
          },
        }),
      )
      await writeFile(join(legacyDir, 'dist', 'index.js'), 'export const routes = []\n')

      const scannedLegacy = await scanPackage(legacyDir)
      expect(scannedLegacy.molecule?.expressRouter).toBeUndefined()

      // When the installed package DOES export `./express`, its expressRouter is preserved.
      const modernDir = join(tmp, 'modern')
      await mkdir(join(modernDir, 'dist'), { recursive: true })
      await writeFile(
        join(modernDir, 'package.json'),
        JSON.stringify({
          name: '@molecule/api-resource-custom-modern',
          version: '1.1.0',
          type: 'module',
          exports: {
            '.': { types: './dist/index.d.ts', import: './dist/index.js' },
            './express': { types: './dist/router.d.ts', import: './dist/router.js' },
          },
          molecule: {
            type: 'resource',
            category: 'custom-modern',
            label: 'Custom Modern',
            expressRouter:
              "import { createCustomRouter } from '@molecule/api-resource-custom-modern/express'\nexport default createCustomRouter()\n",
          },
        }),
      )
      await writeFile(join(modernDir, 'dist', 'index.js'), 'export const routes = []\n')

      const scannedModern = await scanPackage(modernDir)
      expect(scannedModern.molecule?.expressRouter).toContain(
        '@molecule/api-resource-custom-modern/express',
      )

      // Without an `exports` map, `dist/express.js` alone is NOT resolvable under NodeNext
      // as `<pkg>/express` and MUST be rejected.
      const distOnlyDir = join(tmp, 'no-exports-dist-only')
      await mkdir(join(distOnlyDir, 'dist'), { recursive: true })
      await writeFile(
        join(distOnlyDir, 'package.json'),
        JSON.stringify({
          name: '@molecule/api-resource-custom-dist-only',
          version: '1.0.0',
          type: 'module',
          main: 'dist/index.js',
          molecule: {
            type: 'resource',
            category: 'custom-dist-only',
            label: 'Custom Dist Only',
            expressRouter:
              "import { createCustomRouter } from '@molecule/api-resource-custom-dist-only/express'\nexport default createCustomRouter()\n",
          },
        }),
      )
      await writeFile(join(distOnlyDir, 'dist', 'index.js'), 'export const routes = []\n')
      await writeFile(
        join(distOnlyDir, 'dist', 'express.js'),
        'export const createCustomRouter = () => ({})\n',
      )
      // Even root `express.js` and `express/index.js` without `"exports"` are NOT resolvable
      // for extensionless `<pkg>/express` under NodeNext ESM.
      await writeFile(
        join(distOnlyDir, 'express.js'),
        'export const createCustomRouter = () => ({})\n',
      )
      await mkdir(join(distOnlyDir, 'express'), { recursive: true })
      await writeFile(
        join(distOnlyDir, 'express', 'index.js'),
        'export const createCustomRouter = () => ({})\n',
      )

      const scannedDistOnly = await scanPackage(distOnlyDir)
      expect(scannedDistOnly.molecule?.expressRouter).toBeUndefined()

      // Require-only `"./express"` and wildcard `null`-excluded `"./express"` MUST also be rejected.
      const requireOnlyDir = join(tmp, 'require-only-exports')
      await mkdir(join(requireOnlyDir, 'dist'), { recursive: true })
      await writeFile(
        join(requireOnlyDir, 'package.json'),
        JSON.stringify({
          name: '@molecule/api-resource-custom-req-only',
          version: '1.0.0',
          type: 'module',
          exports: {
            '.': { import: './dist/index.js' },
            './express': { require: './dist/router.cjs' },
          },
          molecule: {
            type: 'resource',
            category: 'custom-req-only',
            label: 'Custom Req Only',
            expressRouter:
              "import { createCustomRouter } from '@molecule/api-resource-custom-req-only/express'\nexport default createCustomRouter()\n",
          },
        }),
      )
      await writeFile(join(requireOnlyDir, 'dist', 'index.js'), 'export const routes = []\n')
      expect((await scanPackage(requireOnlyDir)).molecule?.expressRouter).toBeUndefined()

      await writeFile(
        join(requireOnlyDir, 'package.json'),
        JSON.stringify({
          name: '@molecule/api-resource-custom-req-only',
          version: '1.0.0',
          type: 'module',
          exports: {
            '.': { import: './dist/index.js' },
            './*': './dist/*.js',
            './ex*': null,
          },
          molecule: {
            type: 'resource',
            category: 'custom-req-only',
            label: 'Custom Req Only',
            expressRouter:
              "import { createCustomRouter } from '@molecule/api-resource-custom-req-only/express'\nexport default createCustomRouter()\n",
          },
        }),
      )
      expect((await scanPackage(requireOnlyDir)).molecule?.expressRouter).toBeUndefined()
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  })
})
