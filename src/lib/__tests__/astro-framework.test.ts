/**
 * Astro (Islands + SSR/Hybrid) scaffold contracts, templates, and check/format integration tests.
 */
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Create from '../../commands/create.js'
import { stampCapabilitySourceHeaders } from '../capability-map.js'
import { discoverPackages, planCheckSteps } from '../check.js'
import { unformattedGeneratedFiles } from '../format.js'
import { getRawRegistry, loadAppFrameworks } from '../registry.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

describe('Astro framework scaffolding', () => {
  let scratch: string

  beforeEach(async () => {
    scratch = await mkdtemp(join(tmpdir(), 'mlcl-astro-framework-'))
  })

  afterEach(async () => {
    await rm(scratch, { recursive: true, force: true })
  })

  async function runCreate(
    name: string,
    ...flags: string[]
  ): Promise<{ root: string; result: Record<string, unknown> }> {
    const root = join(scratch, name)
    const config = await Config.load(MLCL_ROOT)
    const command = new Create([root, '--skip-install', '--no-verify', '--json', ...flags], config)
    const log = vi.spyOn(command, 'log').mockImplementation(() => undefined)
    await command.run()
    return {
      root,
      result: JSON.parse(String(log.mock.calls[0]?.[0])) as Record<string, unknown>,
    }
  }

  it('registers astro in appFrameworks with exact pins and Astro bundler config', () => {
    const astro = loadAppFrameworks().astro
    expect(astro).toBeDefined()
    expect(astro.bundler).toBe('astro')
    expect(astro.uiFramework).toBe('react')
    expect(astro.buildScript).toBe('astro sync && astro check && astro build')
    expect(astro.typecheckScript).toBe('astro sync && astro check')
    for (const [dep, version] of Object.entries({
      ...astro.dependencies,
      ...astro.devDependencies,
    })) {
      expect(version, `${dep} must be exact-pinned`).toMatch(/^\d+\.\d+\.\d+$/)
    }
    expect(astro.dependencies).toHaveProperty('astro')
    expect(astro.dependencies).toHaveProperty('@astrojs/react')
    expect(astro.dependencies).toHaveProperty('@astrojs/node')
    expect(astro.dependencies).not.toHaveProperty('react-router')
    expect(astro.devDependencies).toHaveProperty('@astrojs/check')
    expect(astro.devDependencies).toHaveProperty('eslint-plugin-astro')
    expect(astro.devDependencies).toHaveProperty('prettier-plugin-astro')
    expect(astro.templateRequires).toContain('@molecule/app-routing')
    expect(astro.templateRequires).not.toContain('@molecule/app-routing-react-router')
    expect(
      getRawRegistry().packages['@molecule/app-query-react']?.decisionGuide?.sourceFiles,
    ).toContain('src/components/Providers.tsx')
  })

  it(
    'scaffolds a standalone Astro app with islands, SSR proxy middleware, and clean check/format wiring',
    {
      timeout: 90_000,
    },
    async () => {
      const { root, result } = await runCreate(
        'astro-app',
        '--type',
        'app',
        '--framework',
        'astro',
        '--packages',
        '@molecule/app-auth',
      )
      expect(result).toMatchObject({ project: 'astro-app', type: 'app', framework: 'astro' })

      const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as {
        scripts: Record<string, string>
        dependencies: Record<string, string>
        devDependencies: Record<string, string>
        molecule: { framework: string }
      }
      expect(pkg.molecule.framework).toBe('astro')
      expect(pkg.scripts.dev).toBe('astro dev')
      expect(pkg.scripts.preview).toBe('astro preview')
      expect(pkg.scripts.start).toBe('node dist/server/entry.mjs')
      expect(pkg.scripts.typecheck).toBe('astro sync && astro check')
      expect(pkg.scripts.build).toBe('astro sync && astro check && astro build')
      expect(pkg.scripts.format).toContain('astro')
      expect(pkg.dependencies).toHaveProperty('astro')
      expect(pkg.dependencies).toHaveProperty('@astrojs/react')
      expect(pkg.dependencies).toHaveProperty('@astrojs/node')
      expect(pkg.dependencies).toHaveProperty('@molecule/app-routing')
      expect(pkg.dependencies).not.toHaveProperty('react-router')
      expect(pkg.dependencies).not.toHaveProperty('@molecule/app-routing-react-router')
      expect(pkg.devDependencies).toHaveProperty('@astrojs/check')
      expect(pkg.devDependencies).toHaveProperty('@tailwindcss/vite')
      expect(pkg.devDependencies).toHaveProperty('eslint-plugin-astro')
      expect(pkg.devDependencies).toHaveProperty('prettier-plugin-astro')
      expect(pkg.devDependencies).not.toHaveProperty('vite')
      expect(pkg.devDependencies).not.toHaveProperty('@molecule/app-vite-config-default')

      for (const [dep, version] of Object.entries({
        ...pkg.dependencies,
        ...pkg.devDependencies,
      })) {
        expect(version, `${dep} must use exact version pin`).not.toMatch(/^[~^]/)
      }

      expect(existsSync(join(root, 'astro.config.mjs'))).toBe(true)
      expect(existsSync(join(root, 'vitest.config.ts'))).toBe(true)
      expect(existsSync(join(root, 'eslint.config.js'))).toBe(true)
      expect(existsSync(join(root, 'vite.config.ts'))).toBe(false)
      expect(existsSync(join(root, 'index.html'))).toBe(false)
      expect(existsSync(join(root, 'src', 'vite-env.d.ts'))).toBe(false)
      expect(existsSync(join(root, 'src', 'env.d.ts'))).toBe(true)
      expect(existsSync(join(root, 'src', 'layouts', 'Layout.astro'))).toBe(true)
      expect(existsSync(join(root, 'src', 'pages', 'index.astro'))).toBe(true)
      expect(existsSync(join(root, 'src', 'pages', 'login.astro'))).toBe(true)
      expect(existsSync(join(root, 'src', 'pages', 'signup.astro'))).toBe(true)
      expect(existsSync(join(root, 'src', 'pages', '404.astro'))).toBe(true)
      expect(existsSync(join(root, 'src', 'middleware.ts'))).toBe(true)
      expect(existsSync(join(root, 'src', 'router.ts'))).toBe(true)
      expect(existsSync(join(root, 'src', 'components', 'Providers.tsx'))).toBe(true)
      expect(existsSync(join(root, 'src', 'components', 'Header.test.tsx'))).toBe(true)
      expect(existsSync(join(root, 'src', '__tests__', 'navigation.test.tsx'))).toBe(true)

      const astroConfig = await readFile(join(root, 'astro.config.mjs'), 'utf8')
      expect(astroConfig).toContain("output: 'server'")
      expect(astroConfig).toContain("adapter: node({ mode: 'standalone' })")
      expect(astroConfig).toContain('integrations: [react()]')
      expect(astroConfig).toContain('plugins: [tailwindcss()]')
      expect(astroConfig).toContain("'/api'")
      expect(astroConfig).toContain("'/health'")
      expect(astroConfig).toContain("'/socket.io'")

      const middleware = await readFile(join(root, 'src', 'middleware.ts'), 'utf8')
      expect(middleware).toContain("from 'astro:middleware'")
      expect(middleware).toContain("'/api'")
      expect(middleware).toContain("'/health'")
      expect(middleware).toContain("'/socket.io'")
      expect(middleware).toContain('getSetCookie')

      const layout = await readFile(join(root, 'src', 'layouts', 'Layout.astro'), 'utf8')
      expect(layout).toContain("import '../index.css'")
      expect(layout).toContain("import '../theme.css'")

      const indexPage = await readFile(join(root, 'src', 'pages', 'index.astro'), 'utf8')
      expect(indexPage).toContain('client:load')
      expect(indexPage).toContain('HomeIsland')

      const tsconfig = JSON.parse(await readFile(join(root, 'tsconfig.json'), 'utf8')) as {
        include: string[]
        compilerOptions: { jsxImportSource?: string }
      }
      expect(tsconfig.include).toContain('.astro/types.d.ts')
      expect(tsconfig.compilerOptions.jsxImportSource).toBe('react')

      // Check step planning strips redundant typecheck/prebuild from build and targets astro build.
      const packages = discoverPackages(root)
      const plan = planCheckSteps(packages, {
        steps: ['typecheck', 'lint', 'build', 'unit'],
        budgetMs: 60_000,
      })
      const byKind = Object.fromEntries(plan.steps.map((step) => [step.kind, step]))
      expect(byKind.typecheck?.command).toBe('npm run --silent typecheck')
      expect(byKind.lint?.command).toBe('npm run --silent lint')
      expect(byKind.build?.command).toContain('astro build')
      expect(byKind.unit?.command).toBe('CI=1 npm run --silent test')

      // Format check reports zero unformatted generated files (including .astro files).
      expect(await unformattedGeneratedFiles(root)).toEqual([])

      // Capability headers stamp cleanly into Providers.tsx without breaking formatting.
      await stampCapabilitySourceHeaders(root)
      expect(existsSync(join(root, 'src', 'components', 'Providers.tsx'))).toBe(true)
    },
  )

  it(
    'scaffolds a full-stack Astro project with optional settings, email, and footer routes',
    {
      timeout: 90_000,
    },
    async () => {
      const { root, result } = await runCreate(
        'astro-fullstack',
        '--type',
        'full-stack',
        '--framework',
        'astro',
        '--packages',
        '@molecule/api-database-sqlite,@molecule/api-resource-user,@molecule/app-settings-panel-react,@molecule/api-emails-resend,@molecule/app-footer-react',
      )
      expect(result).toMatchObject({
        project: 'astro-fullstack',
        type: 'full-stack',
        framework: 'astro',
      })
      expect(existsSync(join(root, 'api', 'package.json'))).toBe(true)
      expect(existsSync(join(root, 'app', 'astro.config.mjs'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'pages', 'settings.astro'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'pages', 'forgot-password.astro'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'pages', 'reset-password.astro'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'pages', 'about.astro'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'components', 'SettingsPanel.tsx'))).toBe(true)

      const configTs = await readFile(join(root, 'app', 'src', 'config.ts'), 'utf8')
      expect(configTs).toContain("import.meta.env?.PUBLIC_API_URL || '/api'")
    },
  )
})
