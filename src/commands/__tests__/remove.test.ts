/**
 * Tests for `mlcl remove`: multi-package removal across full-stack roots (`api/` + `app/`),
 * companion locale pruning, AST cleanup of `src/bonds/index.ts` & `src/bonds/locales.ts`,
 * deletion of obsolete generated bond files, app translation catalog refresh, safety blockers,
 * `--force`, and `--dry-run`.
 *
 * @module
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CAPABILITY_MAP_PATH } from '../../lib/capability-map.js'
import { synthesizeProjectFiles } from '../../lib/injector.js'
import { getRawRegistry, loadRegistry } from '../../lib/registry.js'
import {
  detectUntouchedResourceFacade,
  extractCssPackageReferences,
  findUnusedMoleculePackages,
  planPackageRemoval,
  pruneApiLocalesFile,
  pruneApiRouter,
  pruneBondsIndex,
} from '../../lib/remove-package.js'
import { writeResourceClientLint } from '../../lib/resource-client-lint.js'
import {
  buildResourceContractExports,
  derivePackageContractTypes,
  pruneResourceContracts,
  renderBaseResourceContracts,
} from '../../lib/resource-contracts.js'
import { createFullStackProject, ensureAgentsMd } from '../../lib/scaffold.js'
import Remove from '../remove.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

describe('pruneBondsIndex & pruneApiLocalesFile', () => {
  it('prunes imports, re-exports, and setup calls across multiple setup functions', () => {
    const source = `import { setupDatabasePostgresql } from './database-postgresql.js'
import { setupPaymentsStripe } from './payments-stripe.js'
export { themeProvider } from './app-theme-css-variables.js'
export { authClient } from './auth-default.js'

export function setupDatabase(): void {
  setupDatabasePostgresql()
}

export async function setupBonds(): Promise<void> {
  await setupDatabasePostgresql()
  await setupPaymentsStripe()
}
`
    const next = pruneBondsIndex(
      source,
      new Set(['payments-stripe', 'app-theme-css-variables']),
      new Set(['@molecule/api-payments-stripe', '@molecule/app-theme-css-variables']),
    )
    expect(next).not.toContain('payments-stripe')
    expect(next).not.toContain('setupPaymentsStripe')
    expect(next).not.toContain('app-theme-css-variables')
    expect(next).not.toContain('themeProvider')
    expect(next).toContain("import { setupDatabasePostgresql } from './database-postgresql.js'")
    expect(next).toContain("export { authClient } from './auth-default.js'")
    expect(next).toContain('setupDatabasePostgresql()')
  })

  it('prunes removed locale imports and localeModules entries from api/src/bonds/locales.ts', () => {
    const source = `import { registerLocaleModule } from '@molecule/api-i18n'
import * as databaseLocales from '@molecule/api-locales-database'
import * as paymentsStripeLocales from '@molecule/api-locales-payments-stripe'

const localeModules = [
  databaseLocales,
  paymentsStripeLocales,
]

export function setupLocales(): void {
  for (const locales of localeModules) registerLocaleModule(locales)
}
`
    const next = pruneApiLocalesFile(source, new Set(['@molecule/api-locales-payments-stripe']))
    expect(next).not.toContain('paymentsStripeLocales')
    expect(next).not.toContain('@molecule/api-locales-payments-stripe')
    expect(next).toContain("import * as databaseLocales from '@molecule/api-locales-database'")
    expect(next).toContain('databaseLocales,')
  })

  it('empties localeModules cleanly when the last locale bond is removed', () => {
    const source = `import { registerLocaleModule } from '@molecule/api-i18n'
import * as paymentsStripeLocales from '@molecule/api-locales-payments-stripe'

const localeModules = [
  paymentsStripeLocales,
]

export function setupLocales(): void {
  for (const locales of localeModules) registerLocaleModule(locales)
}
`
    const next = pruneApiLocalesFile(source, new Set(['@molecule/api-locales-payments-stripe']))
    expect(next).toContain('const localeModules = []')
    expect(next).not.toContain('paymentsStripeLocales')
  })

  it('detects untouched generated resource facades and rejects customized ones', () => {
    const removed = new Set(['@molecule/api-resource-tag'])
    const facadePath = '/proj/api/src/App/Resource/Tag/index.ts'
    expect(
      detectUntouchedResourceFacade(
        '/proj/api',
        facadePath,
        "export { requestHandlerMap } from '@molecule/api-resource-tag'\n",
        removed,
      ),
    ).toEqual({ packageName: '@molecule/api-resource-tag', resourceName: 'Tag' })

    expect(
      detectUntouchedResourceFacade(
        '/proj/api',
        facadePath,
        [
          "import { createRequestHandler } from '@molecule/api-resource'",
          "import { createRequestHandlerMap } from '@molecule/api-resource-tag'",
          'export const requestHandlerMap = createRequestHandlerMap(createRequestHandler)',
        ].join('\n'),
        removed,
      ),
    ).toEqual({ packageName: '@molecule/api-resource-tag', resourceName: 'Tag' })

    expect(
      detectUntouchedResourceFacade(
        '/proj/api',
        facadePath,
        [
          "import { createTagHandlerMap } from '@molecule/api-resource-tag'",
          'export const requestHandlerMap = createTagHandlerMap({',
          '  // mapRequest: (req) => req,',
          '})',
        ].join('\n'),
        removed,
      ),
    ).toEqual({ packageName: '@molecule/api-resource-tag', resourceName: 'Tag' })

    // Customized options object must NOT be treated as untouched.
    expect(
      detectUntouchedResourceFacade(
        '/proj/api',
        facadePath,
        [
          "import { createTagHandlerMap } from '@molecule/api-resource-tag'",
          'export const requestHandlerMap = createTagHandlerMap({',
          '  mapResponse: (response) => response,',
          '})',
        ].join('\n'),
        removed,
      ),
    ).toBeNull()

    // Non-facade path must NOT match.
    expect(
      detectUntouchedResourceFacade(
        '/proj/api',
        '/proj/api/src/handlers/tags.ts',
        "export { requestHandlerMap } from '@molecule/api-resource-tag'\n",
        removed,
      ),
    ).toBeNull()

    // Extra export, aliased export, wrapper logic, or extra statements must NOT match.
    expect(
      detectUntouchedResourceFacade(
        '/proj/api',
        facadePath,
        [
          "export { requestHandlerMap } from '@molecule/api-resource-tag'",
          'export const customHelper = () => true',
        ].join('\n'),
        removed,
      ),
    ).toBeNull()
    expect(
      detectUntouchedResourceFacade(
        '/proj/api',
        facadePath,
        "export { requestHandlerMap, customExport } from '@molecule/api-resource-tag'\n",
        removed,
      ),
    ).toBeNull()
    expect(
      detectUntouchedResourceFacade(
        '/proj/api',
        facadePath,
        "export { requestHandlerMap as tagHandlers } from '@molecule/api-resource-tag'\n",
        removed,
      ),
    ).toBeNull()
    expect(
      detectUntouchedResourceFacade(
        '/proj/api',
        facadePath,
        "import { requestHandlerMap } from '@molecule/api-resource-tag'\n",
        removed,
      ),
    ).toBeNull()
  })

  it('refuses to delete router.use authorization middleware when retained routes exist or options are customized', () => {
    const protectedWithOptions = `import { Router } from 'express'
import { authorization } from './Resource/User/index.js'
import { secret } from '../handlers/secret.js'

export const router = Router()

router.use(authorization.verifyMiddleware({ role: 'admin' }))
router.get('/private', secret)
`
    const blockedCustom = pruneApiRouter(
      protectedWithOptions,
      new Set(['User']),
      new Set(['@molecule/api-resource-user']),
    )
    expect(blockedCustom.remainingRefs).toBe(true)
    expect(blockedCustom.content).toBe(protectedWithOptions)

    const protectedZeroArg = `import { Router } from 'express'
import { authorization as userAuthorization, requestHandlerMap as User } from './Resource/User/index.js'
import { secret } from '../handlers/secret.js'

export const router = Router()

router.use(userAuthorization.verifyMiddleware())
router.get('/users', User.list)
router.get('/private', secret)
`
    const blockedZeroArg = pruneApiRouter(
      protectedZeroArg,
      new Set(['User']),
      new Set(['@molecule/api-resource-user']),
    )
    expect(blockedZeroArg.remainingRefs).toBe(true)
    expect(blockedZeroArg.content).toBe(protectedZeroArg)

    // Custom options alone (even with no other routes) must still block removal.
    const customOptionsOnly = `import { Router } from 'express'
import { authorization } from './Resource/User/index.js'

export const router = Router()

router.use(authorization.verifyMiddleware({ role: 'admin' }))
`
    const blockedOptionsOnly = pruneApiRouter(
      customOptionsOnly,
      new Set(['User']),
      new Set(['@molecule/api-resource-user']),
    )
    expect(blockedOptionsOnly.remainingRefs).toBe(true)
    expect(blockedOptionsOnly.content).toBe(customOptionsOnly)

    // Zero-arg generated auth gate with zero retained routes/middleware may prune cleanly.
    const soleResourceRouter = `import { Router } from 'express'
import { authorization as userAuthorization } from './Resource/User/index.js'
import { requestHandlerMap as User } from './Resource/User/index.js'

export const router = Router()

router.use(userAuthorization.verifyMiddleware())
router.get(\`/users\`, User.list)
`
    const prunedSole = pruneApiRouter(
      soleResourceRouter,
      new Set(['User']),
      new Set(['@molecule/api-resource-user']),
    )
    expect(prunedSole.remainingRefs).toBe(false)
    expect(prunedSole.content).not.toContain('verifyMiddleware')
    expect(prunedSole.content).not.toContain('User.list')
  })

  it('prunes generated resource imports, route mounts, and header comments from router.ts while preserving user routes', () => {
    const routerSrc = `// Generated by mlcl create from the packages you selected: the mounts below are the scaffold's route set.
//
// Mounted here — server.ts mounts this router at /api:
//   @molecule/api-resource-article (Article): GET /articles
//   @molecule/api-resource-tag (Tag): GET/POST /tags, DELETE /tags/:id
//
// To ADD a route, put it in api/src/handlers/index.ts.
import { Router } from 'express'
import { requestHandlerMap as Article } from './Resource/Article/index.js'
import { requestHandlerMap as Tag } from './Resource/Tag/index.js'
import handlers from '../handlers/index.js'

export const router = Router()

router.use(handlers)

router.get(\`/articles\`, Article.list)

router.get(\`/tags\`, Tag.list)

router.post(\`/tags\`, Tag.auth, Tag.create)

router.delete(\`/tags/:id\`, Tag.auth, Tag.del)

router.get('/custom-health', (_req, res) => res.json({ ok: true }))
`
    const pruned = pruneApiRouter(
      routerSrc,
      new Set(['Tag']),
      new Set(['@molecule/api-resource-tag']),
    )
    expect(pruned.remainingRefs).toBe(false)
    expect(pruned.content).not.toContain('./Resource/Tag/index.js')
    expect(pruned.content).not.toContain('Tag.list')
    expect(pruned.content).not.toContain('Tag.create')
    expect(pruned.content).not.toContain('@molecule/api-resource-tag')
    expect(pruned.content).toContain('@molecule/api-resource-article')
    expect(pruned.content).toContain('router.get(`/articles`, Article.list)')
    expect(pruned.content).toContain('router.use(handlers)')
    expect(pruned.content).toContain("router.get('/custom-health'")

    // Custom user statement referencing Tag leaves router untouched and signals remainingRefs.
    const customizedRouter = `import { Router } from 'express'
import { requestHandlerMap as Tag } from './Resource/Tag/index.js'
import { customGuard } from '../handlers/guard.js'

export const router = Router()
router.post('/custom-tags', customGuard, Tag.create)
`
    const guarded = pruneApiRouter(
      customizedRouter,
      new Set(['Tag']),
      new Set(['@molecule/api-resource-tag']),
    )
    expect(guarded.remainingRefs).toBe(true)
    expect(guarded.content).toBe(customizedRouter)
  })
})

describe('mlcl remove command', () => {
  let dir: string
  let prevCwd: string
  let origRunNpmInstall: typeof Remove.runNpmInstall

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'mlcl-remove-'))
    prevCwd = process.cwd()
    process.chdir(dir)
    origRunNpmInstall = Remove.runNpmInstall
    Remove.runNpmInstall = vi.fn().mockResolvedValue(undefined)

    // Root npm workspaces project with api/ + app/
    mkdirSync(join(dir, 'api', 'src', 'bonds'), { recursive: true })
    mkdirSync(join(dir, 'app', 'src', 'bonds'), { recursive: true })
    writeFileSync(
      join(dir, 'package.json'),
      `${JSON.stringify({ name: 'demo', private: true, workspaces: ['api', 'app'] }, null, 2)}\n`,
    )
    writeFileSync(
      join(dir, 'api', 'package.json'),
      `${JSON.stringify(
        {
          name: 'demo-api',
          molecule: { projectType: 'api' },
          dependencies: {
            '@molecule/api-bond': '1.0.0',
            '@molecule/api-database': '1.0.0',
            '@molecule/api-database-postgresql': '1.0.0',
            '@molecule/api-i18n': '1.0.0',
            '@molecule/api-locales-database': '1.0.0',
            '@molecule/api-payments-stripe': '1.0.0',
            '@molecule/api-locales-payments-stripe': '1.0.0',
          },
        },
        null,
        2,
      )}\n`,
    )
    writeFileSync(
      join(dir, 'api', 'src', 'bonds', 'database-postgresql.ts'),
      `import { setPool } from '@molecule/api-database'
import { pool } from '@molecule/api-database-postgresql'
export function setupDatabasePostgresql(): void {
  setPool(pool)
}
`,
    )
    writeFileSync(
      join(dir, 'api', 'src', 'bonds', 'payments-stripe.ts'),
      `import { bond } from '@molecule/api-bond'
import { paymentProvider } from '@molecule/api-payments-stripe'
export function setupPaymentsStripe(): void {
  bond('payments', 'stripe', paymentProvider)
}
`,
    )
    writeFileSync(
      join(dir, 'api', 'src', 'bonds', 'locales.ts'),
      `import { registerLocaleModule } from '@molecule/api-i18n'
import * as databaseLocales from '@molecule/api-locales-database'
import * as paymentsStripeLocales from '@molecule/api-locales-payments-stripe'

const localeModules = [
  databaseLocales,
  paymentsStripeLocales,
]

export function setupLocales(): void {
  for (const locales of localeModules) registerLocaleModule(locales)
}
`,
    )
    writeFileSync(
      join(dir, 'api', 'src', 'bonds', 'index.ts'),
      `import { setupDatabasePostgresql } from './database-postgresql.js'
import { setupLocales } from './locales.js'
import { setupPaymentsStripe } from './payments-stripe.js'

export async function setupBonds(): Promise<void> {
  await setupLocales()
  await setupDatabasePostgresql()
  await setupPaymentsStripe()
}
`,
    )

    writeFileSync(
      join(dir, 'app', 'package.json'),
      `${JSON.stringify(
        {
          name: 'demo-app',
          molecule: { projectType: 'app', framework: 'react', locales: ['en'] },
          dependencies: {
            '@molecule/app-auth': '1.0.0',
            '@molecule/app-locales-auth': '1.0.0',
            '@molecule/app-file-upload': '1.0.0',
            '@molecule/app-file-upload-filepond': '1.0.0',
            '@molecule/app-locales-file-upload': '1.0.0',
            '@molecule/app-virtual-scroll': '1.0.0',
            '@molecule/app-virtual-scroll-tanstack': '1.0.0',
          },
        },
        null,
        2,
      )}\n`,
    )
    writeFileSync(
      join(dir, 'app', 'src', 'bonds', 'auth-default.ts'),
      `import { setClient } from '@molecule/app-auth'
export function setupAuthDefault(): void {
  setClient({} as never)
}
`,
    )
    writeFileSync(
      join(dir, 'app', 'src', 'bonds', 'app-file-upload-filepond.ts'),
      `import { setProvider } from '@molecule/app-file-upload'
import { provider } from '@molecule/app-file-upload-filepond'
export function setupAppFileUploadFilepond(): void {
  setProvider(provider)
}
`,
    )
    writeFileSync(
      join(dir, 'app', 'src', 'bonds', 'app-virtual-scroll-tanstack.ts'),
      `import { setProvider } from '@molecule/app-virtual-scroll'
import { provider } from '@molecule/app-virtual-scroll-tanstack'
export function setupAppVirtualScrollTanstack(): void {
  setProvider(provider)
}
`,
    )
    writeFileSync(
      join(dir, 'app', 'src', 'bonds', 'index.ts'),
      `import { setupAppFileUploadFilepond } from './app-file-upload-filepond.js'
import { setupAppVirtualScrollTanstack } from './app-virtual-scroll-tanstack.js'
import { setupAuthDefault } from './auth-default.js'

export function setupProviders(): void {
  setupAuthDefault()
  setupAppFileUploadFilepond()
  setupAppVirtualScrollTanstack()
}
`,
    )
  })

  afterEach(async () => {
    Remove.runNpmInstall = origRunNpmInstall
    process.chdir(prevCwd)
    vi.restoreAllMocks()
    await rm(dir, { recursive: true, force: true })
  })

  it('removes packages across api/ and app/, auto-prunes companion locales, cleans bonds, and runs npm install once at root', async () => {
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Remove(
      [
        '@molecule/api-payments-stripe',
        '@molecule/app-file-upload',
        '@molecule/app-file-upload-filepond',
        '@molecule/app-virtual-scroll',
        '@molecule/app-virtual-scroll-tanstack',
        '--no-format',
      ],
      config,
    )
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()

    // API manifest & wiring
    const apiManifest = JSON.parse(readFileSync(join(dir, 'api', 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>
    }
    expect(apiManifest.dependencies['@molecule/api-payments-stripe']).toBeUndefined()
    expect(apiManifest.dependencies['@molecule/api-locales-payments-stripe']).toBeUndefined()
    expect(apiManifest.dependencies['@molecule/api-database-postgresql']).toBe('1.0.0')
    expect(apiManifest.dependencies['@molecule/api-locales-database']).toBe('1.0.0')
    expect(existsSync(join(dir, 'api', 'src', 'bonds', 'payments-stripe.ts'))).toBe(false)
    expect(existsSync(join(dir, 'api', 'src', 'bonds', 'database-postgresql.ts'))).toBe(true)

    const apiIndex = readFileSync(join(dir, 'api', 'src', 'bonds', 'index.ts'), 'utf8')
    expect(apiIndex).not.toContain('payments-stripe')
    expect(apiIndex).not.toContain('setupPaymentsStripe')
    expect(apiIndex).toContain('setupDatabasePostgresql()')

    const apiLocales = readFileSync(join(dir, 'api', 'src', 'bonds', 'locales.ts'), 'utf8')
    expect(apiLocales).not.toContain('paymentsStripeLocales')
    expect(apiLocales).toContain('databaseLocales')

    // App manifest & wiring
    const appManifest = JSON.parse(readFileSync(join(dir, 'app', 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>
    }
    expect(appManifest.dependencies['@molecule/app-file-upload']).toBeUndefined()
    expect(appManifest.dependencies['@molecule/app-file-upload-filepond']).toBeUndefined()
    expect(appManifest.dependencies['@molecule/app-locales-file-upload']).toBeUndefined()
    expect(appManifest.dependencies['@molecule/app-virtual-scroll']).toBeUndefined()
    expect(appManifest.dependencies['@molecule/app-virtual-scroll-tanstack']).toBeUndefined()
    expect(appManifest.dependencies['@molecule/app-auth']).toBe('1.0.0')
    expect(appManifest.dependencies['@molecule/app-locales-auth']).toBe('1.0.0')

    expect(existsSync(join(dir, 'app', 'src', 'bonds', 'app-file-upload-filepond.ts'))).toBe(false)
    expect(existsSync(join(dir, 'app', 'src', 'bonds', 'app-virtual-scroll-tanstack.ts'))).toBe(
      false,
    )
    expect(existsSync(join(dir, 'app', 'src', 'bonds', 'auth-default.ts'))).toBe(true)

    const appIndex = readFileSync(join(dir, 'app', 'src', 'bonds', 'index.ts'), 'utf8')
    expect(appIndex).not.toContain('setupAppFileUploadFilepond')
    expect(appIndex).not.toContain('setupAppVirtualScrollTanstack')
    expect(appIndex).toContain('setupAuthDefault()')

    expect(Remove.runNpmInstall).toHaveBeenCalledTimes(1)
    expect(Remove.runNpmInstall).toHaveBeenCalledWith(dir)
  })

  it('refreshes app/src/locales/packages.en.ts and catalogs.d.ts when removing a package with a companion locale', async () => {
    mkdirSync(join(dir, 'app', 'src', 'locales', 'en'), { recursive: true })
    writeFileSync(
      join(dir, 'app', 'src', 'locales', 'en', 'ui.ts'),
      `export const ui = { 'app.title': 'Demo' } as const\n`,
    )
    writeFileSync(
      join(dir, 'app', 'src', 'locales', 'packages.en.ts'),
      `import { en as authLocales } from '@molecule/app-locales-auth/en.js'
import { en as fileUploadLocales } from '@molecule/app-locales-file-upload/en.js'
export const strings: Record<string, string> = { ...authLocales, ...fileUploadLocales }
`,
    )
    // Stub minimal node_modules locale packages matching real @molecule/app-locales-* exports.
    for (const [pkg, key] of [
      ['@molecule/app-locales-auth', 'auth.login'],
      ['@molecule/app-locales-file-upload', 'upload.drop'],
    ]) {
      const pkgDir = join(dir, 'node_modules', ...pkg.split('/'))
      mkdirSync(join(pkgDir, 'dist', 'locales'), { recursive: true })
      writeFileSync(
        join(pkgDir, 'package.json'),
        `${JSON.stringify({
          name: pkg,
          version: '1.0.0',
          type: 'module',
          exports: {
            './loader.js': { import: './dist/loader.js' },
            './*.js': { import: './dist/locales/*.js' },
          },
        })}\n`,
      )
      writeFileSync(
        join(pkgDir, 'dist', 'loader.js'),
        `export const localeCodes = ['en'];\nexport async function loadLocaleModule(code) { return code === 'en' ? { ${JSON.stringify(key)}: 'Hello' } : undefined; }\n`,
      )
      writeFileSync(
        join(pkgDir, 'dist', 'locales', 'en.js'),
        `export const en = { ${JSON.stringify(key)}: 'Hello' };\n`,
      )
    }

    const config = await Config.load(MLCL_ROOT)
    const cmd = new Remove(
      [
        '@molecule/app-file-upload',
        '@molecule/app-file-upload-filepond',
        '--no-install',
        '--no-format',
      ],
      config,
    )
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()

    const refreshed = readFileSync(join(dir, 'app', 'src', 'locales', 'packages.en.ts'), 'utf8')
    expect(refreshed).toContain('@molecule/app-locales-auth/en.js')
    expect(refreshed).not.toContain('@molecule/app-locales-file-upload')

    const catalogs = readFileSync(join(dir, 'app', 'src', 'locales', 'catalogs.d.ts'), 'utf8')
    const bondKeys = readFileSync(
      join(dir, 'app', 'src', 'locales', 'bond-keys.generated.d.ts'),
      'utf8',
    )
    expect(catalogs).toContain("import type { SharedBondKeys } from './bond-keys.generated.js'")
    expect(bondKeys).toContain("'auth.login'")
    expect(bondKeys).not.toContain('upload.drop')
  })

  it('falls back to AST-pruning app/src/locales/packages.en.ts when node_modules is absent', async () => {
    mkdirSync(join(dir, 'app', 'src', 'locales'), { recursive: true })
    writeFileSync(
      join(dir, 'app', 'src', 'locales', 'packages.en.ts'),
      `import { en as authLocales } from '@molecule/app-locales-auth/en.js'
import { en as fileUploadLocales } from '@molecule/app-locales-file-upload/en.js'

export const strings: Record<string, string> = {
  ...authLocales,
  ...fileUploadLocales,
}
`,
    )

    const config = await Config.load(MLCL_ROOT)
    const cmd = new Remove(
      [
        '@molecule/app-file-upload',
        '@molecule/app-file-upload-filepond',
        '--no-install',
        '--no-format',
      ],
      config,
    )
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()

    const pruned = readFileSync(join(dir, 'app', 'src', 'locales', 'packages.en.ts'), 'utf8')
    expect(pruned).toContain('@molecule/app-locales-auth/en.js')
    expect(pruned).toContain('...authLocales')
    expect(pruned).not.toContain('@molecule/app-locales-file-upload')
    expect(pruned).not.toContain('...fileUploadLocales')
  })

  it('refuses to remove a package still required as a peer or imported in app source unless --force is set', async () => {
    // 1. Peer blocker: removing @molecule/app-file-upload while its provider stays installed
    const config = await Config.load(MLCL_ROOT)
    const peerBlocked = new Remove(['@molecule/app-file-upload', '--no-install'], config)
    const peerLogs: string[] = []
    vi.spyOn(peerBlocked, 'log').mockImplementation((msg) => {
      if (typeof msg === 'string') peerLogs.push(msg)
    })
    await expect(peerBlocked.run()).rejects.toThrow()
    expect(peerLogs.join('\n')).toContain('required as a peer')
    expect(peerLogs.join('\n')).toContain('@molecule/app-file-upload-filepond')

    // 2. Source import blocker: non-generated file imports @molecule/app-virtual-scroll
    writeFileSync(
      join(dir, 'app', 'src', 'List.tsx'),
      `import { createVirtualizer } from '@molecule/app-virtual-scroll'\nexport const x = createVirtualizer\n`,
    )
    const srcBlocked = new Remove(
      ['@molecule/app-virtual-scroll', '@molecule/app-virtual-scroll-tanstack', '--no-install'],
      config,
    )
    const srcLogs: string[] = []
    vi.spyOn(srcBlocked, 'log').mockImplementation((msg) => {
      if (typeof msg === 'string') srcLogs.push(msg)
    })
    await expect(srcBlocked.run()).rejects.toThrow()
    expect(srcLogs.join('\n')).toContain('still imported in src/List.tsx')

    // Manifest untouched after both rejections
    const manifestAfterReject = JSON.parse(
      readFileSync(join(dir, 'app', 'package.json'), 'utf8'),
    ) as { dependencies: Record<string, string> }
    expect(manifestAfterReject.dependencies['@molecule/app-virtual-scroll']).toBe('1.0.0')

    // 3. --force overrides blockers cleanly
    const forced = new Remove(
      [
        '@molecule/app-virtual-scroll',
        '@molecule/app-virtual-scroll-tanstack',
        '--force',
        '--no-install',
        '--no-format',
      ],
      config,
    )
    vi.spyOn(forced, 'log').mockImplementation(() => undefined)
    await forced.run()
    const manifestAfterForce = JSON.parse(
      readFileSync(join(dir, 'app', 'package.json'), 'utf8'),
    ) as { dependencies: Record<string, string> }
    expect(manifestAfterForce.dependencies['@molecule/app-virtual-scroll']).toBeUndefined()
    expect(manifestAfterForce.dependencies['@molecule/app-virtual-scroll-tanstack']).toBeUndefined()
  })

  it('previews removals with --dry-run --json without modifying any files or running npm install', async () => {
    const appPkgBefore = readFileSync(join(dir, 'app', 'package.json'), 'utf8')
    const appIndexBefore = readFileSync(join(dir, 'app', 'src', 'bonds', 'index.ts'), 'utf8')

    const config = await Config.load(MLCL_ROOT)
    const cmd = new Remove(
      ['@molecule/app-file-upload', '@molecule/app-file-upload-filepond', '--dry-run', '--json'],
      config,
    )
    const out: string[] = []
    vi.spyOn(cmd, 'log').mockImplementation((msg) => {
      if (typeof msg === 'string') out.push(msg)
    })
    await cmd.run()

    const payload = JSON.parse(out.join('\n')) as {
      ok: boolean
      dryRun: boolean
      plans: Array<{
        workspace: string
        requested: string[]
        companionLocales: string[]
        deletedBondFiles: string[]
        updatedWiringFiles: string[]
      }>
    }
    expect(payload.ok).toBe(true)
    expect(payload.dryRun).toBe(true)
    expect(payload.plans).toHaveLength(1)
    expect(payload.plans[0].workspace).toBe('app')
    expect(payload.plans[0].requested).toEqual([
      '@molecule/app-file-upload',
      '@molecule/app-file-upload-filepond',
    ])
    expect(payload.plans[0].companionLocales).toEqual(['@molecule/app-locales-file-upload'])
    expect(payload.plans[0].deletedBondFiles).toEqual(['app/src/bonds/app-file-upload-filepond.ts'])
    expect(payload.plans[0].updatedWiringFiles).toEqual(['app/src/bonds/index.ts'])

    // Nothing touched on disk
    expect(readFileSync(join(dir, 'app', 'package.json'), 'utf8')).toBe(appPkgBefore)
    expect(readFileSync(join(dir, 'app', 'src', 'bonds', 'index.ts'), 'utf8')).toBe(appIndexBefore)
    expect(existsSync(join(dir, 'app', 'src', 'bonds', 'app-file-upload-filepond.ts'))).toBe(true)
    expect(Remove.runNpmInstall).not.toHaveBeenCalled()
  })

  it('exits cleanly without running npm install when package is not declared', async () => {
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Remove(['@molecule/app-badge'], config)
    const out: string[] = []
    vi.spyOn(cmd, 'log').mockImplementation((msg) => {
      if (typeof msg === 'string') out.push(msg)
    })
    await cmd.run()
    expect(out.join('\n')).toContain('Nothing to remove')
    expect(Remove.runNpmInstall).not.toHaveBeenCalled()
  })

  it('prunes unused @molecule/* packages across full-stack workspaces with --unused', async () => {
    // Add an unused API package and an unused app package that are never imported anywhere.
    const apiPkgPath = join(dir, 'api', 'package.json')
    const apiPkg = JSON.parse(readFileSync(apiPkgPath, 'utf8')) as {
      dependencies: Record<string, string>
    }
    apiPkg.dependencies['@molecule/api-rate-limit-memory'] = '1.0.0'
    writeFileSync(apiPkgPath, `${JSON.stringify(apiPkg, null, 2)}\n`)

    const appPkgPath = join(dir, 'app', 'package.json')
    const appPkg = JSON.parse(readFileSync(appPkgPath, 'utf8')) as {
      dependencies: Record<string, string>
    }
    appPkg.dependencies['@molecule/app-relative-time-react'] = '1.0.0'
    writeFileSync(appPkgPath, `${JSON.stringify(appPkg, null, 2)}\n`)

    const config = await Config.load(MLCL_ROOT)
    const dryCmd = new Remove(['--unused', '--dry-run', '--json'], config)
    const dryOut: string[] = []
    vi.spyOn(dryCmd, 'log').mockImplementation((msg) => {
      if (typeof msg === 'string') dryOut.push(msg)
    })
    await dryCmd.run()
    const dryPayload = JSON.parse(dryOut.join('\n')) as {
      ok: boolean
      dryRun: boolean
      plans: Array<{ workspace: string; requested: string[] }>
    }
    expect(dryPayload.ok).toBe(true)
    expect(dryPayload.dryRun).toBe(true)
    expect(dryPayload.plans.find((p) => p.workspace === 'api')?.requested).toContain(
      '@molecule/api-rate-limit-memory',
    )
    expect(dryPayload.plans.find((p) => p.workspace === 'app')?.requested).toContain(
      '@molecule/app-relative-time-react',
    )
    expect(Remove.runNpmInstall).not.toHaveBeenCalled()

    // Now apply `--unused` for real and verify only unused packages are removed while wired ones stay.
    const cmd = new Remove(['--unused'], config)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()

    const apiAfter = JSON.parse(readFileSync(apiPkgPath, 'utf8')) as {
      dependencies: Record<string, string>
    }
    const appAfter = JSON.parse(readFileSync(appPkgPath, 'utf8')) as {
      dependencies: Record<string, string>
    }
    expect(apiAfter.dependencies['@molecule/api-rate-limit-memory']).toBeUndefined()
    expect(apiAfter.dependencies['@molecule/api-database']).toBe('1.0.0')
    expect(apiAfter.dependencies['@molecule/api-database-postgresql']).toBe('1.0.0')
    expect(appAfter.dependencies['@molecule/app-relative-time-react']).toBeUndefined()
    expect(appAfter.dependencies['@molecule/app-file-upload-filepond']).toBe('1.0.0')
    expect(Remove.runNpmInstall).toHaveBeenCalledTimes(1)

    // Re-running `--unused` when nothing is unused exits cleanly without npm install.
    ;(Remove.runNpmInstall as ReturnType<typeof vi.fn>).mockClear()
    const cleanCmd = new Remove(['--unused'], config)
    const cleanOut: string[] = []
    vi.spyOn(cleanCmd, 'log').mockImplementation((msg) => {
      if (typeof msg === 'string') cleanOut.push(msg)
    })
    await cleanCmd.run()
    expect(cleanOut.join('\n')).toContain('No unused @molecule/* packages found.')
    expect(Remove.runNpmInstall).not.toHaveBeenCalled()
  })

  it('ignores comments mentioning a package (e.g. capability recipes) and routes app-only site roots without -p app', async () => {
    const siteDir = await mkdtemp(join(tmpdir(), 'mlcl-remove-site-'))
    try {
      mkdirSync(join(siteDir, 'app', 'src'), { recursive: true })
      writeFileSync(
        join(siteDir, 'package.json'),
        `${JSON.stringify({ name: 'site-www', private: true, workspaces: ['app'] }, null, 2)}\n`,
      )
      writeFileSync(
        join(siteDir, 'app', 'package.json'),
        `${JSON.stringify(
          {
            name: 'site-www-app',
            molecule: { projectType: 'app', framework: 'react' },
            dependencies: {
              '@molecule/app-react': '1.0.0',
              '@molecule/app-query-react': '1.0.0',
            },
          },
          null,
          2,
        )}\n`,
      )
      writeFileSync(
        join(siteDir, 'app', 'src', 'App.tsx'),
        `/* @molecule/capability-recipes:start
 * Installed: @molecule/app-query-react
 * import { useQuery } from "@molecule/app-query-react";
 * @molecule/capability-recipes:end */
