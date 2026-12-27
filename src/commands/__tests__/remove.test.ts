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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { pruneApiLocalesFile, pruneBondsIndex } from '../../lib/remove-package.js'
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
})
