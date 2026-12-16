/**
 * SvelteKit SSR (`@sveltejs/adapter-node`) scaffold contracts, templates, and check/format integration tests.
 */
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Create from '../../commands/create.js'
import { discoverPackages, planCheckSteps } from '../check.js'
import { unformattedGeneratedFiles } from '../format.js'
import { loadAppFrameworks } from '../registry.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

describe('SvelteKit SSR framework scaffolding', () => {
  let scratch: string

  beforeEach(async () => {
    scratch = await mkdtemp(join(tmpdir(), 'mlcl-sveltekit-framework-'))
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

  it('registers sveltekit in appFrameworks with exact pins and adapter-node SSR config', () => {
    const sveltekit = loadAppFrameworks().sveltekit
    expect(sveltekit).toBeDefined()
    expect(sveltekit.bundler).toBe('sveltekit')
    expect(sveltekit.uiFramework).toBe('svelte')
    expect(sveltekit.sharedCodeDir).toBe('lib')
    expect(sveltekit.htmlTemplate).toBe('app.html')
    expect(sveltekit.publicDir).toBe('static')
    expect(sveltekit.buildScript).toBe(
      'svelte-kit sync && svelte-check --tsconfig ./tsconfig.json --fail-on-warnings && vite build',
    )
    expect(sveltekit.typecheckScript).toBe(
      'svelte-kit sync && svelte-check --tsconfig ./tsconfig.json --fail-on-warnings',
    )
    for (const [dep, version] of Object.entries({
      ...sveltekit.dependencies,
      ...sveltekit.devDependencies,
    })) {
      expect(version, `${dep} must be exact-pinned`).toMatch(/^\d+\.\d+\.\d+$/)
    }
    expect(sveltekit.devDependencies).toHaveProperty('@sveltejs/kit')
    expect(sveltekit.devDependencies).toHaveProperty('@sveltejs/adapter-node')
    expect(sveltekit.devDependencies).not.toHaveProperty('@sveltejs/adapter-static')
    expect(sveltekit.devDependencies).toHaveProperty('svelte')
    expect(sveltekit.devDependencies).toHaveProperty('svelte-check')
    expect(sveltekit.devDependencies).toHaveProperty('eslint-plugin-svelte')
    expect(sveltekit.devDependencies).toHaveProperty('prettier-plugin-svelte')
    expect(sveltekit.templateRequires).toContain('@molecule/app-svelte')
    expect(sveltekit.templateRequires).toContain('@molecule/app-ui-svelte')
    expect(sveltekit.templateRequires).toContain('@molecule/app-header-svelte')
    expect(sveltekit.templateRequires).toContain('@molecule/app-routing-sveltekit')
  })

  it(
    'scaffolds a standalone SvelteKit SSR app with adapter-node, hooks.server.ts proxy, and clean check/format wiring',
    {
      timeout: 90_000,
    },
    async () => {
      const { root, result } = await runCreate(
        'sveltekit-app',
        '--type',
        'app',
        '--framework',
        'sveltekit',
        '--packages',
        '@molecule/app-auth',
      )
      expect(result).toMatchObject({
        project: 'sveltekit-app',
        type: 'app',
        framework: 'sveltekit',
      })

      const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as {
        scripts: Record<string, string>
        dependencies: Record<string, string>
        devDependencies: Record<string, string>
        molecule: { framework: string }
      }
      expect(pkg.molecule.framework).toBe('sveltekit')
      expect(pkg.scripts.dev).toBe('vite')
      expect(pkg.scripts.preview).toBe('vite preview')
      expect(pkg.scripts.start).toBe('node build/index.js')
      expect(pkg.scripts.typecheck).toBe(
        'svelte-kit sync && svelte-check --tsconfig ./tsconfig.json --fail-on-warnings',
      )
      expect(pkg.scripts.build).toBe(
        'svelte-kit sync && svelte-check --tsconfig ./tsconfig.json --fail-on-warnings && vite build',
      )
      expect(pkg.scripts.format).toContain('svelte')
      expect(pkg.dependencies).toHaveProperty('@molecule/app-svelte')
      expect(pkg.dependencies).toHaveProperty('@molecule/app-ui-svelte')
      expect(pkg.dependencies).toHaveProperty('@molecule/app-routing-sveltekit')
      expect(pkg.dependencies).toHaveProperty('@molecule/app-header-svelte')
      expect(pkg.devDependencies).toHaveProperty('@sveltejs/kit')
      expect(pkg.devDependencies).toHaveProperty('@sveltejs/adapter-node')
      expect(pkg.devDependencies).toHaveProperty('@tailwindcss/vite')
      expect(pkg.devDependencies).toHaveProperty('eslint-plugin-svelte')
      expect(pkg.devDependencies).toHaveProperty('prettier-plugin-svelte')
      expect(pkg.devDependencies).not.toHaveProperty('@sveltejs/adapter-static')
      expect(pkg.devDependencies).not.toHaveProperty('@molecule/app-vite-config-default')

      for (const [dep, version] of Object.entries({
        ...pkg.dependencies,
        ...pkg.devDependencies,
      })) {
        expect(version, `${dep} must use exact version pin`).not.toMatch(/^[~^]/)
      }

      expect(existsSync(join(root, 'svelte.config.js'))).toBe(false)
      expect(existsSync(join(root, 'vite.config.ts'))).toBe(true)
      expect(existsSync(join(root, 'eslint.config.js'))).toBe(true)
      expect(existsSync(join(root, 'src', 'app.html'))).toBe(true)
      expect(existsSync(join(root, 'src', 'hooks.server.ts'))).toBe(true)
      expect(existsSync(join(root, 'src', 'hooks.client.ts'))).toBe(true)
      expect(existsSync(join(root, 'src', 'lib', 'providers.ts'))).toBe(true)
      expect(existsSync(join(root, 'src', 'routes', '+layout.svelte'))).toBe(true)
      expect(existsSync(join(root, 'src', 'routes', '+layout.ts'))).toBe(true)
      expect(existsSync(join(root, 'src', 'routes', '+error.svelte'))).toBe(true)
      expect(existsSync(join(root, 'src', 'routes', '+page.svelte'))).toBe(true)
      expect(existsSync(join(root, 'src', 'routes', 'login', '+page.svelte'))).toBe(true)
      expect(existsSync(join(root, 'src', 'routes', 'signup', '+page.svelte'))).toBe(true)
      expect(existsSync(join(root, 'src', 'components', 'Header.test.ts'))).toBe(true)
      expect(existsSync(join(root, 'src', '__tests__', 'navigation.test.ts'))).toBe(true)

      const viteConfig = await readFile(join(root, 'vite.config.ts'), 'utf8')
      expect(viteConfig).toContain("from '@sveltejs/adapter-node'")
      expect(viteConfig).toContain("adapter({ out: 'build' })")
      expect(viteConfig).toContain('sveltekit({')
      expect(viteConfig).toContain('tailwindcss()')
      expect(viteConfig).toContain('noExternal: [/^@molecule\\//]')

      const hooksServer = await readFile(join(root, 'src', 'hooks.server.ts'), 'utf8')
      expect(hooksServer).toContain("'/api'")
      expect(hooksServer).toContain("'/health'")
      expect(hooksServer).toContain("'/socket.io'")
      expect(hooksServer).toContain('getSetCookie')

      const layoutTs = await readFile(join(root, 'src', 'routes', '+layout.ts'), 'utf8')
      expect(layoutTs).toContain('export const ssr = true')

      const layout = await readFile(join(root, 'src', 'routes', '+layout.svelte'), 'utf8')
      expect(layout).toContain('createSsrAuthClient')
      expect(layout).toContain('initializeAuth')
      expect(layout).toContain('onMount')
      expect(layout).not.toContain('ssr = false')

      const indexCss = await readFile(join(root, 'src', 'index.css'), 'utf8')
      expect(indexCss).toContain('@molecule/app-ui-svelte/dist')
      expect(indexCss).toContain("@import '@molecule/app-ui-tailwind/base.css';")

      // Check step planning strips redundant typecheck/prebuild from build and targets vite build.
      const packages = discoverPackages(root)
      const plan = planCheckSteps(packages, {
        steps: ['typecheck', 'lint', 'build', 'unit'],
        budgetMs: 60_000,
      })
      const byKind = Object.fromEntries(plan.steps.map((step) => [step.kind, step]))
      expect(byKind.typecheck?.command).toBe('npm run --silent typecheck')
      expect(byKind.lint?.command).toBe('npm run --silent lint')
      expect(byKind.build?.command).toContain('vite build')
      expect(byKind.unit?.command).toBe('CI=1 npm run --silent test')

      // Format check reports zero unformatted generated files (including .svelte files).
      expect(await unformattedGeneratedFiles(root)).toEqual([])
    },
  )

  it(
    'scaffolds a full-stack SvelteKit SSR project with optional settings, email, and footer routes',
    {
      timeout: 90_000,
    },
    async () => {
      const { root, result } = await runCreate(
        'sveltekit-fullstack',
        '--type',
        'full-stack',
        '--framework',
        'sveltekit',
        '--packages',
        '@molecule/api-database-sqlite,@molecule/api-resource-user,@molecule/app-settings-panel-svelte,@molecule/api-emails-resend,@molecule/app-footer-svelte',
      )
      expect(result).toMatchObject({
        project: 'sveltekit-fullstack',
        type: 'full-stack',
        framework: 'sveltekit',
      })
      expect(existsSync(join(root, 'api', 'package.json'))).toBe(true)
      expect(existsSync(join(root, 'app', 'svelte.config.js'))).toBe(false)
      expect(existsSync(join(root, 'app', 'vite.config.ts'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'routes', 'settings', '+page.svelte'))).toBe(true)
      expect(
        existsSync(join(root, 'app', 'src', 'routes', 'forgot-password', '+page.svelte')),
      ).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'routes', 'reset-password', '+page.svelte'))).toBe(
        true,
      )
      expect(existsSync(join(root, 'app', 'src', 'routes', 'about', '+page.svelte'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'components', 'SettingsPanel.svelte'))).toBe(true)

      const configTs = await readFile(join(root, 'app', 'src', 'lib', 'config.ts'), 'utf8')
      expect(configTs).toContain("import.meta.env?.VITE_API_URL || '/api'")
    },
  )
})
