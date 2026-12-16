/**
 * Nuxt (Vue SSR) scaffold contracts, templates, and check/format integration tests.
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
import { loadAppFrameworks } from '../registry.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

describe('Nuxt framework scaffolding', () => {
  let scratch: string

  beforeEach(async () => {
    scratch = await mkdtemp(join(tmpdir(), 'mlcl-nuxt-framework-'))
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

  it('registers nuxt in appFrameworks with exact pins and Nuxt bundler config', () => {
    const nuxt = loadAppFrameworks().nuxt
    expect(nuxt).toBeDefined()
    expect(nuxt.bundler).toBe('nuxt')
    expect(nuxt.uiFramework).toBe('vue')
    expect(nuxt.buildScript).toBe('nuxt prepare && vue-tsc --noEmit && nuxt build')
    expect(nuxt.typecheckScript).toBe('nuxt prepare && vue-tsc --noEmit')
    for (const [dep, version] of Object.entries({
      ...nuxt.dependencies,
      ...nuxt.devDependencies,
    })) {
      expect(version, `${dep} must be exact-pinned`).toMatch(/^\d+\.\d+\.\d+$/)
    }
    expect(nuxt.dependencies).toHaveProperty('nuxt')
    expect(nuxt.dependencies).toHaveProperty('vue')
    expect(nuxt.dependencies).toHaveProperty('vue-router')
    expect(nuxt.dependencies).toHaveProperty('h3')
    // Nuxt 4.7.1 requires vue@^3.5.46 and vue-router@^5.5.3; pinning lower
    // installs a second nested copy of @vue/runtime-core and breaks Plugin types
    // on `nuxtApp.vueApp.use(moleculePlugin, ...)`.
    const [vueMaj, vueMin, vuePatch] = nuxt.dependencies.vue.split('.').map(Number)
    expect(vueMaj > 3 || (vueMaj === 3 && (vueMin > 5 || (vueMin === 5 && vuePatch >= 46)))).toBe(
      true,
    )
    const [vrMaj, vrMin, vrPatch] = nuxt.dependencies['vue-router'].split('.').map(Number)
    expect(vrMaj > 5 || (vrMaj === 5 && (vrMin > 5 || (vrMin === 5 && vrPatch >= 3)))).toBe(true)
    expect(nuxt.devDependencies).toHaveProperty('vue-tsc')
    expect(nuxt.devDependencies).toHaveProperty('@vitejs/plugin-vue')
    expect(nuxt.devDependencies).toHaveProperty('eslint-plugin-vue')
    expect(nuxt.devDependencies).toHaveProperty('eslint-plugin-vuejs-accessibility')
    expect(nuxt.templateRequires).toContain('@molecule/app-vue')
    expect(nuxt.templateRequires).toContain('@molecule/app-routing-vue-router')
    expect(nuxt.templateRequires).toContain('@molecule/app-ui-vue')
    expect(nuxt.templateRequires).toContain('@molecule/app-header-vue')
    expect(nuxt.templateRequires).toContain('@molecule/app-shell-layout-vue')
  })

  it(
    'scaffolds a standalone Nuxt app with SSR-safe plugin, Nitro proxy middleware, and clean check/format wiring',
    {
      timeout: 90_000,
    },
    async () => {
      const { root, result } = await runCreate(
        'nuxt-app',
        '--type',
        'app',
        '--framework',
        'nuxt',
        '--packages',
        '@molecule/app-auth',
      )
      expect(result).toMatchObject({ project: 'nuxt-app', type: 'app', framework: 'nuxt' })

      const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as {
        scripts: Record<string, string>
        dependencies: Record<string, string>
        devDependencies: Record<string, string>
        molecule: { framework: string }
      }
      expect(pkg.molecule.framework).toBe('nuxt')
      expect(pkg.scripts.dev).toBe('nuxt dev')
      expect(pkg.scripts.preview).toBe('nuxt preview')
      expect(pkg.scripts.start).toBe('node .output/server/index.mjs')
      expect(pkg.scripts.typecheck).toBe('nuxt prepare && vue-tsc --noEmit')
      expect(pkg.scripts.build).toBe('nuxt prepare && vue-tsc --noEmit && nuxt build')
      expect(pkg.scripts.format).toContain('vue')
      expect(pkg.dependencies).toHaveProperty('nuxt')
      expect(pkg.dependencies).toHaveProperty('vue')
      expect(pkg.dependencies).toHaveProperty('vue-router')
      expect(pkg.dependencies).toHaveProperty('h3')
      expect(pkg.dependencies).toHaveProperty('@molecule/app-routing-vue-router')
      expect(pkg.dependencies).toHaveProperty('@molecule/app-vue')
      expect(pkg.devDependencies).toHaveProperty('vue-tsc')
      expect(pkg.devDependencies).toHaveProperty('@tailwindcss/vite')
      expect(pkg.devDependencies).toHaveProperty('eslint-plugin-vue')
      expect(pkg.devDependencies).not.toHaveProperty('vite')
      expect(pkg.devDependencies).not.toHaveProperty('@molecule/app-vite-config-default')

      for (const [dep, version] of Object.entries({
        ...pkg.dependencies,
        ...pkg.devDependencies,
      })) {
        expect(version, `${dep} must use exact version pin`).not.toMatch(/^[~^]/)
      }

      expect(existsSync(join(root, 'nuxt.config.ts'))).toBe(true)
      expect(existsSync(join(root, 'vitest.config.ts'))).toBe(true)
      expect(existsSync(join(root, 'eslint.config.js'))).toBe(true)
      expect(existsSync(join(root, 'vite.config.ts'))).toBe(false)
      expect(existsSync(join(root, 'index.html'))).toBe(false)
      expect(existsSync(join(root, 'src', 'vite-env.d.ts'))).toBe(false)
      expect(existsSync(join(root, 'src', 'app.vue'))).toBe(true)
      expect(existsSync(join(root, 'src', 'main.ts'))).toBe(true)
      expect(existsSync(join(root, 'src', 'plugins', 'molecule.ts'))).toBe(true)
      expect(existsSync(join(root, 'src', 'server', 'middleware', 'api-proxy.ts'))).toBe(true)
      expect(existsSync(join(root, 'src', 'layouts', 'default.vue'))).toBe(true)
      expect(existsSync(join(root, 'src', 'pages', 'index.vue'))).toBe(true)
      expect(existsSync(join(root, 'src', 'pages', 'login.vue'))).toBe(true)
      expect(existsSync(join(root, 'src', 'pages', 'signup.vue'))).toBe(true)
      expect(existsSync(join(root, 'src', 'pages', '[...slug].vue'))).toBe(true)
      expect(existsSync(join(root, 'src', 'components', 'Header.test.ts'))).toBe(true)
      expect(existsSync(join(root, 'src', '__tests__', 'navigation.test.ts'))).toBe(true)

      const nuxtConfig = await readFile(join(root, 'nuxt.config.ts'), 'utf8')
      expect(nuxtConfig).toContain("srcDir: 'src/'")
      expect(nuxtConfig).toContain("serverDir: 'src/server'")
      expect(nuxtConfig).toContain("css: ['~/index.css', '~/theme.css']")
      expect(nuxtConfig).toContain('plugins: [tailwindcss()]')

      const proxyMiddleware = await readFile(
        join(root, 'src', 'server', 'middleware', 'api-proxy.ts'),
        'utf8',
      )
      expect(proxyMiddleware).toContain("from 'h3'")
      expect(proxyMiddleware).toContain("'/api'")
      expect(proxyMiddleware).toContain("'/health'")
      expect(proxyMiddleware).toContain("'/socket.io'")
      expect(proxyMiddleware).toContain('getSetCookie')

      const plugin = await readFile(join(root, 'src', 'plugins', 'molecule.ts'), 'utf8')
      expect(plugin).toContain("from '@molecule/app-routing-vue-router'")
      expect(plugin).toContain('createVueRouter')
      expect(plugin).toContain('moleculePlugin')

      const appVue = await readFile(join(root, 'src', 'app.vue'), 'utf8')
      expect(appVue).toContain('data-mol-id="nuxt-shell"')
      expect(appVue).toContain('initializeAuth()')
      expect(appVue).toContain('<SessionReady')
      expect(appVue).toContain('<NuxtPage />')

      const tsconfig = JSON.parse(await readFile(join(root, 'tsconfig.json'), 'utf8')) as {
        include: string[]
        exclude: string[]
        compilerOptions: { jsx?: string }
      }
      expect(tsconfig.include).toContain('.nuxt/nuxt.d.ts')
      expect(tsconfig.exclude).toContain('.nuxt')
      expect(tsconfig.exclude).toContain('.output')
      expect(tsconfig.compilerOptions.jsx).toBe('preserve')

      // Check step planning strips redundant typecheck/prebuild from build and targets nuxt build.
      const packages = discoverPackages(root)
      const plan = planCheckSteps(packages, {
        steps: ['typecheck', 'lint', 'build', 'unit'],
        budgetMs: 60_000,
      })
      const byKind = Object.fromEntries(plan.steps.map((step) => [step.kind, step]))
      expect(byKind.typecheck?.command).toBe('npm run --silent typecheck')
      expect(byKind.lint?.command).toBe('npm run --silent lint')
      expect(byKind.build?.command).toContain('nuxt build')
      expect(byKind.unit?.command).toBe('CI=1 npm run --silent test')

      // Format check reports zero unformatted generated files.
      expect(await unformattedGeneratedFiles(root)).toEqual([])

      // Capability headers stamp cleanly into src/main.ts without breaking formatting.
      await stampCapabilitySourceHeaders(root)
      expect(existsSync(join(root, 'src', 'main.ts'))).toBe(true)
    },
  )

  it(
    'scaffolds a full-stack Nuxt project with optional settings, email, and footer routes',
    {
      timeout: 90_000,
    },
    async () => {
      const { root, result } = await runCreate(
        'nuxt-fullstack',
        '--type',
        'full-stack',
        '--framework',
        'nuxt',
        '--packages',
        '@molecule/api-database-sqlite,@molecule/api-resource-user,@molecule/app-settings-panel-vue,@molecule/api-emails-resend,@molecule/app-footer-vue',
      )
      expect(result).toMatchObject({
        project: 'nuxt-fullstack',
        type: 'full-stack',
        framework: 'nuxt',
      })
      expect(existsSync(join(root, 'api', 'package.json'))).toBe(true)
      expect(existsSync(join(root, 'app', 'nuxt.config.ts'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'pages', 'settings.vue'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'pages', 'forgot-password.vue'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'pages', 'reset-password.vue'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'pages', 'about.vue'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'components', 'SettingsPanel.vue'))).toBe(true)

      const configTs = await readFile(join(root, 'app', 'src', 'config.ts'), 'utf8')
      expect(configTs).toContain("import.meta.env?.NUXT_PUBLIC_API_URL || '/api'")
    },
  )
})
