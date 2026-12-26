import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { serverInstructions } from '../../../mcp/src/instructions.js'
import { runStaticQualityChecks } from '../check-quality.js'
import { ensureAgentsMd, ensureReadmeMd, stripInternalReplayReporter } from '../scaffold.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')
const STATIC_SITE_APP = join(MLCL_ROOT, 'templates', 'apps', 'static-site', 'app')

describe('static-site template & scaffold hygiene', () => {
  it('writes a static-site README (no Express API / JWT instructions) for projectType=static', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mlcl-static-readme-'))
    try {
      await ensureReadmeMd(dir, 'my-blog', 'static', 'React', [])
      const readme = readFileSync(join(dir, 'README.md'), 'utf8')
      expect(readme).toContain('# my-blog')
      expect(readme).toContain('app/dist/')
      expect(readme).toContain('BASE_PATH')
      expect(readme).not.toContain('JWT_PRIVATE_KEY')
      expect(readme).not.toContain('api/migrations/')
      expect(readme).not.toContain('NODE_ENV=production npm start')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('keeps dead SaaS/IDE packages out of static-site/app/package.json', () => {
    const pkg = JSON.parse(readFileSync(join(STATIC_SITE_APP, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>
    }
    const deps = Object.keys(pkg.dependencies ?? {})
    for (const forbidden of [
      '@molecule/app-auth',
      '@molecule/app-analytics-posthog',
      '@molecule/app-code-editor',
      '@molecule/app-forms',
      '@molecule/app-http',
      '@molecule/app-ide',
      '@molecule/app-live-preview',
      '@molecule/app-locales-auth',
      '@molecule/app-locales-ide',
      'marked',
    ]) {
      expect(deps, forbidden).not.toContain(forbidden)
    }
  })

  it('keeps stale auth/Docker SaaS keys out of static-site non-English locales', () => {
    const localesDir = join(STATIC_SITE_APP, 'src', 'locales')
    const dirs = readdirSync(localesDir, { withFileTypes: true }).filter((e) => e.isDirectory())
    expect(dirs.length).toBeGreaterThan(70)
    for (const entry of dirs) {
      const uiFile = join(localesDir, entry.name, 'ui.ts')
      const text = readFileSync(uiFile, 'utf8')
      expect(text, entry.name).not.toContain('auth.login.email')
      expect(text, entry.name).not.toContain('codeSandbox.docker.')
    }
  })

  it('uses %BASE_URL% for static-site index.html font and OG asset paths and keeps leaked inline bridges out', () => {
    const html = readFileSync(join(STATIC_SITE_APP, 'index.html'), 'utf8')
    expect(html).not.toMatch(/url\('\/fonts\//)
    expect(html).not.toMatch(/href="\/fonts\//)
    expect(html).not.toMatch(/content="\/og-image\.svg"/)
    expect(html).not.toContain('mol:icon-healer')
    // Only the canonical mol:preview-bridge:start..end region belongs in flagship
    // templates (applyPreviewBridges strips it for standalone CLI scaffolds and
    // extracts it to public/__mol/bridges/preview-bridge.js for IDE previews).
    expect(html).toContain('mol:preview-bridge:start')
    expect(html).not.toContain('mol:nav-bridge')
    expect(html).not.toContain('mol:snapshot-bridge')
    expect(html).not.toContain('mol:runtime-bridge')
    expect(html).not.toContain('mol:interact-bridge')
    expect(html).not.toContain('MaterialSymbolsOutlined')
    expect(html).not.toContain('Inter-VariableFont')
    expect(html).toContain('%BASE_URL%fonts/')
    expect(html).toContain('%BASE_URL%og-image.svg')
  })

  it('guards prerender output paths against escaping dist/ and swaps atomically via staging', () => {
    const src = readFileSync(join(STATIC_SITE_APP, 'scripts', 'prerender.mjs'), 'utf8')
    expect(src).toContain('refusing to write outside dist/')
    expect(src).toContain('swapIntoDist')
    expect(src).toContain('.dist-staging-')
  })

  it('loads .env in static-site vite.config.ts before reading BASE_PATH and SITE_URL', () => {
    const src = readFileSync(join(STATIC_SITE_APP, 'vite.config.ts'), 'utf8')
    expect(src).toContain('loadEnv(')
    expect(src).toContain('staticEnv.BASE_PATH')
  })

  it('mentions static-site in local MCP instructions so static projects discover Molecule', () => {
    expect(serverInstructions('local')).toContain('static-site')
  })

  it('declares jsdom in devDependencies, keeps localhost out of site defaults, and lets APP_DESCRIPTION render', () => {
    const pkg = JSON.parse(readFileSync(join(STATIC_SITE_APP, 'package.json'), 'utf8')) as {
      devDependencies?: Record<string, string>
    }
    expect(pkg.devDependencies?.jsdom).toBeTruthy()
    const envExample = readFileSync(join(STATIC_SITE_APP, '.env.example'), 'utf8')
    expect(envExample).not.toContain('http://localhost')
    const siteTs = readFileSync(join(STATIC_SITE_APP, 'src', 'site.ts'), 'utf8')
    expect(siteTs).not.toContain('http://localhost')
    const enUi = readFileSync(join(STATIC_SITE_APP, 'src', 'locales', 'en', 'ui.ts'), 'utf8')
    expect(enUi).not.toContain("'home.tagline'")
    expect(enUi).not.toContain("'about.description'")
    const prerender = readFileSync(join(STATIC_SITE_APP, 'scripts', 'prerender.mjs'), 'utf8')
    expect(prerender).toContain('verifyStagedOutput')
    expect(prerender).toContain('jsonl')
    const viteCfg = readFileSync(join(STATIC_SITE_APP, 'vite.config.ts'), 'utf8')
    expect(viteCfg).toContain('contentPlugin({ env: staticEnv })')
    const mainTsx = readFileSync(join(STATIC_SITE_APP, 'src', 'main.tsx'), 'utf8')
    expect(mainTsx).toContain('await preloadRoute(')
    expect(mainTsx.indexOf('await preloadRoute(')).toBeLessThan(
      mainTsx.indexOf('hydrateRoot(root,'),
    )
  })

  it('strips internal replay reporter lookup when copying template playwright.config.ts', () => {
    const raw = readFileSync(
      join(MLCL_ROOT, 'templates', 'apps', 'static-site', 'playwright.config.ts'),
      'utf8',
    )
    expect(raw).toContain('scripts/replay/reporter.mjs')
    const cleaned = stripInternalReplayReporter(raw)
    expect(cleaned).not.toContain('scripts/replay/reporter.mjs')
    expect(cleaned).not.toContain('findReporterRoot')
    expect(cleaned).not.toContain('\n\n\n')
    expect(cleaned).toContain("  reporter: [['list']],")
  })

  it('passes static quality checks on an un-versioned copy of the untouched static-site template with zero errors', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'mlcl-static-cq-'))
    try {
      cpSync(STATIC_SITE_APP, join(tmp, 'app'), {
        recursive: true,
        filter: (src) => !src.includes('node_modules') && !src.includes('/dist'),
      })
      const res = runStaticQualityChecks(tmp, join(tmp, 'app'))
      expect(res.errors).toEqual([])
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  it('recognizes devDependencies providers for build-time api cores on static sites without unbonded-core warnings', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'mlcl-static-cq-dev-'))
    try {
      cpSync(STATIC_SITE_APP, join(tmp, 'app'), {
        recursive: true,
        filter: (src) => !src.includes('node_modules') && !src.includes('/dist'),
      })
      const pkgPath = join(tmp, 'app', 'package.json')
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as {
        devDependencies?: Record<string, string>
      }
      pkg.devDependencies = {
        ...pkg.devDependencies,
        '@molecule/api-agent-transcript': '1.0.0',
        '@molecule/api-agent-transcript-autodetect': '1.0.0',
        '@molecule/api-secrets': '1.0.0',
      }
      writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n')
      const res = runStaticQualityChecks(tmp, join(tmp, 'app'))
      expect(
        res.warnings.filter(
          (w) =>
            w.message.includes('@molecule/api-agent-transcript') ||
            w.message.includes('@molecule/api-secrets'),
        ),
      ).toEqual([])
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  it('writes compact AGENTS.static.md.tpl (not full-stack Express/SQLite rules) for static-site projects', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'mlcl-static-agents-'))
    try {
      cpSync(STATIC_SITE_APP, join(tmp, 'app'), {
        recursive: true,
        filter: (src) => !src.includes('node_modules') && !src.includes('/dist'),
      })
      await ensureAgentsMd(tmp)
      const agents = readFileSync(join(tmp, 'AGENTS.md'), 'utf8')
      expect(agents).toContain('This static site project was scaffolded')
      expect(agents).toContain('app/src/content-loader.ts')
      expect(agents).not.toContain('SQLITE_PATH')
      expect(agents).not.toContain('POST /users/log-in')
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })
})
