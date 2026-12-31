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
    expect(raw.length).toBeLessThanOrEqual(6_800)
    expect(raw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_MAX_CHARS)
    expect(raw).not.toContain('\u2014')

    const parsed = JSON.parse(raw) as {
      alreadyWired?: Record<string, string>
      editMap?: { api?: string[]; app?: string[] }
      appResources?: Record<string, string[]>
      resourceModels?: Record<string, string>
      contracts?: { ui?: string; shell?: string; header?: string }
      editPoints?: { api?: string }
    }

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

    // Styling / theme / branding / Header / AppLayout edit contracts are preserved!
    expect(parsed.editMap?.app).toContain('app/src/theme.css')
    expect(parsed.editMap?.app).toContain('app/src/index.css')
    expect(parsed.editMap?.app).toContain('app/src/branding.ts')
    expect(parsed.editMap?.app).toContain('app/src/components/Header.tsx')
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
    expect(parsed.editMap?.app).toContain('app/src/theme.css')
    expect(parsed.editMap?.app).toContain('app/src/index.css')
    expect(parsed.editMap?.app).toContain('app/src/branding.ts')
    expect(parsed.editMap?.app).toContain('app/src/components/Header.tsx')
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

  it('C3: advertises e2e: true for browser-tested static sites in all three surfaces, preserves e2e: false opt-out, and attaches unified browserReadiness within budget', async (ctx) => {
    const initSection = readFileSync(
      join(MLCL_ROOT, 'templates', 'shared', 'agent-init-section.md.tpl'),
      'utf8',
    )
    const conventions = readFileSync(join(MCP_DIR, 'assets', 'conventions.md'), 'utf8')
    expect(conventions).toBe(initSection)
    for (const [label, text] of [
      ['agent-init-section.md.tpl', initSection],
      ['conventions.md', conventions],
    ] as const) {
      expect(text, label).toContain('e2e: true')
      expect(text, label).toContain('browser-tested static sites')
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
        inputSchema?: { properties?: { e2e?: { description?: string } } }
      }
      const e2eDesc = scaffoldTool?.inputSchema?.properties?.e2e?.description ?? ''
      expect(e2eDesc).toContain('static sites')
      expect(e2eDesc).not.toContain('\u2014')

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
      expect(rawWithE2E.length).toBeLessThanOrEqual(2_500)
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
    expect(boundaries.some((b) => /^App\.tsx:L\d+-\d+\s+routes\b/.test(b))).toBe(true)
    expect(boundaries.some((b) => /^Header\.tsx:L\d+-\d+\s+Header\b/.test(b))).toBe(true)
    expect(boundaries.some((b) => /^Home\.tsx:L\d+-\d+\s+Home\b/.test(b))).toBe(true)
    expect(boundaries.some((b) => /^theme\.css:L\d+(?:-\d+|\+)\s+vars\b/.test(b))).toBe(true)
    expect(boundaries.some((b) => /^index\.css:L\d+-\d+\s+@utility\b/.test(b))).toBe(true)
    expect(
      boundaries.some((b) => /^api\/src\/handlers\/index\.ts:L\d+-\d+\s+default\b/.test(b)),
    ).toBe(true)
    expect(boundaries.some((b) => /^api\/src\/types\/contracts\.ts:L\d+-\d+\s+/.test(b))).toBe(true)

    // Verify App.tsx line range actually matches `export const routes` on disk!
    const appLines = readFileSync(join(dir, 'app', 'src', 'App.tsx'), 'utf8').split('\n')
    const expectedRoutesStart = appLines.findIndex((l) => /^export const routes\b/.test(l)) + 1
    expect(boundaries.find((b) => b.startsWith('App.tsx:'))).toContain(
      `App.tsx:L${expectedRoutesStart}-`,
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

    const compacted = compactScaffoldResult(b37Payload, REGISTRY_PATH, 6_320)
    expect(compacted.length).toBeLessThanOrEqual(6_320)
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
    expect(nonRootMissingLibs.summary).toContain('mlcl doctor --fix')
    expect(nonRootMissingLibs.summary).toContain('refusing automatic sudo')
    expect(nonRootMissingLibs.summary).not.toContain('\u2014')
    expect(nonRootMissingLibs.summary.length).toBeLessThanOrEqual(320)

    const merged = attachBrowserReadinessWithinBudget(
      JSON.parse(compacted) as Record<string, unknown>,
      nonRootMissingLibs,
      dir,
      SCAFFOLD_COMPACT_TARGET_CHARS,
      true,
    )
    expect(merged).not.toBeNull()
    expect(merged!.length).toBeLessThanOrEqual(6_800)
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
    expect(parsed.browserReadiness?.nextAction).toBeUndefined()

    // Verify editBoundaries line numbers point to real lines on disk.
    const appBoundary = (parsed.editBoundaries ?? []).find((b) => b.startsWith('App.tsx:L'))
    expect(appBoundary).toBeDefined()
    const appMatch = /^App\.tsx:L(\d+)-(\d+)/.exec(appBoundary!)
    expect(appMatch).not.toBeNull()
    const appLines = readFileSync(join(dir, 'app', 'src', 'App.tsx'), 'utf8').split('\n')
    expect(appLines[Number(appMatch![1]) - 1]).toMatch(/^export const routes\b/)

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
    expect(missingBinary.summary).toContain('blocks 15-60s')
    expect(missingBinary.summary).not.toContain('\u2014')

    // Verify live MCP `check_project` description explains blocking duration and avoids em-dashes.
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
        expect(checkTool?.description).toMatch(/15-90s/)
        expect(checkTool?.description).toMatch(/wait synchronously|no 1s polls/i)
        for (const tool of tools) {
          expect(tool.description ?? '', tool.name).not.toContain('\u2014')
        }
      } finally {
        await client.close()
      }
    }
  })
})
