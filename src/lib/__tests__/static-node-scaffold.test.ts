// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import type { Server } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

import type { StaticSiteConformanceTarget } from '@molecule/api-static-site/testing'

import { preflightPlaywrightReadiness } from '../check.js'
import { runStaticQualityChecks } from '../check-quality.js'
import { getMoleculeVersion } from '../registry.js'
import {
  createStaticNodeProject,
  ensureAgentsMd,
  ensureE2EManifest,
  ensureMoleculePeerClosure,
  ensureReadmeMd,
  ensureStaticNodeE2EFiles,
  STATIC_NODE_PACKAGES,
} from '../scaffold.js'
import {
  installStaticNodeTestDeps,
  installStaticSiteFromTarball,
  obtainStaticSiteCandidateTarball,
  resolveRealStaticSiteCandidate,
  tryResolveRealStaticSiteCandidate,
} from './static-node-test-deps.js'

const tempDirs: string[] = []

/**
 * Link or install real `@molecule/api-static-site` dependencies (failing closed when absent
 * unless `MLCL_TEST_STATIC_STUBS=1` is explicitly set).
 */
function linkStaticNodeTestDeps(dir: string): 'real-tarball' | 'real-workspace' | 'stubs' {
  return installStaticNodeTestDeps(dir)
}

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-static-node-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
})

