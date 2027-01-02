import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { JSDOM } from 'jsdom'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  compactScaffoldResult,
  SCAFFOLD_COMPACT_MAX_CHARS,
  SCAFFOLD_COMPACT_TARGET_CHARS,
  SCAFFOLD_STATIC_NODE_TARGET_CHARS,
  scaffoldProjectCliArgs,
} from '../../../mcp/src/scaffold-args.js'
import { buildSharedResourceRuntime, planAppResourceModule } from '../app-resource-modules.js'
import { formatGeneratedSource } from '../format.js'
import {
  addPackages,
  createApiProject,
  createAppProject,
  createStaticNodeProject,
  ensureE2EManifest,
  ensureMoleculePeerClosure,
  ensureStaticNodeE2EFiles,
} from '../scaffold.js'
import type { Registry } from '../schema.js'

const MLCL_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const MCP_DIR = join(MLCL_ROOT, 'mcp')
const SDK_ESM = join(MCP_DIR, 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'esm')
const REGISTRY_PATH = join(MLCL_ROOT, 'registry.json')

const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true })
  }
})

describe('Wave 29b Stream F: Usable Scaffold Edit Contracts & Unified Browser Readiness', () => {
  it('C1: retains Login/Signup accessible labels, theme/branding/Header/AppLayout edit contracts, and resource hooks + cache invalidation prefix within budget on realistic full-stack auth scaffolds', async () => {
    const dir = makeTempDir('mlcl-stream-f-fullstack-')
    const reg = JSON.parse(readFileSync(REGISTRY_PATH, 'utf8')) as Registry
    const factory = reg.packages['@molecule/app-query-react']?.decisionGuide?.resourceModules
    expect(factory).toBeDefined()

    await createApiProject(join(dir, 'api'), 'journal-api')
    await addPackages(join(dir, 'api'), [
      '@molecule/api-database-sqlite',
      '@molecule/api-search-sqlite',
      '@molecule/api-resource-user',
      '@molecule/api-resource-article',
      '@molecule/api-resource-comment',
    ])
    await createAppProject(join(dir, 'app'), 'journal-app', 'react', false, '', {}, [
      '@molecule/app-auth',
      '@molecule/app-http',
      '@molecule/app-ui-react',
      '@molecule/app-query',
      '@molecule/app-query-react',
      '@molecule/app-routing-react-router',
      '@molecule/app-tag-input-react',
    ])

    writeFileSync(
      join(dir, 'api', 'src', 'App', 'router.ts'),
      "import { Router } from 'express'\nimport handlers from '../handlers/index.js'\nexport const router = Router()\nrouter.use(handlers)\n",
    )
    mkdirSync(join(dir, 'api', 'src', 'handlers'), { recursive: true })
    writeFileSync(
      join(dir, 'api', 'src', 'handlers', 'articles.ts'),
      "import { createArticleRouter } from '@molecule/api-resource-article'\nexport default createArticleRouter({ enableFeed: false })\n",
    )
    writeFileSync(
      join(dir, 'api', 'src', 'handlers', 'comments.ts'),
      "import { createCommentRouter } from '@molecule/api-resource-comment'\nexport default createCommentRouter({ allowGuestComments: false })\n",
    )
    writeFileSync(
      join(dir, 'api', 'src', 'handlers', 'auth.ts'),
      [
        "import { Router } from 'express'",
        'const router = Router()',
        "router.post('/users', h)",
        "router.post('/users/log-in', h)",
        "router.post('/users/logout', h)",
        "router.get('/users/me', h)",
        "router.get('/users/:id', h)",
        "router.patch('/users/:id', h)",
        "router.delete('/users/:id', h)",
        "router.patch('/users/:id/password', h)",
        'export default router',
      ].join('\n') + '\n',
    )
    writeFileSync(
      join(dir, 'api', 'src', 'handlers', 'index.ts'),
      [
        "import { Router } from 'express'",
        "import articlesRouter from './articles.js'",
        "import authRouter from './auth.js'",
        "import commentsRouter from './comments.js'",
        'const router = Router()',
        'router.use(articlesRouter)',
        'router.use(authRouter)',
        'router.use(commentsRouter)',
        'export default router',
      ].join('\n') + '\n',
    )
    mkdirSync(join(dir, 'api', 'src', 'types'), { recursive: true })
    writeFileSync(
      join(dir, 'api', 'src', 'types', 'contracts.ts'),
      [
        "export type { Article, ArticleAuthor, ArticleStatus, CreateArticleInput, ListArticlesOptions, PaginatedArticles, TagCount, UpdateArticleInput } from '@molecule/api-resource-article'",
        "export type { Comment, CommentAuthor, CreateCommentInput, PaginatedResult, PaginationOptions, UpdateCommentInput } from '@molecule/api-resource-comment'",
        'export interface PaginatedResponse<T> { data: T[]; total: number; limit: number; offset: number }',
      ].join('\n') + '\n',
    )
    mkdirSync(join(dir, 'app', 'src', 'types'), { recursive: true })
    writeFileSync(
      join(dir, 'app', 'src', 'types', 'api.d.ts'),
      "export type * from '../../../api/src/types/contracts.js'\n",
    )

    // Generate REAL resource modules with planAppResourceModule so createQueryResource + cache prefixes exist!
    mkdirSync(join(dir, 'app', 'src', 'resources'), { recursive: true })
    const sharedContracts = {
      importPath: '../types/api.js',
      exportedTypes: new Set([
        'Article',
        'CreateArticleInput',
        'UpdateArticleInput',
        'TagCount',
        'Comment',
        'CreateCommentInput',
        'UpdateCommentInput',
        'PaginatedResponse',
      ]),
    }
    const runtimeSrc = await formatGeneratedSource(
      buildSharedResourceRuntime(factory!, true),
      join(dir, 'app', 'src', 'resources', '_runtime.ts'),
    )
    writeFileSync(join(dir, 'app', 'src', 'resources', '_runtime.ts'), runtimeSrc)
    const artMod = planAppResourceModule(
      '@molecule/api-resource-article',
      reg.packages['@molecule/api-resource-article'],
      factory!,
      '@molecule/app-query-react',
      'app',
      true,
      new Set(),
      sharedContracts,
      './_runtime.js',
    )!
    const comMod = planAppResourceModule(
      '@molecule/api-resource-comment',
      reg.packages['@molecule/api-resource-comment'],
      factory!,
      '@molecule/app-query-react',
      'app',
      true,
      new Set(),
      sharedContracts,
      './_runtime.js',
    )!
    writeFileSync(
      join(dir, 'app', 'src', 'resources', 'articles.ts'),
      await formatGeneratedSource(
        artMod.source,
        join(dir, 'app', 'src', 'resources', 'articles.ts'),
      ),
    )
    writeFileSync(
      join(dir, 'app', 'src', 'resources', 'comments.ts'),
      await formatGeneratedSource(
        comMod.source,
        join(dir, 'app', 'src', 'resources', 'comments.ts'),
      ),
    )
    mkdirSync(join(dir, 'app', 'e2e'), { recursive: true })
    writeFileSync(join(dir, 'app', 'playwright.config.ts'), 'export default {}\n')
    writeFileSync(join(dir, 'app', 'e2e', 'global-setup.ts'), 'export default async () => {}\n')
    writeFileSync(join(dir, 'app', 'e2e', 'smoke.spec.ts'), 'export {}\n')

    const payload = JSON.stringify({
      ok: true,
      project: 'journal',
      path: dir,
      type: 'full-stack',
      framework: 'react',
      template: null,
      packages: [
        '@molecule/api-database-sqlite',
        '@molecule/api-search-sqlite',
        '@molecule/api-resource-user',
        '@molecule/api-resource-article',
        '@molecule/api-resource-comment',
        '@molecule/app-auth',
        '@molecule/app-http',
        '@molecule/app-ui-react',
        '@molecule/app-query',
        '@molecule/app-query-react',
        '@molecule/app-routing-react-router',
        '@molecule/app-tag-input-react',
        '@playwright/test',
        ...Array.from({ length: 40 }, (_, i) => `@molecule/pkg-${i}`),
      ],
    })

    // 1. Default custom theme.css (comment-only header -> dark selector absent)
    const raw = compactScaffoldResult(payload, REGISTRY_PATH)
    expect(raw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
    expect(raw.length).toBeLessThanOrEqual(9_500)
    expect(raw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_MAX_CHARS)
    expect(raw).not.toContain('\u2014')

    const parsed = JSON.parse(raw) as {
      contractDigest?: string
      extensionPoints?: {
        app?: {
          routes?: { file?: string; exports?: string; imports?: string }
          navigation?: { file?: string; exports?: string; imports?: string }
          branding?: { file?: string; exports?: string }
          pages?: string
          declarations?: string[]
        }
        api?: {
          resourceOptions?: { file?: string; exports?: string; imports?: string; timing?: string }
          devSeed?: { file?: string; exports?: string; timing?: string }
          contracts?: { file?: string; exports?: string }
        }
      }
      runtimePlan?: {
        version?: number
        projectKind?: string
        services?: Array<{ role?: string; port?: number | string; readyPath?: string }>
      }
      alreadyWired?: Record<string, string>
      editMap?: { api?: string[]; app?: string[] }
      appResources?: Record<string, string[]>
      resourceModels?: Record<string, string>
      contracts?: { ui?: string; shell?: string; header?: string; tests?: string }
      editPoints?: { api?: string }
    }

    // Post-injection contract digest, extension points, runtime plan, and full test harness shapes.
    expect(parsed.contractDigest).toMatch(/^sha256:[0-9a-f]{16}$/)
    expect(parsed.extensionPoints?.app?.routes?.file).toBe('app/src/routes.tsx')
    expect(parsed.extensionPoints?.app?.navigation?.file).toBe('app/src/navigation.ts')
    expect(parsed.extensionPoints?.app?.declarations).toEqual([
      'app/src/app-colors.d.ts',
      'app/src/app-fonts.d.ts',
      'app/src/app-styles.d.ts',
    ])
    expect(parsed.extensionPoints?.api?.resourceOptions?.file).toBe('api/src/resource-options.ts')
    expect(parsed.extensionPoints?.api?.devSeed?.file).toBe('api/src/devSeed.ts')
    expect(parsed.runtimePlan?.version).toBe(1)
    expect(parsed.runtimePlan?.projectKind).toBe('full-stack')
    expect(parsed.contracts?.tests).toContain('MockFetchRequest')
    expect(parsed.contracts?.tests).toContain('parsedUrl')
    expect(parsed.contracts?.tests).toContain('MockFetchController')
    expect(parsed.contracts?.tests).toContain('errors')

    // Auth form contracts replace useless "Login()" / "Signup()" stubs!
    expect(Array.isArray(parsed.alreadyWired)).toBe(false)
    const loginContract = parsed.alreadyWired?.['app/src/pages/Login.tsx'] ?? ''
    const signupContract = parsed.alreadyWired?.['app/src/pages/Signup.tsx'] ?? ''
    expect(loginContract).not.toBe('Login()')
    expect(loginContract).toContain('#login-email "Email"')
    expect(loginContract).toContain('#login-password "Password"')
    expect(loginContract).toContain('submit "Log in"')
    expect(loginContract).toContain('getSafeRedirectFrom')
    expect(signupContract).not.toBe('Signup()')
    expect(signupContract).toContain('#signup-email "Email (Required)"')
    expect(signupContract).toContain('#signup-password "Password (Required)"')
    expect(signupContract).toContain('#signup-name "Name (optional)"')
    expect(signupContract).toContain('submit "Sign up"')
    expect(signupContract).toContain('getSafeRedirectFrom')

    // Styling / theme / branding / extension-point edit contracts are preserved!
    expect(parsed.editMap?.app).toContain('app/src/routes.tsx')
    expect(parsed.editMap?.app).toContain('app/src/navigation.ts')
    expect(parsed.editMap?.app).toContain('app/src/theme.css')
    expect(parsed.editMap?.app).toContain('app/src/index.css')
    expect(parsed.editMap?.app).toContain('app/src/branding.ts')
    expect(parsed.editMap?.app).toContain('app/src/app-colors.d.ts')
    expect(parsed.editMap?.app).toContain('app/src/app-fonts.d.ts')
    expect(parsed.editMap?.app).toContain('app/src/app-styles.d.ts')
    expect(parsed.editMap?.api).toContain('api/src/resource-options.ts')
    expect(parsed.editMap?.api).toContain('api/src/devSeed.ts')
    expect(parsed.alreadyWired?.['app/src/App.tsx']).toContain('routes.tsx')
    expect(parsed.alreadyWired?.['app/src/components/Header.tsx']).toContain('navigation.ts')
    expect(parsed.contracts?.ui).toContain('app/src/theme.css')
    expect(parsed.contracts?.ui).toContain("no [data-mol-mode='dark'] active")
    expect(parsed.contracts?.ui).toContain('@utility in index.css')
    expect(parsed.contracts?.shell).toContain('app/src/branding.ts')
    expect(parsed.contracts?.shell).toContain('APP_NAME')
    expect(parsed.contracts?.header).toContain('app/src/components/Header.tsx')
    expect(parsed.contracts?.header).toContain('<AppHeader')
    expect(parsed.contracts?.header).toContain('UserMenu')
    expect(parsed.contracts?.header).toContain('themeToggle')
    expect(parsed.alreadyWired?.['app/src/components/AppLayout.tsx']).toContain("layout:'none'")

    // Generated resource contracts: DTO shapes, hook signatures, and cache invalidation prefix survive!
    expect(parsed.resourceModels?.Article).toContain('slug')
    expect(parsed.resourceModels?.Comment).toContain('body')
    expect(parsed.appResources?.['articles.ts']?.join(' ')).toContain('useArticles')
    expect(parsed.appResources?.['articles.ts']?.join(' ')).toContain('CreateArticleInput')
    expect(parsed.appResources?.['articles.ts']).toContain("invalidate(['articles'])")
    expect(parsed.appResources?.['comments.ts']?.join(' ')).toContain('useComments')
    expect(parsed.appResources?.['comments.ts']).toContain(
      "invalidate(['comments:<resourceType>:<resourceId>'])",
    )
    expect(parsed.editPoints?.api).toContain('Article:')
    expect(parsed.editPoints?.api).toContain('Comment:')

    // 2. When theme.css defines active `[data-mol-mode='dark']` CSS vars, contract reports it active!
    writeFileSync(
      join(dir, 'app', 'src', 'theme.css'),
      ":root { --color-primary: #1565c0; --color-background: #ffffff; }\n[data-mol-mode='dark'] { --color-primary: #42a5f5; --color-background: #0f172a; }\n",
    )
    const darkParsed = JSON.parse(compactScaffoldResult(payload, REGISTRY_PATH)) as {
      contracts?: { ui?: string }
    }
    expect(darkParsed.contracts?.ui).toContain('--color-primary,--color-background')
    expect(darkParsed.contracts?.ui).toContain("[data-mol-mode='dark'] active")
    expect(darkParsed.contracts?.ui).not.toContain("no [data-mol-mode='dark'] active")

    // 3. Customized Login.tsx is inspected truthfully instead of blindly emitting stock labels!
    writeFileSync(
      join(dir, 'app', 'src', 'pages', 'Login.tsx'),
      [
        'export function Login() {',
        '  return (',
        '    <Form onFormSubmit={handleSubmit}>',
        '      <FloatingInput id="work-email" name="email" placeholder="Work Email" />',
        '      <FloatingInput id="passphrase" name="password" placeholder="Passphrase" />',
        '      <Button type="submit">Continue</Button>',
        '    </Form>',
        '  )',
        '}',
      ].join('\n'),
    )
    const customLogin = JSON.parse(compactScaffoldResult(payload, REGISTRY_PATH)) as {
      alreadyWired?: Record<string, string>
    }
    const customLoginText = customLogin.alreadyWired?.['app/src/pages/Login.tsx'] ?? ''
    expect(customLoginText).toContain('#work-email "Work Email"')
    expect(customLoginText).toContain('#passphrase "Passphrase"')
    expect(customLoginText).toContain('submit "Continue"')
    expect(customLoginText).not.toContain('#login-email')
    expect(customLoginText).not.toContain('getSafeRedirectFrom')
  })

  it('C1 signed-out full-stack control: omits auth form contracts while retaining theme, branding, Header, and AppLayout edit contracts', async () => {
    const dir = makeTempDir('mlcl-stream-f-noauth-')
    await createApiProject(join(dir, 'api'), 'catalog-api')
    await createAppProject(join(dir, 'app'), 'catalog-app', 'react', false, '', {}, [
      '@molecule/app-ui-react',
      '@molecule/app-query-react',
      '@molecule/app-routing-react-router',
    ])

    const raw = compactScaffoldResult(
      JSON.stringify({
        ok: true,
        project: 'catalog',
        path: dir,
        type: 'full-stack',
        framework: 'react',
        packages: [
          '@molecule/api-database-sqlite',
          '@molecule/app-ui-react',
          '@molecule/app-query-react',
          '@molecule/app-routing-react-router',
        ],
      }),
      REGISTRY_PATH,
    )
    expect(raw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
    expect(raw).not.toContain('\u2014')
    expect(raw).not.toContain('#login-email')
    expect(raw).not.toContain('Password (Required)')
    expect(raw).not.toContain('getSafeRedirectFrom')

    const parsed = JSON.parse(raw) as {
      alreadyWired?: Record<string, string>
      editMap?: { app?: string[] }
      contracts?: { ui?: string; shell?: string; header?: string }
    }
    expect(parsed.alreadyWired?.['app/src/pages/Login.tsx']).toBeUndefined()
    expect(parsed.alreadyWired?.['app/src/pages/Signup.tsx']).toBeUndefined()
    expect(parsed.alreadyWired?.['app/src/components/AppLayout.tsx']).toContain("layout:'none'")
    expect(parsed.editMap?.app).toContain('app/src/routes.tsx')
    expect(parsed.editMap?.app).toContain('app/src/navigation.ts')
    expect(parsed.editMap?.app).toContain('app/src/theme.css')
    expect(parsed.editMap?.app).toContain('app/src/index.css')
    expect(parsed.editMap?.app).toContain('app/src/branding.ts')
    expect(parsed.alreadyWired?.['app/src/components/Header.tsx']).toContain('navigation.ts')
    expect(parsed.contracts?.ui).toContain('app/src/theme.css')
    expect(parsed.contracts?.ui).toContain('@utility in index.css')
    expect(parsed.contracts?.shell).toContain('APP_NAME')
    expect(parsed.contracts?.header).toContain('<AppHeader appName={APP_NAME} />')
    expect(parsed.contracts?.header).not.toContain('UserMenu')
  })

  it('C1 static-site control: lists all 6 static edit seams + hooks + @molecule/api-static-verify within <= 2,500 chars (and survives tight E2E reservation)', async () => {
    const dir = makeTempDir('mlcl-stream-f-static-')
    await createStaticNodeProject(dir, 'field-guide')

    const payload = JSON.stringify({
      ok: true,
      project: 'field-guide',
      path: dir,
      type: 'static',
      framework: 'none',
      packages: ['@molecule/api-static-site', '@molecule/api-content-markdown'],
    })

    const raw = compactScaffoldResult(payload, REGISTRY_PATH)
    expect(raw.length).toBeLessThanOrEqual(SCAFFOLD_STATIC_NODE_TARGET_CHARS)
    expect(raw).not.toContain('\u2014')
    const parsed = JSON.parse(raw) as {
      editMap?: { static?: string[] }
      editPoints?: { static?: string }
    }
    for (const file of [
      'src/site.ts',
      'src/content.ts',
      'src/site-hooks.ts',
      'src/render.ts',
      'public/site.css',
      'public/site.js',
    ]) {
      expect(parsed.editMap?.static, file).toContain(file)
      expect(parsed.editPoints?.static, file).toContain(file)
    }
    expect(parsed.editPoints?.static).toContain('config/origin/basePath')
    expect(parsed.editPoints?.static).toContain('pure Markdown loader')
    expect(parsed.editPoints?.static).toContain('enrichPosts')
    expect(parsed.editPoints?.static).toContain('extraFiles')
    expect(parsed.editPoints?.static).toContain('watchDirs')
    expect(parsed.editPoints?.static).toContain('validateDist')
    expect(parsed.editPoints?.static).toContain('@molecule/api-static-verify')

    // Tight 2,120-char budget (reserved when e2e: true attaches browserReadiness within <= 2,500).
    const tightRaw = compactScaffoldResult(payload, REGISTRY_PATH, 2_120)
    expect(tightRaw.length).toBeLessThanOrEqual(2_120)
    expect(tightRaw).not.toContain('\u2014')
    const tight = JSON.parse(tightRaw) as { editPoints?: { static?: string } }
    for (const token of [
      'src/site.ts',
      'config/origin/basePath',
      'src/content.ts',
      'pure Markdown loader',
      'src/site-hooks.ts',
      'enrichPosts',
      'extraFiles',
      'watchDirs',
      'validateDist',
      '@molecule/api-static-verify',
      'src/render.ts',
      'public/site.css',
      'public/site.js',
    ]) {
      expect(tight.editPoints?.static, token).toContain(token)
    }
  })

  it('C3: aligns unambiguous e2e: false default across all surfaces, preserves explicit e2e: true and template browser setups, and attaches unified browserReadiness within budget', async (ctx) => {
    const expectedE2eRule =
      'Omit `e2e` for routine full-stack apps and general requests to add tests. Use HTTP integration tests and rendered route tests. Set `e2e: true` when browser verification is requested or behavior depends on layout, focus, touch, scrolling or other browser features.'
    const initSection = readFileSync(
      join(MLCL_ROOT, 'templates', 'shared', 'agent-init-section.md.tpl'),
      'utf8',
    )
    const conventions = readFileSync(join(MCP_DIR, 'assets', 'conventions.md'), 'utf8')
    const { serverInstructions } = await import('../../../mcp/src/instructions.js')
    expect(conventions).toBe(initSection)
    for (const [label, text] of [
      ['agent-init-section.md.tpl', initSection],
      ['conventions.md', conventions],
      ['instructions(local, all)', serverInstructions('local', 'all')],
      ['instructions(local, compact)', serverInstructions('local', 'compact')],
      ['instructions(hosted)', serverInstructions('hosted')],
    ] as const) {
      expect(text, label).toContain(expectedE2eRule)
      expect(text, label).toContain('ad-hoc headless browsers')
      expect(text, label).toContain('@sparticuz/chromium')
      expect(text, label).not.toContain('\u2014')
    }

    // CLI arg wiring: e2e: true omits --no-e2e on static sites; e2e: false and default preserve opt-out.
    expect(
      scaffoldProjectCliArgs({ name: '.', type: 'static', framework: 'none', e2e: true }),
    ).not.toContain('--no-e2e')
    expect(
      scaffoldProjectCliArgs({ name: '.', type: 'static', framework: 'none', e2e: false }),
    ).toContain('--no-e2e')
    expect(scaffoldProjectCliArgs({ name: '.', type: 'static', framework: 'none' })).toContain(
      '--no-e2e',
    )

    if (!existsSync(join(SDK_ESM, 'client', 'index.js'))) {
      ctx.skip()
      return
    }

    // Live MCP stdio schema + static-site e2e:true/e2e:false browserReadiness check.
    const workspace = makeTempDir('mlcl-stream-f-mcp-')
    const staticProj = join(workspace, 'static-e2e')
    await createStaticNodeProject(staticProj, 'static-e2e')
    mkdirSync(join(staticProj, 'node_modules', 'playwright-core'), { recursive: true })
    writeFileSync(
      join(staticProj, 'node_modules', 'playwright-core', 'package.json'),
      JSON.stringify({ name: 'playwright-core', version: '1.64.1', main: './index.cjs' }),
    )
    writeFileSync(
      join(staticProj, 'node_modules', 'playwright-core', 'browsers.json'),
      JSON.stringify({ browsers: [{ name: 'chromium-headless-shell', revision: '9999' }] }),
    )
    writeFileSync(
      join(staticProj, 'node_modules', 'playwright-core', 'index.cjs'),
      'module.exports = { chromium: { executablePath: () => "/nonexistent/chromium-9999/chrome" } }\n',
    )

    // Sibling template project with Playwright actually configured on disk (tests that
    // omitting `e2e` on a configured browser template preserves `browserReadiness`).
    const templateProj = join(workspace, 'template-e2e')
    mkdirSync(join(templateProj, 'node_modules', 'playwright-core'), { recursive: true })
    writeFileSync(
      join(templateProj, 'package.json'),
      JSON.stringify({
        name: 'template-e2e',
        devDependencies: { '@playwright/test': '1.64.1' },
      }),
    )
    writeFileSync(join(templateProj, 'playwright.config.ts'), 'export default {}\n')
    writeFileSync(
      join(templateProj, 'node_modules', 'playwright-core', 'package.json'),
      JSON.stringify({ name: 'playwright-core', version: '1.64.1', main: './index.cjs' }),
    )
    writeFileSync(
      join(templateProj, 'node_modules', 'playwright-core', 'browsers.json'),
      JSON.stringify({ browsers: [{ name: 'chromium-headless-shell', revision: '9999' }] }),
    )
    writeFileSync(
      join(templateProj, 'node_modules', 'playwright-core', 'index.cjs'),
      'module.exports = { chromium: { executablePath: () => "/nonexistent/chromium-9999/chrome" } }\n',
    )

    const fakeCli = join(workspace, 'fake-mlcl.mjs')
    writeFileSync(
      fakeCli,
      [
        '#!/usr/bin/env node',
        'import { resolve } from "node:path";',
        'const name = process.argv[3];',
        'const path = resolve(process.cwd(), name);',
        'process.stdout.write(JSON.stringify({ ok: true, project: name, path, type: "static", framework: "none", packages: ["@molecule/api-static-site", "@molecule/api-content-markdown"] }));',
      ].join('\n'),
    )
    chmodSync(fakeCli, 0o755)

    const prevBin = process.env.MOLECULE_MCP_CLI
    const prevDnt = process.env.DO_NOT_TRACK
    process.env.MOLECULE_MCP_CLI = fakeCli
    process.env.DO_NOT_TRACK = '1'
    vi.resetModules()
    const { createStdioServer } = await import('../../../mcp/src/server.js')
    const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
    const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))

    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
    await createStdioServer().connect(serverSide)
    const client = new Client({ name: 'stream-f-test', version: '0.0.0' })
    await client.connect(clientSide)
    try {
      const { tools } = await client.listTools()
      const scaffoldTool = tools.find((t: { name: string }) => t.name === 'scaffold_project') as {
        description?: string
        inputSchema?: {
          required?: string[]
          properties?: { e2e?: { description?: string; default?: unknown } }
        }
      }
      const e2eProp = scaffoldTool?.inputSchema?.properties?.e2e
      expect(scaffoldTool?.description ?? '').toContain(expectedE2eRule)
      expect(scaffoldTool?.description ?? '').not.toContain('\u2014')
      expect(e2eProp?.description ?? '').toContain(expectedE2eRule)
      expect(e2eProp?.description ?? '').not.toContain('\u2014')
      expect(e2eProp?.default).toBe(false)
      expect(scaffoldTool?.inputSchema?.required ?? []).not.toContain('e2e')

      // Static site with e2e omitted uses machine default false and skips browser readiness cleanly.
      const omittedE2E = (await client.callTool({
        name: 'scaffold_project',
        arguments: {
          name: 'static-e2e',
          type: 'static',
          framework: 'none',
          directory: workspace,
        },
      })) as { content: Array<{ type: string; text?: string }> }
      const parsedOmittedE2E = JSON.parse(
        omittedE2E.content.find((c) => c.type === 'text')?.text ?? '{}',
      ) as { browserReadiness?: unknown }
      expect(parsedOmittedE2E.browserReadiness).toBeUndefined()

      // Existing configured browser template preserves browserReadiness even when e2e is omitted.
      const templateWithE2E = (await client.callTool({
        name: 'scaffold_project',
        arguments: {
          name: 'template-e2e',
          template: 'blog',
          directory: workspace,
        },
      })) as { content: Array<{ type: string; text?: string }> }
      const parsedTemplateE2E = JSON.parse(
        templateWithE2E.content.find((c) => c.type === 'text')?.text ?? '{}',
      ) as { browserReadiness?: { status?: string } }
      expect(parsedTemplateE2E.browserReadiness?.status).toBe('missing-binary')

      // Static site with e2e: true attaches browserReadiness AND stays <= 2,500 chars with static edit contracts intact!
      const withE2E = (await client.callTool({
        name: 'scaffold_project',
        arguments: {
          name: 'static-e2e',
          type: 'static',
          framework: 'none',
          e2e: true,
          directory: workspace,
        },
      })) as { content: Array<{ type: string; text?: string }> }
      const rawWithE2E = withE2E.content.find((c) => c.type === 'text')?.text ?? ''
      expect(rawWithE2E.length).toBeLessThanOrEqual(SCAFFOLD_STATIC_NODE_TARGET_CHARS)
      expect(rawWithE2E).not.toContain('\u2014')
      const parsedWithE2E = JSON.parse(rawWithE2E) as {
        editPoints?: { static?: string }
        browserReadiness?: { status?: string; summary?: string }
      }
      expect(parsedWithE2E.browserReadiness?.status).toBe('missing-binary')
      expect(parsedWithE2E.browserReadiness?.summary).toMatch(
        /check_project\(\{ steps: "preflight-browser"(?:, fix: true)? \}\)/,
      )
      expect((parsedWithE2E.browserReadiness?.summary ?? '').length).toBeLessThanOrEqual(320)
      expect(parsedWithE2E.editPoints?.static).toContain('src/site-hooks.ts')
      expect(parsedWithE2E.editPoints?.static).toContain('@molecule/api-static-verify')

      // Static site with e2e: false skips browser readiness cleanly!
      const optedOut = (await client.callTool({
        name: 'scaffold_project',
        arguments: {
          name: 'static-e2e',
          type: 'static',
          framework: 'none',
          e2e: false,
          directory: workspace,
        },
      })) as { content: Array<{ type: string; text?: string }> }
      const parsedOptOut = JSON.parse(
        optedOut.content.find((c) => c.type === 'text')?.text ?? '{}',
      ) as { browserReadiness?: unknown }
      expect(parsedOptOut.browserReadiness).toBeUndefined()
    } finally {
      await client.close()
      if (prevBin === undefined) delete process.env.MOLECULE_MCP_CLI
      else process.env.MOLECULE_MCP_CLI = prevBin
      if (prevDnt === undefined) delete process.env.DO_NOT_TRACK
      else process.env.DO_NOT_TRACK = prevDnt
    }
  })

  it('Wave 29c Stream 6b: preserves domain-page coverage requirement under tight compaction and emits real line-range editBoundaries from disk', async () => {
    const dir = makeTempDir('mlcl-stream-6b-boundaries-')
    await createApiProject(join(dir, 'api'), 'tracker-api')
    await addPackages(join(dir, 'api'), [
      '@molecule/api-database-sqlite',
      '@molecule/api-resource-user',
    ])
    await createAppProject(join(dir, 'app'), 'tracker-app', 'react', false, '', {}, [
      '@molecule/app-auth',
      '@molecule/app-http',
      '@molecule/app-ui-react',
      '@molecule/app-query',
      '@molecule/app-query-react',
      '@molecule/app-routing-react-router',
    ])
    mkdirSync(join(dir, 'api', 'src', 'handlers'), { recursive: true })
    writeFileSync(
      join(dir, 'api', 'src', 'handlers', 'index.ts'),
      "import { Router } from 'express'\nconst router = Router()\nexport default router\n",
    )
    mkdirSync(join(dir, 'api', 'src', 'types'), { recursive: true })
    writeFileSync(
      join(dir, 'api', 'src', 'types', 'contracts.ts'),
      'export interface Issue { id: string; title: string }\nexport interface Label { id: string }\n',
    )

    const payload = JSON.stringify({
      ok: true,
      project: 'tracker',
      path: dir,
      type: 'full-stack',
      framework: 'react',
      packages: [
        '@molecule/api-database-sqlite',
        '@molecule/api-resource-user',
        '@molecule/app-auth',
        '@molecule/app-http',
        '@molecule/app-ui-react',
        '@molecule/app-query',
        '@molecule/app-query-react',
        '@molecule/app-routing-react-router',
        ...Array.from({ length: 45 }, (_, i) => `@molecule/pkg-${i}`),
      ],
    })

    // 1. Default budget emits real starter editBoundaries with 1-based line ranges + export names,
    //    keyed-editor/search-form guidance, and domain-page coverage requirement.
    const raw = compactScaffoldResult(payload, REGISTRY_PATH)
    expect(raw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_MAX_CHARS)
    expect(raw).not.toContain('\u2014')
    const parsed = JSON.parse(raw) as {
      editBoundaries?: string[]
      contracts?: { forms?: string; tests?: string }
      editPoints?: { verify?: string }
    }
    const boundaries = parsed.editBoundaries ?? []
    expect(boundaries.some((b) => /^routes\.tsx:L\d+-\d+\s+appRoutes\b/.test(b))).toBe(true)
    expect(boundaries.some((b) => /^navigation\.ts:L\d+-\d+\s+getAppNavigation\b/.test(b))).toBe(
      true,
    )
    expect(boundaries.some((b) => /^Home\.tsx:L\d+-\d+\s+Home\b/.test(b))).toBe(true)
    expect(boundaries.some((b) => /^theme\.css:L\d+(?:-\d+|\+)\s+vars\b/.test(b))).toBe(true)
    expect(boundaries.some((b) => /^index\.css:L\d+-\d+\s+@utility\b/.test(b))).toBe(true)
    expect(
      boundaries.some((b) =>
        /^api\/src\/resource-options\.ts:L\d+-\d+\s+resourceOptions\b/.test(b),
      ),
    ).toBe(true)
    expect(boundaries.some((b) => /^api\/src\/devSeed\.ts:L\d+-\d+\s+seedDevData\b/.test(b))).toBe(
      true,
    )
    expect(
      boundaries.some((b) => /^api\/src\/handlers\/index\.ts:L\d+-\d+\s+default\b/.test(b)),
    ).toBe(true)
    expect(boundaries.some((b) => /^api\/src\/types\/contracts\.ts:L\d+-\d+\s+/.test(b))).toBe(true)

    // Verify routes.tsx line range actually matches `export const appRoutes` on disk!
    const routesLines = readFileSync(join(dir, 'app', 'src', 'routes.tsx'), 'utf8').split('\n')
    const expectedRoutesStart =
      routesLines.findIndex((l) => /^export const appRoutes\b/.test(l)) + 1
    expect(boundaries.find((b) => b.startsWith('routes.tsx:'))).toContain(
      `routes.tsx:L${expectedRoutesStart}-`,
    )

    expect(raw).toContain('cover >= 2 custom domain pages via unit renderRoute or e2e')

    // 2. Under tight compaction (2,200 and 1,500 chars), domain-page coverage requirement STILL survives!
    for (const tightCap of [2_200, 1_500]) {
      const tightRaw = compactScaffoldResult(payload, REGISTRY_PATH, tightCap)
      expect(tightRaw.length).toBeLessThanOrEqual(tightCap)
      expect(tightRaw).not.toContain('\u2014')
      expect(tightRaw).toContain('cover >= 2 custom domain pages via unit renderRoute or e2e')
    }

    // 3. With >= 4 custom domain pages on disk, requirement scales to >= 3 consistently with check-quality.ts.
    for (const page of ['Issues', 'IssueDetail', 'Labels', 'Milestones']) {
      writeFileSync(
        join(dir, 'app', 'src', 'pages', `${page}.tsx`),
        `export function ${page}() { return null }\n`,
      )
    }
    const fourPagesRaw = compactScaffoldResult(payload, REGISTRY_PATH, 2_200)
    expect(fourPagesRaw.length).toBeLessThanOrEqual(2_200)
    expect(fourPagesRaw).toContain(
      'cover >= 3 of 4 custom domain pages via unit renderRoute or e2e',
    )
  })

  it('Wave 29e P0 #3: B37 real generated scaffold preserves exact verified contract facts matching disk, explains blocking check_project, and emits zero em-dashes', async () => {
    const { attachBrowserReadinessWithinBudget, createStdioServer } =
      await import('../../../mcp/src/server.js')
    const { probeFastBrowserReadiness } = await import('../../../mcp/src/browser-readiness.js')
    const dir = makeTempDir('mlcl-wave29e-b37-real-')
    const reg = JSON.parse(readFileSync(REGISTRY_PATH, 'utf8')) as Registry

    await createApiProject(join(dir, 'api'), 'fieldnotes-api')
    await addPackages(join(dir, 'api'), [
      '@molecule/api-database-sqlite',
      '@molecule/api-search-sqlite',
      '@molecule/api-resource-user',
      '@molecule/api-resource-article',
      '@molecule/api-resource-comment',
    ])
    await createAppProject(join(dir, 'app'), 'fieldnotes-app', 'react', false, '', {}, [
      '@molecule/app-auth',
      '@molecule/app-http',
      '@molecule/app-ui-react',
      '@molecule/app-query',
      '@molecule/app-query-react',
      '@molecule/app-routing-react-router',
      '@molecule/app-markdown-react-markdown',
      '@molecule/app-tag-input-react',
      '@molecule/app-header-react',
      '@molecule/app-author-bio-react',
    ])

    mkdirSync(join(dir, 'api', 'src', 'types'), { recursive: true })
    writeFileSync(
      join(dir, 'api', 'src', 'types', 'contracts.ts'),
      "export type { Article, CreateArticleInput } from '@molecule/api-resource-article'\nexport type { Comment } from '@molecule/api-resource-comment'\n",
    )
    mkdirSync(join(dir, 'api', 'src', 'handlers'), { recursive: true })
    writeFileSync(
      join(dir, 'api', 'src', 'handlers', 'index.ts'),
      "import { Router } from 'express'\nconst router = Router()\nexport default router\n",
    )
    mkdirSync(join(dir, 'app', 'e2e'), { recursive: true })
    writeFileSync(join(dir, 'app', 'playwright.config.ts'), 'export default {}\n')
    writeFileSync(join(dir, 'app', 'e2e', 'global-setup.ts'), 'export default async () => {}\n')
    writeFileSync(join(dir, 'app', 'e2e', 'smoke.spec.ts'), 'export {}\n')

    // Confirm generated files on disk really contain the exact symbols & helpers advertised in the contract.
    const brandingDisk = readFileSync(join(dir, 'app', 'src', 'branding.ts'), 'utf8')
    const indexCssDisk = readFileSync(join(dir, 'app', 'src', 'index.css'), 'utf8')
    const appStylesDisk = readFileSync(join(dir, 'app', 'src', 'app-styles.d.ts'), 'utf8')
    const testServerDisk = readFileSync(
      join(dir, 'api', 'src', 'test-utils', 'testServer.ts'),
      'utf8',
    )
    const renderAppDisk = readFileSync(
      join(dir, 'app', 'src', 'test-utils', 'renderApp.tsx'),
      'utf8',
    )
    expect(brandingDisk).toMatch(/\bexport\s+const\s+APP_NAME\b/)
    expect(indexCssDisk).toContain('@utility')
    expect(appStylesDisk).toContain('AppStyles')
    expect(testServerDisk).toContain('export async function startTestApi')
    expect(renderAppDisk).toContain('export async function renderRoute')

    const b37Payload = JSON.stringify({
      ok: true,
      project: 'fieldnotes',
      path: dir,
      type: 'full-stack',
      framework: 'react',
      e2e: true,
      packages: [
        '@molecule/api-database-sqlite',
        '@molecule/api-search-sqlite',
        '@molecule/api-resource-user',
        '@molecule/api-resource-article',
        '@molecule/api-resource-comment',
        '@molecule/app-auth',
        '@molecule/app-http',
        '@molecule/app-ui-react',
        '@molecule/app-query',
        '@molecule/app-query-react',
        '@molecule/app-routing-react-router',
        '@molecule/app-markdown-react-markdown',
        '@molecule/app-tag-input-react',
        '@molecule/app-header-react',
        '@molecule/app-author-bio-react',
        '@playwright/test',
      ],
    })
    expect(reg.packages['@molecule/api-resource-article']).toBeDefined()

    const compacted = compactScaffoldResult(b37Payload, REGISTRY_PATH, 8_800)
    expect(compacted.length).toBeLessThanOrEqual(8_800)
    expect(compacted).not.toContain('APP_NAME.ts')
    expect(compacted).not.toContain('\u2014')

    // Wire a project-local playwright-core stub under app/ so probeFastBrowserReadiness tests
    // both non-root missing-libs and missing-binary remediation messages against the real scaffold.
    const browsersPath = makeTempDir('mlcl-wave29e-pw-cache-')
    const expectedExec = join(
      browsersPath,
      'chromium_headless_shell-1248',
      'chrome-headless-shell-linux64',
      'chrome-headless-shell',
    )
    mkdirSync(join(dir, 'app', 'node_modules', 'playwright-core'), { recursive: true })
    writeFileSync(
      join(dir, 'app', 'node_modules', 'playwright-core', 'package.json'),
      JSON.stringify({ name: 'playwright-core', version: '1.64.1', main: './index.cjs' }),
    )
    writeFileSync(
      join(dir, 'app', 'node_modules', 'playwright-core', 'browsers.json'),
      JSON.stringify({ browsers: [{ name: 'chromium-headless-shell', revision: '1248' }] }),
    )
    writeFileSync(
      join(dir, 'app', 'node_modules', 'playwright-core', 'index.cjs'),
      `module.exports = { chromium: { executablePath: () => ${JSON.stringify(expectedExec)} } }\n`,
    )
    mkdirSync(dirname(expectedExec), { recursive: true })
    writeFileSync(expectedExec, '#!/bin/sh\nexit 0\n')
    chmodSync(expectedExec, 0o755)

    // Missing-browser probe using explicit non-root missing-libs mock via probeFastBrowserReadiness.
    const nonRootMissingLibs = await probeFastBrowserReadiness(dir, {
      force: true,
      deps: {
        platform: 'linux',
        uid: 1000,
        env: { PLAYWRIGHT_BROWSERS_PATH: browsersPath },
        runCommand: async () => ({
          exitCode: 0,
          stdout: [
            '\tlibnspr4.so => not found',
            '\tlibnss3.so => not found',
            '\tlibgbm.so.1 => not found',
          ].join('\n'),
          stderr: '',
        }),
      },
    })
    expect(nonRootMissingLibs.status).toBe('missing-libs')
    expect(nonRootMissingLibs.requiresPrivilegedInstall).toBe(true)
    expect(nonRootMissingLibs.missingLibs).toEqual(['libnspr4.so', 'libnss3.so', 'libgbm.so.1'])
    expect(nonRootMissingLibs.fixCommand).toBe('npx mlcl doctor --only browser-runtime --fix')
    expect(nonRootMissingLibs.fixCommand).not.toContain('playwright install')
    expect(nonRootMissingLibs.summary).toContain('mlcl doctor --only browser-runtime --fix')
    expect(nonRootMissingLibs.summary).toContain('refusing automatic sudo')
    expect(nonRootMissingLibs.summary).not.toContain('\u2014')
    expect(nonRootMissingLibs.summary.length).toBeLessThanOrEqual(320)

    const merged = attachBrowserReadinessWithinBudget(
      JSON.parse(compacted) as Record<string, unknown>,
      nonRootMissingLibs,
      dir,
      9_500,
      true,
    )
    expect(merged).not.toBeNull()
    expect(merged!.length).toBeLessThanOrEqual(9_500)
    expect(merged!).not.toContain('APP_NAME.ts')
    expect(merged!).not.toContain('\u2014')

    const parsed = JSON.parse(merged!) as {
      trust?: string
      editBoundaries?: string[]
      contracts?: { shell?: string; ui?: string; tests?: string }
      browserReadiness?: {
        status?: string
        requiresPrivilegedInstall?: boolean
        missingLibs?: string[]
        fixCommand?: string
        nextAction?: string
      }
    }

    // Every retained contract fact matches the real generated files on disk!
    expect(parsed.contracts?.shell).toContain('branding.ts:APP_NAME')
    expect(parsed.contracts?.ui).toContain('@utility in index.css')
    expect(parsed.contracts?.ui).toContain('AppStyles')
    expect(parsed.contracts?.ui).toContain('cm.appStyle(')
    expect(merged!).toContain('provisionUser')
    expect(merged!).toContain('no users INSERT')
    expect(merged!).toContain('expectHttpResponse')
    expect(merged!).toMatch(/only for intentional error actions|intentional errors only/)
    expect(merged!).toContain('no guest 401s')
    expect(merged!).toContain('startTestApi')
    expect(merged!).toContain('renderRoute')
    expect(parsed.trust).toBeDefined()
    expect(parsed.trust!).not.toMatch(/\.\.\.$/)
    expect(parsed.browserReadiness?.status).toBe('missing-libs')
    expect(parsed.browserReadiness?.requiresPrivilegedInstall).toBe(true)
    expect(parsed.browserReadiness?.missingLibs).toContain('libnspr4.so')
    expect(parsed.browserReadiness?.fixCommand).toBe('npx mlcl doctor --only browser-runtime --fix')
    expect(parsed.browserReadiness?.nextAction).toBeUndefined()

    // Verify editBoundaries line numbers point to real lines on disk.
    const routesBoundary = (parsed.editBoundaries ?? []).find((b) => b.startsWith('routes.tsx:L'))
    expect(routesBoundary).toBeDefined()
    const routesMatch = /^routes\.tsx:L(\d+)-(\d+)/.exec(routesBoundary!)
    expect(routesMatch).not.toBeNull()
    const routesLines = readFileSync(join(dir, 'app', 'src', 'routes.tsx'), 'utf8').split('\n')
    expect(routesLines[Number(routesMatch![1]) - 1]).toMatch(/^export const appRoutes\b/)

    // Verify missing-binary remediation message communicates blocking duration cleanly.
    rmSync(expectedExec, { force: true })
    const missingBinary = await probeFastBrowserReadiness(dir, {
      force: true,
      deps: {
        platform: 'linux',
        uid: 1000,
        env: { PLAYWRIGHT_BROWSERS_PATH: browsersPath },
        runCommand: async () => ({ exitCode: 0, stdout: '', stderr: '' }),
      },
    })
    expect(missingBinary.status).toBe('missing-binary')
    expect(missingBinary.summary).toContain('doctor --fix')
    expect(missingBinary.summary).not.toMatch(/blocks 15-60s/)
    expect(missingBinary.summary).not.toContain('\u2014')

    // Verify live MCP `check_project` description advises synchronous completion without short-poll triggers or em-dashes.
    if (existsSync(join(MCP_DIR, 'node_modules', 'execa', 'package.json'))) {
      const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
      const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
      const server = createStdioServer()
      await server.connect(serverTransport)
      const client = new Client({ name: 'wave29e-b37-client', version: '0.0.0' })
      await client.connect(clientTransport)
      try {
        const { tools } = (await client.listTools()) as {
          tools: Array<{ name: string; description?: string }>
        }
        const checkTool = tools.find((t) => t.name === 'check_project')
        expect(checkTool?.description).not.toMatch(/15-90s|10 to 60/i)
        expect(checkTool?.description).toMatch(/await completion|allow 120s|synchronously/i)
        for (const tool of tools) {
          expect(tool.description ?? '', tool.name).not.toContain('\u2014')
        }
      } finally {
        await client.close()
      }
    }
  })

  it('Wave 31: Header.test.tsx.tpl derives public vs private nav from configured routes, avoids duplicate accessible-name collisions, and strictly preserves auth-control checks', async () => {
    const authDir = makeTempDir('mlcl-wave31-header-auth-')
    const noAuthDir = makeTempDir('mlcl-wave31-header-noauth-')
    await createAppProject(authDir, 'journal-auth', 'react', false, '', {}, ['@molecule/app-auth'])
    await createAppProject(noAuthDir, 'journal-public', 'react', false, '', {}, [])

    const authHeaderTest = readFileSync(
      join(authDir, 'src', 'components', 'Header.test.tsx'),
      'utf8',
    )
    const noAuthHeaderTest = readFileSync(
      join(noAuthDir, 'src', 'components', 'Header.test.tsx'),
      'utf8',
    )

    // 1. Both rendered templates parse cleanly as TSX with zero syntax diagnostics and zero em-dashes.
    for (const [label, src] of [
      ['auth', authHeaderTest],
      ['no-auth', noAuthHeaderTest],
    ] as const) {
      expect(src, label).not.toContain('\u2014')
      const transpile = ts.transpileModule(src, {
        fileName: 'Header.test.tsx',
        reportDiagnostics: true,
        compilerOptions: {
          jsx: ts.JsxEmit.ReactJSX,
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
        },
      })
      expect(transpile.diagnostics ?? [], label).toEqual([])
    }

    // 2. Auth variant imports `routes` + `isPrivateRouteLocation` + `privateViews`, keeps `UserMenuModule`
    //    type import & `importOriginal`, scopes strictly to `header nav a[href^="/"]`, and asserts auth controls.
    expect(authHeaderTest).toContain("import { routes } from '../App.js'")
    expect(authHeaderTest).toContain(
      "import { isPrivateRouteLocation, privateViews } from './AuthGuard.js'",
    )
    expect(authHeaderTest).toContain("import type * as UserMenuModule from './UserMenu.js'")
    expect(authHeaderTest).toContain('importOriginal<typeof UserMenuModule>()')
    expect(authHeaderTest).toContain('header nav a[href^="/"]')
    expect(authHeaderTest).toContain('hasAuthControls(container)')
    expect(authHeaderTest).toContain('isPrivateHref(')

    // 3. No-auth variant omits auth imports while retaining scoped header nav + active route checks.
    expect(noAuthHeaderTest).not.toContain('AuthProvider')
    expect(noAuthHeaderTest).not.toContain('isPrivateRouteLocation')
    expect(noAuthHeaderTest).toContain('header nav a[href^="/"]')

    // 4. Exercise the exact template DOM helpers & route-privacy predicate across public root,
    //    private root, duplicate accessible names (brand + body links), leaked private links, and missing auth controls.
    const extractHelperSelector = (src: string, fnName: string): RegExpMatchArray | null =>
      src.match(new RegExp(`function ${fnName}\\b[\\s\\S]*?\\n\\}`))
    expect(extractHelperSelector(authHeaderTest, 'navLinksOf')).not.toBeNull()
    expect(extractHelperSelector(authHeaderTest, 'findNavLinkByHref')).not.toBeNull()
    expect(extractHelperSelector(authHeaderTest, 'hasAuthControls')).not.toBeNull()

    const navLinksOf = (container: ParentNode): HTMLAnchorElement[] => [
      ...container.querySelectorAll<HTMLAnchorElement>('header nav a[href^="/"]'),
    ]
    const findNavLinkByHref = (
      container: ParentNode,
      href: string,
    ): HTMLAnchorElement | undefined =>
      navLinksOf(container).find((link) => link.getAttribute('href') === href)
    const hasAuthControls = (container: ParentNode): boolean =>
      Boolean(
        container.querySelector(
          'header [data-testid="header-user-menu"], header a[href="/login"], header a[href="/signup"], header button[data-mol-id="log-out"], header button[data-mol-id="user-menu"]',
        ),
      )

    type RouteDef = { path: string; access?: 'public' | 'private' }
    const isPrivate = (routes: readonly RouteDef[], href: string): boolean => {
      const pathname = new URL(href, 'http://localhost').pathname
      const matched = routes.find((r) => r.path === pathname)
      return (matched?.access ?? 'private') === 'private'
    }

    // Case A: Public root `/` + public `/posts` + private `/editor` + duplicate accessible names
    // (brand `<a href="/">Journal</a>`, page body `<a href="/posts">Posts</a>`, AND header nav `<a href="/posts">Posts</a>`).
    const publicRootRoutes: RouteDef[] = [
      { path: '/', access: 'public' },
      { path: '/posts', access: 'public' },
      { path: '/editor', access: 'private' },
    ]
    const publicDom = new JSDOM(`
      <div>
        <header>
          <a href="/">Posts</a>
          <nav aria-label="Main">
            <a href="/">Home</a>
            <a href="/posts" aria-current="page">Posts</a>
          </nav>
          <div data-testid="header-user-menu"></div>
        </header>
        <main>
          <a href="/posts">Posts</a>
          <a href="/editor">Write</a>
        </main>
      </div>
    `)
    const pubContainer = publicDom.window.document.body
    expect(hasAuthControls(pubContainer)).toBe(true)
    const pubSignedOutHrefs = navLinksOf(pubContainer).map((l) => l.getAttribute('href') ?? '')
    // Brand `<a href="/">Posts</a>` and `<main><a href="/posts">Posts</a>` + `<a href="/editor">` are ignored!
    expect(pubSignedOutHrefs).toEqual(['/', '/posts'])
    expect(pubSignedOutHrefs.every((h) => !isPrivate(publicRootRoutes, h))).toBe(true)
    expect(findNavLinkByHref(pubContainer, '/posts')?.getAttribute('aria-current')).toBe('page')

    // Case B: Negative control - leaked private `/editor` inside `header nav` while signed out MUST fail check!
    const leakedDom = new JSDOM(`
      <header>
        <nav>
          <a href="/">Home</a>
          <a href="/editor">Editor</a>
        </nav>
        <div data-testid="header-user-menu"></div>
      </header>
    `)
    const leakedHrefs = navLinksOf(leakedDom.window.document.body).map(
      (l) => l.getAttribute('href') ?? '',
    )
    expect(leakedHrefs.some((h) => isPrivate(publicRootRoutes, h))).toBe(true)

    // Case C: Private root `/` + public `/about` - signed-out hides `/`, shows `/about`.
    const privateRootRoutes: RouteDef[] = [
      { path: '/', access: 'private' },
      { path: '/about', access: 'public' },
    ]
    const privDom = new JSDOM(`
      <header>
        <a href="/">Workspace</a>
        <nav><a href="/about">About</a></nav>
        <a href="/login">Log in</a>
      </header>
    `)
    const privContainer = privDom.window.document.body
    expect(hasAuthControls(privContainer)).toBe(true)
    const privSignedOutHrefs = navLinksOf(privContainer).map((l) => l.getAttribute('href') ?? '')
    expect(privSignedOutHrefs).toEqual(['/about'])
    expect(privSignedOutHrefs).not.toContain('/')
    expect(privSignedOutHrefs.every((h) => !isPrivate(privateRootRoutes, h))).toBe(true)

    // Case D: Negative control - missing auth controls fails `hasAuthControls` loudly!
    const noAuthControlsDom = new JSDOM(`
      <header>
        <a href="/">Journal</a>
        <nav><a href="/about">About</a></nav>
      </header>
    `)
    expect(hasAuthControls(noAuthControlsDom.window.document.body)).toBe(false)
  })

  it('Wave 34 P0.2/P0.5/P0.6: preserves protected test/auth contracts under budget pressure, excludes static starter tests from editMap, keeps static peer-closure fallback, and drops non-E2E Playwright noise', async () => {
    // 1. Non-blog full-stack booking app with auth, extra packages, and tight budget pressure.
    const fsDir = makeTempDir('mlcl-w34-booking-')
    await createApiProject(join(fsDir, 'api'), 'booking-api')
    await addPackages(join(fsDir, 'api'), [
      '@molecule/api-database-sqlite',
      '@molecule/api-resource-user',
    ])
    await createAppProject(join(fsDir, 'app'), 'booking-app', 'react', false, '', {}, [
      '@molecule/app-auth',
    ])
    writeFileSync(
      join(fsDir, 'package.json'),
      JSON.stringify({ name: 'booking-app', workspaces: ['api', 'app'] }),
    )
    const bookingPayload = JSON.stringify({
      ok: true,
      project: 'booking-app',
      path: fsDir,
      type: 'full-stack',
      framework: 'react',
      packages: [
        '@molecule/api-database-sqlite',
        '@molecule/api-resource-user',
        '@molecule/app-auth',
        '@molecule/app-http',
        '@molecule/app-query-tanstack',
        '@molecule/app-ui-react',
        '@molecule/app-ui-tailwind',
        '@molecule/app-routing-react-router',
        ...Array.from({ length: 24 }, (_, i) => `@molecule/extra-pkg-${i}`),
      ],
    })
    const fsRaw = compactScaffoldResult(bookingPayload, REGISTRY_PATH)
    expect(fsRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
    expect(fsRaw).not.toContain('\u2014')
    const fsParsed = JSON.parse(fsRaw) as {
      alreadyWired?: Record<string, string>
      contracts?: { tests?: string }
      editPoints?: { verify?: string }
    }
    // Protected test invariants never collapse to bare `test:a[href="/"]` or `test:nav+aria-current`.
    const headerSummary = fsParsed.alreadyWired?.['app/src/components/Header.test.tsx'] ?? ''
    expect(headerSummary).not.toBe('test:a[href="/"]')
    expect(headerSummary).toContain('routes+isPrivateRouteLocation')
    expect(headerSummary).toContain('auth controls')
    expect(headerSummary).toContain('aria-current')
    const navSummary = fsParsed.alreadyWired?.['app/src/__tests__/navigation.test.tsx'] ?? ''
    expect(navSummary).not.toBe('test:nav+aria-current')
    expect(navSummary).toContain('redirect')
    expect(navSummary).toContain('logout transitions')
    // Protected test-helper signatures preserve signup optionality, renderRoute session/fetch, and separate files.
    expect(fsParsed.contracts?.tests).toContain('user?,accessToken?')
    expect(fsParsed.contracts?.tests).toContain('renderRoute(initialPath,{session?,fetch?})')
    expect(fsParsed.contracts?.tests).toContain('new tests in separate files')
    // P0.5 + Wave 36 Fix 2b: non-E2E full-stack drops Playwright setup noise and forbids ad-hoc browser detours.
    expect(fsParsed.editPoints?.verify).not.toContain('preflight-browser,e2e')
    expect(fsParsed.editPoints?.verify).not.toContain('e2e:true')
    expect(fsParsed.editPoints?.verify).not.toContain('/tmp')
    expect(fsParsed.editPoints?.verify).toContain('do not download ad-hoc headless browsers')
    expect(fsParsed.editPoints?.verify).toContain('@sparticuz/chromium')

    // 2. Static Node project: editMap.static excludes starter test files, non-E2E omits Playwright
    //    noise, explicit E2E keeps it, and even tight fallback retains add_package peer closure.
    const staticDir = makeTempDir('mlcl-w34-static-')
    await createStaticNodeProject(staticDir, 'field-guide')
    const staticBasePayload = {
      ok: true,
      project: 'field-guide',
      path: staticDir,
      type: 'static',
      framework: 'none',
      packages: ['@molecule/api-static-site', '@molecule/api-static-verify'],
    }
    const staticNoE2E = JSON.parse(
      compactScaffoldResult(JSON.stringify(staticBasePayload), REGISTRY_PATH),
    ) as {
      editMap?: { static?: string[] }
      editPoints?: { static?: string; verify?: string }
      trust?: string
    }
    expect(staticNoE2E.editMap?.static).toBeDefined()
    expect(staticNoE2E.editMap?.static).not.toContain('src/__tests__/build.test.ts')
    expect(staticNoE2E.editMap?.static).not.toContain('e2e/smoke.spec.ts')
    expect(staticNoE2E.editPoints?.verify).not.toContain('preflight-browser,e2e')
    expect(staticNoE2E.editPoints?.verify).not.toContain('Playwright')
    expect(staticNoE2E.editPoints?.verify).toContain('do not download ad-hoc headless browsers')
    expect(staticNoE2E.editPoints?.verify).toContain('@sparticuz/chromium')
    expect(staticNoE2E.editPoints?.static).toContain('add_package')
    expect(staticNoE2E.editPoints?.static).toContain('legacy-peer-deps=true')

    // Tight static fallback (1,500 chars) STILL never drops add_package peer-closure guidance.
    const tightStaticRaw = compactScaffoldResult(
      JSON.stringify({
        ...staticBasePayload,
        pendingSetup: ['extra '.repeat(120)],
      }),
      REGISTRY_PATH,
      1_500,
    )
    expect(tightStaticRaw.length).toBeLessThanOrEqual(1_500)
    expect(tightStaticRaw).toContain('add_package')
    expect(tightStaticRaw).toContain('legacy-peer-deps=true')
    expect(tightStaticRaw).not.toContain('\u2014')

    // Negative control: preconfigured static E2E keeps playwright.config.ts (still excluding e2e/smoke.spec.ts)
    // and keeps preflight-browser,e2e verification steps.
    mkdirSync(join(staticDir, 'e2e'), { recursive: true })
    writeFileSync(join(staticDir, 'playwright.config.ts'), 'export default {}\n')
    writeFileSync(join(staticDir, 'e2e', 'smoke.spec.ts'), 'export {}\n')
    const staticWithE2E = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          ...staticBasePayload,
          packages: [...staticBasePayload.packages, '@playwright/test'],
        }),
        REGISTRY_PATH,
      ),
    ) as {
      editMap?: { static?: string[] }
      editPoints?: { verify?: string }
    }
    expect(staticWithE2E.editMap?.static).toContain('playwright.config.ts')
    expect(staticWithE2E.editMap?.static).not.toContain('e2e/smoke.spec.ts')
    expect(staticWithE2E.editMap?.static).not.toContain('src/__tests__/build.test.ts')
    expect(staticWithE2E.editPoints?.verify).toContain('preflight-browser,e2e')
  })

  it('W40-06: derives compact static-node scaffold notes from actual present exports, tests, and Playwright webServer config across plain, annotated, E2E-off, and customized projects', async () => {
    const pwTemplate = readFileSync(
      join(MLCL_ROOT, 'templates', 'static', 'node', 'playwright.config.ts.tpl'),
      'utf8',
    )

    // 1. Plain static-node project (no annotated hooks, no E2E): must NOT claim annotated helpers or webServer.
    const plainDir = makeTempDir('mlcl-w40-06-plain-')
    await createStaticNodeProject(plainDir, 'plain-guide')
    const plainPayload = JSON.stringify({
      ok: true,
      project: 'plain-guide',
      path: plainDir,
      type: 'static',
      framework: 'none',
      packages: ['@molecule/api-static-site', '@molecule/api-content-markdown'],
    })
    for (const cap of [undefined, 2_120] as const) {
      const raw = compactScaffoldResult(plainPayload, REGISTRY_PATH, cap)
      expect(raw.length).toBeLessThanOrEqual(cap ?? SCAFFOLD_STATIC_NODE_TARGET_CHARS)
      expect(raw).not.toContain('\u2014')
      expect(raw).not.toContain('createProjectSiteHooks')
      expect(raw).not.toContain('assertAnnotatedSummaryCacheRoundtrip')
      expect(raw).not.toContain('registerMarginNotesTests')
      expect(raw).not.toContain('@molecule/app-margin-notes-html/testing')
      expect(raw).not.toContain('webServer')
    }

    // 2. Annotated static-node project with E2E OFF: preserves createProjectSiteHooks + assertAnnotatedSummaryCacheRoundtrip
    //    even under tight compaction, and NEVER names absent E2E files or webServer.
    const annotatedNoE2eDir = makeTempDir('mlcl-w40-06-ann-noe2e-')
    await createStaticNodeProject(annotatedNoE2eDir, 'annotated-noe2e')
    writeFileSync(
      join(annotatedNoE2eDir, 'src', 'site-hooks.ts'),
      [
        "import { createAnnotatedSiteHooks } from '@molecule/api-static-site/annotated'",
        'export function defineSiteHooks(h = {}) { return h }',
        'export function composeSiteHooks(...layers: unknown[]) { return layers[0] }',
        'export function createProjectSiteHooks(options = {}) { return createAnnotatedSiteHooks(options) }',
        'export const siteHooks = createProjectSiteHooks()',
      ].join('\n'),
    )
    mkdirSync(join(annotatedNoE2eDir, 'src', '__tests__'), { recursive: true })
    writeFileSync(
      join(annotatedNoE2eDir, 'src', '__tests__', 'build.test.ts'),
      [
        "import { assertAnnotatedSummaryCacheRoundtrip } from '@molecule/api-static-site/testing'",
        "import { createProjectSiteHooks } from '../site-hooks.js'",
        'void assertAnnotatedSummaryCacheRoundtrip; void createProjectSiteHooks;',
      ].join('\n'),
    )
    const annNoE2ePayload = JSON.stringify({
      ok: true,
      project: 'annotated-noe2e',
      path: annotatedNoE2eDir,
      type: 'static',
      framework: 'none',
      packages: [
        '@molecule/api-static-site',
        '@molecule/api-content-markdown',
        '@molecule/api-ai-summarization-llm',
        '@molecule/app-margin-notes-html',
      ],
    })
    for (const cap of [undefined, 2_120] as const) {
      const raw = compactScaffoldResult(annNoE2ePayload, REGISTRY_PATH, cap)
      expect(raw.length).toBeLessThanOrEqual(cap ?? SCAFFOLD_STATIC_NODE_TARGET_CHARS)
      expect(raw).not.toContain('\u2014')
      const parsed = JSON.parse(raw) as { editPoints?: { static?: string; verify?: string } }
      expect(parsed.editPoints?.static).toContain('createProjectSiteHooks')
      expect(parsed.editPoints?.static).toContain('assertAnnotatedSummaryCacheRoundtrip')
      expect(raw).not.toContain('registerMarginNotesTests')
      expect(raw).not.toContain('@molecule/app-margin-notes-html/testing')
      expect(raw).not.toContain('playwright.config.ts')
      expect(raw).not.toContain('webServer')
    }

    // 3. Annotated static-node project with E2E ON (frozen L2 interface: registerMarginNotesTests +
    //    @molecule/app-margin-notes-html/testing composed verifiers + managed Playwright webServer):
    //    ALL facts MUST survive both normal (<= 3,000) and e2e-reserved tight compaction (<= 2,120).
    const annotatedE2eDir = makeTempDir('mlcl-w40-06-ann-e2e-')
    await createStaticNodeProject(annotatedE2eDir, 'annotated-e2e')
    writeFileSync(
      join(annotatedE2eDir, 'src', 'site-hooks.ts'),
      readFileSync(join(annotatedNoE2eDir, 'src', 'site-hooks.ts'), 'utf8'),
    )
    mkdirSync(join(annotatedE2eDir, 'src', '__tests__'), { recursive: true })
    writeFileSync(
      join(annotatedE2eDir, 'src', '__tests__', 'build.test.ts'),
      readFileSync(join(annotatedNoE2eDir, 'src', '__tests__', 'build.test.ts'), 'utf8'),
    )
    writeFileSync(join(annotatedE2eDir, 'playwright.config.ts'), pwTemplate)
    mkdirSync(join(annotatedE2eDir, 'e2e'), { recursive: true })
    writeFileSync(
      join(annotatedE2eDir, 'e2e', 'smoke.spec.ts'),
      [
        "import { expect, test } from '@molecule/app-e2e-fixtures-default'",
        'import {',
        '  verifyMarginNotesDesktopPage,',
        '  verifyMarginNotesPhonePage,',
        '  verifyMarginNotesPlainPage,',
        "} from '@molecule/app-margin-notes-html/testing'",
        'export function registerMarginNotesTests(cases: unknown[]) {',
        '  void expect; void test; void verifyMarginNotesDesktopPage; void verifyMarginNotesPlainPage; void verifyMarginNotesPhonePage; void cases;',
        '}',
      ].join('\n'),
    )
    const annE2ePayload = JSON.stringify({
      ok: true,
      project: 'annotated-e2e',
      path: annotatedE2eDir,
      type: 'static',
      framework: 'none',
      packages: [
        '@molecule/api-static-site',
        '@molecule/api-content-markdown',
        '@molecule/api-ai-summarization-llm',
        '@molecule/app-margin-notes-html',
        '@playwright/test',
      ],
    })
    for (const cap of [undefined, 2_120] as const) {
      const raw = compactScaffoldResult(annE2ePayload, REGISTRY_PATH, cap)
      expect(raw.length).toBeLessThanOrEqual(cap ?? SCAFFOLD_STATIC_NODE_TARGET_CHARS)
      expect(raw).not.toContain('\u2014')
      const parsed = JSON.parse(raw) as { editPoints?: { static?: string; verify?: string } }
      const combined = `${parsed.editPoints?.static ?? ''}\n${parsed.editPoints?.verify ?? ''}`
      expect(combined).toContain('createProjectSiteHooks')
      expect(combined).toContain('assertAnnotatedSummaryCacheRoundtrip')
      expect(combined).toContain('registerMarginNotesTests')
      expect(combined).toContain('@molecule/app-margin-notes-html/testing')
      expect(combined).toContain('webServer')
      expect(combined).toMatch(/manual preview|BASE_URL/i)
    }

    // 4. Custom Playwright config WITHOUT managed webServer: MUST NOT claim managed webServer!
    const noWebServerDir = makeTempDir('mlcl-w40-06-no-ws-')
    await createStaticNodeProject(noWebServerDir, 'custom-pw')
    writeFileSync(
      join(noWebServerDir, 'playwright.config.ts'),
      "import { defineConfig } from '@playwright/test'\nexport default defineConfig({ testDir: './e2e', use: { baseURL: 'http://127.0.0.1:4173' } })\n",
    )
    mkdirSync(join(noWebServerDir, 'e2e'), { recursive: true })
    writeFileSync(join(noWebServerDir, 'e2e', 'smoke.spec.ts'), 'export {}\n')
    const noWsRaw = compactScaffoldResult(
      JSON.stringify({
        ok: true,
        project: 'custom-pw',
        path: noWebServerDir,
        type: 'static',
        framework: 'none',
        packages: ['@molecule/api-static-site', '@playwright/test'],
      }),
      REGISTRY_PATH,
    )
    expect(noWsRaw).not.toContain('manages local webServer')
    expect(noWsRaw).not.toContain('runs a local managed webServer')
    expect(noWsRaw).not.toContain('runs managed webServer')

    // 5. Preexisting customized static project (missing public/site.js and posts/, custom exports):
    //    MUST NOT name missing files or uninstalled helpers.
    const customDir = makeTempDir('mlcl-w40-06-custom-')
    mkdirSync(join(customDir, 'src'), { recursive: true })
    mkdirSync(join(customDir, 'public'), { recursive: true })
    writeFileSync(
      join(customDir, 'src', 'site.ts'),
      'export function resolveSiteConfig() { return {} }\n',
    )
    writeFileSync(
      join(customDir, 'src', 'site-hooks.ts'),
      'export function buildCustomHooks() { return {} }\n',
    )
    writeFileSync(join(customDir, 'public', 'site.css'), 'body {}\n')
    const customRaw = compactScaffoldResult(
      JSON.stringify({
        ok: true,
        project: 'custom-static',
        path: customDir,
        type: 'static',
        framework: 'none',
        packages: ['@molecule/api-static-site'],
      }),
      REGISTRY_PATH,
      2_120,
    )
    expect(customRaw.length).toBeLessThanOrEqual(2_120)
    expect(customRaw).not.toContain('public/site.js')
    expect(customRaw).not.toContain('posts/*.md')
    expect(customRaw).not.toContain('createProjectSiteHooks')
    expect(customRaw).not.toContain('assertAnnotatedSummaryCacheRoundtrip')
    expect(customRaw).not.toContain('registerMarginNotesTests')
    expect(customRaw).toContain('buildCustomHooks')
  })

  it('W40-P5 (M19, M20, M21): parses real annotated testing imports without crossing statements, omits starter inventions on sparse customized static projects, and preserves local helper pointers at 500 chars', async () => {
    // M19: Real generated annotated static-node project with E2E enabled (has preceding
    // `@molecule/app-e2e-fixtures-default` import + multiline `type ...` + 3 verifiers).
    const realAnnDir = makeTempDir('mlcl-w40-p5-m19-')
    await createStaticNodeProject(realAnnDir, 'real-ann-site', [
      '@molecule/api-ai-summarization-llm',
    ])
    await ensureMoleculePeerClosure(realAnnDir)
    await ensureE2EManifest(realAnnDir)
    await ensureStaticNodeE2EFiles(realAnnDir)
    const realAnnPayload = JSON.stringify({
      ok: true,
      project: 'real-ann-site',
      path: realAnnDir,
      type: 'static',
      framework: 'none',
      packages: [
        '@molecule/api-static-site',
        '@molecule/api-content-markdown',
        '@molecule/api-ai-summarization-llm',
        '@molecule/app-margin-notes-html',
        '@playwright/test',
      ],
    })
    for (const cap of [undefined, 2_120, 1_200] as const) {
      const raw = compactScaffoldResult(realAnnPayload, REGISTRY_PATH, cap)
      expect(raw.length, `M19 cap=${String(cap)}`).toBeLessThanOrEqual(
        cap ?? SCAFFOLD_STATIC_NODE_TARGET_CHARS,
      )
      expect(raw, `M19 cap=${String(cap)}`).not.toContain('\u2014')
      const parsed = JSON.parse(raw) as { editPoints?: { static?: string; verify?: string } }
      const staticNote = parsed.editPoints?.static ?? ''
      expect(staticNote, `M19 cap=${String(cap)} no fixtures leak`).not.toContain(
        '@molecule/app-e2e-fixtures-default',
      )
      expect(staticNote, `M19 cap=${String(cap)} no import brace leak`).not.toContain('import {')
      expect(staticNote, `M19 cap=${String(cap)} no type import leak`).not.toContain(
        'MarginNotesDesktopPageOptions',
      )
      expect(staticNote, `M19 cap=${String(cap)} desktop verifier`).toContain(
        'verifyMarginNotesDesktopPage',
      )
      expect(staticNote, `M19 cap=${String(cap)} phone verifier`).toContain(
        'verifyMarginNotesPhonePage',
      )
      expect(staticNote, `M19 cap=${String(cap)} plain verifier`).toContain(
        'verifyMarginNotesPlainPage',
      )
      // All three actual verifier names appear BEFORE auxiliary add_package prose.
      const addPkgIdx = staticNote.indexOf('add_package')
      expect(addPkgIdx, `M19 cap=${String(cap)} add_package present`).toBeGreaterThan(-1)
      expect(staticNote.indexOf('verifyMarginNotesPlainPage')).toBeLessThan(addPkgIdx)
    }

    // M19 alias & lowercase type-only control.
    const aliasDir = makeTempDir('mlcl-w40-p5-m19-alias-')
    await createStaticNodeProject(aliasDir, 'alias-site')
    mkdirSync(join(aliasDir, 'e2e'), { recursive: true })
    writeFileSync(join(aliasDir, 'playwright.config.ts'), 'export default {}\n')
    writeFileSync(
      join(aliasDir, 'e2e', 'smoke.spec.ts'),
      [
        "import { expect, test } from '@molecule/app-e2e-fixtures-default'",
        "import type { MarginNotesDesktopPageOptions } from '@molecule/app-margin-notes-html/testing'",
        'import {',
        '  type lowerTypeAlias,',
        '  verifyMarginNotesDesktopPage as checkDesk,',
        '  verifyMarginNotesPhonePage,',
        '  verifyMarginNotesPlainPage,',
        "} from '@molecule/app-margin-notes-html/testing'",
        'void expect; void test; void checkDesk; void verifyMarginNotesPhonePage; void verifyMarginNotesPlainPage;',
        'export type Unused = MarginNotesDesktopPageOptions | lowerTypeAlias',
      ].join('\n'),
    )
    const aliasRaw = compactScaffoldResult(
      JSON.stringify({
        ok: true,
        project: 'alias-site',
        path: aliasDir,
        type: 'static',
        framework: 'none',
        packages: ['@molecule/api-static-site', '@playwright/test'],
      }),
      REGISTRY_PATH,
      2_120,
    )
    expect(aliasRaw).toContain('verifyMarginNotesDesktopPage as checkDesk')
    expect(aliasRaw).toContain('verifyMarginNotesPhonePage')
    expect(aliasRaw).toContain('verifyMarginNotesPlainPage')
    expect(aliasRaw).not.toContain('lowerTypeAlias')
    expect(aliasRaw).not.toContain('MarginNotesDesktopPageOptions')
    expect(aliasRaw).not.toContain('@molecule/app-e2e-fixtures-default')

    // M20: Customized sparse static project (SiteName + Title only, unrelated tests, no stylesheet).
    const sparseDir = makeTempDir('mlcl-w40-p5-m20-')
    mkdirSync(join(sparseDir, 'src', '__tests__'), { recursive: true })
    mkdirSync(join(sparseDir, 'e2e'), { recursive: true })
    writeFileSync(join(sparseDir, 'src', 'site.ts'), "export const SiteName = 'FieldNotes'\n")
    writeFileSync(join(sparseDir, 'src', 'render.ts'), "export const Title = 'FieldNotes'\n")
    writeFileSync(join(sparseDir, 'vitest.config.ts'), 'export default {}\n')
    writeFileSync(
      join(sparseDir, 'src', '__tests__', 'build.test.ts'),
      "import { expect, it } from 'vitest'\nit('math', () => expect(1 + 1).toBe(2))\n",
    )
    writeFileSync(
      join(sparseDir, 'e2e', 'smoke.spec.ts'),
      "import { expect, test } from '@playwright/test'\ntest('ok', () => expect(true).toBe(true))\n",
    )
    const sparsePayload = JSON.stringify({
      ok: true,
      project: 'sparse-site',
      path: sparseDir,
      type: 'static',
      framework: 'none',
      packages: ['@molecule/api-static-site'],
    })
    for (const cap of [undefined, 2_120, 1_200] as const) {
      const raw = compactScaffoldResult(sparsePayload, REGISTRY_PATH, cap)
      expect(raw.length, `M20 cap=${String(cap)}`).toBeLessThanOrEqual(
        cap ?? SCAFFOLD_STATIC_NODE_TARGET_CHARS,
      )
      expect(raw, `M20 cap=${String(cap)}`).not.toContain('\u2014')
      expect(raw, `M20 cap=${String(cap)} observed SiteName`).toContain('SiteName')
      expect(raw, `M20 cap=${String(cap)} observed Title`).toContain('Title')
      for (const invented of [
        'resolveSiteConfig',
        'renderLayout',
        'Local deployment URL',
        'outside configured basePath',
        'Primary+Posts',
        '390px',
        'headStyles',
        'site.css',
        'webServer',
        'excludes dist/ and e2e/',
      ]) {
        expect(raw, `M20 cap=${String(cap)} must not invent ${invented}`).not.toContain(invented)
      }
    }

    // M21: Smallest supported 500-char response preserves actionable local-file pointers for
    // actual existing hook, build test, smoke spec, and Playwright config files.
    const raw500 = compactScaffoldResult(realAnnPayload, REGISTRY_PATH, 500)
    expect(raw500.length).toBeLessThanOrEqual(500)
    expect(raw500).not.toContain('\u2014')
    expect(raw500).toContain('src/site-hooks.ts')
    expect(raw500).toContain('src/__tests__/build.test.ts')
    expect(raw500).toContain('e2e/smoke.spec.ts')
    expect(raw500).toContain('playwright.config.ts')
    expect(raw500).toContain('createProjectSiteHooks')
    expect(raw500).toContain('assertAnnotatedSummaryCacheRoundtrip')
    expect(raw500).toContain('registerMarginNotesTests')
    expect(raw500).toContain('webServer')

    // M21 negative control: sparse project without site-hooks.ts or playwright.config.ts at 500 chars
    // mentions ONLY files that actually exist!
    const sparse500 = compactScaffoldResult(sparsePayload, REGISTRY_PATH, 500)
    expect(sparse500.length).toBeLessThanOrEqual(500)
    expect(sparse500).not.toContain('\u2014')
    expect(sparse500).not.toContain('src/site-hooks.ts')
    expect(sparse500).not.toContain('playwright.config.ts')
    expect(sparse500).not.toContain('createProjectSiteHooks')
    expect(sparse500).toContain('src/__tests__/build.test.ts')
    expect(sparse500).toContain('e2e/smoke.spec.ts')
  })
})