import { MoleculeProvider } from '@molecule/app-react'
export const App = () => MoleculeProvider
`,
      )

      process.chdir(siteDir)
      const config = await Config.load(MLCL_ROOT)
      const cmd = new Remove(['@molecule/app-query-react'], config)
      vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
      await cmd.run()

      const appPkgAfter = JSON.parse(
        readFileSync(join(siteDir, 'app', 'package.json'), 'utf8'),
      ) as { dependencies: Record<string, string> }
      expect(appPkgAfter.dependencies['@molecule/app-query-react']).toBeUndefined()
      expect(appPkgAfter.dependencies['@molecule/app-react']).toBe('1.0.0')
    } finally {
      process.chdir(dir)
      await rm(siteDir, { recursive: true, force: true })
    }
  })

  it('cleanly reverses an injected @molecule/api-resource-tag (facade, router.ts, sibling app/eslint.config.js + untouched client) while still blocking on user imports', async () => {
    const apiPkgPath = join(dir, 'api', 'package.json')
    const apiPkg = JSON.parse(readFileSync(apiPkgPath, 'utf8')) as {
      dependencies: Record<string, string>
    }
    apiPkg.dependencies['@molecule/api-resource-article'] = '1.0.0'
    apiPkg.dependencies['@molecule/api-resource-tag'] = '1.0.0'
    writeFileSync(apiPkgPath, `${JSON.stringify(apiPkg, null, 2)}\n`)

    mkdirSync(join(dir, 'api', 'src', 'App', 'Resource', 'Article'), { recursive: true })
    mkdirSync(join(dir, 'api', 'src', 'App', 'Resource', 'Tag'), { recursive: true })
    writeFileSync(
      join(dir, 'api', 'src', 'App', 'Resource', 'Article', 'index.ts'),
      "export { requestHandlerMap } from '@molecule/api-resource-article'\n",
    )
    writeFileSync(
      join(dir, 'api', 'src', 'App', 'Resource', 'Tag', 'index.ts'),
      "export { requestHandlerMap } from '@molecule/api-resource-tag'\n",
    )
    writeFileSync(
      join(dir, 'api', 'src', 'App', 'router.ts'),
      `// Generated by mlcl create from the packages you selected: the mounts below are the scaffold's route set.