describe('createStaticNodeProject (--type static --framework none)', () => {
  it('writes a lean 1-workspace Node static generator built on @molecule/* packages', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'my-notes')
    await ensureMoleculePeerClosure(dir)
    await ensureReadmeMd(dir, 'my-notes', 'static', 'none', [], { hasJwtKeys: false })
    await ensureAgentsMd(dir)

    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
      name: string
      type: string
      molecule: {
        projectType: string
        framework: string
        devServer: string
        runtime?: Record<string, unknown>
      }
      scripts: Record<string, string>
      dependencies: Record<string, string>
      devDependencies: Record<string, string>
    }

    expect(pkg.name).toBe('my-notes')
    expect(pkg.type).toBe('module')
    expect(pkg.molecule).toEqual({
      projectType: 'static',
      framework: 'none',
      devServer: 'script',
      runtime: {
        version: 1,
        projectKind: 'static',
        services: [
          {
            role: 'static',
            command: 'npm run dev',
            port: 4173,
            readyPath: '/',
            mountPath: '/',
            dependsOn: [],
            portEnv: ['PORT', 'APP_PORT'],
          },
        ],
      },
    })
    expect(pkg.scripts).toMatchObject({
      dev: 'tsx watch --clear-screen=false --exclude dist --exclude ".dist-*" --exclude ".dist-staging-*" --exclude ".cache" --exclude ".*-cache" --exclude test-results --exclude playwright-report src/dev.ts',
      build: 'tsx src/build.ts',
      typecheck: 'tsc --noEmit',
      lint: 'eslint . --max-warnings 0',
      test: 'vitest run',
    })

    // Exact pins (no ^ or ~) for every Molecule dependency.
    for (const name of STATIC_NODE_PACKAGES) {
      expect(pkg.dependencies[name]).toBeDefined()
      expect(pkg.dependencies[name]).not.toMatch(/^[\^~]/)
    }
    expect(pkg.dependencies['@molecule/api-static-site']).toBe(
      getMoleculeVersion('@molecule/api-static-site'),
    )
    expect(pkg.dependencies['@molecule/api-sitemap']).toBeDefined()
    // Direct runtime dependency of @molecule/api-static-site (not a peerDependency) and unused
    // companion locale bonds are NOT synthesized into root package.json on framework-free static-node.
    expect(pkg.dependencies['@molecule/api-sitemap-xml']).toBeUndefined()
    expect(pkg.dependencies['@molecule/api-static-verify']).toBeUndefined()
    expect(Object.keys(pkg.dependencies).filter((d) => d.includes('-locales-'))).toEqual([])
    expect(pkg.devDependencies['@molecule/eslint-config']).toBeDefined()

    // Single root layout: no nested app/ or api/ workspaces, no Vite/React bloat.
    expect(existsSync(join(dir, 'app'))).toBe(false)
    expect(existsSync(join(dir, 'api'))).toBe(false)
    expect(existsSync(join(dir, 'src', 'site.ts'))).toBe(true)
    expect(existsSync(join(dir, 'src', 'content.ts'))).toBe(true)
    expect(existsSync(join(dir, 'src', 'render.ts'))).toBe(true)
    expect(existsSync(join(dir, 'src', 'site-hooks.ts'))).toBe(true)
    expect(existsSync(join(dir, 'src', 'build.ts'))).toBe(true)
    expect(existsSync(join(dir, 'src', 'dev.ts'))).toBe(true)
    expect(existsSync(join(dir, 'public', 'site.css'))).toBe(true)
    expect(existsSync(join(dir, 'public', 'site.js'))).toBe(true)
    expect(existsSync(join(dir, 'posts', 'welcome.md'))).toBe(true)
    expect(existsSync(join(dir, 'vitest.config.ts'))).toBe(true)
    expect(existsSync(join(dir, 'src', '__tests__', 'build.test.ts'))).toBe(true)
    const vitestConfig = readFileSync(join(dir, 'vitest.config.ts'), 'utf8')
    expect(vitestConfig).toContain('**/dist/**')
    expect(vitestConfig).toContain('**/e2e/**')

    const buildTs = readFileSync(join(dir, 'src', 'build.ts'), 'utf8')
    expect(buildTs).toContain("from '@molecule/api-static-site'")
    expect(buildTs).toContain('mergeBuildSiteHooks')
    expect(buildTs).toContain('verifyStagedOutput')
    expect(buildTs.split('\n').length).toBeLessThan(80)
    const renderTs = readFileSync(join(dir, 'src', 'render.ts'), 'utf8')
    expect(renderTs).toContain('<script src=')
    expect(renderTs).not.toContain('<script>${')
    const devTs = readFileSync(join(dir, 'src', 'dev.ts'), 'utf8')
    expect(devTs).toContain("from '@molecule/api-static-site/dev'")
    expect(devTs).toContain('startStaticDevServer')
    expect(devTs).toContain('createStaticPreviewServer')
    expect(devTs).toContain('siteHooks.watchDirs')
    expect(devTs).toContain('build: () => buildSite()')
    expect(devTs).not.toContain('buildSite({}, siteHooks)')
    expect(devTs.split('\n').length).toBeLessThan(80)
    const envExample = readFileSync(join(dir, '.env.example'), 'utf8')
    expect(envExample).toContain('MOUNT_BASE_PATH=false')
    const siteTs = readFileSync(join(dir, 'src', 'site.ts'), 'utf8')
    expect(siteTs).toContain("from '@molecule/api-static-site'")
    expect(siteTs).toContain('resolveMountedDir')
    expect(siteTs).toContain('normalizeBasePath')
    expect(siteTs).toContain('normalizeSiteUrl')
    const contentTs = readFileSync(join(dir, 'src', 'content.ts'), 'utf8')
    const siteHooksTs = readFileSync(join(dir, 'src', 'site-hooks.ts'), 'utf8')
    const totalSrcBytes = [siteTs, siteHooksTs, buildTs, devTs, contentTs, renderTs].reduce(
      (sum, src) => sum + Buffer.byteLength(src, 'utf8'),
      0,
    )
    expect(totalSrcBytes).toBeLessThan(26_000)
    for (const src of [siteTs, siteHooksTs, buildTs, devTs, contentTs, renderTs]) {
      expect(src).not.toContain('\u2014')
    }
    const tsconfig = JSON.parse(readFileSync(join(dir, 'tsconfig.json'), 'utf8')) as {
      compilerOptions: { lib: string[] }
    }
    expect(tsconfig.compilerOptions.lib).toEqual(expect.arrayContaining(['ES2023', 'DOM']))

    // Static quality checks report zero errors and zero unused-package/unbonded-core warnings.
    const qc = runStaticQualityChecks(dir, dir)
    expect(qc.errors).toEqual([])
    expect(
      qc.warnings.filter(
        (w) =>
          w.message.includes('never imported in this workspace') ||
          w.message.includes('installed without a provider bond'),
      ),
    ).toEqual([])

    // Compact static-node AGENTS.md (Wave 34 P0.2) and README.md.
    const agentsMd = readFileSync(join(dir, 'AGENTS.md'), 'utf8')
    expect(Buffer.byteLength(agentsMd, 'utf8')).toBeLessThanOrEqual(1_600)
    expect(agentsMd).toContain('--type static --framework none')
    expect(agentsMd).toContain(
      'search_packages({ query: "<interaction>", stack: "app", framework: "none" })',
    )
    expect(agentsMd).not.toContain('prerender.mjs')
    expect(agentsMd).toContain('src/{site,content,render,site-hooks,build,dev}.ts')
    expect(agentsMd).toContain('preflight-browser,e2e')
    expect(agentsMd).not.toContain('\u2014')
    const readmeMd = readFileSync(join(dir, 'README.md'), 'utf8')
    expect(readmeMd).toContain('http://127.0.0.1:4173')

    // Generated build.test.ts delegates to @molecule/api-static-site/testing in 2-4 KB,
    // verifies site.css (not styles.css), and exports reusable fixture construction.
    const buildTestTs = readFileSync(join(dir, 'src', '__tests__', 'build.test.ts'), 'utf8')
    const buildTestBytes = Buffer.byteLength(buildTestTs, 'utf8')
    expect(buildTestBytes).toBeGreaterThanOrEqual(2_000)
    expect(buildTestBytes).toBeLessThanOrEqual(4_096)
    expect(buildTestTs).toContain("from '@molecule/api-static-site/testing'")
    expect(buildTestTs).toContain('registerStaticSiteConformanceSuite')
    expect(buildTestTs).toContain('createStaticSiteFixtureManager')
    expect(buildTestTs).toContain('export function makeFixture')
    expect(buildTestTs).toContain("stylesheetPath: 'site.css'")
    expect(buildTestTs).toContain("'site.css':")
    expect(buildTestTs).not.toContain('styles.css')
    expect(buildTestTs).not.toContain('\u2014')
  })

  it('includes extra --packages in root dependencies alongside defaults', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'ai-notes', ['@molecule/api-ai-openai'])
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>
    }
    expect(pkg.dependencies['@molecule/api-ai-openai']).toBeDefined()
    expect(pkg.dependencies['@molecule/api-ai']).toBeDefined()
    expect(pkg.dependencies['@molecule/api-content-markdown']).toBeDefined()
  })

  it('exposes typed Post.blocks/sourcePath and scaffolds runnable Playwright E2E files when enabled', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'e2e-notes')
    await ensureE2EManifest(dir)
    await ensureStaticNodeE2EFiles(dir)

    const contentTs = readFileSync(join(dir, 'src', 'content.ts'), 'utf8')
    expect(contentTs).toContain('parseMarkdownBlocks')
    expect(contentTs).toContain('blocks: MarkdownBlock[]')
    expect(contentTs).toContain('sourcePath: string')
    expect(contentTs).not.toContain('function checkDate')
    const siteHooksTs = readFileSync(join(dir, 'src', 'site-hooks.ts'), 'utf8')
    expect(siteHooksTs).toContain('@molecule/api-static-verify')
    expect(siteHooksTs).toContain('http://localhost:3000')
    expect(siteHooksTs).not.toContain('\u2014')

    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>
      devDependencies: Record<string, string>
    }
    expect(pkg.scripts['test:e2e']).toBe('playwright test')
    expect(pkg.devDependencies['@playwright/test']).toBeDefined()
    expect(pkg.devDependencies['@molecule/app-e2e']).toBeDefined()
    expect(existsSync(join(dir, 'playwright.config.ts'))).toBe(true)
    expect(existsSync(join(dir, 'e2e', 'bonds.ts'))).toBe(true)
    expect(existsSync(join(dir, 'e2e', 'global-setup.ts'))).toBe(true)
    expect(existsSync(join(dir, 'e2e', 'smoke.spec.ts'))).toBe(true)
    const pwConfig = readFileSync(join(dir, 'playwright.config.ts'), 'utf8')
    expect(pwConfig).toContain('npm run build && npx tsx src/dev.ts --no-watch')
    expect(pwConfig).toContain("import { resolveSiteConfig } from './src/site.js'")
    expect(pwConfig).toContain('url: serverUrl')
    expect(pwConfig).toContain('reuseExistingServer: false')
    expect(pwConfig).toContain('PLAYWRIGHT_BASE_URL')
    expect(pwConfig).toContain('BASE_URL')
    expect(pwConfig).toContain('baseURL: resolveBaseURL(externalBase, serverUrl, site.basePath)')
    expect(pwConfig).not.toContain('execFileSync')
    expect(pwConfig).not.toContain('resolveIsolatedPort')
    expect(pwConfig).not.toContain('\u2014')
    const smokeSpec = readFileSync(join(dir, 'e2e', 'smoke.spec.ts'), 'utf8')
    expect(smokeSpec).toContain("const response = await page.goto('./')")
    expect(smokeSpec).toContain('expect(response?.status() ?? 200).toBeLessThan(400)')
    expect(smokeSpec).not.toContain("await page.goto('/')")
    expect(smokeSpec).toContain("getByRole('navigation', { name: 'Primary' })")
    expect(smokeSpec).toContain("getByRole('link', { name: 'Posts' })")
    expect(smokeSpec).not.toContain('/api/users/me')
    expect(smokeSpec).not.toContain('AuthGuard')
    expect(smokeSpec).not.toContain('\u2014')
  })

  it('derives Playwright baseURL and webServer.url from resolveSiteConfig (BASE_PATH, PORT, APP_BASE, PLAYWRIGHT_BASE_URL, BASE_URL) and isolates from stale previews', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'pw-basepath')
    await ensureE2EManifest(dir)
    await ensureStaticNodeE2EFiles(dir)
    linkStaticNodeTestDeps(dir)

    const pwConfigSrc = readFileSync(join(dir, 'playwright.config.ts'), 'utf8')
    const ts = await import('typescript')
    const loadConfig = async (
      env: Record<string, string | undefined>,
    ): Promise<{
      use?: { baseURL?: string }
      webServer?: {
        url?: string
        reuseExistingServer?: boolean
        env?: Record<string, string>
        command?: string
      }
    }> => {
      const envKeys = [
        'BASE_PATH',
        'PORT',
        'APP_PORT',
        'APP_BASE',
        'PLAYWRIGHT_BASE_URL',
        'BASE_URL',
        'PLAYWRIGHT_STATIC_PORT',
        'MLCL_CHECK_ISOLATED_E2E',
        'MOL_E2E_ISOLATED',
        'MLCL_CHECK_BUILT',
        'MOL_E2E_PROVIDER',
      ]
      const saved: Record<string, string | undefined> = {}
      for (const key of envKeys) {
        saved[key] = process.env[key]
        if (env[key] === undefined) delete process.env[key]
        else process.env[key] = env[key]
      }
      const prevCwd = process.cwd()
      process.chdir(dir)
      try {
        const siteMod = await import(
          `${pathToFileURL(join(dir, 'src', 'site.ts')).href}?t=${Date.now()}`
        )
        const { outputText } = ts.transpileModule(pwConfigSrc, {
          compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
        })
        const exports: {
          default?: {
            use?: { baseURL?: string }
            webServer?: {
              url?: string
              reuseExistingServer?: boolean
              env?: Record<string, string>
              command?: string
            }
          }
        } = {}
        new Function('require', 'exports', outputText)((spec: string) => {
          if (spec === '@playwright/test') {
            return { defineConfig: (cfg: unknown) => cfg, devices: { 'Desktop Chrome': {} } }
          }
          if (spec === '@molecule/app-e2e') {
            return { e2eRunnerDefaults: () => ({}), resolveE2EProviderName: () => 'playwright' }
          }
          if (spec === './src/site.js') return siteMod
          throw new Error(`Unexpected import: ${spec}`)
        }, exports)
        return exports.default!
      } finally {
        process.chdir(prevCwd)
        for (const [key, value] of Object.entries(saved)) {
          if (value === undefined) delete process.env[key]
          else process.env[key] = value
        }
      }
    }

    const rootCfg = await loadConfig({})
    expect(rootCfg.use?.baseURL).toBe('http://127.0.0.1:4173/')
    expect(rootCfg.webServer?.url).toBe('http://127.0.0.1:4173/')
    expect(rootCfg.webServer?.reuseExistingServer).toBe(false)
    expect(rootCfg.webServer?.env?.PORT).toBe('4173')

    const subpathCfg = await loadConfig({ BASE_PATH: '/blog/', PORT: '4321' })
    expect(subpathCfg.use?.baseURL).toBe('http://127.0.0.1:4321/blog/')
    expect(subpathCfg.webServer?.url).toBe('http://127.0.0.1:4321/blog/')
    expect(subpathCfg.webServer?.reuseExistingServer).toBe(false)
    expect(subpathCfg.webServer?.env?.PORT).toBe('4321')

    // Explicit PLAYWRIGHT_BASE_URL and BASE_URL preserve external targets and omit webServer.
    const playwrightBaseCfg = await loadConfig({
      BASE_PATH: '/blog/',
      PLAYWRIGHT_BASE_URL: 'https://staging.example.com/blog',
    })
    expect(playwrightBaseCfg.use?.baseURL).toBe('https://staging.example.com/blog/')
    expect(playwrightBaseCfg.webServer).toBeUndefined()

    const baseUrlCfg = await loadConfig({
      BASE_PATH: '/docs/',
      BASE_URL: 'http://127.0.0.1:5050',
    })
    expect(baseUrlCfg.use?.baseURL).toBe('http://127.0.0.1:5050/docs/')
    expect(baseUrlCfg.webServer).toBeUndefined()

    // Isolated E2E runs select a deterministic non-racy port distinct from the live preview port
    // without spawning a bind-and-close socket probe, and preserve explicit supervisor ports
    // (PLAYWRIGHT_STATIC_PORT / APP_PORT) and MLCL_CHECK_BUILT.
    const isolatedCfg = await loadConfig({
      PORT: '4173',
      BASE_PATH: '/handbook/',
      MLCL_CHECK_ISOLATED_E2E: '1',
      MLCL_CHECK_BUILT: '1',
    })
    expect(isolatedCfg.webServer).toBeDefined()
    expect(isolatedCfg.webServer?.reuseExistingServer).toBe(false)
    expect(isolatedCfg.webServer?.command).toBe('npx tsx src/dev.ts --no-watch')
    expect(isolatedCfg.webServer?.env?.PORT).toBeDefined()
    expect(isolatedCfg.webServer?.env?.PORT).not.toBe('4173')
    expect(Number(isolatedCfg.webServer?.env?.PORT)).toBeGreaterThanOrEqual(49_152)
    expect(isolatedCfg.use?.baseURL).toBe(
      `http://127.0.0.1:${isolatedCfg.webServer?.env?.PORT}/handbook/`,
    )
    expect(isolatedCfg.webServer?.url).toBe(isolatedCfg.use?.baseURL)

    const supervisorAssignedCfg = await loadConfig({
      PORT: '4173',
      APP_PORT: '52345',
      BASE_PATH: '/handbook/',
      MLCL_CHECK_ISOLATED_E2E: '1',
    })
    expect(supervisorAssignedCfg.webServer?.env?.PORT).toBe('52345')
    expect(supervisorAssignedCfg.use?.baseURL).toBe('http://127.0.0.1:52345/handbook/')

    const inheritedWorkerCfg = await loadConfig({
      PORT: '4173',
      PLAYWRIGHT_STATIC_PORT: '53456',
      BASE_PATH: '/handbook/',
    })
    expect(inheritedWorkerCfg.webServer?.env?.PORT).toBe('53456')
    expect(inheritedWorkerCfg.use?.baseURL).toBe('http://127.0.0.1:53456/handbook/')

    const originAppBase = await loadConfig({
      BASE_PATH: '/blog/',
      APP_BASE: 'http://127.0.0.1:5000',
    })
    expect(originAppBase.use?.baseURL).toBe('http://127.0.0.1:5000/blog/')
    expect(originAppBase.webServer).toBeUndefined()

    const originSlashAppBase = await loadConfig({
      BASE_PATH: '/blog/',
      APP_BASE: 'http://127.0.0.1:5000/',
    })
    expect(originSlashAppBase.use?.baseURL).toBe('http://127.0.0.1:5000/blog/')
    expect(originSlashAppBase.webServer).toBeUndefined()

    const rootAppBase = await loadConfig({
      BASE_PATH: '/',
      APP_BASE: 'http://127.0.0.1:5000',
    })
    expect(rootAppBase.use?.baseURL).toBe('http://127.0.0.1:5000')

    // Round-23 MEDIUM 10: subpath APP_BASE with default `BASE_PATH=/` still appends trailing `/`
    // so `page.goto('./')` resolves to `/team/` rather than `/` (404).
    const subpathWithRootBase = await loadConfig({
      BASE_PATH: '/',
      APP_BASE: 'https://example.com/team',
    })
    expect(subpathWithRootBase.use?.baseURL).toBe('https://example.com/team/')

    // Round-24 MEDIUM 9: dotted deployment directories (`/v1.2`) append `/` for both
    // `BASE_PATH=/v1.2/` and `BASE_PATH=/`, while genuine file URLs (`index.html`) stay unchanged.
    const dottedWithBase = await loadConfig({
      BASE_PATH: '/v1.2/',
      APP_BASE: 'https://example.com/v1.2',
    })
    expect(dottedWithBase.use?.baseURL).toBe('https://example.com/v1.2/')

    const dottedWithRootBase = await loadConfig({
      BASE_PATH: '/',
      APP_BASE: 'https://example.com/v1.2',
    })
    expect(dottedWithRootBase.use?.baseURL).toBe('https://example.com/v1.2/')

    // Round-25 LOW 1: versioned deployment paths (`/app.v2`, `/release.rc1`) append `/` even with
    // `BASE_PATH=/`, while genuine document/asset extensions (`index.html`) stay unchanged.
    const versionedAppDir = await loadConfig({
      BASE_PATH: '/',
      APP_BASE: 'https://example.com/app.v2',
    })
    expect(versionedAppDir.use?.baseURL).toBe('https://example.com/app.v2/')

    const fileUrlAppBase = await loadConfig({
      BASE_PATH: '/',
      APP_BASE: 'https://example.com/team/index.html',
    })
    expect(fileUrlAppBase.use?.baseURL).toBe('https://example.com/team/index.html')

    // Round-22 HIGH 5: subpath APP_BASE without trailing slash appends `/` so `page.goto('./')`
    // resolves to `/blog/` rather than falling back to `/` (404).
    const explicitAppBase = await loadConfig({
      BASE_PATH: '/blog/',
      APP_BASE: 'http://127.0.0.1:5000/blog',
    })
    expect(explicitAppBase.use?.baseURL).toBe('http://127.0.0.1:5000/blog/')

    const nonUrlAppBase = await loadConfig({
      BASE_PATH: '/blog/',
      APP_BASE: 'custom-preview-host',
    })
    expect(nonUrlAppBase.use?.baseURL).toBe('custom-preview-host')

    // Round-18/21: standard `new URL()` handles uppercase scheme, IPv6, IPv4-mapped IPv6, and
    // leaves malformed hosts (`https://bad host`, `https://[dead]/`) unchanged.
    const upperOriginAppBase = await loadConfig({
      BASE_PATH: '/docs/',
      APP_BASE: 'HTTPS://e.test/',
    })
    expect(upperOriginAppBase.use?.baseURL).toBe('https://e.test/docs/')

    const badHostAppBase = await loadConfig({
      BASE_PATH: '/docs/',
      APP_BASE: 'https://bad host',
    })
    expect(badHostAppBase.use?.baseURL).toBe('https://bad host')

    const ipv6AppBase = await loadConfig({
      BASE_PATH: '/docs/',
      APP_BASE: 'http://[::1]:5000/',
    })
    expect(ipv6AppBase.use?.baseURL).toBe('http://[::1]:5000/docs/')

    const ipv4MappedIpv6 = await loadConfig({
      BASE_PATH: '/docs/',
      APP_BASE: 'https://[::ffff:192.0.2.1]/',
    })
    expect(ipv4MappedIpv6.use?.baseURL).toBe('https://[::ffff:c000:201]/docs/')

    const invalidIpv6 = await loadConfig({
      BASE_PATH: '/docs/',
      APP_BASE: 'https://[dead]/',
    })
    expect(invalidIpv6.use?.baseURL).toBe('https://[dead]/')

    // Round-21 MEDIUM 11 & Round-22 MEDIUM 10: unencoded `BASE_PATH='/my docs/'` canonicalizes to
    // `/my%20docs/`, while path-safe `/@alice/` and `/C++/` stay unencoded (matching browsers).
    const spacedBase = await loadConfig({
      BASE_PATH: '/my docs/',
      PORT: '4173',
    })
    expect(spacedBase.use?.baseURL).toBe('http://127.0.0.1:4173/my%20docs/')
    expect(spacedBase.webServer?.url).toBe('http://127.0.0.1:4173/my%20docs/')

    const aliceBase = await loadConfig({
      BASE_PATH: '/@alice/',
      PORT: '4173',
    })
    expect(aliceBase.use?.baseURL).toBe('http://127.0.0.1:4173/@alice/')

    const cppBase = await loadConfig({
      BASE_PATH: '/C++/',
      PORT: '4173',
    })
    expect(cppBase.use?.baseURL).toBe('http://127.0.0.1:4173/C++/')
  })

  it('applies siteHooks by default in programmatic buildSite() and merges partial hook overrides without dropping defaults', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'hook-parity')

    const buildTs = readFileSync(join(dir, 'src', 'build.ts'), 'utf8')
    expect(buildTs).toContain('mergeBuildSiteHooks')
    expect(buildTs).toContain('mergeBuildSiteHooks(siteHooks, hooks)')
    expect(buildTs).toContain('if (isMain) {\n  buildSite()')

    const siteHooksTs = readFileSync(join(dir, 'src', 'site-hooks.ts'), 'utf8')
    expect(siteHooksTs).toContain('export function defineSiteHooks')

    linkStaticNodeTestDeps(dir)

    // Execute the generated build.ts & site-hooks.ts against a real post fixture.
    const postsDir = join(dir, 'posts')
    const publicDir = join(dir, 'public')
    mkdirSync(postsDir, { recursive: true })
    mkdirSync(publicDir, { recursive: true })
    writeFileSync(
      join(postsDir, 'alpha.md'),
      '---\ntitle: Alpha\ndate: 2026-06-01\ndescription: First post\ntags: [notes]\n---\n\nHello body.\n',
    )

    const buildMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'build.ts')).href}?t=${Date.now()}`
    )) as {
      buildSite: (
        overrides?: Record<string, unknown>,
        hooks?: Record<string, unknown>,
      ) => Promise<{ outDir: string; postCount: number; tagCount: number; fileCount: number }>
      mergeBuildSiteHooks: (
        base: Record<string, unknown>,
        overrides?: Record<string, unknown>,
      ) => Record<string, unknown>
    }
    const hooksMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'site-hooks.ts')).href}?t=${Date.now()}`
    )) as {
      siteHooks: Record<string, unknown>
    }

    const validatedByDefault: string[] = []
    hooksMod.siteHooks.routes = {
      postPath: (slug: string) => `/articles/${encodeURIComponent(slug)}/`,
    }
    hooksMod.siteHooks.enrichPosts = (posts: Array<{ title: string }>) =>
      posts.map((p) => ({ ...p, title: `${p.title} [enriched]` }))
    hooksMod.siteHooks.renderPost = async ({
      defaultRender,
    }: {
      defaultRender: () => Promise<string> | string
    }) => `${await defaultRender()}\n<!-- default-hook-render -->`
    hooksMod.siteHooks.extraFiles = () => ({ 'provenance.json': '{"ok":true}\n' })
    hooksMod.siteHooks.validateDist = (stagingDir: string) => {
      validatedByDefault.push(stagingDir)
    }

    // 1. Programmatic buildSite() with NO hooks arg applies project siteHooks (CLI/dev parity).
    const out1 = join(dir, 'dist-default')
    await buildMod.buildSite({ rootDir: dir, postsDir, publicDir, outDir: out1 })
    const postHtml1 = readFileSync(join(out1, 'articles', 'alpha', 'index.html'), 'utf8')
    expect(postHtml1).toContain('Alpha [enriched]')
    expect(postHtml1).toContain('<!-- default-hook-render -->')
    expect(existsSync(join(out1, 'site.css'))).toBe(true)
    expect(postHtml1).toContain('/site.css')
    expect(existsSync(join(out1, 'provenance.json'))).toBe(true)
    expect(validatedByDefault).toHaveLength(1)

    // 1b. renderLayout emits headStyles BEFORE site.css and headExtra AFTER site.css.
    const renderMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'render.ts')).href}?t=${Date.now()}`
    )) as {
      renderLayout: (options: Record<string, unknown>) => string
    }
    const siteMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'site.ts')).href}?t=${Date.now()}`
    )) as {
      resolveSiteConfig: (overrides?: Record<string, unknown>) => Record<string, unknown>
      normalizeSiteUrl: (raw?: string) => string
    }
    expect(siteMod.normalizeSiteUrl('https://notes.example.com/')).toBe('https://notes.example.com')
    expect(() => siteMod.normalizeSiteUrl('javascript:alert(1)')).toThrow(/Invalid SITE_URL/)
    const credUrl = ['https://', 'user', ':', 'pass', '@example.com'].join('')
    expect(() => siteMod.normalizeSiteUrl(credUrl)).toThrow(/Invalid SITE_URL/)
    expect(() => siteMod.normalizeSiteUrl('https://example.com/subpath')).toThrow(
      /Invalid SITE_URL/,
    )
    const layoutHtml = renderMod.renderLayout({
      site: siteMod.resolveSiteConfig({ rootDir: dir, basePath: '/blog/' }),
      title: 'Ordering Check',
      description: 'Checks head style ordering.',
      canonicalPath: 'posts/alpha/',
      headStyles: '<style id="base-notes">.mn { color: gray; }</style>',
      headExtra: '<meta name="x-after-css" content="1" />',
      body: '<p>Content</p>',
    })
    const headStylesAt = layoutHtml.indexOf('<style id="base-notes">')
    const siteCssAt = layoutHtml.indexOf('<link rel="stylesheet" href="/blog/site.css" />')
    const headExtraAt = layoutHtml.indexOf('<meta name="x-after-css" content="1" />')
    expect(headStylesAt).toBeGreaterThan(-1)
    expect(siteCssAt).toBeGreaterThan(headStylesAt)
    expect(headExtraAt).toBeGreaterThan(siteCssAt)
    expect(layoutHtml).toContain('<script src="/blog/site.js" defer></script>')
    // Strict CSP: zero inline <script> blocks exist in the rendered HTML shell.
    // Theme restoration and toggling live in the external public/site.js script.
    const inlineScripts = [
      ...layoutHtml.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi),
    ]
    expect(inlineScripts).toHaveLength(0)
    const siteJsSrc = readFileSync(join(dir, 'public', 'site.js'), 'utf8')
    const runExternalThemeScript = (
      getItem: (key: string) => string | null,
    ): string | undefined => {
      const dataset: Record<string, string> = {}
      const fn = new Function('localStorage', 'document', 'window', siteJsSrc)
      fn(
        { getItem, setItem: () => undefined },
        {
          documentElement: { dataset },
          readyState: 'complete',
          querySelector: () => null,
        },
        {},
      )
      return dataset.theme
    }
    expect(runExternalThemeScript(() => 'dark')).toBe('dark')
    expect(runExternalThemeScript(() => 'light')).toBe('light')
    expect(runExternalThemeScript(() => 'system')).toBeUndefined()
    expect(runExternalThemeScript(() => null)).toBeUndefined()
    expect(
      runExternalThemeScript(() => {
        throw new Error('storage disabled')
      }),
    ).toBeUndefined()

    // Reserved/unsafe post slugs fail loudly during content loading.
    const badPostsDir = join(dir, 'bad-posts')
    mkdirSync(badPostsDir, { recursive: true })
    writeFileSync(
      join(badPostsDir, 'about.md'),
      '---\ntitle: Reserved\ndate: 2026-06-01\n---\n\nBody.\n',
    )
    await expect(
      buildMod.buildSite({
        rootDir: dir,
        postsDir: badPostsDir,
        publicDir,
        outDir: join(dir, 'dist-bad-slug'),
      }),
    ).rejects.toThrow(/Reserved post slug/)

    // 2. Partial hook override (nested routes.tagPath + custom validateDist) preserves all other siteHooks!
    const customValidated: string[] = []
    const out2 = join(dir, 'dist-partial')
    await buildMod.buildSite(
      { rootDir: dir, postsDir, publicDir, outDir: out2 },
      {
        routes: { tagPath: (tag: string) => `/t/${encodeURIComponent(tag)}/` },
        validateDist: (stagingDir: string) => {
          customValidated.push(stagingDir)
        },
      },
    )
    const postHtml2 = readFileSync(join(out2, 'articles', 'alpha', 'index.html'), 'utf8')
    expect(postHtml2).toContain('Alpha [enriched]')
    expect(postHtml2).toContain('<!-- default-hook-render -->')
    expect(existsSync(join(out2, 't', 'notes', 'index.html'))).toBe(true)
    expect(existsSync(join(out2, 'provenance.json'))).toBe(true)
    expect(customValidated).toHaveLength(1)
    expect(validatedByDefault).toHaveLength(1)

    // 3. Explicit undefined fields in partial override do not erase base hooks.
    const merged = buildMod.mergeBuildSiteHooks(
      { routes: { postPath: () => '/a/' }, extraFiles: () => ({ 'a.txt': '1' }) },
      { routes: { postPath: undefined, tagPath: () => '/t/' }, extraFiles: undefined },
    )
    expect(typeof (merged.routes as { postPath?: unknown }).postPath).toBe('function')
    expect(typeof (merged.routes as { tagPath?: unknown }).tagPath).toBe('function')
    expect(typeof merged.extraFiles).toBe('function')

    // 4. verifyStagedOutput rejects broken local <img src>, broken internal <a href>, and leaked
    //    configured env secrets (naming only the env var name, never the value), while accepting
    //    valid BASE_PATH=/blog/ output.
    hooksMod.siteHooks.routes = undefined
    hooksMod.siteHooks.enrichPosts = undefined
    hooksMod.siteHooks.renderPost = undefined
    hooksMod.siteHooks.extraFiles = undefined
    hooksMod.siteHooks.validateDist = undefined

    const outValid = join(dir, 'dist-basepath-valid')
    await buildMod.buildSite({
      rootDir: dir,
      postsDir,
      publicDir,
      outDir: outValid,
      basePath: '/blog/',
    })
    expect(existsSync(join(outValid, 'posts', 'alpha', 'index.html'))).toBe(true)

    const outBrokenImg = join(dir, 'dist-broken-img')
    await expect(
      buildMod.buildSite(
        { rootDir: dir, postsDir, publicDir, outDir: outBrokenImg, basePath: '/blog/' },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              '<img src="/blog/missing-pic.png" /></body>',
            ),
        },
      ),
    ).rejects.toThrow(/Broken local image.*posts\/alpha\/index\.html.*\/blog\/missing-pic\.png/)

    const outBrokenLink = join(dir, 'dist-broken-link')
    await expect(
      buildMod.buildSite(
        { rootDir: dir, postsDir, publicDir, outDir: outBrokenLink, basePath: '/blog/' },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              '<a href="/blog/no-such-page/">Broken</a></body>',
            ),
        },
      ),
    ).rejects.toThrow(
      /Broken local internal link.*posts\/alpha\/index\.html.*\/blog\/no-such-page\//,
    )

    const prevDeepSeek = process.env.DEEPSEEK_API_KEY
    const mockSecret = ['mock', 'secret', randomBytes(12).toString('hex')].join('-')
    process.env.DEEPSEEK_API_KEY = mockSecret
    try {
      const outLeak = join(dir, 'dist-secret-leak')
      let leakErr: Error | undefined
      try {
        await buildMod.buildSite(
          { rootDir: dir, postsDir, publicDir, outDir: outLeak, basePath: '/blog/' },
          {
            extraFiles: () => ({ 'leaked.json': JSON.stringify({ key: mockSecret }) }),
          },
        )
      } catch (err) {
        leakErr = err as Error
      }
      expect(leakErr).toBeDefined()
      expect(leakErr!.message).toContain('DEEPSEEK_API_KEY')
      expect(leakErr!.message).toContain('leaked.json')
      expect(leakErr!.message).not.toContain(mockSecret)
    } finally {
      if (prevDeepSeek === undefined) delete process.env.DEEPSEEK_API_KEY
      else process.env.DEEPSEEK_API_KEY = prevDeepSeek
    }

    // 5. H6 + H7 + M12 regression probes: secret-first ordering, error redaction, explicit public
    //    env allowlist, short (>=8) secrets, encoded/escaped secrets, all text extensions,
    //    symlink rejection, post-validateDist verification, and HTML parser / srcset / basePath /
    //    navigation-vs-asset / fragment / uppercase .HTML / same-origin checks.
    const eslintCfg = readFileSync(join(dir, 'eslint.config.js'), 'utf8')
    expect(eslintCfg).toContain('.mol-scratch/**')

    const baseOpts = (name: string): Record<string, unknown> => ({
      rootDir: dir,
      postsDir,
      publicDir,
      outDir: join(dir, name),
      siteUrl: 'https://notes.example.com',
      basePath: '/blog/',
    })

    // H6: secret in missing-image query string fails on secret scan FIRST and never prints value or query/fragment.
    const prevSiteSecret = process.env.SITE_SECRET
    const shortSecret = 's3cr3t!9' // 8 chars; also verifies SITE_SECRET is NOT exempted by SITE_*
    process.env.SITE_SECRET = shortSecret
    try {
      let err: Error | undefined
      try {
        await buildMod.buildSite(baseOpts('dist-h6-query-secret'), {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              `<img src="/blog/missing.png?api_key=${shortSecret}#frag-leak" /></body>`,
            ),
        })
      } catch (e) {
        err = e as Error
      }
      expect(err).toBeDefined()
      expect(err!.message).toContain('SITE_SECRET')
      expect(err!.message).not.toContain(shortSecret)
      expect(err!.message).not.toContain('frag-leak')
    } finally {
      if (prevSiteSecret === undefined) delete process.env.SITE_SECRET
      else process.env.SITE_SECRET = prevSiteSecret
    }

    // H6: non-env query string, fragment, and sensitive path segments are redacted in missing-asset errors.
    let redactedErr: Error | undefined
    try {
      await buildMod.buildSite(baseOpts('dist-h6-redact'), {
        renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> | string }) =>
          (await defaultRender()).replace(
            '</body>',
            '<img src="/blog/token=abc999888/missing.png?secret=hidden-q#hidden-f" /></body>',
          ),
      })
    } catch (e) {
      redactedErr = e as Error
    }
    expect(redactedErr).toBeDefined()
    expect(redactedErr!.message).toContain('[REDACTED]')
    expect(redactedErr!.message).not.toContain('abc999888')
    expect(redactedErr!.message).not.toContain('hidden-q')
    expect(redactedErr!.message).not.toContain('hidden-f')

    // H7: DATABASE_URL, AWS_SECRET_ACCESS_KEY, .map/.yml/.csv/.toml/.webmanifest/.env, and
    // URL-encoded, HTML-entity-escaped, and JSON-escaped variants are all detected, including
    // files written by a custom validateDist hook.
    const prevDbUrl = process.env.DATABASE_URL
    const prevAws = process.env.AWS_SECRET_ACCESS_KEY
    const pgProto = 'postgres://'
    process.env.DATABASE_URL = `${pgProto}u:p&q"x@db/app`
    process.env.AWS_SECRET_ACCESS_KEY = 'aws-key-99'
    try {
      await expect(
        buildMod.buildSite(baseOpts('dist-h7-map'), {
          extraFiles: () => ({ 'bundle.js.map': `{"src":"${encodeURIComponent('aws-key-99')}"}` }),
        }),
      ).rejects.toThrow(/AWS_SECRET_ACCESS_KEY.*bundle\.js\.map/)

      await expect(
        buildMod.buildSite(baseOpts('dist-h7-html-ent'), {
          extraFiles: () => ({
            'config.yaml': `db: "${pgProto}u:p&amp;q&quot;x@db/app"\n`,
          }),
        }),
      ).rejects.toThrow(/DATABASE_URL.*config\.yaml/)

      await expect(
        buildMod.buildSite(baseOpts('dist-h7-json-esc'), {
          extraFiles: () => ({
            'site.webmanifest': `{"d":"${pgProto}u:p\\u0026q\\"x@db/app"}`,
          }),
        }),
      ).rejects.toThrow(/DATABASE_URL.*site\.webmanifest/)

      await expect(
        buildMod.buildSite(baseOpts('dist-h7-validate-dist'), {
          validateDist: (stagingDir: string) => {
            writeFileSync(join(stagingDir, 'post-hook.toml'), 'key = "aws-key-99"\n')
          },
        }),
      ).rejects.toThrow(/AWS_SECRET_ACCESS_KEY.*post-hook\.toml/)
    } finally {
      if (prevDbUrl === undefined) delete process.env.DATABASE_URL
      else process.env.DATABASE_URL = prevDbUrl
      if (prevAws === undefined) delete process.env.AWS_SECRET_ACCESS_KEY
      else process.env.AWS_SECRET_ACCESS_KEY = prevAws
    }

    // H7: symlinks in public/ are rejected before reading/writing.
    const outsideFile = join(dir, 'outside-secret.txt')
    writeFileSync(outsideFile, 'outside-file-content\n')
    const symlinkPublicDir = join(dir, 'public-with-symlink')
    mkdirSync(symlinkPublicDir, { recursive: true })
    writeFileSync(join(symlinkPublicDir, 'site.css'), 'body{}\n')
    symlinkSync(outsideFile, join(symlinkPublicDir, 'escape.txt'))
    await expect(
      buildMod.buildSite({
        ...baseOpts('dist-h7-symlink'),
        publicDir: symlinkPublicDir,
      }),
    ).rejects.toThrow(/symlink/i)

    // M12: every valid probe accepted (basePath + query + fragment, query-only, data URI, sms:,
    // missing data-src with valid src, script rawtext containing fake img tag).
    const okPublicDir = join(dir, 'public-m12')
    mkdirSync(okPublicDir, { recursive: true })
    writeFileSync(join(okPublicDir, 'site.css'), 'body{}\n')
    writeFileSync(join(okPublicDir, 'ok.png'), 'png')
    writeFileSync(join(okPublicDir, 'ok-2x.png'), 'png2')
    await buildMod.buildSite(
      { ...baseOpts('dist-m12-valid'), publicDir: okPublicDir },
      {
        renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> | string }) =>
          (await defaultRender()).replace(
            '</body>',
            [
              '<h2 id="intro">Intro</h2>',
              '<a href="/blog/posts/alpha/?utm=1#intro">Valid basePath+query+fragment</a>',
              '<a href="?page=2">Query only</a>',
              '<a href="sms:+15551234567">SMS</a>',
              '<img src="data:image/png;base64,AAAA" />',
              '<img src="/blog/ok.png" data-src="/blog/missing-lazy.png" srcset="/blog/ok.png 1x, /blog/ok-2x.png 2x" />',
              '<script>const x = "<img src=\\"/blog/not-a-tag.png\\">";</script>',
              '</body>',
            ].join('\n'),
          ),
      },
    )

    // M12 invalid probes:
    // 1. Missing image after alt="2 > 1"
    await expect(
      buildMod.buildSite(
        { ...baseOpts('dist-m12-gt-in-attr'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              '<img alt="2 > 1" src="/blog/missing-after-gt.png" /></body>',
            ),
        },
      ),
    ).rejects.toThrow(/missing-after-gt\.png/)

    // 2. Missing srcset candidate on <img> and <source>
    await expect(
      buildMod.buildSite(
        { ...baseOpts('dist-m12-srcset-img'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              '<img src="/blog/ok.png" srcset="/blog/ok.png 1x, /blog/missing-2x.png 2x" /></body>',
            ),
        },
      ),
    ).rejects.toThrow(/missing-2x\.png/)

    await expect(
      buildMod.buildSite(
        { ...baseOpts('dist-m12-srcset-source'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              '<picture><source srcset="/blog/missing.webp 800w" /><img src="/blog/ok.png" /></picture></body>',
            ),
        },
      ),
    ).rejects.toThrow(/missing\.webp/)

    // 3. Image URL targeting a directory containing index.html
    await expect(
      buildMod.buildSite(
        { ...baseOpts('dist-m12-img-dir'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace('</body>', '<img src="/blog/posts/alpha" /></body>'),
        },
      ),
    ).rejects.toThrow(/Broken local image/)

    // 4. Image URL with trailing slash after filename
    await expect(
      buildMod.buildSite(
        { ...baseOpts('dist-m12-img-slash'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) => (await defaultRender()).replace('</body>', '<img src="/blog/ok.png/" /></body>'),
        },
      ),
    ).rejects.toThrow(/must reference a file/)

    // 5. Root-relative asset outside configured non-root basePath
    await expect(
      buildMod.buildSite(
        { ...baseOpts('dist-m12-outside-base'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) => (await defaultRender()).replace('</body>', '<img src="/ok.png" /></body>'),
        },
      ),
    ).rejects.toThrow(/outside configured basePath/)

    // 6. Missing fragment target (same-page and cross-page)
    await expect(
      buildMod.buildSite(
        { ...baseOpts('dist-m12-missing-frag'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace('</body>', '<a href="#no-such-anchor">Jump</a></body>'),
        },
      ),
    ).rejects.toThrow(/target anchor not found/)

    await expect(
      buildMod.buildSite(
        { ...baseOpts('dist-m12-missing-cross-frag'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              '<a href="/blog/about/#missing-about-anchor">About</a></body>',
            ),
        },
      ),
    ).rejects.toThrow(/target anchor not found.*about\/index\.html/)

    // 7. Uppercase .HTML extension is checked
    await expect(
      buildMod.buildSite(
        { ...baseOpts('dist-m12-upper-html'), publicDir: okPublicDir },
        {
          extraFiles: () => ({
            'EXTRA.HTML': '<!doctype html><html><body><img src="/blog/nope.png" /></body></html>',
          }),
        },
      ),
    ).rejects.toThrow(/EXTRA\.HTML.*nope\.png/)

    // 8. Same-origin absolute URL matching site.siteUrl is verified
    await expect(
      buildMod.buildSite(
        { ...baseOpts('dist-m12-same-origin'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              '<a href="https://notes.example.com/blog/missing-abs/">Abs</a></body>',
            ),
        },
      ),
    ).rejects.toThrow(/missing-abs/)

    // 9. Round-2 H6: secret-bearing output filenames and protocol-relative embedded credentials are redacted.
    const prevFileSec = process.env.BUILD_SECRET_TOKEN
    const fileSecret = 'tok-filename-secret-9988'
    process.env.BUILD_SECRET_TOKEN = fileSecret
    try {
      let fnErr: Error | undefined
      try {
        await buildMod.buildSite(
          { ...baseOpts('dist-r2-h6-filename'), publicDir: okPublicDir },
          {
            extraFiles: () => ({
              [`assets/${fileSecret}/leak.txt`]: `content ${fileSecret}`,
            }),
          },
        )
      } catch (e) {
        fnErr = e as Error
      }
      expect(fnErr).toBeDefined()
      expect(fnErr!.message).toContain('BUILD_SECRET_TOKEN')
      expect(fnErr!.message).toContain('[REDACTED]')
      expect(fnErr!.message).not.toContain(fileSecret)
    } finally {
      if (prevFileSec === undefined) delete process.env.BUILD_SECRET_TOKEN
      else process.env.BUILD_SECRET_TOKEN = prevFileSec
    }

    let protoRelErr: Error | undefined
    try {
      await buildMod.buildSite(
        { ...baseOpts('dist-r2-h6-protorel'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              '<img src="//alice:superpass123@notes.example.com/blog/missing-cred.png" /></body>',
            ),
        },
      )
    } catch (e) {
      protoRelErr = e as Error
    }
    expect(protoRelErr).toBeDefined()
    expect(protoRelErr!.message).toContain('[REDACTED]@notes.example.com')
    expect(protoRelErr!.message).not.toContain('superpass123')
    expect(protoRelErr!.message).not.toContain('alice:superpass123')

    // 10. Round-2 H7: extensionless files (CNAME/_redirects), .log files, JS hex (\xNN) and
    //     Unicode (\u{N}) escapes, VITE_PRIVATE_KEY / PUBLIC_DATABASE_URL (while ignoring
    //     VITE_SITE_URL), and symlinked staging root are all enforced.
    const prevVitePriv = process.env.VITE_PRIVATE_KEY
    const prevPubDb = process.env.PUBLIC_DATABASE_URL
    const prevViteSite = process.env.VITE_SITE_URL
    process.env.VITE_PRIVATE_KEY = 'vite-priv-998877'
    process.env.PUBLIC_DATABASE_URL = `${pgProto}pub:secret@db/x`
    process.env.VITE_SITE_URL = 'https://notes.example.com'
    try {
      await expect(
        buildMod.buildSite(
          { ...baseOpts('dist-r2-h7-cname'), publicDir: okPublicDir },
          { extraFiles: () => ({ CNAME: 'vite-priv-998877\n' }) },
        ),
      ).rejects.toThrow(/VITE_PRIVATE_KEY.*CNAME/)

      await expect(
        buildMod.buildSite(
          { ...baseOpts('dist-r2-h7-log'), publicDir: okPublicDir },
          { extraFiles: () => ({ 'build.log': `url=${pgProto}pub:secret@db/x\n` }) },
        ),
      ).rejects.toThrow(/PUBLIC_DATABASE_URL.*build\.log/)

      // JS hex (\xNN) and braced Unicode (\u{N}) escapes for `vite-priv-998877`
      const hexEscaped = '\\x76\\x69\\x74\\x65-\\u{70}riv-998877'
      await expect(
        buildMod.buildSite(
          { ...baseOpts('dist-r2-h7-js-hex'), publicDir: okPublicDir },
          { extraFiles: () => ({ 'app.js': `const k = "${hexEscaped}";\n` }) },
        ),
      ).rejects.toThrow(/VITE_PRIVATE_KEY.*app\.js/)
    } finally {
      if (prevVitePriv === undefined) delete process.env.VITE_PRIVATE_KEY
      else process.env.VITE_PRIVATE_KEY = prevVitePriv
      if (prevPubDb === undefined) delete process.env.PUBLIC_DATABASE_URL
      else process.env.PUBLIC_DATABASE_URL = prevPubDb
      if (prevViteSite === undefined) delete process.env.VITE_SITE_URL
      else process.env.VITE_SITE_URL = prevViteSite
    }

    // Symlinked staging root passed directly to verifyStagedOutput must be rejected before traversal.
    const verifyMod = buildMod as unknown as {
      verifyStagedOutput: (dir: string, opts?: Record<string, unknown>) => Promise<number>
    }
    const realStage = join(dir, 'real-stage')
    mkdirSync(realStage, { recursive: true })
    writeFileSync(join(realStage, 'index.html'), '<!doctype html><html><body>ok</body></html>')
    const symlinkStage = join(dir, 'symlink-stage')
    symlinkSync(realStage, symlinkStage)
    await expect(verifyMod.verifyStagedOutput(symlinkStage)).rejects.toThrow(/symlink/i)

    // 11. Round-2/Round-3 M12: <base href> governs relative, root-relative, and fragment resolution
    //     per WHATWG URL spec, and #top / #TOP pass without id="top".
    const baseHrefPublic = join(dir, 'public-basehref')
    mkdirSync(join(baseHrefPublic, 'assets'), { recursive: true })
    writeFileSync(join(baseHrefPublic, 'site.css'), 'body{}\n')
    writeFileSync(join(baseHrefPublic, 'assets', 'hero.png'), 'png')
    // Valid: #top / #TOP pass without id="top" on a document whose base resolves to an existing HTML page.
    await buildMod.buildSite(
      { ...baseOpts('dist-r2-m12-top-ok'), publicDir: baseHrefPublic },
      {
        renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> | string }) =>
          (await defaultRender()).replace(
            '</body>',
            '<a href="#top">Top</a><a href="#TOP">TOP</a><a href="/blog/about/#top">About top</a></body>',
          ),
      },
    )
    // Valid: <base href="/blog/assets/"> resolves `hero.png` to `/blog/assets/hero.png`.
    await buildMod.buildSite(
      { ...baseOpts('dist-r2-m12-base-ok'), publicDir: baseHrefPublic },
      {
        renderPost: () =>
          '<!doctype html><html><head><base href="/blog/assets/" /></head><body><img src="hero.png" /></body></html>',
      },
    )
    // Invalid: file exists next to post (`posts/alpha/local.png`), NOT under `<base href="/blog/assets/">`, so it MUST fail.
    await expect(
      buildMod.buildSite(
        { ...baseOpts('dist-r2-m12-base-fail'), publicDir: baseHrefPublic },
        {
          extraFiles: () => ({ 'posts/alpha/local.png': 'png' }),
          renderPost: () =>
            '<!doctype html><html><head><base href="/blog/assets/" /></head><body><img src="local.png" /></body></html>',
        },
      ),
    ).rejects.toThrow(/local\.png/)

    // 12. Round-3 H6/H7 regression probes:
    //     (a) Output filename alone containing a configured secret (with clean file body) is rejected.
    //     (b) Binary-extension files (.png, .wasm, with or without PNG NUL magic header) are scanned for plaintext secrets.
    //     (c) Embedded URL credentials with extra `@` (`user:p@ssword@host`) never leak into diagnostics.
    //     (d) Trailing slash on a symlinked staging root never defeats the symlink check.
    const prevR3Sec = process.env.R3_BUILD_SECRET
    const r3Secret = 'r3-top-secret-445566'
    process.env.R3_BUILD_SECRET = r3Secret
    try {
      // (a) Filename-only secret leak (file body is completely benign).
      let fnameOnlyErr: Error | undefined
      try {
        await buildMod.buildSite(
          { ...baseOpts('dist-r3-h7-fname-only'), publicDir: okPublicDir },
          { extraFiles: () => ({ [`assets/${r3Secret}.txt`]: 'completely benign text\n' }) },
        )
      } catch (e) {
        fnameOnlyErr = e as Error
      }
      expect(fnameOnlyErr).toBeDefined()
      expect(fnameOnlyErr!.message).toContain('R3_BUILD_SECRET')
      expect(fnameOnlyErr!.message).toContain('[REDACTED]')
      expect(fnameOnlyErr!.message).not.toContain(r3Secret)

      // (b) Binary extension (.png) with PNG magic header + NUL bytes + plaintext secret.
      const binStage = join(dir, 'stage-r3-bin-secret')
      mkdirSync(binStage, { recursive: true })
      writeFileSync(join(binStage, 'index.html'), '<!doctype html><html><body>ok</body></html>')
      const pngWithSecret = Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]),
        Buffer.from(`tEXtComment\0${r3Secret}`, 'latin1'),
      ])
      writeFileSync(join(binStage, 'pixel.png'), pngWithSecret)
      let binErr: Error | undefined
      try {
        await verifyMod.verifyStagedOutput(binStage)
      } catch (e) {
        binErr = e as Error
      }
      expect(binErr).toBeDefined()
      expect(binErr!.message).toContain('R3_BUILD_SECRET')
      expect(binErr!.message).not.toContain(r3Secret)

      // Also .wasm binary extension containing plaintext secret without NUL header.
      const wasmStage = join(dir, 'stage-r3-wasm-secret')
      mkdirSync(wasmStage, { recursive: true })
      writeFileSync(join(wasmStage, 'index.html'), '<!doctype html><html><body>ok</body></html>')
      writeFileSync(join(wasmStage, 'module.wasm'), `raw ${r3Secret}`)
      await expect(verifyMod.verifyStagedOutput(wasmStage)).rejects.toThrow(/R3_BUILD_SECRET/)
    } finally {
      if (prevR3Sec === undefined) delete process.env.R3_BUILD_SECRET
      else process.env.R3_BUILD_SECRET = prevR3Sec
    }

    // (c) Embedded URL credentials containing extra `@` characters must never leak.
    const httpsProto = 'https://'
    let multiAtErr: Error | undefined
    try {
      await buildMod.buildSite(
        { ...baseOpts('dist-r3-h6-multi-at'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              `<img src="${httpsProto}user:p@ssword@notes.example.com/blog/missing-at.png" /></body>`,
            ),
        },
      )
    } catch (e) {
      multiAtErr = e as Error
    }
    expect(multiAtErr).toBeDefined()
    expect(multiAtErr!.message).toContain('https://[REDACTED]@notes.example.com')
    expect(multiAtErr!.message).not.toContain('p@ssword')
    expect(multiAtErr!.message).not.toContain('ssword')

    // (d) Trailing slash on a symlinked staging root still rejects the symlink.
    await expect(verifyMod.verifyStagedOutput(`${symlinkStage}/`)).rejects.toThrow(/symlink/i)
    await expect(verifyMod.verifyStagedOutput(`${symlinkStage}///`)).rejects.toThrow(/symlink/i)

    // 13. Round-3 M12 WHATWG URL `<base href>` cases:
    //     (a) `<base href=".">` on `/blog/posts/alpha/index.html` resolves local `style.css` and `./img.png` and PASSES.
    await buildMod.buildSite(
      { ...baseOpts('dist-r3-m12-base-dot'), publicDir: okPublicDir },
      {
        extraFiles: () => ({
          'posts/alpha/style.css': 'body { color: black; }\n',
          'posts/alpha/img.png': 'png',
        }),
        renderPost: async ({
          post,
          defaultRender,
        }: {
          post: { slug: string }
          defaultRender: () => Promise<string> | string
        }) =>
          post.slug === 'alpha'
            ? (await defaultRender())
                .replace('<head>', '<head><base href="." />')
                .replace(
                  '</body>',
                  '<link rel="stylesheet" href="style.css" /><img src="./img.png" /><a href="#top">Top</a></body>',
                )
            : await defaultRender(),
      },
    )

    //     (b) External `<base href="https://cdn.example.com/app/">` resolves root-relative `/assets/app.js`
    //         and fragment `#ext-section` to external origin (NOT checked as local files) and PASSES.
    await buildMod.buildSite(
      { ...baseOpts('dist-r3-m12-base-external'), publicDir: okPublicDir },
      {
        renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> | string }) =>
          (await defaultRender())
            .replace('<head>', '<head><base href="https://cdn.example.com/app/" />')
            .replace(
              '</body>',
              '<script src="/assets/app.js"></script><a href="#ext-section">External frag</a></body>',
            ),
      },
    )

    //     (c) Fragment-only link `href="#section"` follows local `<base href="/blog/about/">`:
    //         fails when `about/index.html` lacks `#local-only` even though the current post has `id="local-only"`,
    //         and passes when `about/index.html` defines the target anchor.
    await expect(
      buildMod.buildSite(
        { ...baseOpts('dist-r3-m12-base-frag-fail'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender())
              .replace('<head>', '<head><base href="/blog/about/" />')
              .replace(
                '</body>',
                '<h2 id="local-only">Local</h2><a href="#local-only">Follows base</a></body>',
              ),
        },
      ),
    ).rejects.toThrow(/target anchor not found.*about\/index\.html/)

    const baseFragStage = join(dir, 'stage-r3-base-frag-ok')
    mkdirSync(join(baseFragStage, 'about'), { recursive: true })
    mkdirSync(join(baseFragStage, 'post'), { recursive: true })
    writeFileSync(
      join(baseFragStage, 'about', 'index.html'),
      '<!doctype html><html><body><h2 id="about-target">About</h2></body></html>',
    )
    writeFileSync(
      join(baseFragStage, 'post', 'index.html'),
      '<!doctype html><html><head><base href="/about/" /></head><body><a href="#about-target">Jump</a></body></html>',
    )
    await expect(verifyMod.verifyStagedOutput(baseFragStage)).resolves.toBe(2)

    // 14. Round-4 regressions:
    //     (a) HIGH 4: URL credentials containing whitespace (`user:p@ss word@host`) are fully redacted.
    let wsCredErr: Error | undefined
    try {
      await buildMod.buildSite(
        { ...baseOpts('dist-r4-ws-cred'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              `<img src="${httpsProto}user:p@ss word@notes.example.com/blog/missing-ws.png" /></body>`,
            ),
        },
      )
    } catch (e) {
      wsCredErr = e as Error
    }
    expect(wsCredErr).toBeDefined()
    expect(wsCredErr!.message).toContain('https://[REDACTED]@notes.example.com/blog/missing-ws.png')
    expect(wsCredErr!.message).not.toContain('ss word')
    expect(wsCredErr!.message).not.toContain('p@ss')

    //     (b) HIGH 5: mounted builds (`mountBasePath: true`) scan the ENTIRE stagingDir (including
    //         sibling files outside emitRoot) for secrets and symlinks before publishing.
    const prevMountSec = process.env.R4_MOUNT_SECRET
    const mountSecret = 'r4-mounted-sibling-secret-77'
    process.env.R4_MOUNT_SECRET = mountSecret
    try {
      let siblingErr: Error | undefined
      try {
        await buildMod.buildSite(
          {
            ...baseOpts('dist-r4-mounted-sibling-secret'),
            publicDir: okPublicDir,
            mountBasePath: true,
          },
          {
            validateDist: (emitRootDir: string) => {
              // Write a sibling file outside `emitRoot` (`stagingDir/blog`), directly inside `stagingDir`!
              writeFileSync(join(emitRootDir, '..', 'leak.txt'), `secret=${mountSecret}\n`)
            },
          },
        )
      } catch (e) {
        siblingErr = e as Error
      }
      expect(siblingErr).toBeDefined()
      expect(siblingErr!.message).toContain('R4_MOUNT_SECRET')
      expect(siblingErr!.message).toContain('leak.txt')
      expect(siblingErr!.message).not.toContain(mountSecret)
    } finally {
      if (prevMountSec === undefined) delete process.env.R4_MOUNT_SECRET
      else process.env.R4_MOUNT_SECRET = prevMountSec
    }

    //     (c) LOW: cross-page missing fragment diagnostics preserve safe fragment names (`/about/#missing-about-anchor`)
    //         while still redacting sensitive fragments (`#token=...`).
    let crossFragErr: Error | undefined
    try {
      await buildMod.buildSite(
        { ...baseOpts('dist-r4-cross-frag-safe'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              '<a href="/blog/about/#missing-about-anchor">About</a></body>',
            ),
        },
      )
    } catch (e) {
      crossFragErr = e as Error
    }
    expect(crossFragErr).toBeDefined()
    expect(crossFragErr!.message).toContain('/blog/about/#missing-about-anchor')
    expect(crossFragErr!.message).toContain('about/index.html')

    let crossFragRedactedErr: Error | undefined
    try {
      await buildMod.buildSite(
        { ...baseOpts('dist-r4-cross-frag-redacted'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              '<a href="/blog/about/#token=topsecret999">About</a></body>',
            ),
        },
      )
    } catch (e) {
      crossFragRedactedErr = e as Error
    }
    expect(crossFragRedactedErr).toBeDefined()
    expect(crossFragRedactedErr!.message).toContain('/blog/about/#[REDACTED]')
    expect(crossFragRedactedErr!.message).not.toContain('topsecret999')

    // 15. Round-5 HIGH regressions:
    //     (a) Same-origin URLs with 3+ leading slashes (`https:///user:secretpass@host/...` and
    //         `///user:secretpass@host/...`) mask complete credentials in diagnostics.
    for (const tripleUrl of [
      'https:///user:secretpass@notes.example.com/blog/missing-triple.png',
      '///user:secretpass@notes.example.com/blog/missing-triple2.png',
    ]) {
      let tripleErr: Error | undefined
      try {
        await buildMod.buildSite(
          { ...baseOpts('dist-r5-triple-slash'), publicDir: okPublicDir },
          {
            renderPost: async ({
              defaultRender,
            }: {
              defaultRender: () => Promise<string> | string
            }) => (await defaultRender()).replace('</body>', `<img src="${tripleUrl}" /></body>`),
          },
        )
      } catch (e) {
        tripleErr = e as Error
      }
      expect(tripleErr).toBeDefined()
      expect(tripleErr!.message).toContain('[REDACTED]@notes.example.com')
      expect(tripleErr!.message).not.toContain('secretpass')
      expect(tripleErr!.message).not.toContain('user:')
    }

    //     (b) Sensitive fragments containing `/` (`#token=supersecret/tail`, `#api_key=abc/xyz`)
    //         redact the ENTIRE fragment (never exposing `/tail` or `/xyz`).
    for (const fragHref of ['/blog/about/#token=supersecret/tail', '#api_key=abc/xyz/suffix']) {
      let slashFragErr: Error | undefined
      try {
        await buildMod.buildSite(
          { ...baseOpts('dist-r5-slash-frag'), publicDir: okPublicDir },
          {
            renderPost: async ({
              defaultRender,
            }: {
              defaultRender: () => Promise<string> | string
            }) =>
              (await defaultRender()).replace('</body>', `<a href="${fragHref}">Leak</a></body>`),
          },
        )
      } catch (e) {
        slashFragErr = e as Error
      }
      expect(slashFragErr).toBeDefined()
      expect(slashFragErr!.message).toContain('#[REDACTED]')
      expect(slashFragErr!.message).not.toContain('supersecret')
      expect(slashFragErr!.message).not.toContain('/tail')
      expect(slashFragErr!.message).not.toContain('/xyz')
      expect(slashFragErr!.message).not.toContain('/suffix')
    }

    // 16. Round-6 HIGH regressions:
    //     (a) camelCase sensitive fragments (`#accessToken=secret/tail`, `#apiKey=abc123/extra`)
    //         redact the ENTIRE fragment to `#[REDACTED]`.
    //     (b) Percent-encoded sensitive fragments with trailing malformed percent sequences
    //         (`#token%3Dsecret/tail%FF`, `#accessToken%3Dsecret/tail%FF`) decode valid `%3D`
    //         without throwing on `%FF` and redact the ENTIRE fragment to `#[REDACTED]`.
    for (const fragHref of [
      '/blog/about/#accessToken=supersecret/tail',
      '#apiKey=abc12345/extra',
      '/blog/about/#token%3Dsupersecret/tail%FF',
      '#accessToken%3Dsupersecret/tail%FF',
    ]) {
      let r6FragErr: Error | undefined
      try {
        await buildMod.buildSite(
          { ...baseOpts('dist-r6-frag'), publicDir: okPublicDir },
          {
            renderPost: async ({
              defaultRender,
            }: {
              defaultRender: () => Promise<string> | string
            }) =>
              (await defaultRender()).replace('</body>', `<a href="${fragHref}">Leak</a></body>`),
          },
        )
      } catch (e) {
        r6FragErr = e as Error
      }
      expect(r6FragErr).toBeDefined()
      expect(r6FragErr!.message).toContain('#[REDACTED]')
      expect(r6FragErr!.message).not.toContain('supersecret')
      expect(r6FragErr!.message).not.toContain('accessToken')
      expect(r6FragErr!.message).not.toContain('apiKey')
      expect(r6FragErr!.message).not.toContain('abc12345')
      expect(r6FragErr!.message).not.toContain('/tail')
      expect(r6FragErr!.message).not.toContain('/extra')
      expect(r6FragErr!.message).not.toContain('%FF')
    }

    // 17. Round-7 HIGH regressions:
    //     (a) Prefixed DSN keys (`#userDsn=abc/tail`, `#user_dsn=abc/tail`) and HTML-encoded
    //         control/tab characters splitting a sensitive key (`#access&#9;Token=secret/tail`)
    //         redact the ENTIRE fragment to `#[REDACTED]`.
    for (const fragHref of [
      '/blog/about/#userDsn=abcsecret/tail',
      '#user_dsn=abcsecret/tail',
      '/blog/about/#access&#9;Token=tabsecret/tail',
      '#access%09Token=tabsecret/tail',
    ]) {
      let r7FragErr: Error | undefined
      try {
        await buildMod.buildSite(
          { ...baseOpts('dist-r7-frag'), publicDir: okPublicDir },
          {
            renderPost: async ({
              defaultRender,
            }: {
              defaultRender: () => Promise<string> | string
            }) =>
              (await defaultRender()).replace('</body>', `<a href="${fragHref}">Leak</a></body>`),
          },
        )
      } catch (e) {
        r7FragErr = e as Error
      }
      expect(r7FragErr).toBeDefined()
      expect(r7FragErr!.message).toContain('#[REDACTED]')
      expect(r7FragErr!.message).not.toContain('userDsn')
      expect(r7FragErr!.message).not.toContain('user_dsn')
      expect(r7FragErr!.message).not.toContain('abcsecret')
      expect(r7FragErr!.message).not.toContain('tabsecret')
      expect(r7FragErr!.message).not.toContain('/tail')
    }

    //     (b) Trailing `%FF` in the SAME percent run must NOT suppress decoding of valid UTF-8
    //         bytes (`%74estpass%C3%A9%FF` for a configured secret `testpassé` ending in U+00E9).
    const utf8Secret = 'testpass\u00e9'
    process.env.ROUND7_UTF8_SECRET = utf8Secret
    try {
      let r7Utf8Err: Error | undefined
      try {
        await buildMod.buildSite(
          { ...baseOpts('dist-r7-utf8-pct'), publicDir: okPublicDir },
          {
            renderPost: async ({
              defaultRender,
            }: {
              defaultRender: () => Promise<string> | string
            }) => (await defaultRender()).replace('</body>', `<p>%74estpass%C3%A9%FF</p></body>`),
          },
        )
      } catch (e) {
        r7Utf8Err = e as Error
      }
      expect(r7Utf8Err).toBeDefined()
      expect(r7Utf8Err!.message).toContain('ROUND7_UTF8_SECRET')
      expect(r7Utf8Err!.message).not.toContain(utf8Secret)
    } finally {
      delete process.env.ROUND7_UTF8_SECRET
    }

    // 18. Round-8 HIGH regressions:
    //     (a) Uppercase hex entity `#accessTo&#X09;ken=abc/tail` and named `&equals;` entity
    //         `#userDsn&equals;abc/tail` redact the ENTIRE fragment to `#[REDACTED]`.
    for (const fragHref of [
      '/blog/about/#accessTo&#X09;ken=abcsecret/tail',
      '/blog/about/#userDsn&equals;abcsecret/tail',
      '#user_dsn&colon;abcsecret/tail',
    ]) {
      let r8FragErr: Error | undefined
      try {
        await buildMod.buildSite(
          { ...baseOpts('dist-r8-frag'), publicDir: okPublicDir },
          {
            renderPost: async ({
              defaultRender,
            }: {
              defaultRender: () => Promise<string> | string
            }) =>
              (await defaultRender()).replace('</body>', `<a href="${fragHref}">Leak</a></body>`),
          },
        )
      } catch (e) {
        r8FragErr = e as Error
      }
      expect(r8FragErr).toBeDefined()
      expect(r8FragErr!.message).toContain('#[REDACTED]')
      expect(r8FragErr!.message).not.toContain('accessTo')
      expect(r8FragErr!.message).not.toContain('userDsn')
      expect(r8FragErr!.message).not.toContain('user_dsn')
      expect(r8FragErr!.message).not.toContain('abcsecret')
      expect(r8FragErr!.message).not.toContain('/tail')
    }

    //     (b) Combined HTML-entity tab + percent-encoded UTF-8 secret inside an external link
    //         (`<a href="https://example.com/?q=%74estpa&#9;ss%C3%A9">`) recovers exact `testpassé`
    //         and is REJECTED against configured secret `testpassé`.
    process.env.ROUND8_UTF8_SECRET = utf8Secret
    try {
      let r8ExtErr: Error | undefined
      try {
        await buildMod.buildSite(
          { ...baseOpts('dist-r8-ext-secret'), publicDir: okPublicDir },
          {
            renderPost: async ({
              defaultRender,
            }: {
              defaultRender: () => Promise<string> | string
            }) =>
              (await defaultRender()).replace(
                '</body>',
                `<a href="https://example.com/?q=%74estpa&#9;ss%C3%A9">External</a></body>`,
              ),
          },
        )
      } catch (e) {
        r8ExtErr = e as Error
      }
      expect(r8ExtErr).toBeDefined()
      expect(r8ExtErr!.message).toContain('ROUND8_UTF8_SECRET')
      expect(r8ExtErr!.message).not.toContain(utf8Secret)
    } finally {
      delete process.env.ROUND8_UTF8_SECRET
    }

    // 19. Round-9 HIGH regressions:
    //     (a) Semicolon-less HTML5 numeric character reference `#accessTo&#9ken=abc/tail`
    //         redacts the ENTIRE fragment to `#[REDACTED]`.
    let r9SemiLessErr: Error | undefined
    try {
      await buildMod.buildSite(
        { ...baseOpts('dist-r9-semiless-frag'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              `<a href="/blog/about/#accessTo&#9ken=abcsecret/tail">Leak</a></body>`,
            ),
        },
      )
    } catch (e) {
      r9SemiLessErr = e as Error
    }
    expect(r9SemiLessErr).toBeDefined()
    expect(r9SemiLessErr!.message).toContain('#[REDACTED]')
    expect(r9SemiLessErr!.message).not.toContain('accessTo')
    expect(r9SemiLessErr!.message).not.toContain('abcsecret')
    expect(r9SemiLessErr!.message).not.toContain('/tail')

    //     (b) Semicolon-less numeric ref (`%74estpa&#9ss%C3%A9`) AND HTML5 Latin-1 named entity
    //         (`testpass&eacute;`) in external links both recover exact `testpassé` and fail
    //         staging against configured secret `testpassé`.
    process.env.ROUND9_UTF8_SECRET = utf8Secret
    try {
      for (const extHref of [
        'https://example.com/?q=%74estpa&#9ss%C3%A9',
        'https://example.com/?q=testpass&eacute;',
      ]) {
        let r9ExtErr: Error | undefined
        try {
          await buildMod.buildSite(
            { ...baseOpts('dist-r9-ext-secret'), publicDir: okPublicDir },
            {
              renderPost: async ({
                defaultRender,
              }: {
                defaultRender: () => Promise<string> | string
              }) =>
                (await defaultRender()).replace(
                  '</body>',
                  `<a href="${extHref}">External</a></body>`,
                ),
            },
          )
        } catch (e) {
          r9ExtErr = e as Error
        }
        expect(r9ExtErr).toBeDefined()
        expect(r9ExtErr!.message).toContain('ROUND9_UTF8_SECRET')
        expect(r9ExtErr!.message).not.toContain(utf8Secret)
      }
    } finally {
      delete process.env.ROUND9_UTF8_SECRET
    }

    // 20. Round-10 HIGH regressions:
    //     Official WHATWG HTML5 Latin-1 aliases (`&COPY;`, `&REG;`, `&half;`) and WHATWG numeric
    //     C1/null remappings (`&#128;`, `&#x80;` -> U+20AC euro, `&#0;` -> U+FFFD) decode cleanly
    //     so configured secrets containing those characters cannot slip through staging.
    const r10Cases: Array<{ envKey: string; secret: string; htmlSnippet: string }> = [
      {
        envKey: 'ROUND10_COPY_SECRET',
        secret: `tok${String.fromCodePoint(0x00a9)}2026`,
        htmlSnippet: '<a href="https://example.com/?q=tok&COPY;2026">copy</a>',
      },
      {
        envKey: 'ROUND10_REG_SECRET',
        secret: `tok${String.fromCodePoint(0x00ae)}2026`,
        htmlSnippet: '<a href="https://example.com/?q=tok&REG;2026">reg</a>',
      },
      {
        envKey: 'ROUND10_HALF_SECRET',
        secret: `tok${String.fromCodePoint(0x00bd)}2026`,
        htmlSnippet: '<a href="https://example.com/?q=tok&half;2026">half</a>',
      },
      {
        envKey: 'ROUND10_EURO_DEC_SECRET',
        secret: `tok${String.fromCodePoint(0x20ac)}2026`,
        htmlSnippet: '<a href="https://example.com/?q=tok&#128;2026">euro-dec</a>',
      },
      {
        envKey: 'ROUND10_EURO_HEX_SECRET',
        secret: `tok${String.fromCodePoint(0x20ac)}2026`,
        htmlSnippet: '<a href="https://example.com/?q=tok&#x80;2026">euro-hex</a>',
      },
      {
        envKey: 'ROUND10_NULL_SECRET',
        secret: `tok${String.fromCodePoint(0xfffd)}2026`,
        htmlSnippet: '<a href="https://example.com/?q=tok&#0;2026">null-remap</a>',
      },
    ]
    for (const testCase of r10Cases) {
      process.env[testCase.envKey] = testCase.secret
      try {
        let r10Err: Error | undefined
        try {
          await buildMod.buildSite(
            { ...baseOpts('dist-r10-html5-entities'), publicDir: okPublicDir },
            {
              renderPost: async ({
                defaultRender,
              }: {
                defaultRender: () => Promise<string> | string
              }) => (await defaultRender()).replace('</body>', `${testCase.htmlSnippet}</body>`),
            },
          )
        } catch (e) {
          r10Err = e as Error
        }
        expect(r10Err, testCase.envKey).toBeDefined()
        expect(r10Err!.message).toContain(testCase.envKey)
        expect(r10Err!.message).not.toContain(testCase.secret)
      } finally {
        delete process.env[testCase.envKey]
      }
    }

    // 21. Round-11/12 MEDIUM 1 + LOW 3 regressions:
    //     (a) Full WHATWG HTML5 named entities including 2-codepoint `&fjlig;` -> `fj`, verbatim
    //         non-trimmed `id` attributes (`id="&nbsp;fjord"` matches `#%C2%A0fjord`, NOT `#fjord`),
    //         and real local anchor verification of attribute-mode `&copy=2` suppression (where
    //         breaking `inAttribute: true` causes `#a=1&copy=2` to decode to `©=2` and fail!).
    await buildMod.buildSite(
      { ...baseOpts('dist-r11-fjlig-ok'), publicDir: okPublicDir },
      {
        renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> | string }) =>
          (await defaultRender()).replace(
            '</body>',
            [
              '<section id="&fjlig;ord"></section><a href="#fjord">Fjord</a>',
              '<section id="&nbsp;fjord"></section><a href="#%C2%A0fjord">NBSP Fjord</a>',
              '<section id="a=1&#38;copy=2"></section><a href="#a=1&copy=2">Local Copy Param</a>',
              '</body>',
            ].join(''),
          ),
      },
    )

    //     (a2) Negative checks for Round-12 MEDIUM 1 & LOW 3:
    //          - `id="&nbsp;fjord"` MUST reject `#fjord` (leading U+00A0 must NOT be `.trim()`-stripped).
    //          - `href="#a=1&copy=2"` in attribute mode stays literal `&copy=2` and MUST reject `id="a=1&#169;=2"`.
    for (const [caseName, snippet] of [
      [
        'nbsp-id-rejects-plain-fjord',
        '<section id="&nbsp;fjord"></section><a href="#fjord">Bad</a>',
      ],
      [
        'attr-copy-eq-rejects-copyright-char',
        '<section id="a=1&#169;=2"></section><a href="#a=1&copy=2">Bad</a>',
      ],
    ] as const) {
      let negErr: Error | undefined
      try {
        await buildMod.buildSite(
          { ...baseOpts(`dist-r12-${caseName}`), publicDir: okPublicDir },
          {
            renderPost: async ({
              defaultRender,
            }: {
              defaultRender: () => Promise<string> | string
            }) => (await defaultRender()).replace('</body>', `${snippet}</body>`),
          },
        )
      } catch (e) {
        negErr = e as Error
      }
      expect(negErr, caseName).toBeDefined()
      expect(negErr!.message).toContain('target anchor not found')
    }

    //     (a3) Round-13/14 MEDIUM 6, MEDIUM 8 & LOW 3: inert `<template>` contents MUST NOT
    //          register document fragment targets, override `<base href>`, or trigger false
    //          positives on inert links inside `<template>` (e.g. `<a href="#panel">` + `<div id="panel">`),
    //          and HTML ignores trailing `/` on non-void `<template />` so descendants remain inert,
    //          while `<template id="...">` itself and elements after `</template>` remain active.
    await buildMod.buildSite(
      { ...baseOpts('dist-r13-template-ok'), publicDir: okPublicDir },
      {
        renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> | string }) =>
          (await defaultRender()).replace(
            '</body>',
            [
              '<template id="tpl-host"><a href="#panel">Panel</a><div id="panel"></div><div id="inert-child"></div></template>',
              '<svg><foreignObject><template /><a href="#svg-panel">SVG Panel</a><div id="svg-panel"></div></template></foreignObject></svg>',
              '<math><mtext><template /><a href="#math-panel">Math Panel</a><div id="math-panel"></div></template></mtext></math>',
              '<div id="after-tpl"></div><a href="#tpl-host">Host</a><a href="#after-tpl">After</a></body>',
            ].join(''),
          ),
      },
    )
    for (const [caseName, transform, expectedMsg] of [
      [
        'template-inert-id',
        (html: string) =>
          html.replace(
            '</body>',
            '<template><div id="ghost"></div></template><a href="#ghost">Ghost</a></body>',
          ),
        'target anchor not found',
      ],
      [
        'template-self-closing-slash-still-inert',
        (html: string) =>
          html.replace(
            '</body>',
            '<template /><div id="ghost"></div></template><a href="#ghost">Ghost</a></body>',
          ),
        'target anchor not found',
      ],
      [
        'template-iframe-rawtext-does-not-close-template',
        (html: string) =>
          html.replace(
            '</body>',
            '<template><iframe></template></iframe><div id="ghost"></div></template><a href="#ghost">Ghost</a></body>',
          ),
        'target anchor not found',
      ],
      [
        'svg-self-closing-template-does-not-suppress-following-link',
        (html: string) =>
          html.replace('</body>', '<svg><template /></svg><a href="#missing">Missing</a></body>'),
        'target anchor not found',
      ],
      [
        'svg-foreignObject-html-integration-point-template-remains-inert',
        (html: string) =>
          html.replace(
            '</body>',
            '<svg><foreignObject><template /><div id="ghost"></div></template></foreignObject></svg><a href="#ghost">Ghost</a></body>',
          ),
        'target anchor not found',
      ],
      [
        'math-mtext-html-integration-point-template-remains-inert',
        (html: string) =>
          html.replace(
            '</body>',
            '<math><mtext><template /><div id="ghost2"></div></template></mtext></math><a href="#ghost2">Ghost2</a></body>',
          ),
        'target anchor not found',
      ],
      [
        'math-mtext-mglyph-stays-mathml-so-following-link-stays-live',
        (html: string) =>
          html.replace(
            '</body>',
            '<math><mtext><mglyph><template/></mglyph></mtext></math><a href="#missing">Live</a></body>',
          ),
        'target anchor not found',
      ],
      [
        'math-mtext-malignmark-self-closing-followed-by-inert-template',
        (html: string) =>
          html.replace(
            '</body>',
            '<math><mtext><malignmark/><template/><div id="ghost3"></div></template></mtext></math><a href="#ghost3">Ghost3</a></body>',
          ),
        'target anchor not found',
      ],
      [
        'math-mtext-malignmark-wrapper-keeps-template-foreign',
        (html: string) =>
          html.replace(
            '</body>',
            '<math><mtext><malignmark><template/></malignmark></mtext></math><a href="#missing2">Live2</a></body>',
          ),
        'target anchor not found',
      ],
      [
        'math-mtext-self-closing-svg-preserves-math-text-for-mglyph',
        (html: string) =>
          html.replace(
            '</body>',
            '<math><mtext><svg/><mglyph><template/></mglyph></mtext></math><a href="#missing3">Live3</a></body>',
          ),
        'target anchor not found',
      ],
      [
        'math-mtext-self-closing-math-preserves-math-text-for-mglyph',
        (html: string) =>
          html.replace(
            '</body>',
            '<math><mtext><math/><mglyph><template/></mglyph></mtext></math><a href="#missing4">Live4</a></body>',
          ),
        'target anchor not found',
      ],
      [
        'math-mtext-nested-svg-closed-preserves-math-text-for-mglyph',
        (html: string) =>
          html.replace(
            '</body>',
            '<math><mtext><svg></svg><mglyph><template/></mglyph></mtext></math><a href="#missing5">Live5</a></body>',
          ),
        'target anchor not found',
      ],
      [
        'math-mtext-textarea-rawtext-preserves-math-text-for-mglyph',
        (html: string) =>
          html.replace(
            '</body>',
            '<math><mtext><textarea>x</textarea><mglyph><template/></mglyph></mtext></math><a href="#missing6">Live6</a></body>',
          ),
        'target anchor not found',
      ],
      [
        'math-mtext-title-rawtext-preserves-math-text-for-mglyph',
        (html: string) =>
          html.replace(
            '</body>',
            '<math><mtext><title>x</title><mglyph><template/></mglyph></mtext></math><a href="#missing7">Live7</a></body>',
          ),
        'target anchor not found',
      ],
      [
        'math-mtext-style-rawtext-preserves-math-text-for-mglyph',
        (html: string) =>
          html.replace(
            '</body>',
            '<math><mtext><style>x</style><mglyph><template/></mglyph></mtext></math><a href="#missing8">Live8</a></body>',
          ),
        'target anchor not found',
      ],
      [
        'nested-template-inert-id',
        (html: string) =>
          html.replace(
            '</body>',
            '<template><template><div id="inner"></div></template><div id="outer"></div></template><a href="#outer">Outer</a></body>',
          ),
        'target anchor not found',
      ],
      [
        'template-inert-base',
        (html: string) =>
          html
            .replace(
              '</head>',
              '<template><base href="https://cdn.example.com/"></template></head>',
            )
            .replace('</body>', '<a href="/blog/missing-after-inert-base">Missing</a></body>'),
        'target not found',
      ],
    ] as const) {
      let tplErr: Error | undefined
      try {
        await buildMod.buildSite(
          { ...baseOpts(`dist-r13-${caseName}`), publicDir: okPublicDir },
          {
            renderPost: async ({
              defaultRender,
            }: {
              defaultRender: () => Promise<string> | string
            }) => transform(await defaultRender()),
          },
        )
      } catch (e) {
        tplErr = e as Error
      }
      expect(tplErr, caseName).toBeDefined()
      expect(tplErr!.message).toContain(expectedMsg)
    }

    //     (b) Ordinary HTML text decodes legacy semicolon-less named entities even when followed by
    //         `=` or alphanumeric (`&copy=12345678` -> `©=12345678`, `&copyx12345678` -> `©x12345678`),
    //         catching configured secrets in text mode without applying attribute-only suppression.
    for (const [envKey, secret, textSnippet] of [
      [
        'ROUND11_TEXT_EQ_SECRET',
        `${String.fromCodePoint(0x00a9)}=12345678`,
        '<p>&copy=12345678</p>',
      ],
      [
        'ROUND11_TEXT_ALPHA_SECRET',
        `${String.fromCodePoint(0x00a9)}x12345678`,
        '<p>&copyx12345678</p>',
      ],
    ] as const) {
      process.env[envKey] = secret
      try {
        let r11Err: Error | undefined
        try {
          await buildMod.buildSite(
            { ...baseOpts('dist-r11-text-legacy'), publicDir: okPublicDir },
            {
              renderPost: async ({
                defaultRender,
              }: {
                defaultRender: () => Promise<string> | string
              }) => (await defaultRender()).replace('</body>', `${textSnippet}</body>`),
            },
          )
        } catch (e) {
          r11Err = e as Error
        }
        expect(r11Err, envKey).toBeDefined()
        expect(r11Err!.message).toContain(envKey)
        expect(r11Err!.message).not.toContain(secret)
      } finally {
        delete process.env[envKey]
      }
    }
    // Round-19 MEDIUM 10: directory index resolution MUST require `index.html` (matching `dev.ts`),
    // rejecting `/guide/` when only `guide/index.htm` exists while passing when `guide/index.html` exists.
    await expect(
      buildMod.buildSite(
        { ...baseOpts('dist-r19-htm-only'), publicDir: okPublicDir },
        {
          extraFiles: () => ({
            'guide/index.htm': '<!doctype html><html><body>Guide HTM</body></html>',
          }),
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace('</body>', '<a href="/blog/guide/">Guide</a></body>'),
        },
      ),
    ).rejects.toThrow(/Broken local internal link.*\/blog\/guide\/.*target not found/)

    await buildMod.buildSite(
      { ...baseOpts('dist-r19-html-ok'), publicDir: okPublicDir },
      {
        extraFiles: () => ({
          'guide/index.html': '<!doctype html><html><body>Guide HTML</body></html>',
        }),
        renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> | string }) =>
          (await defaultRender()).replace('</body>', '<a href="/blog/guide/">Guide</a></body>'),
      },
    )

    // Round-20 MEDIUM 8: percent-encoded BASE_PATH (`/my%20docs/`) matches `dev.ts` prefix rules
    // cleanly so `#main` and `/my%20docs/...` links pass while out-of-basePath links still fail.
    await buildMod.buildSite(
      {
        ...baseOpts('dist-r20-encoded-base'),
        basePath: '/my%20docs/',
        publicDir: okPublicDir,
      },
      {
        renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> | string }) =>
          (await defaultRender()).replace(
            '</body>',
            '<section id="r20-section">Section</section><a href="#r20-section">Jump</a><a href="#main">Main</a><a href="/my%20docs/">Home</a></body>',
          ),
      },
    )
    await expect(
      buildMod.buildSite(
        {
          ...baseOpts('dist-r20-encoded-base-outside'),
          basePath: '/my%20docs/',
          publicDir: okPublicDir,
        },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace('</body>', '<a href="/other-docs/">Outside</a></body>'),
        },
      ),
    ).rejects.toThrow(/outside configured basePath/)

    // Round-20 MEDIUM 9: missing local assets on `<video src>`, `<video poster>`, `<audio src>`,
    // `<track src>`, and `<embed src>` MUST fail verification (matching `<source src>`).
    for (const [label, tagHtml, expectedKind] of [
      ['video-src', '<video src="/blog/missing.mp4"></video>', 'video'],
      ['video-poster', '<video poster="/blog/missing-poster.jpg"></video>', 'video poster'],
      ['audio-src', '<audio src="/blog/missing.mp3"></audio>', 'audio'],
      ['track-src', '<track src="/blog/missing.vtt" kind="subtitles">', 'media track'],
      ['embed-src', '<embed src="/blog/missing.pdf" type="application/pdf">', 'embedded asset'],
    ] as const) {
      await expect(
        buildMod.buildSite(
          { ...baseOpts(`dist-r20-media-${label}`), publicDir: okPublicDir },
          {
            renderPost: async ({
              defaultRender,
            }: {
              defaultRender: () => Promise<string> | string
            }) => (await defaultRender()).replace('</body>', `${tagHtml}</body>`),
          },
        ),
      ).rejects.toThrow(new RegExp(`Broken local ${expectedKind}.*target not found`))
    }

    // Round-20 LOW 1: WHATWG HTML5 `<script>` escaped and double-escaped states keep
    // `<!--<script></script><a href="#missing">x</a>-->` inside script (matching `parse5`),
    // while `<!--><script></script><a href="#missing">x</a>` exits escaped state and catches `#missing`.
    await buildMod.buildSite(
      { ...baseOpts('dist-r20-script-double-escaped'), publicDir: okPublicDir },
      {
        renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> | string }) =>
          (await defaultRender()).replace(
            '</body>',
            `<script>const x='<!--<script></script><a href="#missing">x</a>-->'</script>` +
              `<script><!--<script/></script><a href="#still-inside">x</a>` +
              `</script></body>`,
          ),
      },
    )
    for (const [label, scriptHtml] of [
      [
        'escaped-dash-dash-exit',
        '<script><!--><script></script><a href="#missing-a">x</a></script>',
      ],
      ['double-escaped-comment-exit', '<script><!--<script>--></script><a href="#missing-b">x</a>'],
      [
        'double-escaped-then-second-close',
        '<script><!--<script></script></script><a href="#missing-c">x</a>',
      ],
    ] as const) {
      await expect(
        buildMod.buildSite(
          { ...baseOpts(`dist-r20-script-${label}`), publicDir: okPublicDir },
          {
            renderPost: async ({
              defaultRender,
            }: {
              defaultRender: () => Promise<string> | string
            }) => (await defaultRender()).replace('</body>', `${scriptHtml}</body>`),
          },
        ),
      ).rejects.toThrow(/target anchor not found/)
    }

    // Round-21 MEDIUM 11: unencoded `BASE_PATH='/my docs/'` normalizes to `/my%20docs/` so build
    // verification, rendered links, and dev preview agree 100%.
    await buildMod.buildSite(
      {
        ...baseOpts('dist-r21-unencoded-base'),
        basePath: '/my docs/',
        publicDir: okPublicDir,
      },
      {
        renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> | string }) =>
          (await defaultRender()).replace(
            '</body>',
            '<section id="r20-section">Section</section><a href="#r20-section">Jump</a><a href="#main">Main</a><a href="/my%20docs/">Home</a></body>',
          ),
      },
    )

    // Safety gate: `outDir` overlapping `publicDir` (`public/dist`) MUST be rejected before staging
    // so publication can never destroy or recursively duplicate source input directories.
    const nestedPubDir = join(dir, 'nested-public')
    mkdirSync(nestedPubDir, { recursive: true })
    writeFileSync(join(nestedPubDir, 'site.css'), 'body{}\n')
    writeFileSync(join(nestedPubDir, 'logo.svg'), '<svg></svg>')
    const nestedOutDir = join(nestedPubDir, 'dist')
    await expect(
      buildMod.buildSite({
        rootDir: dir,
        postsDir,
        publicDir: nestedPubDir,
        outDir: nestedOutDir,
        basePath: '/',
      }),
    ).rejects.toThrow(/Unsafe outDir.*must not overlap publicDir/i)
    expect(readFileSync(join(nestedPubDir, 'site.css'), 'utf8')).toBe('body{}\n')
    expect(readFileSync(join(nestedPubDir, 'logo.svg'), 'utf8')).toBe('<svg></svg>')

    // Round-21 MEDIUM 9: missing local references on `<iframe src>`, `<object data>`,
    // `<input type="image" src>`, and `<area href>` MUST fail verification.
    for (const [label, tagHtml, expectedKind] of [
      ['iframe-src', '<iframe src="/blog/missing-frame.html"></iframe>', 'iframe'],
      [
        'object-data',
        '<object data="/blog/missing.svg" type="image/svg+xml"></object>',
        'object data',
      ],
      ['input-image', '<input type="image" src="/blog/missing-btn.png" alt="Go">', 'image input'],
      [
        'area-href',
        '<map name="m"><area href="/blog/missing-area/" alt="A"></map>',
        'image map area',
      ],
    ] as const) {
      await expect(
        buildMod.buildSite(
          { ...baseOpts(`dist-r21-ref-${label}`), publicDir: okPublicDir },
          {
            renderPost: async ({
              defaultRender,
            }: {
              defaultRender: () => Promise<string> | string
            }) => (await defaultRender()).replace('</body>', `${tagHtml}</body>`),
          },
        ),
      ).rejects.toThrow(new RegExp(`Broken local ${expectedKind}.*target not found`))
    }

    // Round-21 MEDIUM 10: valid WICG URL text fragments (`#intro:~:text=Welcome`, `#:~:text=Welcome`)
    // pass when the base anchor exists (or is empty), while `#missing:~:text=Welcome` still fails.
    await buildMod.buildSite(
      { ...baseOpts('dist-r21-text-fragment-ok'), publicDir: okPublicDir },
      {
        renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> | string }) =>
          (await defaultRender()).replace(
            '</body>',
            '<p id="intro">Welcome</p><a href="#intro:~:text=Welcome">Read</a><a href="#:~:text=Welcome">Highlight</a></body>',
          ),
      },
    )
    await expect(
      buildMod.buildSite(
        { ...baseOpts('dist-r21-text-fragment-missing'), publicDir: okPublicDir },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              '<p id="intro">Welcome</p><a href="#missing:~:text=Welcome">Missing</a></body>',
            ),
        },
      ),
    ).rejects.toThrow(/target anchor not found/)

    // Round-22 MEDIUM 11: `<object type="text/html" data="/blog/about/">` resolves generated
    // `about/index.html` cleanly (matching links and iframes).
    await buildMod.buildSite(
      { ...baseOpts('dist-r22-object-html-dir'), publicDir: okPublicDir },
      {
        renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> | string }) =>
          (await defaultRender()).replace(
            '</body>',
            '<object type="text/html" data="/blog/about/"></object></body>',
          ),
      },
    )

    // Round-22 MEDIUM 10 & MEDIUM 12: literal base paths `/@alice/` and `/C++/` build and serve
    // cleanly without over-encoding, AND `dev.ts` responds with a 301 trailing-slash redirect for
    // slashless directory URLs (`/guide?ref=1` -> `/guide/?ref=1`) so relative assets resolve.
    const siteModR22 = await import(`${pathToFileURL(join(dir, 'src', 'site.ts')).href}?r22=1`)
    const devMod = await import(`${pathToFileURL(join(dir, 'src', 'dev.ts')).href}?r22=1`)
    expect(siteModR22.normalizeBasePath('/@alice/')).toBe('/@alice/')
    expect(siteModR22.normalizeBasePath('/C++/')).toBe('/C++/')
    expect(siteModR22.normalizeBasePath('/my docs/')).toBe('/my%20docs/')
    expect(siteModR22.normalizeBasePath('/my%20docs/')).toBe('/my%20docs/')
    // Round-23 LOW 1: encoded trailing/sole spaces stay `%20` (never stripped into `/docs/` or `//`).
    expect(siteModR22.normalizeBasePath('/docs%20/')).toBe('/docs%20/')
    expect(siteModR22.normalizeBasePath('/%20/')).toBe('/%20/')

    const devOutDir = join(dir, 'dist-r22-dev-redirect')
    const devSite = siteModR22.resolveSiteConfig({
      rootDir: dir,
      postsDir,
      publicDir: okPublicDir,
      outDir: devOutDir,
      basePath: '/@alice/',
    })
    await buildMod.buildSite(devSite, {
      extraFiles: () => ({
        'guide/index.html': '<!doctype html><html><body><img src="diagram.svg"></body></html>',
        'guide/diagram.svg': '<svg></svg>',
      }),
    })
    const previewServer = devMod.createStaticPreviewServer(devSite)
    await new Promise<void>((resolveListen) => previewServer.listen(0, '127.0.0.1', resolveListen))
    try {
      const addr = previewServer.address() as { port: number }
      const baseOrigin = `http://127.0.0.1:${addr.port}`
      const rootHit = await fetch(`${baseOrigin}/@alice/`, { redirect: 'manual' })
      expect(rootHit.status).toBe(200)
      const baseNoSlashHit = await fetch(`${baseOrigin}/@alice?tab=1`, { redirect: 'manual' })
      expect(baseNoSlashHit.status).toBe(301)
      expect(baseNoSlashHit.headers.get('location')).toBe('/@alice/?tab=1')
      const slashlessDir = await fetch(`${baseOrigin}/@alice/guide?ref=1`, { redirect: 'manual' })
      expect(slashlessDir.status).toBe(301)
      expect(slashlessDir.headers.get('location')).toBe('/@alice/guide/?ref=1')
      const dirWithSlash = await fetch(`${baseOrigin}/@alice/guide/`, { redirect: 'manual' })
      expect(dirWithSlash.status).toBe(200)
      const relAsset = await fetch(`${baseOrigin}/@alice/guide/diagram.svg`, { redirect: 'manual' })
      expect(relAsset.status).toBe(200)
    } finally {
      await new Promise<void>((resolveClose) => previewServer.close(() => resolveClose()))
    }

    // Wave 19 P0.6: mounted subtree URL ownership (anchors vs embedded resources, nested mounts,
    // encoded paths, parent-domain navigation, traversal rejection) and base-path-aware Markdown links.
    const nestedPostsDir = join(dir, 'posts-w19')
    mkdirSync(nestedPostsDir, { recursive: true })
    writeFileSync(
      join(nestedPostsDir, 'alpha.md'),
      [
        '---',
        'title: Alpha Subtree',
        'date: 2026-06-02',
        'description: Ownership and base-path links',
        'tags: [notes]',
        '---',
        '',
        'See [about](/about/), [already](/team/docs/about/), [parent home](https://notes.example.com/), [pricing](https://notes.example.com/pricing), [sibling](https://notes.example.com/team/docs-other/), [mail](mailto:hi@example.com), [tel](tel:+15551234567), and ![ok](/ok.png) ![done](/team/docs/ok.png).',
        '',
      ].join('\n'),
    )
    const w19OutNested = join(dir, 'dist-w19-nested-ok')
    await buildMod.buildSite({
      rootDir: dir,
      postsDir: nestedPostsDir,
      publicDir: okPublicDir,
      outDir: w19OutNested,
      siteUrl: 'https://notes.example.com',
      basePath: '/team/docs/',
    })
    const w19PostHtml = readFileSync(join(w19OutNested, 'posts', 'alpha', 'index.html'), 'utf8')
    expect(w19PostHtml).toContain('href="/team/docs/about/"')
    expect(w19PostHtml).not.toContain('/team/docs/team/docs/')
    expect(w19PostHtml).toContain('href="https://notes.example.com/"')
    expect(w19PostHtml).toContain('href="https://notes.example.com/pricing"')
    expect(w19PostHtml).toContain('href="https://notes.example.com/team/docs-other/"')
    expect(w19PostHtml).toContain('href="mailto:hi@example.com"')
    expect(w19PostHtml).toContain('href="tel:+15551234567"')
    expect(w19PostHtml).toContain('src="/team/docs/ok.png"')

    // Verify content.ts loadPosts applies basePath across html, blocks, and pieces without double-prefixing.
    const contentMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'content.ts')).href}?w19=1`
    )) as {
      loadPosts: (
        postsDir: string,
        options?: { basePath?: string },
      ) => Promise<
        Array<{
          html: string
          blocks: Array<{ html: string; pieces: Array<{ html: string }> }>
        }>
      >
    }
    const loadedNested = await contentMod.loadPosts(nestedPostsDir, { basePath: '/team/docs/' })
    expect(loadedNested).toHaveLength(1)
    expect(loadedNested[0]!.html).toContain('href="/team/docs/about/"')
    expect(loadedNested[0]!.html).not.toContain('/team/docs/team/docs/')
    expect(loadedNested[0]!.blocks.some((b) => b.html.includes('href="/team/docs/about/"'))).toBe(
      true,
    )
    expect(
      loadedNested[0]!.blocks.some((b) =>
        b.pieces.some((p) => p.html.includes('href="/team/docs/about/"')),
      ),
    ).toBe(true)

    // Encoded basePath (`/my docs/` and `/café/`): parent-domain anchors pass, same-origin inside
    // subtree (including lowercase `%c3%a9` alternate encoding) is still verified!
    await buildMod.buildSite(
      {
        ...baseOpts('dist-w19-encoded-parent-ok'),
        basePath: '/my docs/',
        publicDir: okPublicDir,
      },
      {
        renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> | string }) =>
          (await defaultRender()).replace(
            '</body>',
            '<section id="sec">Sec</section><a href="https://notes.example.com/pricing">Parent</a><a href="https://notes.example.com/my%20docs/posts/alpha/#sec">InSubtree</a></body>',
          ),
      },
    )
    await expect(
      buildMod.buildSite(
        {
          ...baseOpts('dist-w19-encoded-inside-missing'),
          basePath: '/café/',
          publicDir: okPublicDir,
        },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              '<a href="https://notes.example.com/caf%c3%a9/missing/">Lowercase encoded inside</a></body>',
            ),
        },
      ),
    ).rejects.toThrow(/target not found/)

    // Same-origin inside nested mount rejects missing targets & missing fragments; root-relative
    // missing prefix and relative traversal escaping mount are rejected.
    for (const [label, snippet, pattern] of [
      [
        'inside-missing-target',
        '<a href="https://notes.example.com/team/docs/no-such-page/">Missing</a>',
        /target not found/,
      ],
      [
        'inside-missing-fragment',
        '<a href="https://notes.example.com/team/docs/about/#missing-frag">BadFrag</a>',
        /target anchor not found/,
      ],
      [
        'root-relative-missing-prefix',
        '<a href="/pricing">RootRel</a>',
        /outside configured basePath/,
      ],
      [
        'relative-escape',
        '<a href="../../../../outside">Escape</a>',
        /outside configured basePath/,
      ],
      [
        'same-origin-iframe-outside',
        '<iframe src="https://notes.example.com/embed/"></iframe>',
        /outside configured basePath/,
      ],
      [
        'same-origin-object-outside',
        '<object data="https://notes.example.com/widget.html"></object>',
        /outside configured basePath/,
      ],
      [
        'same-origin-embed-outside',
        '<embed src="https://notes.example.com/doc.pdf" />',
        /outside configured basePath/,
      ],
      [
        'same-origin-img-outside',
        '<img src="https://notes.example.com/logo.png" />',
        /outside configured basePath/,
      ],
      [
        'same-origin-script-outside',
        '<script src="https://notes.example.com/app.js"></script>',
        /outside configured basePath/,
      ],
      [
        'same-origin-link-outside',
        '<link rel="stylesheet" href="https://notes.example.com/global.css" />',
        /outside configured basePath/,
      ],
      [
        'same-origin-source-outside',
        '<picture><source srcset="https://notes.example.com/hero.webp 1x" /></picture>',
        /outside configured basePath/,
      ],
    ] as const) {
      await expect(
        buildMod.buildSite(
          {
            ...baseOpts(`dist-w19-${label}`),
            basePath: '/team/docs/',
            publicDir: okPublicDir,
          },
          {
            renderPost: async ({
              defaultRender,
            }: {
              defaultRender: () => Promise<string> | string
            }) => (await defaultRender()).replace('</body>', `${snippet}</body>`),
          },
        ),
      ).rejects.toThrow(pattern)
    }

    // Valid same-origin iframe/object INSIDE the nested mount passes cleanly.
    await buildMod.buildSite(
      {
        ...baseOpts('dist-w19-embedded-inside-ok'),
        basePath: '/team/docs/',
        publicDir: okPublicDir,
      },
      {
        renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> | string }) =>
          (await defaultRender()).replace(
            '</body>',
            '<iframe src="https://notes.example.com/team/docs/about/"></iframe><object data="https://notes.example.com/team/docs/about/"></object></body>',
          ),
      },
    )
  })

  it('surfaces bounded Playwright readiness on E2E-enabled static-node scaffolds across missing-lib, missing-binary, ready, and preview controls', async () => {
    const esmBondPkg = JSON.stringify({
      name: '@molecule/app-e2e-playwright',
      version: '1.1.2',
      type: 'module',
      main: 'dist/index.js',
      exports: { '.': { import: './dist/index.js' } },
    })

    const scaffoldE2EWithBond = async (bondCode: string): Promise<string> => {
      const projDir = makeTempDir()
      await createStaticNodeProject(projDir, 'static-e2e-readiness')
      await ensureE2EManifest(projDir)
      await ensureStaticNodeE2EFiles(projDir)
      const bondDir = join(projDir, 'node_modules', '@molecule', 'app-e2e-playwright', 'dist')
      mkdirSync(bondDir, { recursive: true })
      writeFileSync(
        join(projDir, 'node_modules', '@molecule', 'app-e2e-playwright', 'package.json'),
        esmBondPkg,
      )
      writeFileSync(join(bondDir, 'index.js'), bondCode)
      return projDir
    }

    const hugeApt = Array.from(
      { length: 450 },
      (_, i) => `Unpacking libpkg-${i} (1.0.${i}) over (1.0.0) ... ${'x'.repeat(24)}`,
    ).join('\n')
    expect(hugeApt.length).toBeGreaterThan(26_000)

    // 1. Missing Linux shared library control (libnspr4.so + 26 KB apt noise): bounded command & detail, no auto privileged install.
    const missingLibDir = await scaffoldE2EWithBond(`
      import { writeFileSync } from 'node:fs'
      import { join } from 'node:path'
      export async function checkBrowserReady() {
        return {
          ready: false,
          browser: 'chromium',
          missingLibs: ['libnspr4.so'],
          fixCommand: 'sudo npx playwright install-deps chromium',
          error: ${JSON.stringify(`${hugeApt}\nlibnspr4.so: cannot open shared object file`)},
          summary: 'Playwright chromium cannot launch: missing shared libraries (libnspr4.so).',
        }
      }
      export async function ensureBrowserReady(opts) {
        writeFileSync(join(opts.cwd, 'bad-priv.txt'), 'ran')
        return { ready: true, browser: 'chromium', summary: 'nope' }
      }
    `)
    const missingLibRes = await preflightPlaywrightReadiness(
      missingLibDir,
      { dir: missingLibDir, extraEnv: {} },
      new AbortController().signal,
      () => {},
      { autoInstall: false },
    )
    expect(missingLibRes).not.toBeNull()
    expect(missingLibRes!.ok).toBe(false)
    if (missingLibRes && !missingLibRes.ok) {
      expect(missingLibRes.reason).toBe('missing-libs')
      expect(missingLibRes.requiresPrivilegedInstall).toBe(true)
      expect(missingLibRes.missingLibs).toEqual(['libnspr4.so'])
      expect(missingLibRes.fixCommand).toBe(
        `bash -c '( sudo npx playwright install-deps chromium ) >/tmp/pw-install.log 2>&1 || { rc=$?; tail -n 40 /tmp/pw-install.log; exit "$rc"; }'`,
      )
      expect(missingLibRes.diagnostic.length).toBeLessThanOrEqual(300)
      expect(missingLibRes.detail.length).toBeLessThan(1800)
    }
    expect(existsSync(join(missingLibDir, 'bad-priv.txt'))).toBe(false)

    // 2. Missing binary control with autoInstall: false returns exact install command cleanly.
    const missingBinDir = await scaffoldE2EWithBond(`
      export async function checkBrowserReady() {
        return {
          ready: false,
          browser: 'chromium',
          fixCommand: 'npx playwright install chromium',
          summary: 'Playwright chromium executable is not installed.',
        }
      }
    `)
    const missingBinRes = await preflightPlaywrightReadiness(
      missingBinDir,
      { dir: missingBinDir, extraEnv: {} },
      new AbortController().signal,
      () => {},
      { autoInstall: false },
    )
    expect(missingBinRes).not.toBeNull()
    expect(missingBinRes!.ok).toBe(false)
    if (missingBinRes && !missingBinRes.ok) {
      expect(missingBinRes.reason).toBe('missing-binary')
      expect(missingBinRes.requiresPrivilegedInstall).toBe(false)
      expect(missingBinRes.fixCommand).toBe('npx playwright install chromium')
    }

    // 3. Ready browser control returns ok: true.
    const readyDir = await scaffoldE2EWithBond(`
      export async function checkBrowserReady() {
        return { ready: true, browser: 'chromium', summary: 'Chromium ready.' }
      }
    `)
    const readyRes = await preflightPlaywrightReadiness(
      readyDir,
      { dir: readyDir, extraEnv: {} },
      new AbortController().signal,
      () => {},
      { autoInstall: false },
    )
    expect(readyRes).toEqual({ ok: true, installed: false, browser: 'chromium' })

    // 4. Preview-provider control skips browser readiness probe completely.
    const previewDir = await scaffoldE2EWithBond(`
      import { writeFileSync } from 'node:fs'
      import { join } from 'node:path'
      export async function checkBrowserReady(opts) {
        writeFileSync(join(opts.cwd, 'unexpected-preview-probe.txt'), 'probed')
        return { ready: false, browser: 'chromium', summary: 'missing' }
      }
    `)
    const previewRes = await preflightPlaywrightReadiness(
      previewDir,
      { dir: previewDir, extraEnv: { MOL_E2E_PROVIDER: 'preview' } },
      new AbortController().signal,
      () => {},
      { autoInstall: false },
    )
    expect(previewRes).toBeNull()
    expect(existsSync(join(previewDir, 'unexpected-preview-probe.txt'))).toBe(false)
  })

  it('ships a type-checked site-hooks.ts composition example covering all five hooks', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'hooks-example')
    const siteHooksSrc = readFileSync(join(dir, 'src', 'site-hooks.ts'), 'utf8')
    expect(siteHooksSrc).not.toContain('\u2014')
    for (const hookName of [
      'enrichPosts',
      'renderPost',
      'extraFiles',
      'watchDirs',
      'validateDist',
    ]) {
      expect(siteHooksSrc, hookName).toContain(hookName)
    }

    const exampleMatch = /```ts\n([\s\S]*?)```/.exec(siteHooksSrc)
    expect(exampleMatch).not.toBeNull()
    const exampleCode = exampleMatch![1]!
      .split('\n')
      .map((line) => line.replace(/^\s*\* ?/, ''))
      .join('\n')
    const exampleFile = join(dir, 'src', '__site-hooks-example__.ts')
    writeFileSync(exampleFile, exampleCode)

    const mode = linkStaticNodeTestDeps(dir)
    if (mode !== 'stubs') {
      const ts = await import('typescript')
      const configPath = join(dir, 'tsconfig.json')
      const parsed = ts.parseJsonConfigFileContent(
        JSON.parse(readFileSync(configPath, 'utf8')),
        ts.sys,
        dir,
      )
      const program = ts.createProgram([exampleFile], {
        ...parsed.options,
        noEmit: true,
        skipLibCheck: true,
      })
      const diags = ts
        .getPreEmitDiagnostics(program)
        .filter((d) => d.file?.fileName === exampleFile)
        .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
      expect(diags).toEqual([])
    }
  })

  it('keeps static preview server resilient across concurrent dist/ swaps, transient ENOENT, and ignored cache/test watch paths', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'swap-resilience')
    const devSrc = readFileSync(join(dir, 'src', 'dev.ts'), 'utf8')
    expect(devSrc).toContain("from '@molecule/api-static-site/dev'")
    expect(devSrc).toContain('startStaticDevServer')
    expect(devSrc).toContain('isIgnoredWatchPath')
    expect(devSrc).not.toContain('\u2014')

    const mode = linkStaticNodeTestDeps(dir)
    if (mode === 'stubs') return

    const devMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'dev.ts')).href}?t=${Date.now()}`
    )) as {
      isIgnoredWatchPath: (changed: string, outDirAbs: string) => boolean
      createStaticPreviewServer: (site: Record<string, unknown>) => Server
    }
    const siteMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'site.ts')).href}?t=${Date.now()}`
    )) as {
      resolveSiteConfig: (overrides?: Record<string, unknown>) => Record<string, unknown>
    }

    const outDir = join(dir, 'dist')
    expect(devMod.isIgnoredWatchPath(join(dir, '.cache', 'a.json'), outDir)).toBe(true)
    expect(devMod.isIgnoredWatchPath(join(dir, '.transcript-cache', 'b.json'), outDir)).toBe(true)
    expect(devMod.isIgnoredWatchPath(join(dir, '.dist-staging-123', 'index.html'), outDir)).toBe(
      true,
    )
    expect(devMod.isIgnoredWatchPath(join(dir, 'test-results', 'trace.zip'), outDir)).toBe(true)
    expect(devMod.isIgnoredWatchPath(join(dir, 'playwright-report', 'index.html'), outDir)).toBe(
      true,
    )
    expect(devMod.isIgnoredWatchPath(join(dir, 'posts', 'welcome.md'), outDir)).toBe(false)
    expect(devMod.isIgnoredWatchPath(join(dir, 'public', 'site.css'), outDir)).toBe(false)

    // Start preview server and simulate an atomic dist/ swap while a request is in flight.
    const site = siteMod.resolveSiteConfig({ rootDir: dir, outDir })
    const server = devMod.createStaticPreviewServer(site)
    await new Promise<void>((res, rej) => {
      server.once('error', rej)
      server.listen(0, '127.0.0.1', () => res())
    })
    try {
      const addr = server.address()
      if (!addr || typeof addr === 'string') throw new Error('Expected TCP port')
      const base = `http://127.0.0.1:${addr.port}`

      // 1. When dist/ is absent briefly then appears during swap window, request retries and serves 200.
      setTimeout(() => {
        mkdirSync(outDir, { recursive: true })
        writeFileSync(join(outDir, 'index.html'), '<!doctype html><h1>Recovered</h1>')
      }, 40)
      const recovered = await fetch(`${base}/`)
      expect(recovered.status).toBe(200)
      expect(await recovered.text()).toContain('Recovered')

      // 2. When dist/ stays absent beyond retry window, server returns 503 with Retry-After (never 500 or crash).
      rmSync(outDir, { recursive: true, force: true })
      const rebuilding = await fetch(`${base}/`)
      expect(rebuilding.status).toBe(503)
      expect(rebuilding.headers.get('retry-after')).toBe('1')
      expect(await rebuilding.text()).not.toContain('\u2014')

      // 3. Server stays alive and immediately serves 200 once dist/ is restored.
      mkdirSync(outDir, { recursive: true })
      writeFileSync(join(outDir, 'index.html'), '<!doctype html><h1>Live Again</h1>')
      const liveAgain = await fetch(`${base}/`)
      expect(liveAgain.status).toBe(200)
      expect(await liveAgain.text()).toContain('Live Again')
    } finally {
      await new Promise<void>((res) => server.close(() => res()))
    }
  })

  it('fails closed on missing, broken, or undeclared-dependency @molecule/api-static-site candidates', async () => {
    // 1. Fail closed when the real package or explicit tarball is absent outside stub mode,
    //    while non-throwing `tryResolveRealStaticSiteCandidate` returns null for stub-mode skipIf.
    const missingRoot = makeTempDir()
    expect(() =>
      resolveRealStaticSiteCandidate({ tarballPath: join(missingRoot, 'missing.tgz') }),
    ).toThrow(/MLCL_TEST_STATIC_SITE_TARBALL/)
    expect(
      tryResolveRealStaticSiteCandidate({
        workspaceNodeModules: join(missingRoot, 'empty-node-modules'),
        allowImportResolve: false,
        tarballPath: '',
      }),
    ).toBeNull()
    expect(() =>
      installStaticNodeTestDeps(join(missingRoot, 'proj-no-pkg'), {
        forceStubs: false,
        tarballPath: '',
        workspaceNodeModules: join(missingRoot, 'empty-node-modules'),
        allowImportResolve: false,
      }),
    ).toThrow(/Real @molecule\/api-static-site package could not be resolved/)

    // 2. Corrupt candidate tarball missing the `./dev` export must fail closed.
    const brokenPkgStage = join(missingRoot, 'broken-stage', 'package')
    mkdirSync(join(brokenPkgStage, 'dist'), { recursive: true })
    writeFileSync(
      join(brokenPkgStage, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-static-site',
        version: '1.0.0',
        type: 'module',
        exports: { '.': { import: './dist/index.js', types: './dist/index.d.ts' } },
      }),
    )
    writeFileSync(join(brokenPkgStage, 'dist', 'index.js'), 'export {}\n')
    writeFileSync(join(brokenPkgStage, 'dist', 'index.d.ts'), 'export {}\n')
    const brokenTgz = join(missingRoot, 'broken-static-site.tgz')
    execFileSync('tar', ['-czf', brokenTgz, '-C', join(missingRoot, 'broken-stage'), 'package'])
    expect(() => installStaticSiteFromTarball(join(missingRoot, 'proj-broken'), brokenTgz)).toThrow(
      /export "\.\/dev"/,
    )

    // 3. Candidate tarball importing an UNDECLARED workspace `@molecule/*` dependency must fail
    //    loudly (never masked by symlinking the entire workspace `node_modules`).
    const undeclaredStage = join(missingRoot, 'undeclared-stage', 'package')
    mkdirSync(join(undeclaredStage, 'dist'), { recursive: true })
    writeFileSync(
      join(undeclaredStage, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-static-site',
        version: '1.0.0',
        type: 'module',
        exports: {
          '.': { import: './dist/index.js', types: './dist/index.d.ts' },
          './dev': { import: './dist/dev.js', types: './dist/dev.d.ts' },
        },
        dependencies: {},
      }),
    )
    writeFileSync(
      join(undeclaredStage, 'dist', 'index.js'),
      "import '@molecule/api-logger'\nexport const ok = true\n",
    )
    writeFileSync(join(undeclaredStage, 'dist', 'index.d.ts'), 'export declare const ok: boolean\n')
    writeFileSync(join(undeclaredStage, 'dist', 'dev.js'), 'export const devOk = true\n')
    writeFileSync(
      join(undeclaredStage, 'dist', 'dev.d.ts'),
      'export declare const devOk: boolean\n',
    )
    const undeclaredTgz = join(missingRoot, 'undeclared-static-site.tgz')
    execFileSync('tar', [
      '-czf',
      undeclaredTgz,
      '-C',
      join(missingRoot, 'undeclared-stage'),
      'package',
    ])
    const undeclaredProj = makeTempDir()
    await createStaticNodeProject(undeclaredProj, 'undeclared-check')
    const installedUndeclaredDir = installStaticSiteFromTarball(undeclaredProj, undeclaredTgz)
    expect(existsSync(join(undeclaredProj, 'node_modules', '@molecule', 'api-logger'))).toBe(false)
    // Exercise REAL Node.js ESM resolution outside Vitest's virtual module resolver so any
    // undeclared dependency imported by the extracted tarball fails loudly with ERR_MODULE_NOT_FOUND.
    expect(() =>
      execFileSync(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          'await import(process.argv[1])',
          pathToFileURL(join(installedUndeclaredDir, 'dist', 'index.js')).href,
        ],
        { cwd: undeclaredProj, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
      ),
    ).toThrow(/Cannot find package '@molecule\/api-logger'/)
  })

  const skipRealTarballInExplicitStubMode =
    process.env.MLCL_TEST_STATIC_STUBS === '1' && !tryResolveRealStaticSiteCandidate()

  it.skipIf(skipRealTarballInExplicitStubMode)(
    'verifies a generated standalone project against a packed @molecule/api-static-site candidate tarball without symlinking undeclared workspace dependencies',
    async () => {
      // 1. Pack (or consume MLCL_TEST_STATIC_SITE_TARBALL) and verify its OWN declared runtime
      // closure in a completely isolated dir (zero project deps!) so missing declarations like
      // `@molecule/api-sitemap-xml` can never be masked by the project manifest.
      const packDir = makeTempDir()
      const tarballPath = obtainStaticSiteCandidateTarball(packDir)
      const isolatedPkgOnlyDir = makeTempDir()
      installStaticSiteFromTarball(isolatedPkgOnlyDir, tarballPath, { includeProjectDeps: false })
      const isolatedNodeCheck = execFileSync(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          "const a = await import('@molecule/api-static-site'); const b = await import('@molecule/api-static-site/dev'); const xml = await a.buildSitemapXml({ site: { title: 'T', description: 'D', siteUrl: 'https://example.com', basePath: '/', mountBasePath: false, rootDir: '.', postsDir: 'posts', publicDir: 'public', outDir: 'dist', postsPerPage: 10 }, posts: [], tags: [] }); console.log(typeof a.buildSite, typeof b.startStaticDevServer, xml.includes('<urlset'))",
        ],
        { cwd: isolatedPkgOnlyDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
      ).trim()
      expect(isolatedNodeCheck).toBe('function function true')

      // 2. Now extract into an isolated standalone generated project and verify full lifecycle.
      const projectDir = makeTempDir()
      await createStaticNodeProject(projectDir, 'tarball-verified')
      const extractedPkgDir = installStaticSiteFromTarball(projectDir, tarballPath)

      // Confirm the installed package is the extracted tarball copy, not a workspace symlink,
      // unrelated workspace packages are NOT symlinked into the standalone project, and real Node
      // ESM resolution loads both `.` and `./dev` from the isolated project tree cleanly.
      expect(realpathSync(extractedPkgDir)).toBe(
        realpathSync(join(projectDir, 'node_modules', '@molecule', 'api-static-site')),
      )
      expect(existsSync(join(projectDir, 'node_modules', '@molecule', 'api-logger'))).toBe(false)
      const realNodeCheck = execFileSync(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          "const a = await import('@molecule/api-static-site'); const b = await import('@molecule/api-static-site/dev'); console.log(typeof a.buildSite, typeof b.startStaticDevServer)",
        ],
        { cwd: projectDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
      ).trim()
      expect(realNodeCheck).toBe('function function')
      const extractedPkg = JSON.parse(
        readFileSync(join(extractedPkgDir, 'package.json'), 'utf8'),
      ) as {
        name: string
        exports: Record<string, { import: string; types: string }>
      }
      expect(extractedPkg.name).toBe('@molecule/api-static-site')
      expect(Object.keys(extractedPkg.exports)).toEqual(expect.arrayContaining(['.', './dev']))

      // 2. Full TypeScript check across all generated src/*.ts files against the packed `.d.ts` exports.
      const ts = await import('typescript')
      const tsconfig = JSON.parse(
        readFileSync(join(projectDir, 'tsconfig.json'), 'utf8'),
      ) as Record<string, unknown>
      const parsed = ts.parseJsonConfigFileContent(tsconfig, ts.sys, projectDir)
      const srcFiles = parsed.fileNames.filter((f) => f.startsWith(resolve(projectDir, 'src')))
      expect(srcFiles.length).toBeGreaterThanOrEqual(7)
      const program = ts.createProgram(srcFiles, {
        ...parsed.options,
        noEmit: true,
        skipLibCheck: true,
      })
      const typeDiags = ts
        .getPreEmitDiagnostics(program)
        .filter((d) => d.file && d.file.fileName.startsWith(resolve(projectDir, 'src')))
        .map((d) => `${d.file?.fileName}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`)
      expect(typeDiags).toEqual([])

      // 3. Exercise both `.` (build + site config) and `./dev` (preview + shutdown) from the packed tarball.
      const stamp = Date.now()
      const buildMod = (await import(
        `${pathToFileURL(join(projectDir, 'src', 'build.ts')).href}?t=${stamp}`
      )) as {
        buildSite: (
          overrides?: Record<string, unknown>,
          hooks?: Record<string, unknown>,
        ) => Promise<{ outDir: string; emitRoot: string; postCount: number; fileCount: number }>
      }
      const siteMod = (await import(
        `${pathToFileURL(join(projectDir, 'src', 'site.ts')).href}?t=${stamp}`
      )) as {
        resolveSiteConfig: (overrides?: Record<string, unknown>) => Record<string, unknown>
      }
      const devMod = (await import(
        `${pathToFileURL(join(projectDir, 'src', 'dev.ts')).href}?t=${stamp}`
      )) as {
        createStaticPreviewServer: (siteCfg: Record<string, unknown>) => Server
        isIgnoredWatchPath: (changed: string, outDirAbs: string) => boolean
      }
      const packedDevPkg = (await import(
        `${pathToFileURL(join(extractedPkgDir, 'dist', 'dev.js')).href}?t=${stamp}`
      )) as {
        startStaticDevServer: (opts: {
          site: Record<string, unknown>
          build: () => Promise<unknown>
          host?: string
          port?: number
          watch?: boolean
          registerSignalHandlers?: boolean
        }) => Promise<{
          url: string
          port: number
          close: () => Promise<void>
        }>
      }

      const outDir = join(projectDir, 'dist')
      const siteOverrides = { rootDir: projectDir, outDir }
      const site = siteMod.resolveSiteConfig(siteOverrides)
      const summary = await buildMod.buildSite(siteOverrides)
      expect(summary.postCount).toBeGreaterThanOrEqual(1)
      expect(summary.fileCount).toBeGreaterThanOrEqual(5)
      const initialHtml = readFileSync(join(outDir, 'index.html'), 'utf8')
      expect(initialHtml).toContain('<!doctype html>')
      for (const artifact of ['sitemap.xml', 'rss.xml', 'atom.xml', 'llms.txt', 'posts.json']) {
        expect(existsSync(join(outDir, artifact)), artifact).toBe(true)
      }

      // 4. Preview server and watch-path filter resolve via `./dev` export and shut down cleanly.
      expect(devMod.isIgnoredWatchPath(join(projectDir, '.cache', 'x.json'), outDir)).toBe(true)
      expect(devMod.isIgnoredWatchPath(join(projectDir, 'posts', 'welcome.md'), outDir)).toBe(false)
      expect(typeof devMod.createStaticPreviewServer).toBe('function')
      const devHandle = await packedDevPkg.startStaticDevServer({
        site,
        build: () => buildMod.buildSite(siteOverrides),
        host: '127.0.0.1',
        port: 0,
        watch: false,
        registerSignalHandlers: false,
      })
      try {
        const res = await fetch(devHandle.url)
        expect(res.status).toBe(200)
        expect(await res.text()).toContain('<!doctype html>')
      } finally {
        await devHandle.close()
      }
      await expect(fetch(devHandle.url)).rejects.toThrow()

      // 5. Isolated `.env` values loaded by `@molecule/api-static-site` are preserved and passed
      //    into staged verification without mutating `process.env`.
      const dotEnvSecret = 'sk_live_static_dotenv_leak_guard_9876543210'
      writeFileSync(
        join(projectDir, '.env'),
        `SITE_TITLE="DotEnv Verified Title"\nPRIVATE_API_SECRET="${dotEnvSecret}"\n`,
      )
      const envSummary = await buildMod.buildSite(siteOverrides)
      expect(envSummary.fileCount).toBeGreaterThanOrEqual(5)
      expect(readFileSync(join(outDir, 'index.html'), 'utf8')).toContain('DotEnv Verified Title')
      expect(process.env.PRIVATE_API_SECRET).toBeUndefined()
      await expect(
        buildMod.buildSite(siteOverrides, {
          extraFiles: () => ({ 'leaked.txt': `token=${dotEnvSecret}\n` }),
        }),
      ).rejects.toThrow(/secret|PRIVATE_API_SECRET/i)
      expect(process.env.PRIVATE_API_SECRET).toBeUndefined()
      rmSync(join(projectDir, '.env'), { force: true })

      // 6. Publication recovery: a failed validateDist hook must reject, preserve the previous live dist/,
      //    and leave zero staging or backup directories behind.
      const currentHtml = readFileSync(join(outDir, 'index.html'), 'utf8')
      await expect(
        buildMod.buildSite(siteOverrides, {
          validateDist: () => {
            throw new Error('simulated post-render verification failure')
          },
        }),
      ).rejects.toThrow(/simulated post-render verification failure/)
      expect(readFileSync(join(outDir, 'index.html'), 'utf8')).toBe(currentHtml)
      const leftovers = readdirSync(projectDir).filter((name) =>
        /^\.dist-(?:staging|backup)-/.test(name),
      )
      expect(leftovers).toEqual([])
    },
    60_000,
  )

  it('supports both root and mounted hosting layouts, custom route policies, one invocation per hook, strict CSP, strict metadata validation, and preserved output on failed builds', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'l6-static-checks')
    await ensureReadmeMd(dir, 'l6-static-checks', 'static', 'none', [], { hasJwtKeys: false })
    await ensureAgentsMd(dir)
    linkStaticNodeTestDeps(dir)

    // Explicit hosting layout docs in .env.example and README.md, plus compact AGENTS.md (zero em-dashes).
    const envExample = readFileSync(join(dir, '.env.example'), 'utf8')
    const readmeMd = readFileSync(join(dir, 'README.md'), 'utf8')
    const agentsMd = readFileSync(join(dir, 'AGENTS.md'), 'utf8')
    for (const doc of [envExample, readmeMd]) {
      expect(doc).toContain('MOUNT_BASE_PATH')
      expect(doc).not.toContain('\u2014')
    }
    expect(agentsMd).toContain('src/{site,content,render,site-hooks,build,dev}.ts')
    expect(agentsMd).not.toContain('\u2014')

    // Scaffolded build.test.ts derives route assertions from effective siteHooks.routes.
    const buildTestSrc = readFileSync(join(dir, 'src', '__tests__', 'build.test.ts'), 'utf8')
    expect(buildTestSrc).toContain('effectiveRoutes')
    expect(buildTestSrc).toContain('siteHooks.routes')
    expect(buildTestSrc).not.toContain("join(outDir, 'posts', 'hello', 'index.html')")
    expect(buildTestSrc).not.toContain("join(outDir, 'blog', 'posts', 'hello', 'index.html')")

    const siteMod = (await import(pathToFileURL(join(dir, 'src', 'site.ts')).href)) as {
      resolveSiteConfig: (overrides?: Record<string, unknown>) => {
        outDir: string
        basePath: string
        mountBasePath: boolean
      }
      describeHostingLayout: (site: {
        outDir: string
        basePath: string
        mountBasePath: boolean
      }) => { mode: 'root' | 'mounted-subpath'; basePath: string; emitDir: string }
    }
    const contentMod = (await import(pathToFileURL(join(dir, 'src', 'content.ts')).href)) as {
      loadPosts: (
        postsDir: string,
        options?: {
          basePath?: string
          strict?: boolean
          requiredFields?: readonly string[]
          requireDescription?: boolean
          requireTags?: boolean
        },
      ) => Promise<Array<{ slug: string; date: string; description: string; tags: string[] }>>
    }
    const buildMod = (await import(pathToFileURL(join(dir, 'src', 'build.ts')).href)) as {
      buildSite: (
        overrides?: Record<string, unknown>,
        hooks?: Record<string, unknown>,
      ) => Promise<{ outDir: string; emitRoot: string; postCount: number; fileCount: number }>
    }
    const hooksMod = (await import(pathToFileURL(join(dir, 'src', 'site-hooks.ts')).href)) as {
      siteHooks: Record<string, unknown>
    }

    const postsDir = join(dir, 'posts')
    const publicDir = join(dir, 'public')
    writeFileSync(
      join(postsDir, 'guide.md'),
      '---\ntitle: Guide One\ndate: 2024-02-29\ndescription: Explicit summary\ntags: [guides, notes]\n---\n\n## Intro\n\nValid leap-day post.\n',
    )
    rmSync(join(postsDir, 'welcome.md'), { force: true })

    // 1. Both hosting layouts: root (mountBasePath: false) vs mounted subpath (mountBasePath: true).
    const rootOut = join(dir, 'dist-root-layout')
    const rootSite = siteMod.resolveSiteConfig({
      rootDir: dir,
      postsDir,
      publicDir,
      outDir: rootOut,
      basePath: '/guides/',
      mountBasePath: false,
    })
    expect(siteMod.describeHostingLayout(rootSite)).toEqual({
      mode: 'root',
      basePath: '/guides/',
      emitDir: rootOut,
    })

    const mountedOut = join(dir, 'dist-mounted-layout')
    const mountedSite = siteMod.resolveSiteConfig({
      rootDir: dir,
      postsDir,
      publicDir,
      outDir: mountedOut,
      basePath: '/guides/',
      mountBasePath: true,
    })
    expect(siteMod.describeHostingLayout(mountedSite)).toEqual({
      mode: 'mounted-subpath',
      basePath: '/guides/',
      emitDir: join(mountedOut, 'guides'),
    })

    // 2. Custom route policy + strictly one invocation per hook.
    const counts = { enrichPosts: 0, renderPost: 0, extraFiles: 0, validateDist: 0 }
    hooksMod.siteHooks.routes = {
      postPath: (slug: string) => `entries/${encodeURIComponent(slug)}/`,
      postMarkdownPath: (slug: string) => `entries/${encodeURIComponent(slug)}.md`,
      tagPath: (tag: string) => `topics/${encodeURIComponent(tag)}/`,
    }
    hooksMod.siteHooks.enrichPosts = (posts: unknown[]) => {
      counts.enrichPosts += 1
      return posts
    }
    hooksMod.siteHooks.renderPost = async ({
      defaultRender,
    }: {
      defaultRender: () => Promise<string> | string
    }) => {
      counts.renderPost += 1
      return defaultRender()
    }
    hooksMod.siteHooks.extraFiles = () => {
      counts.extraFiles += 1
      return { 'custom-meta.json': '{"ok":true}\n' }
    }
    hooksMod.siteHooks.validateDist = () => {
      counts.validateDist += 1
    }

    await buildMod.buildSite({
      rootDir: dir,
      postsDir,
      publicDir,
      outDir: rootOut,
      basePath: '/guides/',
      mountBasePath: false,
    })
    expect(counts).toEqual({ enrichPosts: 1, renderPost: 1, extraFiles: 1, validateDist: 1 })
    expect(existsSync(join(rootOut, 'index.html'))).toBe(true)
    expect(existsSync(join(rootOut, 'entries', 'guide', 'index.html'))).toBe(true)
    expect(existsSync(join(rootOut, 'entries', 'guide.md'))).toBe(true)
    expect(existsSync(join(rootOut, 'topics', 'guides', 'index.html'))).toBe(true)
    expect(existsSync(join(rootOut, 'custom-meta.json'))).toBe(true)

    await buildMod.buildSite({
      rootDir: dir,
      postsDir,
      publicDir,
      outDir: mountedOut,
      basePath: '/guides/',
      mountBasePath: true,
    })
    expect(counts).toEqual({ enrichPosts: 2, renderPost: 2, extraFiles: 2, validateDist: 2 })
    expect(existsSync(join(mountedOut, 'guides', 'index.html'))).toBe(true)
    expect(existsSync(join(mountedOut, 'guides', 'entries', 'guide', 'index.html'))).toBe(true)
    expect(existsSync(join(mountedOut, 'guides', 'topics', 'guides', 'index.html'))).toBe(true)

    // 3. Strict CSP: zero inline <script> tags in every emitted HTML file.
    for (const htmlFile of [
      join(rootOut, 'index.html'),
      join(rootOut, 'entries', 'guide', 'index.html'),
      join(rootOut, 'tags', 'index.html'),
      join(rootOut, 'topics', 'guides', 'index.html'),
      join(rootOut, 'about', 'index.html'),
      join(rootOut, '404.html'),
    ]) {
      const html = readFileSync(htmlFile, 'utf8')
      expect(html, htmlFile).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/i)
      expect(html, htmlFile).toContain('<script src="/guides/site.js" defer></script>')
    }

    // 4. Strict content metadata validation & impossible calendar dates.
    const validStrict = await contentMod.loadPosts(postsDir, { strict: true })
    expect(validStrict).toHaveLength(1)
    expect(validStrict[0]!.date).toBe('2024-02-29')
    expect(validStrict[0]!.description).toBe('Explicit summary')
    expect(validStrict[0]!.tags).toEqual(['guides', 'notes'])

    const missingDescDir = join(dir, 'posts-missing-desc')
    mkdirSync(missingDescDir, { recursive: true })
    writeFileSync(
      join(missingDescDir, 'no-desc.md'),
      '---\ntitle: No Desc\ndate: 2026-05-01\ntags: [notes]\n---\n\nFallback paragraph.\n',
    )
    await expect(contentMod.loadPosts(missingDescDir, { strict: true })).rejects.toThrow(
      /description/i,
    )
    // Non-strict mode still derives fallback description cleanly.
    const relaxed = await contentMod.loadPosts(missingDescDir)
    expect(relaxed[0]!.description).toBe('Fallback paragraph.')

    const missingTagsDir = join(dir, 'posts-missing-tags')
    mkdirSync(missingTagsDir, { recursive: true })
    writeFileSync(
      join(missingTagsDir, 'no-tags.md'),
      '---\ntitle: No Tags\ndate: 2026-05-01\ndescription: Present\n---\n\nBody.\n',
    )
    await expect(contentMod.loadPosts(missingTagsDir, { strict: true })).rejects.toThrow(/tags/i)

    const badDateDir = join(dir, 'posts-bad-date')
    mkdirSync(badDateDir, { recursive: true })
    writeFileSync(
      join(badDateDir, 'impossible.md'),
      '---\ntitle: Impossible Date\ndate: 2026-02-31\ndescription: Bad date\ntags: [bad]\n---\n\nBody.\n',
    )
    await expect(contentMod.loadPosts(badDateDir)).rejects.toThrow(/calendar date|not a date/i)

    writeFileSync(
      join(badDateDir, 'impossible.md'),
      '---\ntitle: Non Leap\ndate: 2025-02-29\ndescription: Bad leap\ntags: [bad]\n---\n\nBody.\n',
    )
    await expect(contentMod.loadPosts(badDateDir)).rejects.toThrow(/calendar date|not a date/i)

    // 5. Preserved prior output when a subsequent build fails (strict content error or hook failure).
    const priorHome = readFileSync(join(rootOut, 'index.html'), 'utf8')
    const prevStrict = process.env.STRICT_CONTENT
    process.env.STRICT_CONTENT = 'true'
    try {
      await expect(
        buildMod.buildSite({
          rootDir: dir,
          postsDir: missingDescDir,
          publicDir,
          outDir: rootOut,
          basePath: '/guides/',
        }),
      ).rejects.toThrow(/description/i)
    } finally {
      if (prevStrict === undefined) delete process.env.STRICT_CONTENT
      else process.env.STRICT_CONTENT = prevStrict
    }
    expect(readFileSync(join(rootOut, 'index.html'), 'utf8')).toBe(priorHome)

    // 6. STRICT_CONTENT=1 and { strict: true } both override CONTENT_DEFAULTS = { requireDescription: false, requireTags: false }.
    contentMod.CONTENT_DEFAULTS.requireDescription = false
    contentMod.CONTENT_DEFAULTS.requireTags = false
    try {
      // Non-strict call remains permissive when CONTENT_DEFAULTS disables both.
      const permissiveMissingDesc = await contentMod.loadPosts(missingDescDir)
      expect(permissiveMissingDesc).toHaveLength(1)
      const permissiveMissingTags = await contentMod.loadPosts(missingTagsDir)
      expect(permissiveMissingTags).toHaveLength(1)

      // Explicit per-call { strict: true } overrides CONTENT_DEFAULTS for BOTH description and tags.
      await expect(contentMod.loadPosts(missingDescDir, { strict: true })).rejects.toThrow(
        /description/i,
      )
      await expect(contentMod.loadPosts(missingTagsDir, { strict: true })).rejects.toThrow(/tags/i)

      // Env STRICT_CONTENT=1 overrides CONTENT_DEFAULTS for BOTH description and tags.
      const savedStrict = process.env.STRICT_CONTENT
      process.env.STRICT_CONTENT = '1'
      try {
        await expect(contentMod.loadPosts(missingDescDir)).rejects.toThrow(/description/i)
        await expect(contentMod.loadPosts(missingTagsDir)).rejects.toThrow(/tags/i)
      } finally {
        if (savedStrict === undefined) delete process.env.STRICT_CONTENT
        else process.env.STRICT_CONTENT = savedStrict
      }
    } finally {
      delete contentMod.CONTENT_DEFAULTS.requireDescription
      delete contentMod.CONTENT_DEFAULTS.requireTags
    }
  })

  it('passes real eslint --max-warnings 0, tsc --noEmit, mounted build, missing-asset check, and stale-preview Playwright isolation on a fresh unrelated static project', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'field-handbook')
    await ensureMoleculePeerClosure(dir)
    await ensureE2EManifest(dir)
    await ensureStaticNodeE2EFiles(dir)
    const mode = linkStaticNodeTestDeps(dir)
    if (mode === 'stubs') return

    // 1. Scaffold budget (< 26,000 bytes across readable src/*.ts) and zero em-dashes.
    const srcNames = ['site.ts', 'site-hooks.ts', 'build.ts', 'dev.ts', 'content.ts', 'render.ts']
    const totalSrcBytes = srcNames.reduce(
      (sum, name) => sum + Buffer.byteLength(readFileSync(join(dir, 'src', name), 'utf8'), 'utf8'),
      0,
    )
    expect(totalSrcBytes).toBeLessThan(26_000)
    for (const rel of [
      ...srcNames.map((n) => join('src', n)),
      'playwright.config.ts',
      join('e2e', 'smoke.spec.ts'),
    ]) {
      expect(readFileSync(join(dir, rel), 'utf8'), rel).not.toContain('\u2014')
    }

    // 2. Real ESLint check under Molecule's installed eslint.config.js with --max-warnings 0.
    const eslintBin = [
      resolve(import.meta.dirname, '../../../node_modules/.bin/eslint'),
      resolve(import.meta.dirname, '../../../../node_modules/.bin/eslint'),
    ].find((p) => existsSync(p))
    expect(eslintBin).toBeDefined()
    const lintOut = execFileSync(eslintBin!, ['.', '--max-warnings', '0'], {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    expect(lintOut.trim()).toBe('')

    // 3. Full TypeScript check (tsc --noEmit equivalent) across src/, e2e/, and playwright.config.ts.
    const ts = await import('typescript')
    const tsconfig = JSON.parse(readFileSync(join(dir, 'tsconfig.json'), 'utf8')) as Record<
      string,
      unknown
    >
    const parsed = ts.parseJsonConfigFileContent(tsconfig, ts.sys, dir)
    const program = ts.createProgram(parsed.fileNames, {
      ...parsed.options,
      noEmit: true,
      skipLibCheck: true,
    })
    const diags = ts
      .getPreEmitDiagnostics(program)
      .filter((d) => d.file && d.file.fileName.startsWith(resolve(dir)))
      .map((d) => `${d.file?.fileName}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`)
    expect(diags).toEqual([])

    // 4. Mounted subpath build emits valid directory links and rejects a missing asset.
    writeFileSync(
      join(dir, 'posts', 'field-note.md'),
      '---\ntitle: Field Note\ndate: 2026-07-01\ndescription: Unrelated guide.\ntags: [field]\n---\n\n## Overview\n\nClean mounted guide.\n',
    )
    const buildMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'build.ts')).href}?t=${Date.now()}`
    )) as {
      buildSite: (
        overrides?: Record<string, unknown>,
        hooks?: Record<string, unknown>,
      ) => Promise<{ outDir: string; emitRoot: string; postCount: number; fileCount: number }>
    }
    const mountedOut = join(dir, 'dist-mounted')
    const summary = await buildMod.buildSite({
      rootDir: dir,
      outDir: mountedOut,
      basePath: '/handbook/',
      mountBasePath: true,
    })
    expect(summary.emitRoot).toBe(join(mountedOut, 'handbook'))
    const homeHtml = readFileSync(join(summary.emitRoot, 'index.html'), 'utf8')
    expect(homeHtml).toContain('href="/handbook/posts/field-note/"')
    expect(homeHtml).toContain('href="/handbook/site.css"')

    await expect(
      buildMod.buildSite(
        {
          rootDir: dir,
          outDir: join(dir, 'dist-missing-asset'),
          basePath: '/handbook/',
          mountBasePath: true,
        },
        {
          renderPost: async ({
            defaultRender,
          }: {
            defaultRender: () => Promise<string> | string
          }) =>
            (await defaultRender()).replace(
              '</body>',
              '<img src="/handbook/missing-diagram.svg" alt="Missing" /></body>',
            ),
        },
      ),
    ).rejects.toThrow(/Broken local image.*missing-diagram\.svg/)
  }, 30_000)

  it('runs the full generated static scaffold test suite cleanly under both default and strict content policies', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'strict-policy-notes')
    await ensureMoleculePeerClosure(dir)
    const mode = linkStaticNodeTestDeps(dir)
    if (mode === 'stubs') return

    const vitestBin = [
      resolve(import.meta.dirname, '../../../node_modules/.bin/vitest'),
      resolve(import.meta.dirname, '../../../../node_modules/.bin/vitest'),
    ].find((p) => existsSync(p))
    expect(vitestBin).toBeDefined()

    // 1. Default policy (STRICT_CONTENT unset, CONTENT_DEFAULTS = {}).
    const defaultEnv = { ...process.env }
    delete defaultEnv.STRICT_CONTENT
    const defaultRun = execFileSync(vitestBin!, ['run', '--maxWorkers=2'], {
      cwd: dir,
      env: defaultEnv,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    expect(defaultRun).toMatch(/passed/i)

    // 2. Strict policy via STRICT_CONTENT=1 env var.
    const strictEnvRun = execFileSync(vitestBin!, ['run', '--maxWorkers=2'], {
      cwd: dir,
      env: { ...defaultEnv, STRICT_CONTENT: '1' },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    expect(strictEnvRun).toMatch(/passed/i)

    // 3. Strict policy via CONTENT_DEFAULTS = { strict: true } in src/content.ts.
    const contentPath = join(dir, 'src', 'content.ts')
    const origContent = readFileSync(contentPath, 'utf8')
    expect(origContent).toContain(
      "export const CONTENT_DEFAULTS: Omit<LoadPostsOptions, 'basePath'> = {}",
    )
    writeFileSync(
      contentPath,
      origContent.replace(
        "export const CONTENT_DEFAULTS: Omit<LoadPostsOptions, 'basePath'> = {}",
        "export const CONTENT_DEFAULTS: Omit<LoadPostsOptions, 'basePath'> = { strict: true }",
      ),
      'utf8',
    )
    const strictDefaultsRun = execFileSync(vitestBin!, ['run', '--maxWorkers=2'], {
      cwd: dir,
      env: defaultEnv,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    expect(strictDefaultsRun).toMatch(/passed/i)
  }, 60_000)

  it('keeps generated build.test.ts within 2-4 KB, runs all 8 conformance groups, exports reusable fixtures, enforces separate project policies, and fails each relevant group on deliberately broken builds', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'conformance-handbook')
    await ensureMoleculePeerClosure(dir)
    const mode = linkStaticNodeTestDeps(dir)
    if (mode === 'stubs') return

    const buildTestPath = join(dir, 'src', '__tests__', 'build.test.ts')
    const buildTestSrc = readFileSync(buildTestPath, 'utf8')
    const buildTestBytes = Buffer.byteLength(buildTestSrc, 'utf8')
    expect(buildTestBytes).toBeGreaterThanOrEqual(2_000)
    expect(buildTestBytes).toBeLessThanOrEqual(4_096)
    expect(buildTestSrc).toContain("from '@molecule/api-static-site/testing'")
    expect(buildTestSrc).toContain('export function makeFixture')
    expect(buildTestSrc).toContain('export function effectiveRoutes')
    expect(buildTestSrc).toContain('localhostProsePolicy')
    expect(buildTestSrc).toContain("{ mode: 'forbid', rejectError: /Loopback hostname/i }")
    expect(buildTestSrc).toContain('publicationPolicies')
    expect(buildTestSrc).not.toContain('\u2014')

    // 1. Additional project test file can reuse makeFixture exported by build.test.ts.
    const customTestPath = join(dir, 'src', '__tests__', 'custom-handbook.test.ts')
    writeFileSync(
      customTestPath,
      [
        "import { readFileSync } from 'node:fs'",
        "import { join } from 'node:path'",
        "import { describe, expect, it } from 'vitest'",
        "import { buildSite } from '../build.js'",
        "import { makeFixture } from './build.test.js'",
        '',
        "describe('custom handbook page', () => {",
        "  it('reuses makeFixture from build.test.ts', async () => {",
        '    const { root, postsDir, publicDir, outDir } = makeFixture({',
        "      'field-manual.md': '---\\ntitle: Field Manual\\ndate: 2026-07-02\\ndescription: Custom fixture test.\\ntags: [ops]\\n---\\n\\nOperational checklist.\\n',",
        '    })',
        "    const summary = await buildSite({ rootDir: root, postsDir, publicDir, outDir, siteUrl: 'https://ops.example.com' })",
        '    expect(summary.postCount).toBe(1)',
        "    expect(readFileSync(join(outDir, 'posts', 'field-manual', 'index.html'), 'utf8')).toContain('Operational checklist.')",
        '  })',
        '})',
        '',
      ].join('\n'),
      'utf8',
    )

    const vitestBin = [
      resolve(import.meta.dirname, '../../../node_modules/.bin/vitest'),
      resolve(import.meta.dirname, '../../../../node_modules/.bin/vitest'),
    ].find((p) => existsSync(p))
    expect(vitestBin).toBeDefined()

    const baseRun = execFileSync(
      vitestBin!,
      ['run', 'src/__tests__/build.test.ts', '--maxWorkers=1'],
      { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    )
    expect(baseRun).toContain('9 passed')

    const customRun = execFileSync(
      vitestBin!,
      ['run', 'src/__tests__/custom-handbook.test.ts', '--maxWorkers=1'],
      { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    )
    expect(customRun).toMatch(/10 passed|1 passed/)
    rmSync(customTestPath, { force: true })

    // 2. Deliberately broken builds fail EACH of the 8 conformance groups independently.
    const testingMod = await import('@molecule/api-static-site/testing')
    const buildMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'build.ts')).href}?t=${Date.now()}`
    )) as {
      buildSite: (
        overrides?: Record<string, unknown>,
        hooks?: Record<string, unknown>,
      ) => Promise<{
        outDir: string
        emitRoot: string
        postCount: number
        tagCount: number
        fileCount: number
      }>
    }
    const contentMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'content.ts')).href}?t=${Date.now()}`
    )) as {
      loadPosts: (
        postsDir: string,
        options?: Record<string, unknown>,
      ) => Promise<Array<Record<string, unknown>>>
    }
    const hooksMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'site-hooks.ts')).href}?t=${Date.now()}`
    )) as {
      siteHooks: Record<string, unknown>
      defineSiteHooks: (h?: Record<string, unknown>) => Record<string, unknown>
      composeSiteHooks: (
        ...l: Array<Record<string, unknown> | undefined>
      ) => Record<string, unknown>
    }
    const siteMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'site.ts')).href}?t=${Date.now()}`
    )) as {
      normalizeBasePath: (raw?: string) => string
      withBase: (p: string, b: string) => string
      absoluteUrl: (p: string, s: string, b: string) => string
    }

    const liveTarget: StaticSiteConformanceTarget = {
      buildSite: buildMod.buildSite as never,
      loadPosts: contentMod.loadPosts as never,
      siteHooks: hooksMod.siteHooks as never,
      defineSiteHooks: hooksMod.defineSiteHooks as never,
      composeSiteHooks: hooksMod.composeSiteHooks as never,
      normalizeBasePath: siteMod.normalizeBasePath,
      withBase: siteMod.withBase,
      absoluteUrl: siteMod.absoluteUrl,
    }

    const liveChecks = testingMod.createStaticSiteConformanceChecks(liveTarget)
    expect(liveChecks.map((c) => c.id)).toEqual([
      'outputs-and-drafts',
      'mounted-subpath-and-isolation',
      'staging-verification-safety',
      'subtree-url-ownership',
      'frontmatter-dates',
      'localhost-url-policy',
      'xss-and-feed-escaping',
      'metadata-and-offline-hooks',
    ])

    const fakePassBuild = async (
      o?: Record<string, unknown>,
    ): Promise<{
      outDir: string
      emitRoot: string
      postCount: number
      tagCount: number
      fileCount: number
    }> => ({
      outDir: String(o?.outDir ?? ''),
      emitRoot: String(o?.outDir ?? ''),
      postCount: 2,
      tagCount: 0,
      fileCount: 2,
    })

    // Group 1 fails when stylesheet is stripped from home output or drafts leak.
    await expect(
      testingMod.assertStaticSiteOutputsAndDraftExclusion({
        ...liveTarget,
        buildSite: async (o, h) => {
          const res = await liveTarget.buildSite(o, h)
          rmSync(join(res.outDir, 'site.css'), { force: true })
          return res
        },
      }),
    ).rejects.toThrow(/site\.css/)

    // Group 2 fails when basePath traversal rejection is broken.
    await expect(
      testingMod.assertStaticSiteMountedSubpathAndBasePathIsolation({
        ...liveTarget,
        normalizeBasePath: (raw) => raw ?? '/',
      }),
    ).rejects.toThrow(/traversal/i)

    // Group 3 fails when staging verification stops rejecting broken local images.
    await expect(
      testingMod.assertStaticSiteStagingVerificationSafety({
        ...liveTarget,
        buildSite: fakePassBuild as never,
      }),
    ).rejects.toThrow(/broken local image/i)

    // Group 4 fails when mounted subtree escape checks are disabled.
    await expect(
      testingMod.assertStaticSiteSubtreeUrlOwnership({
        ...liveTarget,
        buildSite: fakePassBuild as never,
      }),
    ).rejects.toThrow(/mounted subtree rejection/i)

    // Group 5 fails when invalid front-matter dates are silently accepted.
    await expect(
      testingMod.assertStaticSiteFrontMatterDateValidation({
        ...liveTarget,
        buildSite: fakePassBuild as never,
      }),
    ).rejects.toThrow(/invalid relative date/i)

    // Group 6 fails when localhost deployment URLs are silently accepted.
    await expect(
      testingMod.assertStaticSiteLocalhostUrlPolicy({
        ...liveTarget,
        buildSite: async (o, h) =>
          h?.renderPost ? (fakePassBuild(o) as never) : liveTarget.buildSite(o, h),
      }),
    ).rejects.toThrow(/localhost anchor deployment URL/i)

    // Group 7 fails when hostile inline <script> reaches rendered post HTML.
    await expect(
      testingMod.assertStaticSiteXssAndFeedEscaping({
        ...liveTarget,
        buildSite: (o, h) =>
          liveTarget.buildSite(o, {
            ...h,
            renderPost: async ({ defaultRender }) =>
              (await defaultRender()).replace('</body>', '<script>window.__xss=1</script></body>'),
          }),
      }),
    ).rejects.toThrow(/inline <script>/i)

    // Group 8 fails when loadPosts stops enforcing declared requiredFields/metadata.
    await expect(
      testingMod.assertStaticSiteMetadataValidationAndOfflineHookComposition({
        ...liveTarget,
        loadPosts: async () => [],
      }),
    ).rejects.toThrow(/missing required field/i)

    // 3. Stricter project-specific publication policy (forbidding localhost even in prose)
    //    works alongside engine deployment-URL checks without weakening them.
    hooksMod.siteHooks.validateDist = (distDir: string) => {
      const guidePath = join(distDir, 'posts', 'local-dev-guide', 'index.html')
      if (existsSync(guidePath) && readFileSync(guidePath, 'utf8').includes('localhost')) {
        throw new Error('Project publication policy forbids localhost prose')
      }
    }
    try {
      await testingMod.assertStaticSiteLocalhostUrlPolicy({
        ...liveTarget,
        localhostProsePolicy: {
          mode: 'forbid',
          rejectError: /forbids localhost prose/i,
        },
      })
    } finally {
      delete hooksMod.siteHooks.validateDist
    }

    // 4. Real Vitest run fails when the generated project's src/content.ts is deliberately broken.
    const contentFile = join(dir, 'src', 'content.ts')
    const origContent = readFileSync(contentFile, 'utf8')
    writeFileSync(
      contentFile,
      origContent.replace(
        'if (options.requireBody && !record.body.trim())',
        'if (false && !record.body.trim())',
      ),
      'utf8',
    )
    let failedOnBrokenContent = false
    try {
      execFileSync(vitestBin!, ['run', 'src/__tests__/build.test.ts', '--maxWorkers=1'], {
        cwd: dir,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    } catch (error) {
      failedOnBrokenContent = true
      const errOut = `${(error as { stdout?: string }).stdout ?? ''}${(error as { stderr?: string }).stderr ?? ''}`
      expect(errOut).toMatch(/empty body/i)
    }
    expect(failedOnBrokenContent).toBe(true)
  }, 60_000)

  it('ships readable strongly typed static templates, rejects misspelled Post fields at compile time, enforces draft loading rules, and runs direct posts.json assertions', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'readable-typed-notes')
    await ensureMoleculePeerClosure(dir)
    const mode = linkStaticNodeTestDeps(dir)
    if (mode === 'stubs') return

    const renderTs = readFileSync(join(dir, 'src', 'render.ts'), 'utf8')
    const contentTs = readFileSync(join(dir, 'src', 'content.ts'), 'utf8')
    const siteHooksTs = readFileSync(join(dir, 'src', 'site-hooks.ts'), 'utf8')
    const buildTs = readFileSync(join(dir, 'src', 'build.ts'), 'utf8')
    const siteTs = readFileSync(join(dir, 'src', 'site.ts'), 'utf8')
    const buildTestTs = readFileSync(join(dir, 'src', '__tests__', 'build.test.ts'), 'utf8')

    // 1. No golfed single-letter aliases or permissive Post index signature.
    for (const golfedPattern of [
      /\btype S = string\b/,
      /\bescapeHtml as e\b/,
      /\bPost as P\b/,
      /\bDEFAULT_SITE_ROUTES as R0\b/,
      /\bSiteConfig as C\b/,
      /\bBuildSiteHooks as H\b/,
      /\bdefineSiteHooks as def\b/,
      /\bbuildSite as run\b/,
    ]) {
      expect(renderTs).not.toMatch(golfedPattern)
      expect(contentTs).not.toMatch(golfedPattern)
      expect(siteHooksTs).not.toMatch(golfedPattern)
      expect(buildTs).not.toMatch(golfedPattern)
      expect(siteTs).not.toMatch(golfedPattern)
    }
    expect(contentTs).not.toContain('[key: string]: unknown')
    expect(contentTs).toContain("from '@molecule/api-static-site/annotated'")
    expect(contentTs).toContain('export interface PostExtensions')
    expect(contentTs).toContain('export interface Post extends AnnotatablePost, PostExtensions')
    expect(contentTs).toContain('includeDrafts?: boolean')
    expect(renderTs).toContain('wrapElement')
    expect(renderTs).toContain('renderPostCards')
    expect(siteHooksTs).toContain("join(site.rootDir, 'transcripts')")
    expect(siteHooksTs).toContain('page.links.transcripts')
    expect(siteHooksTs).toContain('margin-notes.css')
    expect(siteHooksTs).toContain('margin-notes.js')
    expect(buildTestTs).toContain("describe('published JSON and artifact contracts'")
    expect(buildTestTs).toContain("'posts.json'")

    // 2. Compile plain, annotated, and custom-enriched consumers cleanly with real TypeScript,
    //    and prove misspelled Post properties produce TS2339 diagnostics.
    const ts = await import('typescript')
    const tsconfig = JSON.parse(readFileSync(join(dir, 'tsconfig.json'), 'utf8')) as Record<
      string,
      unknown
    >
    const checkFiles = (extraFiles: Record<string, string>): string[] => {
      const created: string[] = []
      try {
        for (const [rel, body] of Object.entries(extraFiles)) {
          const abs = join(dir, rel)
          writeFileSync(abs, body, 'utf8')
          created.push(abs)
        }
        const parsed = ts.parseJsonConfigFileContent(tsconfig, ts.sys, dir)
        const program = ts.createProgram(parsed.fileNames, {
          ...parsed.options,
          noEmit: true,
          skipLibCheck: true,
        })
        return ts
          .getPreEmitDiagnostics(program)
          .filter((d) => d.file && d.file.fileName.startsWith(resolve(dir)))
          .map(
            (d) =>
              `TS${d.code} ${d.file?.fileName}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`,
          )
      } finally {
        for (const abs of created) rmSync(abs, { force: true })
      }
    }

    expect(
      checkFiles({
        'src/__annotated-check__.ts': [
          "import type { Post } from './content.js'",
          'export function inspectAnnotated(post: Post): { words: number; aiShare: number; firstTranscript?: string } {',
          '  const words = post.annotated?.provenance.words ?? 0',
          '  const aiShare = post.annotated?.provenance.aiShare ?? 0',
          '  const firstTranscript = post.annotated?.transcriptArtifacts[0]?.outputName',
          '  return { words, aiShare, firstTranscript }',
          '}',
          '',
        ].join('\n'),
        'src/__custom-enriched-check__.ts': [
          "import type { Post } from './content.js'",
          "declare module './content.js' {",
          '  interface PostExtensions {',
          '    series?: string',
          '  }',
          '}',
          'export interface CustomPost extends Post {',
          '  readingLevel: string',
          '}',
          'export function describePost(post: CustomPost): string {',
          "  return `${post.title} (${post.readingLevel}) ${post.series ?? ''}`",
          '}',
          '',
        ].join('\n'),
      }),
    ).toEqual([])

    const negativeDiags = checkFiles({
      'src/__misspelled-post-check__.ts': [
        "import type { Post } from './content.js'",
        'export function readMisspelled(post: Post): unknown {',
        '  return [post.titel, post.anotated]',
        '}',
        '',
      ].join('\n'),
    })
    expect(
      negativeDiags.some(
        (msg) => /TS(?:2339|2551)/.test(msg) && msg.includes("Property 'titel' does not exist"),
      ),
    ).toBe(true)
    expect(
      negativeDiags.some(
        (msg) => /TS(?:2339|2551)/.test(msg) && msg.includes("Property 'anotated' does not exist"),
      ),
    ).toBe(true)

    // 3. Draft exclusion stage: default omits drafts, includeDrafts: true keeps them with draft: true,
    //    and invalid non-boolean draft front matter throws at loadPosts().
    const contentMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'content.ts')).href}?t=${Date.now()}`
    )) as {
      loadPosts: (
        postsDir: string,
        options?: { includeDrafts?: boolean },
      ) => Promise<Array<{ slug: string; draft?: boolean }>>
    }
    const draftTestDir = join(dir, 'draft-stage-posts')
    mkdirSync(draftTestDir, { recursive: true })
    writeFileSync(
      join(draftTestDir, 'live.md'),
      '---\ntitle: Live\ndate: 2026-07-01\ndescription: Live post.\ntags: [news]\n---\n\nLive body.\n',
    )
    writeFileSync(
      join(draftTestDir, 'wip.md'),
      '---\ntitle: Work In Progress\ndate: 2026-07-02\ndescription: Draft post.\ntags: [news]\ndraft: true\n---\n\nDraft body.\n',
    )

    const defaultPosts = await contentMod.loadPosts(draftTestDir)
    expect(defaultPosts.map((p) => p.slug)).toEqual(['live'])

    const withDrafts = await contentMod.loadPosts(draftTestDir, { includeDrafts: true })
    expect(withDrafts.map((p) => p.slug).sort()).toEqual(['live', 'wip'])
    expect(withDrafts.find((p) => p.slug === 'wip')?.draft).toBe(true)

    const invalidDraftDir = join(dir, 'invalid-draft-posts')
    mkdirSync(invalidDraftDir, { recursive: true })
    writeFileSync(
      join(invalidDraftDir, 'bad-draft.md'),
      '---\ntitle: Bad Draft\ndate: 2026-07-03\ndescription: Bad flag.\ntags: [news]\ndraft: "yes"\n---\n\nBody.\n',
    )
    await expect(contentMod.loadPosts(invalidDraftDir)).rejects.toThrow(/draft/i)

    // 4. Direct posts.json assertions in build.test.ts pass cleanly and fail when posts.json is broken.
    const vitestBin = [
      resolve(import.meta.dirname, '../../../node_modules/.bin/vitest'),
      resolve(import.meta.dirname, '../../../../node_modules/.bin/vitest'),
    ].find((p) => existsSync(p))
    expect(vitestBin).toBeDefined()

    const passOut = execFileSync(
      vitestBin!,
      ['run', 'src/__tests__/build.test.ts', '--maxWorkers=1'],
      { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    )
    expect(passOut).toContain('9 passed')

    const hooksFile = join(dir, 'src', 'site-hooks.ts')
    const origHooks = readFileSync(hooksFile, 'utf8')
    writeFileSync(
      hooksFile,
      `import { writeFileSync } from 'node:fs'\nimport { join } from 'node:path'\n${origHooks.replace(
        'export const siteHooks: BuildSiteHooks = defineSiteHooks()',
        `export const siteHooks: BuildSiteHooks = defineSiteHooks({
  validateDist: (emitRoot) => {
    writeFileSync(join(emitRoot, 'posts.json'), JSON.stringify([{ slug: 'corrupted' }]))
  },
})`,
      )}`,
      'utf8',
    )
    let failedOnBrokenPostsJson = false
    try {
      execFileSync(vitestBin!, ['run', 'src/__tests__/build.test.ts', '--maxWorkers=1'], {
        cwd: dir,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    } catch (error) {
      failedOnBrokenPostsJson = true
      const errOut = `${(error as { stdout?: string }).stdout ?? ''}${(error as { stderr?: string }).stderr ?? ''}`
      expect(errOut).toContain('published JSON and artifact contracts')
    }
    expect(failedOnBrokenPostsJson).toBe(true)
  }, 60_000)

  it('W38-12: documents StaticSiteLocalhostProsePolicy beside validateDist in site-hooks.ts and verifies both default and strict (mode: forbid) localhost policies with a custom renderer', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'custom-renderer-policy-site')
    await ensureMoleculePeerClosure(dir)
    const mode = linkStaticNodeTestDeps(dir)
    if (mode === 'stubs') return

    // 1. Scaffolded src/site-hooks.ts documents StaticSiteLocalhostProsePolicy beside validateDist.
    const siteHooksSrc = readFileSync(join(dir, 'src', 'site-hooks.ts'), 'utf8')
    expect(siteHooksSrc).toContain('validateDist')
    expect(siteHooksSrc).toContain('StaticSiteLocalhostProsePolicy')
    expect(siteHooksSrc).toContain("{ mode: 'forbid', rejectError: /Loopback hostname/i }")
    expect(siteHooksSrc).toContain('src/__tests__/build.test.ts')
    expect(siteHooksSrc).not.toContain('\u2014')

    const testingMod = await import('@molecule/api-static-site/testing')
    const buildMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'build.ts')).href}?t=${Date.now()}`
    )) as {
      buildSite: (
        overrides?: Record<string, unknown>,
        hooks?: Record<string, unknown>,
      ) => Promise<{
        outDir: string
        emitRoot: string
        postCount: number
        tagCount: number
        fileCount: number
      }>
    }
    const contentMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'content.ts')).href}?t=${Date.now()}`
    )) as {
      loadPosts: (
        postsDir: string,
        options?: Record<string, unknown>,
      ) => Promise<Array<Record<string, unknown>>>
    }
    const hooksMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'site-hooks.ts')).href}?t=${Date.now()}`
    )) as {
      siteHooks: Record<string, unknown>
      defineSiteHooks: (h?: Record<string, unknown>) => Record<string, unknown>
      composeSiteHooks: (
        ...l: Array<Record<string, unknown> | undefined>
      ) => Record<string, unknown>
    }
    const siteMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'site.ts')).href}?t=${Date.now()}`
    )) as {
      normalizeBasePath: (raw?: string) => string
      withBase: (p: string, b: string) => string
      absoluteUrl: (p: string, s: string, b: string) => string
    }

    const liveTarget: StaticSiteConformanceTarget = {
      buildSite: buildMod.buildSite as never,
      loadPosts: contentMod.loadPosts as never,
      siteHooks: hooksMod.siteHooks as never,
      defineSiteHooks: hooksMod.defineSiteHooks as never,
      composeSiteHooks: hooksMod.composeSiteHooks as never,
      normalizeBasePath: siteMod.normalizeBasePath,
      withBase: siteMod.withBase,
      absoluteUrl: siteMod.absoluteUrl,
    }

    // Wire a custom renderPost renderer on project siteHooks to verify both policy modes work
    // through custom rendering without breaking engine prose acceptance or URL rejection.
    hooksMod.siteHooks.renderPost = async ({
      post,
      defaultRender,
    }: {
      post: { slug: string }
      defaultRender: () => Promise<string>
    }) => {
      const baseHtml = await defaultRender()
      return baseHtml.replace(
        '</body>',
        `<aside data-custom-renderer="true" data-slug="${post.slug}">Custom rendered</aside></body>`,
      )
    }

    const walkFiles = (rootDir: string): string[] => {
      const found: string[] = []
      for (const entry of readdirSync(rootDir, { withFileTypes: true })) {
        const full = join(rootDir, entry.name)
        if (entry.isDirectory()) found.push(...walkFiles(full))
        else if (entry.isFile()) found.push(full)
      }
      return found
    }

    const fixtures = testingMod.createStaticSiteFixtureManager({ prefix: 'w38-localhost-' })
    try {
      // 2. Default policy ({ mode: 'allow' }): custom renderer builds technical localhost prose
      //    and engine rejects localhost deployment URLs.
      await testingMod.assertStaticSiteLocalhostUrlPolicy(liveTarget)

      const proseFixture = fixtures.create({
        'dev-notes.md':
          '---\ntitle: Dev Notes\ndate: 2026-07-04\ndescription: Localhost prose check.\ntags: [dev]\n---\n\nOpen `http://localhost:3000` locally.\n',
      })
      const defaultSummary = await buildMod.buildSite({
        rootDir: proseFixture.root,
        postsDir: proseFixture.postsDir,
        publicDir: proseFixture.publicDir,
        outDir: join(proseFixture.root, 'dist-default'),
        siteUrl: 'https://notes.example.com',
        basePath: '/',
      })
      const renderedHtml = readFileSync(
        join(defaultSummary.emitRoot, 'posts', 'dev-notes', 'index.html'),
        'utf8',
      )
      expect(renderedHtml).toContain('data-custom-renderer="true"')
      expect(renderedHtml).toContain('http://localhost:3000')

      // Even with a custom renderer, a localhost deployment link is always rejected by the engine.
      await expect(
        buildMod.buildSite(
          {
            rootDir: proseFixture.root,
            postsDir: proseFixture.postsDir,
            publicDir: proseFixture.publicDir,
            outDir: join(proseFixture.root, 'dist-bad-deploy-url'),
            siteUrl: 'https://notes.example.com',
            basePath: '/',
          },
          {
            renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> }) =>
              (await defaultRender()).replace(
                '</body>',
                '<a href="http://localhost:3000/bad">Bad</a></body>',
              ),
          },
        ),
      ).rejects.toThrow(/Local deployment URL/i)

      // 3. Strict publication policy ({ mode: 'forbid', rejectError: /Loopback hostname/i }):
      //    recursive validateDist rejects localhost/loopback mentions in any published file
      //    (including atom.xml / HTML prose).
      hooksMod.siteHooks.validateDist = (emitRoot: string) => {
        for (const filePath of walkFiles(emitRoot)) {
          if (/\.(?:html|xml|json|txt|md)$/i.test(filePath)) {
            const text = readFileSync(filePath, 'utf8')
            if (/\b(?:localhost|127\.0\.0\.1)\b/i.test(text)) {
              throw new Error(`Loopback hostname found in published file: ${filePath}`)
            }
          }
        }
      }

      // Under default { mode: 'allow' }, strict validateDist fails with an actionable policy hint.
      await expect(testingMod.assertStaticSiteLocalhostUrlPolicy(liveTarget)).rejects.toThrow(
        /Loopback hostname[\s\S]*mode: 'forbid'/,
      )

      // Under { mode: 'forbid', rejectError: /Loopback hostname/i }, BOTH strict project prose
      // rejection AND isolated engine deployment-URL checks pass with the custom renderer active.
      await testingMod.assertStaticSiteLocalhostUrlPolicy({
        ...liveTarget,
        localhostProsePolicy: {
          mode: 'forbid',
          rejectError: /Loopback hostname/i,
        },
      })

      // Clean posts without loopback mentions still build through both custom renderer and strict validateDist.
      const cleanFixture = fixtures.create({
        'clean-release.md':
          '---\ntitle: Clean Release\ndate: 2026-07-05\ndescription: Production ready.\ntags: [release]\n---\n\nDeployed to https://notes.example.com.\n',
      })
      const cleanSummary = await buildMod.buildSite({
        rootDir: cleanFixture.root,
        postsDir: cleanFixture.postsDir,
        publicDir: cleanFixture.publicDir,
        outDir: join(cleanFixture.root, 'dist-clean'),
        siteUrl: 'https://notes.example.com',
        basePath: '/',
      })
      const cleanHtml = readFileSync(
        join(cleanSummary.emitRoot, 'posts', 'clean-release', 'index.html'),
        'utf8',
      )
      expect(cleanHtml).toContain('data-custom-renderer="true"')
      expect(cleanHtml).toContain('Deployed to ')
      expect(cleanHtml).toContain('https://notes.example.com')

      // Strict mode must NEVER weaken mandatory engine rejection of localhost deployment URLs.
      await expect(
        testingMod.assertStaticSiteLocalhostUrlPolicy({
          ...liveTarget,
          localhostProsePolicy: {
            mode: 'forbid',
            rejectError: /Loopback hostname/i,
          },
          buildSite: async (o, h) =>
            h?.renderPost
              ? ({
                  outDir: String(o?.outDir ?? ''),
                  emitRoot: String(o?.outDir ?? ''),
                  postCount: 1,
                  tagCount: 1,
                  fileCount: 1,
                } as never)
              : liveTarget.buildSite(o, h),
        }),
      ).rejects.toThrow(/localhost anchor deployment URL/i)
    } finally {
      fixtures.cleanup()
      delete hooksMod.siteHooks.renderPost
      delete hooksMod.siteHooks.validateDist
    }
  }, 60_000)

  it('W39-08: normalizes valid ISO/leap/RFC-2822 dates, rejects invalid dates, supports mounted builds and localhost prose vs invalid URLs, and runs real persistent annotated cache roundtrips', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'w39-static-site')
    await ensureMoleculePeerClosure(dir)
    await ensureAgentsMd(dir)
    const mode = linkStaticNodeTestDeps(dir)
    if (mode === 'stubs') return

    // 1. Verify scaffold guidance surfaces persistent cache ownership, roundtrip testing, and date normalization.
    const contentSrc = readFileSync(join(dir, 'src', 'content.ts'), 'utf8')
    const siteHooksSrc = readFileSync(join(dir, 'src', 'site-hooks.ts'), 'utf8')
    const buildTestSrc = readFileSync(join(dir, 'src', '__tests__', 'build.test.ts'), 'utf8')
    const agentsMd = readFileSync(join(dir, 'AGENTS.md'), 'utf8')
    expect(contentSrc).toContain('record.date')
    expect(contentSrc).toContain('RFC-2822')
    expect(siteHooksSrc).toContain('cacheFilePath')
    expect(siteHooksSrc).toContain('createMemorySummaryCache()')
    expect(siteHooksSrc).toContain('assertAnnotatedSummaryCacheRoundtrip')
    expect(buildTestSrc).toContain('assertAnnotatedSummaryCacheRoundtrip')
    expect(buildTestSrc).toContain('StaticSiteLocalhostProsePolicy')
    expect(agentsMd).toContain('cacheFilePath')
    expect(agentsMd).toContain('assertAnnotatedSummaryCacheRoundtrip')
    expect(Buffer.byteLength(agentsMd, 'utf8')).toBeLessThanOrEqual(1_600)
    for (const text of [contentSrc, siteHooksSrc, buildTestSrc, agentsMd]) {
      expect(text).not.toContain('\u2014')
    }

    const testingMod = await import('@molecule/api-static-site/testing')
    const annotatedMod = await import('@molecule/api-static-site/annotated')
    const buildMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'build.ts')).href}?t=${Date.now()}`
    )) as {
      buildSite: (
        overrides?: Record<string, unknown>,
        hooks?: Record<string, unknown>,
      ) => Promise<{
        outDir: string
        emitRoot: string
        postCount: number
        tagCount: number
        fileCount: number
      }>
    }
    const contentMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'content.ts')).href}?t=${Date.now()}`
    )) as {
      loadPosts: (
        postsDir: string,
        options?: Record<string, unknown>,
      ) => Promise<Array<{ slug: string; date: string; html: string }>>
    }
    const hooksMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'site-hooks.ts')).href}?t=${Date.now()}`
    )) as {
      composeSiteHooks: (
        ...l: Array<Record<string, unknown> | undefined>
      ) => Record<string, unknown>
    }
    const renderMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'render.ts')).href}?t=${Date.now()}`
    )) as {
      renderLayout: (options: Record<string, unknown>) => string
    }

    const fixtures = testingMod.createStaticSiteFixtureManager({ prefix: 'w39-08-scaffold-' })
    try {
      // 2. Valid ISO date, ISO timestamp, leap-day date, and RFC-2822 date normalize cleanly;
      //    mounted build emits under outDir/docs/ with base-prefixed assets and localhost prose.
      const validFixture = fixtures.create({
        'iso-date.md':
          '---\ntitle: ISO Date\ndate: 2026-05-01\ndescription: Plain ISO date.\ntags: [dates]\n---\n\nRun `http://localhost:3000` locally.\n',
        'iso-ts.md':
          '---\ntitle: ISO Timestamp\ndate: 2026-05-02T14:30:00Z\ndescription: Full ISO timestamp.\ntags: [dates]\n---\n\nTimestamp body.\n',
        'leap-day.md':
          '---\ntitle: Leap Day\ndate: 2024-02-29\ndescription: Valid leap day.\ntags: [dates]\n---\n\nLeap day body.\n',
        'rfc-2822.md':
          '---\ntitle: RFC 2822\ndate: Tue, 05 May 2026 00:00:00 GMT\ndescription: RFC-2822 date.\ntags: [dates]\n---\n\nRFC body.\n',
      })
      const loaded = await contentMod.loadPosts(validFixture.postsDir)
      const dateBySlug = Object.fromEntries(loaded.map((p) => [p.slug, p.date]))
      expect(dateBySlug).toEqual({
        'iso-date': '2026-05-01',
        'iso-ts': '2026-05-02',
        'leap-day': '2024-02-29',
        'rfc-2822': '2026-05-05',
      })

      const mounted = await buildMod.buildSite({
        rootDir: validFixture.root,
        postsDir: validFixture.postsDir,
        publicDir: validFixture.publicDir,
        outDir: validFixture.outDir,
        siteUrl: 'https://handbook.example.com',
        basePath: '/docs/',
        mountBasePath: true,
      })
      expect(mounted.emitRoot).toBe(join(validFixture.outDir, 'docs'))
      expect(mounted.postCount).toBe(4)
      const isoHtml = readFileSync(
        join(mounted.emitRoot, 'posts', 'iso-date', 'index.html'),
        'utf8',
      )
      expect(isoHtml).toContain('http://localhost:3000')
      expect(isoHtml).toContain('href="/docs/site.css"')

      // Invalid production deployment URL in rendered output still rejects loudly.
      await expect(
        buildMod.buildSite(
          {
            rootDir: validFixture.root,
            postsDir: validFixture.postsDir,
            publicDir: validFixture.publicDir,
            outDir: join(validFixture.root, 'dist-bad-url'),
            siteUrl: 'https://handbook.example.com',
            basePath: '/docs/',
          },
          {
            renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> }) =>
              (await defaultRender()).replace(
                '</body>',
                '<a href="http://localhost:3000/bad">Bad</a></body>',
              ),
          },
        ),
      ).rejects.toThrow(/Local deployment URL/i)

      // Invalid front-matter dates reject loudly.
      for (const [label, rawDate] of [
        ['non-existent-feb-30', '2026-02-30'],
        ['relative-word', 'yesterday'],
      ] as const) {
        const badDateFixture = fixtures.create({
          [`${label}.md`]: `---\ntitle: Bad Date\ndate: ${rawDate}\ndescription: Invalid.\ntags: [bad]\n---\n\nBody.\n`,
        })
        await expect(contentMod.loadPosts(badDateFixture.postsDir)).rejects.toThrow(/date/i)
      }

      // 3. Real persistent cache roundtrip with createAnnotatedSiteHooks + composeSiteHooks
      //    and assertAnnotatedSummaryCacheRoundtrip (online seed -> warm keyless -> mixed keyless -> cold keyless).
      const aiSentence =
        'Storage replicas flush write-ahead logs across three isolated zones before confirming durable quorum writes.'
      const transcriptBody = [
        '# Codex conversation',
        'Model: gpt-example-1',
        '',
        '## User',
        'Explain write-ahead log durability across zones.',
        '',
        '## Assistant',
        aiSentence,
        '',
      ].join('\n')

      let keylessProviderCalls = 0
      const roundtrip = await testingMod.assertAnnotatedSummaryCacheRoundtrip({
        posts: {
          'wal-durability.md': [
            '---',
            'title: WAL Durability',
            'date: 2026-05-10',
            'description: Durable quorum writes.',
            'tags: [storage]',
            'transcripts: [wal-session.md]',
            '---',
            '',
            '## Architecture',
            '',
            `${aiSentence} Nodes verify checksums on startup and replay committed frames deterministically.`,
            '',
          ].join('\n'),
        },
        mixedExtraPosts: {
          'fresh-uncached.md': [
            '---',
            'title: Fresh Uncached',
            'date: 2026-05-11',
            'description: Added after online seed.',
            'tags: [storage]',
            '---',
            '',
            '## Overview',
            '',
            'Newly added long section explaining compaction thresholds, snapshot shipping, and recovery guarantees across replicas.',
            '',
          ].join('\n'),
        },
        extraFiles: {
          'transcripts/wal-session.md': transcriptBody,
        },
        expectProvenanceInColdKeyless: true,
        assertZeroProviderCalls: () => {
          expect(keylessProviderCalls).toBe(0)
        },
        buildAnnotatedSite: async ({ fixture, outDir, cacheFilePath, env, online }) => {
          const onlineSummarizer = annotatedMod.createFixtureSummarizer(
            [
              'Replicas flush write-ahead logs across three zones for deterministic quorum durability.',
            ],
            { model: 'fixture-model-v1' },
          )
          const trackedSummarizer = {
            ...onlineSummarizer,
            summarize: async (input: Parameters<typeof onlineSummarizer.summarize>[0]) => {
              if (!online) keylessProviderCalls += 1
              return onlineSummarizer.summarize(input)
            },
          }
          // Persistent cacheFilePath stays active across BOTH online and keyless phases;
          // credentials control only `summarizers`.
          const annotatedHooks = annotatedMod.createAnnotatedSiteHooks({
            cacheFilePath,
            env,
            summarizers: online ? [trackedSummarizer] : [],
            transcriptsDir: 'transcripts',
            sectionPolicy: {
              minWords: 10,
              maxWords: 25,
              maxCharacters: 160,
              includeLead: false,
            },
            failurePolicy: 'throw-on-provider-error',
          })
          const composed = hooksMod.composeSiteHooks(annotatedHooks as Record<string, unknown>, {
            renderPost: ({
              site,
              post,
              routes,
              published,
            }: {
              site: Record<string, unknown>
              post: Record<string, unknown>
              routes: Record<string, unknown>
              published: Record<string, unknown>
            }) => {
              const page = annotatedMod.resolveAnnotatedPageRender({
                site: site as never,
                post: post as never,
                routes: routes as never,
                published: published as never,
              })
              return renderMod.renderLayout({
                site,
                title: String(post.title ?? ''),
                description: String(post.description ?? ''),
                canonicalPath: (routes.postPath as (s: string) => string)(String(post.slug ?? '')),
                published,
                headStyles: page.headStyles,
                bodyEndExtra: page.bodyEndExtra,
                body: `<article><h1>${String(post.title ?? '')}</h1>${page.switchesHtml}${page.bodyHtml}</article>`,
              })
            },
          })
          return buildMod.buildSite(
            {
              rootDir: fixture.root,
              postsDir: fixture.postsDir,
              publicDir: fixture.publicDir,
              outDir,
              siteUrl: 'https://handbook.example.com',
              basePath: '/docs/',
            },
            composed,
          )
        },
      })

      expect(roundtrip.cacheEntryCount).toBeGreaterThanOrEqual(1)
      expect(roundtrip.onlineSeed[0]?.availableSummaries).toBe(1)
      expect(roundtrip.warmKeyless[0]?.cachedSummaries).toBe(1)
      expect(roundtrip.coldKeyless[0]?.availableSummaries).toBe(0)
      expect(roundtrip.coldKeyless[0]?.provenanceNoteCount).toBeGreaterThan(0)
      expect(roundtrip.mixedKeyless?.[0]?.cachedSummaries).toBe(1)
      expect(roundtrip.mixedKeyless?.[1]?.availableSummaries).toBe(0)
    } finally {
      fixtures.cleanup()
    }
  }, 60_000)

  it('W39-08: generates Prettier-clean executable annotated cache roundtrip test when @molecule/api-ai-summarization-llm is selected', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'annotated-handbook', ['@molecule/api-ai-summarization-llm'])
    await ensureMoleculePeerClosure(dir)
    const mode = linkStaticNodeTestDeps(dir)
    if (mode === 'stubs') return

    const siteHooksPath = join(dir, 'src', 'site-hooks.ts')
    const buildTestPath = join(dir, 'src', '__tests__', 'build.test.ts')
    const siteHooksSrc = readFileSync(siteHooksPath, 'utf8')
    const buildTestSrc = readFileSync(buildTestPath, 'utf8')

    // Generated site-hooks.ts wires createAnnotatedSiteHooks + resolveAnnotatedPageRender.
    expect(siteHooksSrc).toContain('createProjectSiteHooks')
    expect(siteHooksSrc).toContain('createAnnotatedSiteHooks')
    expect(siteHooksSrc).toContain('resolveAnnotatedPageRender')
    expect(siteHooksSrc).not.toContain('\u2014')

    // Generated build.test.ts invokes assertAnnotatedSummaryCacheRoundtrip directly against
    // the project's actual buildSite + createProjectSiteHooks composition.
    expect(buildTestSrc).toContain('assertAnnotatedSummaryCacheRoundtrip({')
    expect(buildTestSrc).toContain('createProjectSiteHooks({')
    expect(buildTestSrc).toContain('createFixtureSummarizer(')
    expect(buildTestSrc).not.toContain('\u2014')
    expect(Buffer.byteLength(buildTestSrc, 'utf8')).toBeLessThanOrEqual(6_144)

    // Both generated files are Prettier-clean out of the box.
    const { formatGeneratedSource } = await import('../format.js')
    expect(siteHooksSrc).toBe(await formatGeneratedSource(siteHooksSrc, siteHooksPath))
    expect(buildTestSrc).toBe(await formatGeneratedSource(buildTestSrc, buildTestPath))

    // Link workspace @molecule annotated companions when running in workspace mode.
    const workspaceNodeModules = resolve(import.meta.dirname, '../../../../node_modules')
    for (const pkg of [
      '@molecule/api-ai-summarization',
      '@molecule/api-ai-summarization-llm',
      '@molecule/app-margin-notes-html',
      '@molecule/api-text-provenance',
      '@molecule/api-agent-transcript-autodetect',
    ]) {
      const target = join(workspaceNodeModules, ...pkg.split('/'))
      const linkPath = join(dir, 'node_modules', ...pkg.split('/'))
      if (existsSync(target) && !existsSync(linkPath)) {
        mkdirSync(join(dir, 'node_modules', '@molecule'), { recursive: true })
        symlinkSync(target, linkPath, 'dir')
      }
    }

    const tscBin = [
      resolve(import.meta.dirname, '../../../node_modules/.bin/tsc'),
      resolve(import.meta.dirname, '../../../../node_modules/.bin/tsc'),
    ].find((p) => existsSync(p))
    const vitestBin = [
      resolve(import.meta.dirname, '../../../node_modules/.bin/vitest'),
      resolve(import.meta.dirname, '../../../../node_modules/.bin/vitest'),
    ].find((p) => existsSync(p))
    expect(tscBin).toBeDefined()
    expect(vitestBin).toBeDefined()

    execFileSync(tscBin!, ['--noEmit'], { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
    const runOutput = execFileSync(
      vitestBin!,
      ['run', 'src/__tests__/build.test.ts', '--maxWorkers=1'],
      { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    )
    expect(runOutput).toContain('10 passed')
  }, 60_000)

  it('W40-02 (dependency-independent scaffold): verifies generated hooks, build.test.ts, smoke.spec.ts, plain/E2E-off/manifest/non-fresh guards, and relative-href mount escape rejection in all modes', async () => {
    const { formatGeneratedSource } = await import('../format.js')
    const ts = await import('typescript')

    // 1. Annotated static-node project with E2E enabled (no external runtime deps required).
    const annotatedDir = makeTempDir()
    await createStaticNodeProject(annotatedDir, 'w40-annotated-site', [
      '@molecule/api-ai-summarization-llm',
    ])
    await ensureMoleculePeerClosure(annotatedDir)
    await ensureE2EManifest(annotatedDir)
    await ensureStaticNodeE2EFiles(annotatedDir)

    const siteHooksPath = join(annotatedDir, 'src', 'site-hooks.ts')
    const buildTestPath = join(annotatedDir, 'src', '__tests__', 'build.test.ts')
    const smokePath = join(annotatedDir, 'e2e', 'smoke.spec.ts')
    const siteHooksSrc = readFileSync(siteHooksPath, 'utf8')
    const buildTestSrc = readFileSync(buildTestPath, 'utf8')
    const smokeSrc = readFileSync(smokePath, 'utf8')

    // Zero leftover template directives, zero em-dashes, and Prettier-clean across all three files.
    for (const [label, src, filePath] of [
      ['src/site-hooks.ts', siteHooksSrc, siteHooksPath],
      ['src/__tests__/build.test.ts', buildTestSrc, buildTestPath],
      ['e2e/smoke.spec.ts', smokeSrc, smokePath],
    ] as const) {
      expect(src, `${label} leftover directives`).not.toMatch(/\{\{[#^/]feature\b/)
      expect(src, `${label} em-dash`).not.toContain('\u2014')
      expect(src, `${label} Prettier`).toBe(await formatGeneratedSource(src, filePath))
    }

    // site-hooks.ts exposes the expanded createProjectSiteHooks options and leaves custom cache out.
    for (const opt of [
      'cacheFilePath',
      'env',
      'summarizers',
      'offline',
      'presentation',
      'sectionPolicy',
      'getDeclaredTranscripts',
      'transcriptsDir',
    ]) {
      expect(siteHooksSrc, `site-hooks option ${opt}`).toContain(opt)
    }

    // build.test.ts includes policy override + negative control for persistence loss within 6,144 bytes.
    expect(Buffer.byteLength(buildTestSrc, 'utf8')).toBeLessThanOrEqual(6_144)
    expect(buildTestSrc).toContain('sectionPolicy:')
    expect(buildTestSrc).toContain('presentation:')
    expect(buildTestSrc).toContain('expectProvenanceInColdKeyless: true')
    expect(buildTestSrc).toContain('rejects.toThrow')

    // e2e/smoke.spec.ts keeps both home tests unconditional, imports verifiers directly,
    // exports registerMarginNotesTests, and never auto-invokes it on an empty scaffold.
    expect(smokeSrc).toContain("from '@molecule/app-margin-notes-html/testing'")
    expect(smokeSrc).toContain('verifyMarginNotesDesktopPage')
    expect(smokeSrc).toContain('verifyMarginNotesPlainPage')
    expect(smokeSrc).toContain('verifyMarginNotesPhonePage')
    expect(smokeSrc).toContain('export function registerMarginNotesTests')
    expect(smokeSrc).toContain(
      "test('the home page renders visible content and accessible navigation'",
    )
    expect(smokeSrc).toContain("test('the home page fits phone width without horizontal overflow'")
    expect(smokeSrc).not.toMatch(/^registerMarginNotesTests\s*\(/m)

    // M3: Transpile generated smoke.spec.ts and verify relative-href mount-escape rejection synchronously.
    const { outputText } = ts.transpileModule(smokeSrc, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    })
    const registered: string[] = []
    const smokeExports: Record<string, unknown> = {}
    new Function('require', 'exports', outputText)((spec: string) => {
      if (spec === './bonds.js') return {}
      if (spec === '@molecule/app-e2e-fixtures-default') {
        return {
          expect: () => ({}),
          test: (name: string) => registered.push(name),
        }
      }
      if (spec === '@molecule/app-margin-notes-html/testing') return {}
      throw new Error(`Unexpected import: ${spec}`)
    }, smokeExports)
    const registerFn = smokeExports.registerMarginNotesTests as (
      cases: readonly Record<string, unknown>[],
    ) => void
    for (const badHref of [
      '/posts/a/',
      '../posts/a/',
      '%2e%2e/posts/a/',
      '%2E%2E/posts/a/',
      './%2e%2e/posts/a/',
      '%252e%252e/posts/a/',
      '\\posts/a/',
      '%5cposts/a/',
      'posts/..\\..\\a/',
      '//evil.test/posts/a/',
      'https://example.test/docs/posts/a/',
    ]) {
      expect(
        () =>
          registerFn([{ name: `bad ${badHref}`, annotatedHref: badHref, requireTapKind: false }]),
        `reject ${badHref}`,
      ).toThrow(/relative href/i)
    }
    registerFn([
      {
        name: 'valid relative pair',
        annotatedHref: './posts/a/',
        plainHref: './posts/caf%C3%A9/',
        requireTapKind: false,
      },
    ])
    expect(registered).toContain('valid relative pair')

    // 2. Plain static-node project with E2E enabled: no margin-notes import, no directives, Prettier clean.
    const plainDir = makeTempDir()
    await createStaticNodeProject(plainDir, 'w40-plain-site')
    await ensureMoleculePeerClosure(plainDir)
    await ensureE2EManifest(plainDir)
    await ensureStaticNodeE2EFiles(plainDir)
    const plainSmoke = readFileSync(join(plainDir, 'e2e', 'smoke.spec.ts'), 'utf8')
    expect(plainSmoke).not.toMatch(/\{\{[#^/]feature\b/)
    expect(plainSmoke).not.toContain('@molecule/app-margin-notes-html/testing')
    expect(plainSmoke).not.toContain('registerMarginNotesTests')
    expect(plainSmoke).toContain(
      "test('the home page renders visible content and accessible navigation'",
    )
    expect(plainSmoke).toContain(
      "test('the home page fits phone width without horizontal overflow'",
    )
    expect(plainSmoke).toBe(
      await formatGeneratedSource(plainSmoke, join(plainDir, 'e2e', 'smoke.spec.ts')),
    )

    // 3. E2E-off annotated project: no e2e/ or playwright.config.ts.
    const noE2eDir = makeTempDir()
    await createStaticNodeProject(noE2eDir, 'w40-no-e2e-site', [
      '@molecule/api-ai-summarization-llm',
    ])
    await ensureMoleculePeerClosure(noE2eDir)
    expect(existsSync(join(noE2eDir, 'e2e'))).toBe(false)
    expect(existsSync(join(noE2eDir, 'playwright.config.ts'))).toBe(false)

    // 4. Missing manifest, malformed manifest, partial deps (missing margin-notes or summarization),
    //    and non-fresh directory preserving preexisting files byte-for-byte.
    const missingManifestDir = makeTempDir()
    await ensureStaticNodeE2EFiles(missingManifestDir)
    const missingSmoke = readFileSync(join(missingManifestDir, 'e2e', 'smoke.spec.ts'), 'utf8')
    expect(missingSmoke).not.toMatch(/\{\{[#^/]feature\b/)
    expect(missingSmoke).not.toContain('@molecule/app-margin-notes-html/testing')

    const invalidManifestDir = makeTempDir()
    writeFileSync(join(invalidManifestDir, 'package.json'), '{not valid json', 'utf8')
    await ensureStaticNodeE2EFiles(invalidManifestDir)
    const invalidSmoke = readFileSync(join(invalidManifestDir, 'e2e', 'smoke.spec.ts'), 'utf8')
    expect(invalidSmoke).not.toMatch(/\{\{[#^/]feature\b/)
    expect(invalidSmoke).not.toContain('@molecule/app-margin-notes-html/testing')

    const summaryOnlyManifestDir = makeTempDir()
    writeFileSync(
      join(summaryOnlyManifestDir, 'package.json'),
      JSON.stringify({ dependencies: { '@molecule/api-ai-summarization-llm': '0.1.0' } }),
      'utf8',
    )
    await ensureStaticNodeE2EFiles(summaryOnlyManifestDir)
    expect(
      readFileSync(join(summaryOnlyManifestDir, 'e2e', 'smoke.spec.ts'), 'utf8'),
    ).not.toContain('@molecule/app-margin-notes-html/testing')

    const marginNotesOnlyManifestDir = makeTempDir()
    writeFileSync(
      join(marginNotesOnlyManifestDir, 'package.json'),
      JSON.stringify({ dependencies: { '@molecule/app-margin-notes-html': '0.1.0' } }),
      'utf8',
    )
    await ensureStaticNodeE2EFiles(marginNotesOnlyManifestDir)
    expect(
      readFileSync(join(marginNotesOnlyManifestDir, 'e2e', 'smoke.spec.ts'), 'utf8'),
    ).not.toContain('@molecule/app-margin-notes-html/testing')

    // Non-fresh directory preserves every preexisting E2E file byte-for-byte.
    const existingDir = makeTempDir()
    writeFileSync(
      join(existingDir, 'package.json'),
      JSON.stringify({
        dependencies: {
          '@molecule/api-ai-summarization-llm': '0.1.0',
          '@molecule/app-margin-notes-html': '0.1.0',
        },
      }),
      'utf8',
    )
    mkdirSync(join(existingDir, 'e2e'), { recursive: true })
    const customFiles = {
      'e2e/smoke.spec.ts': '// custom smoke spec bytes\nexport const kept = 1\n',
      'e2e/bonds.ts': '// custom bonds bytes\n',
      'e2e/global-setup.ts': '// custom setup bytes\n',
      'playwright.config.ts': '// custom config bytes\n',
    } as const
    for (const [rel, body] of Object.entries(customFiles)) {
      writeFileSync(join(existingDir, rel), body, 'utf8')
    }
    await ensureStaticNodeE2EFiles(existingDir)
    for (const [rel, body] of Object.entries(customFiles)) {
      expect(readFileSync(join(existingDir, rel), 'utf8'), rel).toBe(body)
    }
  }, 60_000)

  it('W40-02 (real-deps verification): passes ESLint, strict typechecks, and runtime annotated build/policy roundtrip (requires real dependencies, never passes silently in stub mode)', async () => {
    const ts = await import('typescript')

    const linkAnnotatedWorkspaceDeps = (dir: string): void => {
      const workspaceNodeModules = resolve(import.meta.dirname, '../../../../node_modules')
      for (const pkg of [
        '@molecule/api-ai-summarization',
        '@molecule/api-ai-summarization-llm',
        '@molecule/app-margin-notes-html',
        '@molecule/api-text-provenance',
        '@molecule/api-agent-transcript-autodetect',
        '@molecule/app-e2e',
        '@molecule/app-e2e-playwright',
        '@molecule/app-e2e-preview',
        '@molecule/app-e2e-fixtures-default',
        '@playwright/test',
      ]) {
        const target = join(workspaceNodeModules, ...pkg.split('/'))
        const linkPath = join(dir, 'node_modules', ...pkg.split('/'))
        if (existsSync(target) && !existsSync(linkPath)) {
          mkdirSync(join(dir, 'node_modules', pkg.split('/')[0]!), { recursive: true })
          symlinkSync(target, linkPath, 'dir')
        }
      }
    }

    const typecheckProject = (dir: string, extraFiles: Record<string, string> = {}): string[] => {
      const created: string[] = []
      try {
        for (const [rel, body] of Object.entries(extraFiles)) {
          const abs = join(dir, rel)
          mkdirSync(resolve(abs, '..'), { recursive: true })
          writeFileSync(abs, body, 'utf8')
          created.push(abs)
        }
        const tsconfig = JSON.parse(readFileSync(join(dir, 'tsconfig.json'), 'utf8')) as Record<
          string,
          unknown
        >
        const parsed = ts.parseJsonConfigFileContent(tsconfig, ts.sys, dir)
        const program = ts.createProgram(parsed.fileNames, {
          ...parsed.options,
          noEmit: true,
          skipLibCheck: true,
        })
        return ts
          .getPreEmitDiagnostics(program)
          .filter((d) => d.file && d.file.fileName.startsWith(resolve(dir)))
          .map(
            (d) =>
              `TS${d.code} ${d.file?.fileName}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`,
          )
      } finally {
        for (const abs of created) rmSync(abs, { force: true })
      }
    }

    // Require real dependencies explicitly (`forceStubs: false`) so stub mode can NEVER silently pass.
    const annotatedDir = makeTempDir()
    await createStaticNodeProject(annotatedDir, 'w40-annotated-site', [
      '@molecule/api-ai-summarization-llm',
    ])
    await ensureMoleculePeerClosure(annotatedDir)
    await ensureE2EManifest(annotatedDir)
    await ensureStaticNodeE2EFiles(annotatedDir)
    const mode = installStaticNodeTestDeps(annotatedDir, { forceStubs: false })
    expect(mode).not.toBe('stubs')
    linkAnnotatedWorkspaceDeps(annotatedDir)

    const siteHooksPath = join(annotatedDir, 'src', 'site-hooks.ts')

    // Real ESLint + TypeScript pass on the freshly generated annotated project.
    const eslintBin = [
      resolve(import.meta.dirname, '../../../node_modules/.bin/eslint'),
      resolve(import.meta.dirname, '../../../../node_modules/.bin/eslint'),
    ].find((p) => existsSync(p))
    expect(eslintBin).toBeDefined()
    expect(
      execFileSync(eslintBin!, ['.', '--max-warnings', '0'], {
        cwd: annotatedDir,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }).trim(),
    ).toBe('')
    expect(typecheckProject(annotatedDir)).toEqual([])

    // Typecheck object and resolver sectionPolicy, presentation, getDeclaredTranscripts,
    // transcriptsDir, and valid registerMarginNotesTests calls; reject disallowed cache and
    // missing requireTapKind on annotated cases.
    expect(
      typecheckProject(annotatedDir, {
        'src/__w40_hooks_check__.ts': [
          "import { createProjectSiteHooks } from './site-hooks.js'",
          'export const objectHooks = createProjectSiteHooks({',
          '  sectionPolicy: { headingLevel: [2, 3], focus: "Summarize concisely." },',
          '  transcriptsDir: "logs",',
          '  getDeclaredTranscripts: (post) => (post.slug ? ["session.md"] : []),',
          '  presentation: {',
          '    kinds: [',
          "      { id: 'summary', label: 'Summaries', defaultOn: true, panel: 'follow' },",
          "      { id: 'provenance', label: 'Provenance', defaultOn: false, panel: 'tap' },",
          '    ],',
          '  },',
          '})',
          'export const resolverHooks = createProjectSiteHooks({',
          '  sectionPolicy: (post, site) => ({',
          "    headingLevel: post.slug === 'guide' && site.basePath === '/docs/' ? 3 : 2,",
          '  }),',
          '})',
          '',
        ].join('\n'),
        'e2e/__w40_smoke_call_check__.ts': [
          "import { registerMarginNotesTests } from './smoke.spec.js'",
          'export function wireCases(): void {',
          '  registerMarginNotesTests([',
          '    {',
          "      name: 'paired annotated and plain pages',",
          "      annotatedHref: './posts/guide/',",
          "      plainHref: './posts/plain/',",
          '      requireTapKind: true,',
          "      desktop: { rootSelector: '#main', scroll: true, checkIds: { geometry: 'CHECK 1', scroll: 'CHECK 2' } },",
          "      plain: { checkIds: { plain: 'CHECK 3' } },",
          "      phone: { rootSelector: '#main', scroll: true, checkIds: { panel: 'CHECK 4' } },",
          '      afterVerify: ({ desktop, plain, phone }) => {',
          '        void desktop?.geometry.proseWidthPx',
          '        void plain?.proseScaleMatched',
          '        void phone?.panel.canonicalNoteCount',
          '      },',
          '    },',
          "    { name: 'annotated only', annotatedHref: './posts/guide/', requireTapKind: false },",
          "    { name: 'plain only', plainHref: './posts/plain/' },",
          '  ])',
          '}',
          '',
        ].join('\n'),
      }),
    ).toEqual([])

    const disallowedCacheDiags = typecheckProject(annotatedDir, {
      'src/__w40_disallowed_cache__.ts': [
        "import { createMemorySummaryCache } from '@molecule/api-static-site/annotated'",
        "import { createProjectSiteHooks } from './site-hooks.js'",
        'export const bad = createProjectSiteHooks({ cache: createMemorySummaryCache() })',
        '',
      ].join('\n'),
    })
    expect(disallowedCacheDiags.some((msg) => /TS2353/.test(msg) && msg.includes('cache'))).toBe(
      true,
    )

    const missingTapExpectationDiags = typecheckProject(annotatedDir, {
      'e2e/__w40_missing_tap__.ts': [
        "import { registerMarginNotesTests } from './smoke.spec.js'",
        "registerMarginNotesTests([{ name: 'missing tap', annotatedHref: './posts/guide/' }])",
        '',
      ].join('\n'),
    })
    expect(missingTapExpectationDiags.some((msg) => msg.includes('requireTapKind'))).toBe(true)

    // Runtime check: partial object & single-invocation resolver preserve 10/25/160 lead-off policy,
    // forward presentation/transcriptsDir/getDeclaredTranscripts, and keep mounted asset order.
    const buildMod = (await import(
      `${pathToFileURL(join(annotatedDir, 'src', 'build.ts')).href}?t=${Date.now()}`
    )) as {
      buildSite: (
        overrides?: Record<string, unknown>,
        hooks?: Record<string, unknown>,
      ) => Promise<{ outDir: string; emitRoot: string; postCount: number }>
    }
    const hooksMod = (await import(`${pathToFileURL(siteHooksPath).href}?t=${Date.now()}`)) as {
      createProjectSiteHooks: (options?: Record<string, unknown>) => Record<string, unknown>
    }
    const annotatedMod = await import('@molecule/api-static-site/annotated')

    const runtimeFixture = makeTempDir()
    mkdirSync(join(runtimeFixture, 'posts'), { recursive: true })
    mkdirSync(join(runtimeFixture, 'public'), { recursive: true })
    mkdirSync(join(runtimeFixture, 'custom-logs'), { recursive: true })
    writeFileSync(join(runtimeFixture, 'public', 'site.css'), 'body { margin: 0; }\n')
    const aiText =
      'Nodes replicate write-ahead logs across three availability zones for durable quorum writes.'
    writeFileSync(
      join(runtimeFixture, 'custom-logs', 'custom-session.md'),
      `# Codex conversation\nModel: runtime-author-v1\n\n## User\nDescribe quorum writes.\n\n## Assistant\n${aiText}\n`,
    )
    writeFileSync(
      join(runtimeFixture, 'posts', 'h3-guide.md'),
      [
        '---',
        'title: H3 Guide',
        'date: 2026-07-05',
        'description: Guide using H3 headings.',
        'tags: [guides]',
        '---',
        '',
        'Lead prose over ten words must remain excluded from summaries when partial policy overrides headingLevel.',
        '',
        '### Replication',
        '',
        aiText,
        '',
      ].join('\n'),
    )
    writeFileSync(
      join(runtimeFixture, 'posts', 'second-guide.md'),
      [
        '---',
        'title: Second Guide',
        'date: 2026-07-06',
        'description: Second post.',
        'tags: [guides]',
        '---',
        '',
        '## Overview',
        '',
        'Replicas compact log segments periodically and verify checksums during startup recovery.',
        '',
      ].join('\n'),
    )

    const seenCalls: Array<{ slug: string; basePath: string }> = []
    const runtimeSummarizer = annotatedMod.createFixtureSummarizer(
      [
        'Nodes replicate logs across three zones for quorum durability.',
        'Replicas compact segments and verify checksums during recovery.',
      ],
      { model: 'runtime-summary-v1' },
    )
    const runtimeSummary = await buildMod.buildSite(
      {
        rootDir: runtimeFixture,
        postsDir: join(runtimeFixture, 'posts'),
        publicDir: join(runtimeFixture, 'public'),
        outDir: join(runtimeFixture, 'dist-mounted'),
        siteUrl: 'https://notes.example.com',
        basePath: '/docs/',
        mountBasePath: true,
      },
      hooksMod.createProjectSiteHooks({
        cacheFilePath: join(runtimeFixture, '.cache', 'summaries.json'),
        env: {},
        summarizers: [runtimeSummarizer],
        transcriptsDir: 'custom-logs',
        getDeclaredTranscripts: (post: { slug: string }) =>
          post.slug === 'h3-guide' ? ['custom-session.md'] : [],
        sectionPolicy: (post: { slug: string }, site: { basePath: string }) => {
          seenCalls.push({ slug: post.slug, basePath: site.basePath })
          return post.slug === 'h3-guide'
            ? { headingLevel: 3, minWords: undefined }
            : { headingLevel: 2 }
        },
        presentation: {
          kinds: [
            { id: 'summary', label: 'Summaries', defaultOn: true, panel: 'follow' },
            { id: 'provenance', label: 'Provenance', defaultOn: false, panel: 'tap' },
          ],
        },
      }),
    )

    // Function resolver invoked exactly once per post with original (post, site).
    expect(seenCalls).toHaveLength(2)
    expect(seenCalls.map((c) => c.slug).sort()).toEqual(['h3-guide', 'second-guide'])
    expect(seenCalls.every((c) => c.basePath === '/docs/')).toBe(true)

    // Lead prose stayed excluded (includeLead: false preserved), H3 summarized (minWords: 10 preserved).
    const h3Summaries = JSON.parse(
      readFileSync(join(runtimeSummary.emitRoot, 'posts', 'h3-guide', 'summaries.json'), 'utf8'),
    ) as Array<{ id: string; available: boolean }>
    expect(h3Summaries).toHaveLength(1)
    expect(h3Summaries[0]?.id).toBe('replication')
    expect(h3Summaries[0]?.available).toBe(true)

    // Presentation tap kind, transcript artifact, and mounted asset order preserved.
    const h3Html = readFileSync(
      join(runtimeSummary.emitRoot, 'posts', 'h3-guide', 'index.html'),
      'utf8',
    )
    expect(h3Html).toContain('data-mn-tap-kinds="provenance"')
    expect(h3Html.indexOf('/docs/margin-notes.css')).toBeGreaterThan(-1)
    expect(h3Html.indexOf('/docs/site.css')).toBeGreaterThan(
      h3Html.indexOf('/docs/margin-notes.css'),
    )
    expect(h3Html).toContain('/docs/margin-notes.js')
    expect(
      existsSync(
        join(runtimeSummary.emitRoot, 'posts', 'h3-guide', 'transcripts', 'custom-session.md'),
      ),
    ).toBe(true)

    // Plain + E2E-off projects also typecheck cleanly with real dependencies.
    const plainDir = makeTempDir()
    await createStaticNodeProject(plainDir, 'w40-plain-site')
    await ensureMoleculePeerClosure(plainDir)
    await ensureE2EManifest(plainDir)
    await ensureStaticNodeE2EFiles(plainDir)
    installStaticNodeTestDeps(plainDir, { forceStubs: false })
    linkAnnotatedWorkspaceDeps(plainDir)
    expect(typecheckProject(plainDir)).toEqual([])

    const noE2eDir = makeTempDir()
    await createStaticNodeProject(noE2eDir, 'w40-no-e2e-site', [
      '@molecule/api-ai-summarization-llm',
    ])
    await ensureMoleculePeerClosure(noE2eDir)
    installStaticNodeTestDeps(noE2eDir, { forceStubs: false })
    linkAnnotatedWorkspaceDeps(noE2eDir)
    expect(typecheckProject(noE2eDir)).toEqual([])
  }, 90_000)
})
