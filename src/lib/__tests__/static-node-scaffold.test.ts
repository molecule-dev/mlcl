// @vitest-environment node
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

import {
  createStaticNodeProject,
  ensureAgentsMd,
  ensureE2EManifest,
  ensureMoleculePeerClosure,
  ensureReadmeMd,
  ensureStaticNodeE2EFiles,
  STATIC_NODE_PACKAGES,
} from '../scaffold.js'

const tempDirs: string[] = []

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
      molecule: { projectType: string; framework: string; devServer: string }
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
    })
    expect(pkg.scripts).toMatchObject({
      dev: 'tsx watch --clear-screen=false --exclude dist --exclude ".dist-*" src/dev.ts',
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
    expect(existsSync(join(dir, 'posts', 'welcome.md'))).toBe(true)
    expect(existsSync(join(dir, 'vitest.config.ts'))).toBe(true)
    expect(existsSync(join(dir, 'src', '__tests__', 'build.test.ts'))).toBe(true)
    const vitestConfig = readFileSync(join(dir, 'vitest.config.ts'), 'utf8')
    expect(vitestConfig).toContain('**/dist/**')
    expect(vitestConfig).toContain('**/e2e/**')

    const buildTs = readFileSync(join(dir, 'src', 'build.ts'), 'utf8')
    expect(buildTs).toContain('routes?: Partial<SiteRoutePolicy>')
    expect(buildTs).toContain('renderPost?:')
    expect(buildTs).toContain('validateDist?:')
    expect(buildTs).toContain('.dist-backup-')
    expect(buildTs).toContain('{ cause: rollbackError }')
    expect(buildTs).toContain('resolveMountedDir')
    expect(buildTs).toContain('site.mountBasePath')
    const devTs = readFileSync(join(dir, 'src', 'dev.ts'), 'utf8')
    expect(devTs).toContain('runSerializedRebuild')
    expect(devTs).toContain('siteHooks.watchDirs')
    expect(devTs).toContain('resolveMountedDir')
    const envExample = readFileSync(join(dir, '.env.example'), 'utf8')
    expect(envExample).toContain('MOUNT_BASE_PATH=false')
    const siteTs = readFileSync(join(dir, 'src', 'site.ts'), 'utf8')
    expect(siteTs).toContain('resolveMountedDir')
    expect(siteTs).toContain('Invalid BASE_PATH')
    const tsconfig = JSON.parse(readFileSync(join(dir, 'tsconfig.json'), 'utf8')) as {
      compilerOptions: { lib: string[] }
    }
    expect(tsconfig.compilerOptions.lib).toEqual(expect.arrayContaining(['ES2022', 'DOM']))

    // Compact static-node AGENTS.md and README.md.
    const agentsMd = readFileSync(join(dir, 'AGENTS.md'), 'utf8')
    expect(agentsMd).toContain('--type static --framework none')
    expect(agentsMd).not.toContain('prerender.mjs')
    expect(agentsMd).toContain('headStyles')
    expect(agentsMd).toContain('playwright.config.ts')
    expect(agentsMd).toContain('npm run test:e2e')
    expect(agentsMd).toContain('--no-e2e')
    expect(agentsMd).not.toContain('—')
    const readmeMd = readFileSync(join(dir, 'README.md'), 'utf8')
    expect(readmeMd).toContain('http://127.0.0.1:4173')

    // Generated build.test.ts verifies site.css (the actual linked stylesheet), not styles.css.
    const buildTestTs = readFileSync(join(dir, 'src', '__tests__', 'build.test.ts'), 'utf8')
    expect(buildTestTs).toContain("join(publicDir, 'site.css')")
    expect(buildTestTs).toContain("join(outDir, 'site.css')")
    expect(buildTestTs).toContain("join(outDir, 'blog', 'site.css')")
    expect(buildTestTs).toContain("expect(homeHtml).toContain('/blog/site.css')")
    expect(buildTestTs).not.toContain('styles.css')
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
    expect(pwConfig).toContain('resolveBaseURL')
  })

  it('derives Playwright baseURL and webServer.url from resolveSiteConfig (BASE_PATH, PORT, APP_BASE)', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'pw-basepath')
    await ensureE2EManifest(dir)
    await ensureStaticNodeE2EFiles(dir)

    const pwConfigSrc = readFileSync(join(dir, 'playwright.config.ts'), 'utf8')
    const ts = await import('typescript')
    const loadConfig = async (
      env: Record<string, string | undefined>,
    ): Promise<{ use?: { baseURL?: string }; webServer?: { url?: string } }> => {
      const saved: Record<string, string | undefined> = {}
      for (const key of ['BASE_PATH', 'PORT', 'APP_BASE', 'MOL_E2E_PROVIDER']) {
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
        const exports: { default?: { use?: { baseURL?: string }; webServer?: { url?: string } } } =
          {}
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

    const subpathCfg = await loadConfig({ BASE_PATH: '/blog/', PORT: '4321' })
    expect(subpathCfg.use?.baseURL).toBe('http://127.0.0.1:4321/blog/')
    expect(subpathCfg.webServer?.url).toBe('http://127.0.0.1:4321/blog/')

    const originAppBase = await loadConfig({
      BASE_PATH: '/blog/',
      APP_BASE: 'http://127.0.0.1:5000',
    })
    expect(originAppBase.use?.baseURL).toBe('http://127.0.0.1:5000/blog/')
    expect(originAppBase.webServer).toBeUndefined()

    const explicitAppBase = await loadConfig({
      BASE_PATH: '/blog/',
      APP_BASE: 'http://127.0.0.1:5000/blog',
    })
    expect(explicitAppBase.use?.baseURL).toBe('http://127.0.0.1:5000/blog')
  })

  it('applies siteHooks by default in programmatic buildSite() and merges partial hook overrides without dropping defaults', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'hook-parity')

    const buildTs = readFileSync(join(dir, 'src', 'build.ts'), 'utf8')
    expect(buildTs).toContain('export function mergeBuildSiteHooks')
    expect(buildTs).toContain('mergeBuildSiteHooks(siteHooks, hooks)')
    expect(buildTs).toContain('if (isMain) {\n  buildSite()')

    const siteHooksTs = readFileSync(join(dir, 'src', 'site-hooks.ts'), 'utf8')
    expect(siteHooksTs).toContain('export function defineSiteHooks')

    // Link workspace node_modules when present so generated build.ts executes against real
    // @molecule/* packages; fall back to minimal local stubs in standalone mlcl CI.
    const workspaceNodeModules = resolve(import.meta.dirname, '../../../../node_modules')
    const forceStubs = process.env.MLCL_TEST_STATIC_STUBS === '1'
    if (!forceStubs && existsSync(join(workspaceNodeModules, '@molecule', 'api-sitemap'))) {
      symlinkSync(workspaceNodeModules, join(dir, 'node_modules'))
    } else {
      const molDir = join(dir, 'node_modules', '@molecule')
      const writeStub = (name: string, code: string): void => {
        const pkgDir = join(molDir, name)
        mkdirSync(pkgDir, { recursive: true })
        writeFileSync(
          join(pkgDir, 'package.json'),
          JSON.stringify({ name: `@molecule/${name}`, type: 'module', main: './index.mjs' }),
        )
        writeFileSync(join(pkgDir, 'index.mjs'), code)
      }
      writeStub(
        'api-sitemap',
        'export const setProvider = () => {}; export const addUrl = () => {}; export const generate = async () => "<urlset/>"; export const rss = async () => "<rss/>"; export const atom = async () => "<feed/>";\n',
      )
      writeStub('api-sitemap-xml', 'export const provider = {};\n')
      writeStub(
        'api-content',
        `let p = null
export const setProvider = (next) => { p = next }
export const readContentDirectory = async (dir, opts) => (p ? p.readDirectory(dir, opts) : [])
`,
      )
      writeStub(
        'api-content-markdown',
        `import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
export const provider = {
  async readDirectory(dir) {
    return readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => {
      const raw = readFileSync(join(dir, f), 'utf8')
      const slug = f.replace(/\\.md$/, '')
      const title = /title:\\s*(.+)/.exec(raw)?.[1]?.trim() ?? slug
      const date = /date:\\s*(.+)/.exec(raw)?.[1]?.trim() ?? ''
      const description = /description:\\s*(.+)/.exec(raw)?.[1]?.trim() ?? ''
      const tagsMatch = /tags:\\s*\\[([^\\]]*)\\]/.exec(raw)?.[1] ?? ''
      const tags = tagsMatch.split(',').map((t) => t.trim()).filter(Boolean)
      const body = raw.replace(/^---[\\s\\S]*?---\\s*/, '')
      return {
        slug,
        title,
        date,
        path: join(dir, f),
        body,
        frontMatter: { title, date, description, tags, draft: false },
      }
    })
  },
}
`,
      )
      writeStub(
        'app-markdown',
        'let p = null; export const setProvider = (next) => { p = next }; export const render = (s) => p ? p.render(s) : `<p>${s}</p>`;\n',
      )
      writeStub(
        'app-markdown-marked',
        'export const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); export const provider = { render: (s) => ({ html: `<p>${s}</p>`, toc: [] }) }; export const parseMarkdownBlocks = (s) => ({ html: `<p>${s}</p>`, toc: [], blocks: [{ id: "block-0", kind: "paragraph", markdown: s, text: s, proseText: s, html: `<p>${s}</p>`, pieces: [{ id: "block-0", kind: "paragraph", html: `<p>${s}</p>`, text: s, proseText: s }] }] });\n',
      )
    }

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
    hooksMod.siteHooks.renderPost = ({ defaultRender }: { defaultRender: () => string }) =>
      `${defaultRender()}\n<!-- default-hook-render -->`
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
    }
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
  })
})