//
// Mounted here — server.ts mounts this router at /api:
//   @molecule/api-resource-article (Article): GET /articles
//   @molecule/api-resource-tag (Tag): GET/POST /tags
import { Router } from 'express'
import { requestHandlerMap as Article } from './Resource/Article/index.js'
import { requestHandlerMap as Tag } from './Resource/Tag/index.js'

export const router = Router()

router.get(\`/articles\`, Article.list)

router.get(\`/tags\`, Tag.list)

router.post(\`/tags\`, Tag.create)
`,
    )

    mkdirSync(join(dir, 'app', 'src', 'resources'), { recursive: true })
    writeFileSync(
      join(dir, 'app', 'src', 'resources', 'tags.ts'),
      '/**\n * Generated by mlcl for @molecule/api-resource-tag. This module is the supported client for its routes.\n */\nexport const useTags = () => []\n',
    )
    writeFileSync(
      join(dir, 'app', 'src', 'resources', 'articles.ts'),
      '/**\n * Generated by mlcl for @molecule/api-resource-article. This module is the supported client for its routes.\n */\nexport const useArticles = () => []\n',
    )
    writeFileSync(
      join(dir, 'app', 'eslint.config.js'),
      `// BEGIN GENERATED RESOURCE CLIENTS
// prettier-ignore
const generatedResourceClients = []
// END GENERATED RESOURCE CLIENTS
export default []
`,
    )
    await writeResourceClientLint(
      dir,
      'app',
      ['--package', '@molecule/api-resource-article'],
      [
        {
          path: 'app/src/resources/articles.ts',
          routes: [{ path: '/articles', methods: 'GET', exportName: 'useArticles' }],
        },
      ],
      [],
      ['/articles'],
    )
    await writeResourceClientLint(
      dir,
      'app',
      ['--package', '@molecule/api-resource-tag'],
      [
        {
          path: 'app/src/resources/tags.ts',
          routes: [{ path: '/tags', methods: 'GET', exportName: 'useTags' }],
        },
      ],
      [],
      ['/tags'],
    )

    // 1. User-authored import in api/src/types/contracts.ts MUST still block removal without --force.
    mkdirSync(join(dir, 'api', 'src', 'types'), { recursive: true })
    writeFileSync(
      join(dir, 'api', 'src', 'types', 'contracts.ts'),
      "export type { Tag } from '@molecule/api-resource-tag'\n",
    )

    const config = await Config.load(MLCL_ROOT)
    const blockedCmd = new Remove(
      ['@molecule/api-resource-tag', '--no-install', '--no-format'],
      config,
    )
    const blockedLogs: string[] = []
    vi.spyOn(blockedCmd, 'log').mockImplementation((msg) => {
      if (typeof msg === 'string') blockedLogs.push(msg)
    })
    await expect(blockedCmd.run()).rejects.toThrow()
    expect(blockedLogs.join('\n')).toContain('still imported in src/types/contracts.ts')
    // Generated facade should NOT be listed as a blocker.
    expect(blockedLogs.join('\n')).not.toContain('src/App/Resource/Tag/index.ts')

    // 2. Once user removes their own import, mlcl remove cleanly deletes the generated facade,
    //    prunes router.ts, prunes app/eslint.config.js, and removes untouched app/src/resources/tags.ts.
    writeFileSync(
      join(dir, 'api', 'src', 'types', 'contracts.ts'),
      'export interface Ok { ok: true }\n',
    )

    const dryCmd = new Remove(['@molecule/api-resource-tag', '--dry-run', '--json'], config)
    const dryOut: string[] = []
    vi.spyOn(dryCmd, 'log').mockImplementation((msg) => {
      if (typeof msg === 'string') dryOut.push(msg)
    })
    await dryCmd.run()
    const dryJson = JSON.parse(dryOut.join('\n')) as {
      ok: boolean
      plans: Array<{ deletedResourceFiles: string[]; updatedWiringFiles: string[] }>
    }
    expect(dryJson.ok).toBe(true)
    expect(dryJson.plans[0].deletedResourceFiles).toEqual([
      'api/src/App/Resource/Tag/index.ts',
      'app/src/resources/tags.ts',
    ])
    expect(dryJson.plans[0].updatedWiringFiles).toContain('api/src/App/router.ts')
    expect(dryJson.plans[0].updatedWiringFiles).toContain('app/eslint.config.js')
    // Dry run must leave disk untouched.
    expect(existsSync(join(dir, 'api', 'src', 'App', 'Resource', 'Tag', 'index.ts'))).toBe(true)
    expect(existsSync(join(dir, 'app', 'src', 'resources', 'tags.ts'))).toBe(true)

    const removeCmd = new Remove(
      ['@molecule/api-resource-tag', '--no-install', '--no-format'],
      config,
    )
    vi.spyOn(removeCmd, 'log').mockImplementation(() => undefined)
    await removeCmd.run()

    const apiAfter = JSON.parse(readFileSync(apiPkgPath, 'utf8')) as {
      dependencies: Record<string, string>
    }
    expect(apiAfter.dependencies['@molecule/api-resource-tag']).toBeUndefined()
    expect(apiAfter.dependencies['@molecule/api-resource-article']).toBe('1.0.0')
    expect(existsSync(join(dir, 'api', 'src', 'App', 'Resource', 'Tag', 'index.ts'))).toBe(false)
    expect(existsSync(join(dir, 'api', 'src', 'App', 'Resource', 'Tag'))).toBe(false)
    expect(existsSync(join(dir, 'api', 'src', 'App', 'Resource', 'Article', 'index.ts'))).toBe(true)

    const routerAfter = readFileSync(join(dir, 'api', 'src', 'App', 'router.ts'), 'utf8')
    expect(routerAfter).not.toContain('./Resource/Tag/index.js')
    expect(routerAfter).not.toContain('Tag.list')
    expect(routerAfter).not.toContain('@molecule/api-resource-tag')
    expect(routerAfter).toContain('router.get(`/articles`, Article.list)')

    const appEslintAfter = readFileSync(join(dir, 'app', 'eslint.config.js'), 'utf8')
    expect(appEslintAfter).not.toContain('@molecule/api-resource-tag')
    expect(appEslintAfter).toContain('@molecule/api-resource-article')
    expect(existsSync(join(dir, 'app', 'src', 'resources', 'tags.ts'))).toBe(false)
    expect(existsSync(join(dir, 'app', 'src', 'resources', 'articles.ts'))).toBe(true)
  })

  it('blocks removal and preserves authorization gate when router.use protects a retained private route or facade has custom exports', async () => {
    const apiPkgPath = join(dir, 'api', 'package.json')
    const apiPkg = JSON.parse(readFileSync(apiPkgPath, 'utf8')) as {
      dependencies: Record<string, string>
    }
    apiPkg.dependencies['@molecule/api-resource-user'] = '1.0.0'
    apiPkg.dependencies['@molecule/api-resource-tag'] = '1.0.0'
    writeFileSync(apiPkgPath, `${JSON.stringify(apiPkg, null, 2)}\n`)

    mkdirSync(join(dir, 'api', 'src', 'App', 'Resource', 'User'), { recursive: true })
    mkdirSync(join(dir, 'api', 'src', 'App', 'Resource', 'Tag'), { recursive: true })
    writeFileSync(
      join(dir, 'api', 'src', 'App', 'Resource', 'User', 'index.ts'),
      "export { requestHandlerMap } from '@molecule/api-resource-user'\nexport { authorization } from '@molecule/api-resource-user'\n",
    )
    const routerSource = `import { Router } from 'express'
import { authorization } from './Resource/User/index.js'
import { secret } from '../handlers/secret.js'

export const router = Router()

router.use(authorization.verifyMiddleware({ role: 'admin' }))
router.get('/private', secret)
`
    writeFileSync(join(dir, 'api', 'src', 'App', 'router.ts'), routerSource)

    // 1. Removing @molecule/api-resource-user MUST be blocked with src/App/router.ts and keep auth intact.
    const config = await Config.load(MLCL_ROOT)
    const authBlockedCmd = new Remove(
      ['@molecule/api-resource-user', '--no-install', '--no-format'],
      config,
    )
    const authLogs: string[] = []
    vi.spyOn(authBlockedCmd, 'log').mockImplementation((msg) => {
      if (typeof msg === 'string') authLogs.push(msg)
    })
    await expect(authBlockedCmd.run()).rejects.toThrow()
    expect(authLogs.join('\n')).toContain('still imported in src/App/router.ts')
    expect(readFileSync(join(dir, 'api', 'src', 'App', 'router.ts'), 'utf8')).toBe(routerSource)
    expect(existsSync(join(dir, 'api', 'src', 'App', 'Resource', 'User', 'index.ts'))).toBe(true)

    // 2. Custom facade with an extra export MUST block removal and stay on disk.
    writeFileSync(
      join(dir, 'api', 'src', 'App', 'Resource', 'Tag', 'index.ts'),
      "export { requestHandlerMap } from '@molecule/api-resource-tag'\nexport const customTagHelper = () => 'kept'\n",
    )
    const facadeBlockedCmd = new Remove(
      ['@molecule/api-resource-tag', '--no-install', '--no-format'],
      config,
    )
    const facadeLogs: string[] = []
    vi.spyOn(facadeBlockedCmd, 'log').mockImplementation((msg) => {
      if (typeof msg === 'string') facadeLogs.push(msg)
    })
    await expect(facadeBlockedCmd.run()).rejects.toThrow()
    expect(facadeLogs.join('\n')).toContain('still imported in src/App/Resource/Tag/index.ts')
    expect(existsSync(join(dir, 'api', 'src', 'App', 'Resource', 'Tag', 'index.ts'))).toBe(true)
  })

  it('derives resource DTO exports from registry metadata without hardcoded lists and resolves cross-package collisions', () => {
    const rawPackages = getRawRegistry().packages

    // Unrelated resources (booking, address, order, tag) derive their public DTOs directly from metadata.
    expect(
      derivePackageContractTypes(
        '@molecule/api-resource-booking',
        rawPackages['@molecule/api-resource-booking'],
      ),
    ).toEqual(
      expect.arrayContaining([
        'Booking',
        'CreateBookingInput',
        'RescheduleBookingInput',
        'TimeSlot',
      ]),
    )
    expect(
      derivePackageContractTypes(
        '@molecule/api-resource-booking',
        rawPackages['@molecule/api-resource-booking'],
      ),
    ).not.toContain('BookingRow')
    expect(
      derivePackageContractTypes(
        '@molecule/api-resource-tag',
        rawPackages['@molecule/api-resource-tag'],
      ),
    ).toEqual(expect.arrayContaining(['Tag', 'CreateTagInput', 'UpdateTagInput']))
    expect(
      derivePackageContractTypes(
        '@molecule/api-resource-tag',
        rawPackages['@molecule/api-resource-tag'],
      ),
    ).not.toContain('TagOwnershipResolver')
    // Auth resources without a domain responseRecord do not emit internal auth/session types.
    expect(
      derivePackageContractTypes(
        '@molecule/api-resource-user',
        rawPackages['@molecule/api-resource-user'],
      ),
    ).toEqual([])

    // Cross-package collision resolution: @molecule/api-resource-address owns `Address` over order,
    // and `PaginatedResult` is never exported twice across booking + comment.
    const generated = buildResourceContractExports(
      [
        '@molecule/api-resource-address',
        '@molecule/api-resource-order',
        '@molecule/api-resource-booking',
        '@molecule/api-resource-comment',
      ],
      rawPackages,
    )
    const addressExport = generated.find((g) => g.packageName === '@molecule/api-resource-address')
    const orderExport = generated.find((g) => g.packageName === '@molecule/api-resource-order')
    expect(addressExport?.typeNames).toContain('Address')
    expect(orderExport?.typeNames).not.toContain('Address')
    const allExported = generated.flatMap((g) => g.typeNames)
    expect(new Set(allExported).size).toBe(allExported.length)
  })

  it('blocks removal on custom exports, aliases, user-edited contract blocks, malformed markers, and transitive frontend barrel consumers', async () => {
    const rawPackages = getRawRegistry().packages
    const apiPkgPath = join(dir, 'api', 'package.json')
    const apiPkg = JSON.parse(readFileSync(apiPkgPath, 'utf8')) as {
      dependencies: Record<string, string>
    }
    apiPkg.dependencies['@molecule/api-resource-booking'] = '1.0.0'
    apiPkg.dependencies['@molecule/api-resource-tag'] = '1.0.0'
    writeFileSync(apiPkgPath, `${JSON.stringify(apiPkg, null, 2)}\n`)

    mkdirSync(join(dir, 'api', 'src', 'types'), { recursive: true })
    mkdirSync(join(dir, 'app', 'src', 'types'), { recursive: true })
    mkdirSync(join(dir, 'app', 'src', 'pages'), { recursive: true })
    writeFileSync(
      join(dir, 'app', 'src', 'types', 'api.d.ts'),
      "export type * from '../../../api/src/types/contracts.js'\n",
    )

    const contractsPath = join(dir, 'api', 'src', 'types', 'contracts.ts')
    const config = await Config.load(MLCL_ROOT)
    const expectBlocked = async (expectedRef: string): Promise<void> => {
      const cmd = new Remove(['@molecule/api-resource-tag', '--no-install', '--no-format'], config)
      const logs: string[] = []
      vi.spyOn(cmd, 'log').mockImplementation((msg) => {
        if (typeof msg === 'string') logs.push(msg)
      })
      await expect(cmd.run()).rejects.toThrow()
      expect(logs.join('\n')).toContain(expectedRef)
    }

    // 1. Aliased re-export inside markers MUST block removal and stay untouched.
    const aliasedContracts = [
      '// BEGIN MOLECULE RESOURCE CONTRACTS',
      "export type { Booking } from '@molecule/api-resource-booking'",
      "export type { Tag as AppTag } from '@molecule/api-resource-tag'",
      '// END MOLECULE RESOURCE CONTRACTS',
      '',
    ].join('\n')
    writeFileSync(contractsPath, aliasedContracts)
    expect(
      pruneResourceContracts(aliasedContracts, new Set(['@molecule/api-resource-tag']), rawPackages)
        .changed,
    ).toBe(false)
    await expectBlocked('src/types/contracts.ts')
    expect(readFileSync(contractsPath, 'utf8')).toBe(aliasedContracts)

    // 2. Non-DTO custom export inside markers MUST block removal.
    const customExportContracts = [
      '// BEGIN MOLECULE RESOURCE CONTRACTS',
      "export type { Tag, TagOwnershipResolver } from '@molecule/api-resource-tag'",
      '// END MOLECULE RESOURCE CONTRACTS',
      '',
    ].join('\n')
    writeFileSync(contractsPath, customExportContracts)
    await expectBlocked('src/types/contracts.ts')

    // 3. User-edited block (extra statement or comment inside markers) MUST block removal.
    const userEditedBlock = [
      '// BEGIN MOLECULE RESOURCE CONTRACTS',
      '// custom user note',
      "export type { Tag } from '@molecule/api-resource-tag'",
      '// END MOLECULE RESOURCE CONTRACTS',
      '',
    ].join('\n')
    writeFileSync(contractsPath, userEditedBlock)
    await expectBlocked('src/types/contracts.ts')

    // 4. Malformed markers (missing end marker, reversed markers, duplicate markers) MUST block removal.
    for (const malformed of [
      "// BEGIN MOLECULE RESOURCE CONTRACTS\nexport type { Tag } from '@molecule/api-resource-tag'\n",
      "// END MOLECULE RESOURCE CONTRACTS\nexport type { Tag } from '@molecule/api-resource-tag'\n// BEGIN MOLECULE RESOURCE CONTRACTS\n",
      "// BEGIN MOLECULE RESOURCE CONTRACTS\nexport type { Tag } from '@molecule/api-resource-tag'\n// BEGIN MOLECULE RESOURCE CONTRACTS\n// END MOLECULE RESOURCE CONTRACTS\n",
    ]) {
      writeFileSync(contractsPath, malformed)
      await expectBlocked('src/types/contracts.ts')
      expect(readFileSync(contractsPath, 'utf8')).toBe(malformed)
    }

    // 5. Valid managed contracts + transitive frontend barrel consumer MUST block removal.
    const validContracts = renderBaseResourceContracts(
      ['@molecule/api-resource-booking', '@molecule/api-resource-tag'],
      rawPackages,
    )
    writeFileSync(contractsPath, validContracts)
    writeFileSync(join(dir, 'app', 'src', 'types', 'index.ts'), "export type * from './api.js'\n")
    writeFileSync(
      join(dir, 'app', 'src', 'pages', 'TagDirectory.tsx'),
      "import type { Tag as LabelTag } from '../types/index.js'\nexport const renderTag = (t: LabelTag) => t.name\n",
    )
    await expectBlocked('../app/src/pages/TagDirectory.tsx')
    expect(readFileSync(contractsPath, 'utf8')).toBe(validContracts)

    // 6. Namespace import consumer (`Api.Tag`) MUST block, while importing unrelated `Booking` MUST NOT block.
    writeFileSync(
      join(dir, 'app', 'src', 'pages', 'TagDirectory.tsx'),
      "import type * as Api from '../types/api.js'\nexport const renderTag = (t: Api.Tag) => t.name\n",
    )
    await expectBlocked('../app/src/pages/TagDirectory.tsx')

    writeFileSync(
      join(dir, 'app', 'src', 'pages', 'TagDirectory.tsx'),
      "import type { Booking } from '../types/api.js'\nexport const renderBooking = (b: Booking) => b.id\n",
    )
    // Dry run previews `api/src/types/contracts.ts` update without touching disk.
    const dryCmd = new Remove(['@molecule/api-resource-tag', '--dry-run', '--json'], config)
    const dryOut: string[] = []
    vi.spyOn(dryCmd, 'log').mockImplementation((msg) => {
      if (typeof msg === 'string') dryOut.push(msg)
    })
    await dryCmd.run()
    const dryPayload = JSON.parse(dryOut.join('\n')) as {
      ok: boolean
      plans: Array<{ updatedWiringFiles: string[] }>
    }
    expect(dryPayload.ok).toBe(true)
    expect(dryPayload.plans[0].updatedWiringFiles).toContain('api/src/types/contracts.ts')
    expect(readFileSync(contractsPath, 'utf8')).toBe(validContracts)

    // `--unused` prunes the unmounted, unconsumed tag resource while preserving booking
    // because app/src/pages/TagDirectory.tsx consumes Booking through app/src/types/api.d.ts.
    const unusedCmd = new Remove(['--unused', '--no-install', '--no-format'], config)
    vi.spyOn(unusedCmd, 'log').mockImplementation(() => undefined)
    await unusedCmd.run()
    const afterContracts = readFileSync(contractsPath, 'utf8')
    expect(afterContracts).not.toContain('@molecule/api-resource-tag')
    expect(afterContracts).toContain("from '@molecule/api-resource-booking'")
    const apiPkgAfterUnused = JSON.parse(readFileSync(apiPkgPath, 'utf8')) as {
      dependencies: Record<string, string>
    }
    expect(apiPkgAfterUnused.dependencies['@molecule/api-resource-tag']).toBeUndefined()
    expect(apiPkgAfterUnused.dependencies['@molecule/api-resource-booking']).toBe('1.0.0')
  })

  it('completes a real scaffold -> remove -> typecheck -> re-add cycle preserving unrelated resources, headers, and migrations', async () => {
    const projectDir = await mkdtemp(join(tmpdir(), 'mlcl-remove-cycle-'))
    const prevDir = process.cwd()
    try {
      const registry = loadRegistry()
      const rawPackages = getRawRegistry().packages
      const selected = [
        '@molecule/api-database-sqlite',
        '@molecule/api-resource-booking',
        '@molecule/api-resource-tag',
        '@molecule/app-query-react',
      ]
      await createFullStackProject(
        projectDir,
        'venue-planner',
        'react',
        '',
        {},
        selected,
        undefined,
        'express',
        {},
        'copy',
        ['en'],
        [],
        undefined,
        false,
      )

      // Add the two unrelated resources to api/package.json and synthesize real API wiring + contracts.
      const apiDir = join(projectDir, 'api')
      const apiPkgPath = join(apiDir, 'package.json')
      const apiPkg = JSON.parse(readFileSync(apiPkgPath, 'utf8')) as {
        dependencies: Record<string, string>
      }
      apiPkg.dependencies['@molecule/api-resource-booking'] = '1.0.0'
      apiPkg.dependencies['@molecule/api-resource-tag'] = '1.0.0'
      apiPkg.dependencies['@molecule/api-slug'] = '1.0.0'
      writeFileSync(apiPkgPath, `${JSON.stringify(apiPkg, null, 2)}\n`)

      // Record an existing migration that removal must preserve.
      mkdirSync(join(apiDir, 'migrations'), { recursive: true })
      const tagMigration = join(apiDir, 'migrations', '1700000000001_create_tags.sql')
      writeFileSync(tagMigration, 'CREATE TABLE IF NOT EXISTS "tags" ("id" TEXT PRIMARY KEY);\n')

      const synthBefore = await synthesizeProjectFiles(
        [],
        [
          '@molecule/api-database-sqlite',
          '@molecule/api-resource-booking',
          '@molecule/api-resource-tag',
        ],
        apiDir,
        registry,
        'express',
      )
      for (const op of synthBefore) {
        if (!op.content) continue
        mkdirSync(join(op.targetPath, '..'), { recursive: true })
        writeFileSync(op.targetPath, op.content)
      }

      // Stamp AGENTS.md, declared-capabilities.md, and compact source headers.
      await ensureAgentsMd(projectDir)
      expect(readFileSync(join(apiDir, 'src', 'types', 'contracts.ts'), 'utf8')).toContain(
        "from '@molecule/api-resource-tag'",
      )
      expect(readFileSync(join(apiDir, 'src', 'types', 'contracts.ts'), 'utf8')).toContain(
        "from '@molecule/api-resource-booking'",
      )

      // Add an app page consuming ONLY the kept unrelated Booking type via app/src/types/api.d.ts.
      const keepPagePath = join(projectDir, 'app', 'src', 'pages', 'BookingSummary.tsx')
      mkdirSync(join(projectDir, 'app', 'src', 'pages'), { recursive: true })
      writeFileSync(
        keepPagePath,
        "import type { Booking } from '../types/api.js'\nexport function summarizeBooking(b: Booking): string { return b.id }\n",
      )

      // Helper to typecheck api/src/types/contracts.ts + app/src/types/api.d.ts + BookingSummary.tsx
      // against the real workspace @molecule/api-resource-* type declarations.
      const moleculePkgDir = join(MLCL_ROOT, '..', 'molecule', 'packages', 'api', 'resources')
      const typecheckContractsAndApp = (extraFiles: string[] = []): string[] => {
        const program = ts.createProgram(
          [
            join(apiDir, 'src', 'types', 'contracts.ts'),
            join(projectDir, 'app', 'src', 'types', 'api.d.ts'),
            keepPagePath,
            ...extraFiles,
          ],
          {
            strict: true,
            noEmit: true,
            skipLibCheck: true,
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.NodeNext,
            moduleResolution: ts.ModuleResolutionKind.NodeNext,
            jsx: ts.JsxEmit.ReactJSX,
            types: [],
            paths: {
              '@molecule/api-resource-booking': [
                join(moleculePkgDir, 'booking', 'src', 'index.ts'),
              ],
              '@molecule/api-resource-tag': [join(moleculePkgDir, 'tag', 'src', 'index.ts')],
            },
          },
        )
        return ts
          .getPreEmitDiagnostics(program)
          .filter(
            (d) =>
              d.file &&
              (d.file.fileName.startsWith(projectDir) || d.file.fileName === keepPagePath),
          )
          .map(
            (d) => `${d.file?.fileName}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`,
          )
      }
      expect(typecheckContractsAndApp()).toEqual([])

      // Remove @molecule/api-resource-tag AND @molecule/api-slug cleanly.
      process.chdir(projectDir)
      const config = await Config.load(MLCL_ROOT)
      const removeCmd = new Remove(
        ['@molecule/api-resource-tag', '@molecule/api-slug', '--no-install', '--no-format'],
        config,
      )
      vi.spyOn(removeCmd, 'log').mockImplementation(() => undefined)
      await removeCmd.run()

      // Verify contracts.ts pruned Tag, preserved Booking, preserved migrations, and refreshed headers + map.
      const contractsAfterRemove = readFileSync(
        join(apiDir, 'src', 'types', 'contracts.ts'),
        'utf8',
      )
      expect(contractsAfterRemove).not.toContain('@molecule/api-resource-tag')
      expect(contractsAfterRemove).toContain("from '@molecule/api-resource-booking'")
      expect(existsSync(tagMigration)).toBe(true)
      expect(readFileSync(join(apiDir, 'src', 'App', 'router.ts'), 'utf8')).not.toContain(
        '@molecule/api-slug',
      )
      expect(readFileSync(join(projectDir, CAPABILITY_MAP_PATH), 'utf8')).not.toContain(
        '@molecule/api-slug',
      )

      // Typecheck AFTER removal must pass with 0 errors.
      expect(typecheckContractsAndApp()).toEqual([])

      // Re-add @molecule/api-resource-tag and verify clean restoration + typecheck.
      const synthReAdd = await synthesizeProjectFiles(
        [],
        [
          '@molecule/api-database-sqlite',
          '@molecule/api-resource-booking',
          '@molecule/api-resource-tag',
        ],
        apiDir,
        registry,
        'express',
      )
      const contractsOp = synthReAdd.find((f) => f.targetPath.endsWith('src/types/contracts.ts'))
      expect(contractsOp?.content).toContain("from '@molecule/api-resource-tag'")
      expect(contractsOp?.content).toContain("from '@molecule/api-resource-booking'")
      writeFileSync(join(apiDir, 'src', 'types', 'contracts.ts'), contractsOp!.content!)

      const tagConsumerPath = join(projectDir, 'app', 'src', 'pages', 'TagSummary.tsx')
      writeFileSync(
        tagConsumerPath,
        "import type { Tag } from '../types/api.js'\nexport function summarizeTag(t: Tag): string { return t.name }\n",
      )
      expect(typecheckContractsAndApp([tagConsumerPath])).toEqual([])
      expect(rawPackages['@molecule/api-resource-tag']?.responseRecord?.name).toBe('Tag')
    } finally {
      process.chdir(prevDir)
      await rm(projectDir, { recursive: true, force: true })
    }
  }, 60_000)

  it('recognizes resolvable CSS @import and url() package references while ignoring comments, external URLs, and missing subpaths', async () => {
    const wsDir = await mkdtemp(join(tmpdir(), 'mlcl-css-asset-deps-'))
    try {
      mkdirSync(join(wsDir, 'src'), { recursive: true })
      mkdirSync(join(wsDir, 'node_modules', '@molecule', 'app-fonts-newsreader', 'fonts'), {
        recursive: true,
      })
      writeFileSync(
        join(wsDir, 'node_modules', '@molecule', 'app-fonts-newsreader', 'package.json'),
        JSON.stringify({
          name: '@molecule/app-fonts-newsreader',
          exports: { '.': './dist/index.js', './fonts/*': './fonts/*' },
        }),
      )
      writeFileSync(
        join(
          wsDir,
          'node_modules',
          '@molecule',
          'app-fonts-newsreader',
          'fonts',
          'newsreader-latin.woff2',
        ),
        'woff2-bytes',
      )
      mkdirSync(join(wsDir, 'node_modules', '@fontsource', 'inter'), { recursive: true })
      writeFileSync(
        join(wsDir, 'node_modules', '@fontsource', 'inter', 'package.json'),
        JSON.stringify({ name: '@fontsource/inter', style: 'index.css' }),
      )
      writeFileSync(join(wsDir, 'node_modules', '@fontsource', 'inter', '400.css'), 'body{}\n')

      writeFileSync(
        join(wsDir, 'package.json'),
        JSON.stringify({
          name: 'css-test-app',
          dependencies: {
            '@molecule/app-ui': '1.0.0',
            '@molecule/app-fonts': '1.0.0',
            '@molecule/app-fonts-newsreader': '1.1.1',
            '@molecule/app-fonts-inter': '1.1.1',
            '@fontsource/inter': '5.0.0',
          },
        }),
      )
      writeFileSync(
        join(wsDir, 'src', 'index.ts'),
        "import { getClassMap } from '@molecule/app-ui'\nexport const cm = getClassMap\n",
      )
      const cssPath = join(wsDir, 'src', 'index.css')
      const cssSource = [
        "@import '@fontsource/inter/400.css';",
        "/* @import '@molecule/app-fonts-inter/fonts/inter.css'; */",
        '@font-face {',
        "  font-family: 'Newsreader';",
        "  src: url('@molecule/app-fonts-newsreader/fonts/newsreader-latin.woff2?v=1#iefix') format('woff2');",
        '}',
        '@font-face {',
        "  font-family: 'Ignored';",
        "  src: url('https://cdn.example.com/@molecule/app-fonts-inter/fonts/a.woff2'), url('data:font/woff2;base64,AA==');",
        '}',
      ].join('\n')
      writeFileSync(cssPath, cssSource)

      const refs = extractCssPackageReferences(cssSource, {
        cssFilePath: cssPath,
        workspaceDir: wsDir,
        installedDeps: new Set([
          '@molecule/app-fonts-newsreader',
          '@molecule/app-fonts-inter',
          '@fontsource/inter',
        ]),
      })
      expect(refs).toEqual(new Set(['@molecule/app-fonts-newsreader', '@fontsource/inter']))

      // Nonexistent subpath inside an installed package is NOT treated as resolvable.
      const brokenRefs = extractCssPackageReferences(
        "src: url('@molecule/app-fonts-newsreader/fonts/missing-file.woff2');",
        {
          cssFilePath: cssPath,
          workspaceDir: wsDir,
          installedDeps: new Set(['@molecule/app-fonts-newsreader']),
        },
      )
      expect(brokenRefs.size).toBe(0)

      // findUnusedMoleculePackages keeps @molecule/app-fonts-newsreader (and its peer @molecule/app-fonts)
      // while flagging genuinely unused @molecule/app-fonts-inter.
      const unused = findUnusedMoleculePackages(wsDir, getRawRegistry())
      expect(unused).not.toContain('@molecule/app-fonts-newsreader')
      expect(unused).not.toContain('@molecule/app-fonts')
      expect(unused).toContain('@molecule/app-fonts-inter')

      // planPackageRemoval blocks removing @molecule/app-fonts-newsreader because src/index.css references it.
      const plan = planPackageRemoval(wsDir, ['@molecule/app-fonts-newsreader'], loadRegistry())
      expect(plan.blockers).toEqual([
        {
          packageName: '@molecule/app-fonts-newsreader',
          kind: 'source-imported',
          references: ['src/index.css'],
        },
      ])
    } finally {
      await rm(wsDir, { recursive: true, force: true })
    }
  })
})
