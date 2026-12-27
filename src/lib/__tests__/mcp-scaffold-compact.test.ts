import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { compactScaffoldResult, scaffoldProjectCliArgs } from '../../../mcp/src/scaffold-args.js'

describe('scaffoldProjectCliArgs', () => {
  it('defaults framework to react for non-template full-stack and app scaffolds', () => {
    expect(
      scaffoldProjectCliArgs({
        name: '.',
        type: 'full-stack',
        packages: '@molecule/api-database-sqlite',
      }),
    ).toContain('react')
    expect(scaffoldProjectCliArgs({ name: '.', type: 'app' })).toContain('react')
    expect(scaffoldProjectCliArgs({ name: '.', type: 'api' })).not.toContain('--framework')
    expect(scaffoldProjectCliArgs({ name: '.', template: 'blog' })).not.toContain('--framework')
    expect(scaffoldProjectCliArgs({ name: '.', type: 'full-stack', framework: 'vue' })).toContain(
      'vue',
    )
    expect(
      scaffoldProjectCliArgs({ name: '.', project_name: 'fieldnotes', type: 'full-stack' }),
    ).toEqual(
      expect.arrayContaining(['create', '.', '--no-verify', '--project-name', 'fieldnotes']),
    )
    expect(scaffoldProjectCliArgs({ name: '.', template: 'blog' })).not.toContain('--no-verify')
    expect(scaffoldProjectCliArgs({ name: '.', template: 'blog' })).not.toContain('--no-e2e')
    expect(scaffoldProjectCliArgs({ name: '.', type: 'full-stack' })).toContain('--no-e2e')
    expect(scaffoldProjectCliArgs({ name: '.', type: 'full-stack', e2e: true })).not.toContain(
      '--no-e2e',
    )
    expect(
      scaffoldProjectCliArgs({ name: '.', type: 'full-stack', skip_install: true }),
    ).not.toContain('--no-verify')
  })
})

describe('compactScaffoldResult', () => {
  it('replaces large capabilityMap prose and long package arrays with compact summaries and dev ports', () => {
    const bigPayload = JSON.stringify({
      project: 'demo-blog',
      path: '/tmp/demo-blog',
      type: 'full-stack',
      framework: 'react',
      template: 'blog',
      packages: Array.from({ length: 88 }, (_, i) => `@molecule/pkg-${i}`),
      capabilityMap: Array.from({ length: 18 }, (_, i) => ({
        name: `@molecule/cap-${i}`,
        decisionGuide: 'x'.repeat(1800),
      })),
      verified: { ok: true },
    })

    const out = compactScaffoldResult(`Creating project...\n${bigPayload}`)
    expect(out.length).toBeLessThan(4500)

    const parsed = JSON.parse(out) as Record<string, unknown>
    expect(parsed.ports).toEqual({ api: 4000, app: 3000 })
    expect(parsed.packageCount).toBe(88)
    expect(parsed.packages).toBeUndefined()
    expect(parsed.capabilityMap).toBeUndefined()
    expect(parsed.configuredCapabilities).toHaveLength(18)
    expect(parsed.verified).toEqual({ ok: true })
    expect(String(parsed.trust)).toContain('Complete template app')
    expect(parsed.editPoints).toMatchObject({
      verify: expect.stringContaining('check_project'),
    })
  })

  it('keeps short package lists and assigns workspace-appropriate dev ports', () => {
    const apiOut = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          project: 'svc',
          type: 'api',
          packages: ['@molecule/api-database-sqlite'],
        }),
      ),
    ) as Record<string, unknown>
    expect(apiOut.ports).toEqual({ api: 4000 })
    expect(apiOut.packages).toEqual(['@molecule/api-database-sqlite'])

    const appOut = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          project: 'web',
          type: 'app',
          packages: ['@molecule/app-ui-react'],
        }),
      ),
    ) as Record<string, unknown>
    expect(appOut.ports).toEqual({ app: 3000 })
  })

  it('documents exact auth route POST /users (not /users/signup) and query cache invalidation', () => {
    const out = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          project: 'blog',
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
        }),
      ),
    ) as { trust: string; editPoints: { app: string } }
    expect(out.trust).toContain('POST /users, POST /users/log-in')
    expect(out.trust).not.toContain('/users/signup')
    expect(out.editPoints.app).toContain('query.refetch()')
  })

  it('omits auth, Login/UserMenu/AuthGuard, and JWT instructions for no-login scaffolds', () => {
    const out = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          project: 'todo',
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-task'],
        }),
      ),
    ) as {
      trust: string
      editPoints: { migrations: string; api: string; app: string; verify: string }
    }
    expect(out.trust).toContain('no auth/login scaffolded')
    expect(out.trust).not.toContain('Login/Signup')
    expect(out.trust).not.toContain('POST /users')
    expect(out.editPoints.migrations).not.toContain('REFERENCES "users"')
    expect(out.editPoints.api).not.toContain('requireUser')
    expect(out.editPoints.app).not.toContain('UserMenu')
    expect(out.editPoints.app).not.toContain('useAuth')
    expect(out.editPoints.verify).not.toContain('JWT_PRIVATE_KEY')
    expect(out.editPoints.verify).not.toContain('authClient.logout')
    expect(out.editPoints.verify).toContain('<MemoryRouter signInPath={false}><AppRoot>')
  })

  it('extracts mountedRoutes from generated api/src/handlers/*.ts so callers skip reading them', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-routes-'))
    try {
      const handlersDir = join(dir, 'api', 'src', 'handlers')
      mkdirSync(handlersDir, { recursive: true })
      writeFileSync(
        join(handlersDir, 'index.ts'),
        "import postsRouter from './posts.js'\nconst router = Router()\nrouter.use('/posts', postsRouter)\nexport default router\n",
      )
      writeFileSync(
        join(handlersDir, 'articles.ts'),
        "router.post('/articles', h)\nrouter.get('/articles', h)\nrouter.get('/articles/:slug', h)\n",
      )
      writeFileSync(join(handlersDir, 'posts.ts'), "router.get('/', h)\nrouter.get('/search', h)\n")
      const typesDir = join(dir, 'api', 'src', 'types')
      mkdirSync(typesDir, { recursive: true })
      writeFileSync(
        join(typesDir, 'contracts.ts'),
        [
          "export type { Article, CreateArticleInput, TagCount } from '@molecule/api-resource-article'",
          "export type { Comment as BlogComment } from '@molecule/api-resource-comment'",
          'export interface AuthUser { id: string }',
          'export type ArticleStatus = "draft" | "published"',
        ].join('\n') + '\n',
      )
      const out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            project: 'blog',
            path: dir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite'],
          }),
        ),
      ) as {
        mountedRoutes?: Record<string, string[]>
        contractExports?: string[]
        editPoints: { verify: string }
      }
      expect(out.mountedRoutes).toEqual({
        'articles.ts': ['POST /api/articles', 'GET /api/articles', 'GET /api/articles/:slug'],
        'posts.ts': ['GET /api/posts', 'GET /api/posts/search'],
      })
      expect(out.contractExports).toEqual([
        'Article',
        'CreateArticleInput',
        'TagCount',
        'BlogComment',
        'AuthUser',
        'ArticleStatus',
      ])
      expect(out.editPoints.verify).toContain('No Playwright/dev-server curls')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('extracts compact resourceModels from registry responseRecord and documents singular comment resourceType', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-models-'))
    try {
      const regFile = join(dir, 'registry.json')
      writeFileSync(
        regFile,
        JSON.stringify({
          packages: {
            '@molecule/api-resource-article': {
              responseRecord: {
                name: 'Article',
                fields: [
                  { name: 'id', type: 'string' },
                  { name: 'slug', type: 'string' },
                  { name: 'tagList', type: 'string[]' },
                  {
                    name: 'author',
                    type: '{ id: string; username: string | null } | null',
                    optional: true,
                  },
                  { name: 'status', type: "'draft' | 'published'" },
                ],
              },
            },
          },
        }),
      )
      const out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            project: 'blog',
            type: 'full-stack',
            framework: 'react',
            packages: [
              '@molecule/api-database-sqlite',
              '@molecule/api-resource-article',
              '@molecule/api-resource-comment',
            ],
          }),
          regFile,
        ),
      ) as { resourceModels?: Record<string, string>; editPoints: { api: string } }
      expect(out.resourceModels?.Article).toBe(
        "id, slug, tagList:string[], author?:{ id: string;username: string | null } | null, status:'draft' | 'published'",
      )
      expect(out.resourceModels?.Comment).toContain('authorName?:string|null')
      expect(out.resourceModels?.Comment).toContain('author?:{id,username,name,bio,avatar}|null')
      expect(out.resourceModels?.Comment).toContain('body,')
      expect(out.resourceModels?.Comment).not.toContain('content')
      expect(out.editPoints.api).toContain('/api/article/:id/comments')
      expect(out.editPoints.api).not.toContain('/api/resources/article')
      expect(out.editPoints.api).toContain('GET /api/articles/tags -> Array<{tag,count}>')
      expect(out.editPoints.api).toContain('{data:Article[],total,limit,offset}')
      expect(out.editPoints.api).toContain('{data:Comment[],total,limit,offset}')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('documents compile-time locale key requirement, KitEvent onChange, Badge/Alert props, and single-pass setupProviders() jsdom tests', () => {
    const raw = compactScaffoldResult(
      JSON.stringify({
        project: 'blog',
        type: 'full-stack',
        framework: 'react',
        packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
      }),
    )
    expect(raw.length).toBeLessThanOrEqual(5500)
    const out = JSON.parse(raw) as {
      trust: string
      contracts?: { header: string; forms: string; pagination: string }
      editPoints: { app: string; verify: string }
    }
    expect(out.contracts?.header).toContain('<AppHeader')
    expect(out.contracts?.header).toContain('@molecule/app-header-react')
    expect(out.contracts?.header).toContain('userMenu={<UserMenu />}')
    expect(out.contracts?.header).toContain('custom <nav>')
    expect(out.contracts?.header).toContain('themeToggle={null}')
    expect(out.contracts?.forms).toContain('<Form noValidate onFormSubmit={...}>')
    expect(out.contracts?.forms).toContain('@molecule/app-ui-react')
    expect(out.contracts?.pagination).toContain('<Pagination')
    expect(out.contracts?.pagination).toContain('useListRoute()')
    expect(out.contracts?.pagination).toContain('never useState(1)')
    expect(out.trust).toContain('browser-only CSRF')
    expect(out.trust).toContain('Scripts: npm run dev')
    expect(out.trust).toContain('npm start (serves app/dist)')
    expect(out.trust).toContain('Never auto-seed demo rows on boot')
    expect(out.editPoints.app).toContain('app/src/locales/en/ui.ts')
    expect(out.editPoints.app).toContain('ALWAYS use @molecule/app-ui-react + getClassMap()')
    expect(out.editPoints.app).toContain(
      "handle status==='idle'||status==='loading', status==='error'",
    )
    expect(out.editPoints.app).not.toContain('needs no locale edit')
    expect(out.editPoints.app).not.toContain('useLogout')
    expect(out.editPoints.app).toContain('routes: AppRoute[]')
    expect(out.editPoints.app).toContain('MemoryRouter')
    expect(out.editPoints.app).toContain('Alert(status)')
    expect(out.editPoints.app).toContain("Badge(color,variant:'solid'|'outline'|'subtle')")
    expect(out.editPoints.app).toContain(
      'Input(leftElement,rightElement)/Textarea/Select(onValueChange',
    )
    expect(out.editPoints.app).toContain('NEVER pass t(`k.${x}`)')
    expect(out.editPoints.verify).toContain('setupProviders()')
    expect(out.editPoints.verify).toContain('getQueryClient().clear()')
    expect(out.editPoints.verify).toContain('<MemoryRouter><AppRoot>')
    expect(out.editPoints.verify).toContain('no @testing-library/react')
    expect(out.editPoints.verify).toContain('check_project')
  })

  it('documents users schema, requireUser/getPublicProfiles exact return types, rowCount:number|null, startTestApi TestResponse contract, and non-PII display name', () => {
    const out = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          project: 'tools',
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
        }),
      ),
    ) as { trust: string; editPoints: { api: string; migrations: string } }
    expect(out.trust).toContain('users(id,email,username,name,bio,avatar,createdAt,updatedAt)')
    expect(out.editPoints.api).toContain('requireUser(res)->string|null')
    expect(out.editPoints.api).toContain('Promise<Map<string,{id,username,name,bio,avatar}>>')
    expect(out.editPoints.api).toContain('portable $1,$2')
    expect(out.editPoints.api).toContain('SQLite rejects NOW()')
    expect(out.editPoints.api).toContain('rowCount:number|null')
    expect(out.editPoints.api).toContain('startTestApi')
    expect(out.editPoints.api).toContain('TestResponse<T>{status,ok,body,headers,text,setCookies}')
    expect(out.editPoints.api).toContain('signupUser(input,client?)->{response,user,accessToken}')
    expect(out.editPoints.api).toContain('createClient({headers?,cookies?})')
    expect(out.editPoints.api).toContain('restart();cleanup()')
    expect(out.editPoints.api).not.toContain('srv=await create(0)')
    expect(out.editPoints.api).not.toContain('closeDefaultPool()')
    expect(out.editPoints.api).toContain(
      "COALESCE(NULLIF(u.\"name\",''),NULLIF(u.\"username\",''),'Member')",
    )
    expect(out.editPoints.api).not.toContain('u."email"')
    expect(out.editPoints.migrations).toContain('REFERENCES "users"("id") ON DELETE CASCADE')
  })

  it('documents real AppHeader props, @molecule/app-routing-react-router MemoryRouter, real /users/me & /users/logout contracts, manual fallback when testServer.ts is absent, and portable SQL', () => {
    const out = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          project: 'blog',
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
        }),
      ),
    ) as {
      trust: string
      editPoints: { api: string; app: string; migrations: string; verify: string }
    }
    expect(out.trust).toContain('dup/bad->403')
    expect(out.trust).toContain('GET /users/me->{user:{id,username,email,name},props}')
    expect(out.trust).toContain('POST /users/logout->200')
    expect(out.trust).not.toContain('POST /users/logout->204')
    expect(out.editPoints.migrations).toContain('@molecule/api-search-sqlite')
    expect(out.editPoints.api).toContain('startTestApi')
    expect(out.editPoints.api).not.toContain('closeDefaultPool()')
    expect(out.editPoints.api).toContain('LOWER("col") LIKE')
    expect(out.editPoints.api).toContain('router.ts mounts it')
    expect(out.editPoints.api).toContain('no rowid')
    expect(out.editPoints.app).toContain('<AppHeader appName={APP_NAME}')
    expect(out.editPoints.app).toContain('userMenu={<UserMenu />}')
    expect(out.editPoints.app).not.toContain('brand={{name}}')
    expect(out.editPoints.app).toContain(
      "MemoryRouter, useListRoute ('@molecule/app-routing-react-router'",
    )
    expect(out.editPoints.app).toContain(
      'useListRoute({filters:{q:{}}})->{page,pageSize,offset,filters,setFilters,setPage,href,navigate}',
    )
    expect(out.editPoints.app).toContain("getQueryClient().invalidate(['/path'])")
    expect(out.editPoints.app).toContain('NEVER bare useAuth()')
    expect(out.editPoints.app).toContain('Textarea supports rows,maxLength')
    expect(out.editPoints.app).toContain('cm.container({size})')
    expect(out.editPoints.verify).toContain('MemoryRouter ("@molecule/app-routing-react-router")')
    expect(out.editPoints.verify).not.toContain('MemoryRouter ("react-router")')

    // Fallback when api/src/server.ts exists without api/src/test-utils/testServer.ts.
    const noHelperDir = mkdtempSync(join(tmpdir(), 'scaffold-compact-no-testserver-'))
    try {
      mkdirSync(join(noHelperDir, 'api', 'src'), { recursive: true })
      writeFileSync(
        join(noHelperDir, 'api', 'src', 'server.ts'),
        'export async function create() {}\n',
      )
      const fallback = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            project: 'blog',
            path: noHelperDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
        ),
      ) as { editPoints: { api: string } }
      expect(fallback.editPoints.api).toContain('returns http.Server')
      expect(fallback.editPoints.api).toContain('closeDefaultPool()')
      expect(fallback.editPoints.api).not.toContain('startTestApi')
    } finally {
      rmSync(noHelperDir, { recursive: true, force: true })
    }
  })

  it('computes nextMigrationPrefix strictly greater than existing scaffold migrations so new FKs never sort before users', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-mig-'))
    try {
      const migDir = join(dir, 'api', 'migrations')
      mkdirSync(migDir, { recursive: true })
      writeFileSync(join(migDir, '1796235110932_create_users_table.sql'), '')
      writeFileSync(join(migDir, '1796235110934_create_usersSecrets_table.sql'), '')
      const out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            project: 'tools',
            path: dir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
        ),
      ) as {
        existingFiles?: { migrationCount?: number; nextMigrationPrefix?: string }
        editPoints: { migrations: string }
      }
      expect(out.editPoints.migrations).toContain('api/migrations/1796235111934_<name>.sql')
      expect(out.editPoints.migrations).not.toContain('MyTools')
      expect(out.editPoints.migrations).not.toContain('Lending(MUST)')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('documents pool-memoized createIndex and prohibits hardcoded Tailwind palette colors', () => {
    const out = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          project: 'catalog',
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite', '@molecule/api-search-sqlite'],
        }),
      ),
    ) as { editPoints: { api: string; app: string } }
    expect(out.editPoints.api).toContain('memoized per DB pool')
    expect(out.editPoints.api).toContain('exact status codes')
    expect(out.editPoints.app).toContain('bg-white/bg-neutral-*')
    expect(out.editPoints.app).toContain("key={record?.id??'new'}")
    expect(out.editPoints.app).toContain('QueryContent')
    expect(out.editPoints.app).toContain('LoadErrorBanner')
    expect(out.editPoints.app).toContain('ConfirmButton')
    expect(out.editPoints.app).toContain('PageHeader')
  })

  it('extracts generated appResources exports from app/src/resources/*.ts', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-resources-'))
    try {
      const resDir = join(dir, 'app', 'src', 'resources')
      mkdirSync(resDir, { recursive: true })
      writeFileSync(
        join(resDir, 'articles.ts'),
        [
          'export interface Article { id: string }',
          'export function useArticles() { return null }',
          'export function useArticlesPage() { return null }',
          'export async function createArticle() { return null }',
        ].join('\n') + '\n',
      )
      const out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            project: 'blog',
            path: dir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-article'],
          }),
        ),
      ) as { appResources?: Record<string, string[]> }
      expect(out.appResources).toEqual({
        'articles.ts': ['Article', 'useArticles', 'useArticlesPage', 'createArticle'],
      })
      writeFileSync(
        join(resDir, 'comments.ts'),
        'export async function createComment(body: string): Promise<Comment> { return {} as Comment }\n',
      )
      const typedOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            project: 'blog',
            path: dir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-article'],
          }),
        ),
      ) as { appResources?: Record<string, string[]> }
      expect(typedOut.appResources?.['comments.ts']).toEqual([
        'createComment(body: string): Promise<Comment>',
      ])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('preserves installedFeatures and unbondedCores for custom scaffolds with >12 packages', () => {
    const out = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          project: 'mail-app',
          path: '/tmp/mail-app',
          type: 'full-stack',
          framework: 'react',
          template: null,
          packages: [
            '@molecule/app-auth',
            '@molecule/app-bond',
            '@molecule/api-bond',
            '@molecule/app-locales-common',
            '@molecule/app-locales-ui',
            '@molecule/app-relative-time-react',
            '@molecule/app-keyboard-shortcuts',
            '@molecule/app-virtual-scroll',
            '@molecule/app-empty-state-react',
            '@molecule/api-emails-inbound-mailgun',
            '@molecule/api-cron-node-cron',
            '@molecule/api-two-factor-otplib',
            '@molecule/api-uploads-s3',
          ],
          unbondedCores: [
            {
              core: '@molecule/app-keyboard-shortcuts',
              providers: ['@molecule/app-keyboard-shortcuts-hotkeys'],
            },
          ],
          capabilityMap: [{ name: '@molecule/app-auth', decisionGuide: 'x'.repeat(500) }],
        }),
      ),
    ) as {
      packages?: string[]
      installedFeatures?: string[]
      configuredCapabilities?: string[]
      unbondedCores?: Array<{ core: string; providers: string[] }>
    }

    expect(out.packages).toBeUndefined()
    expect(out.configuredCapabilities).toEqual(['@molecule/app-auth'])
    expect(out.installedFeatures).toContain('@molecule/app-relative-time-react')
    expect(out.installedFeatures).toContain('@molecule/api-emails-inbound-mailgun')
    expect(out.installedFeatures).not.toContain('@molecule/app-auth')
    expect(out.installedFeatures).not.toContain('@molecule/app-locales-common')
    expect(out.installedFeatures).not.toContain('@molecule/app-bond')
    expect(out.unbondedCores).toEqual([
      {
        core: '@molecule/app-keyboard-shortcuts',
        providers: ['@molecule/app-keyboard-shortcuts-hotkeys'],
      },
    ])
  })

  it('emits static-site orientation without full-stack API/SQLite instructions for type="static"', () => {
    const out = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          project: 'my-blog',
          type: 'static',
          framework: 'react',
          template: 'static-site',
          packages: ['@molecule/app-ui-tailwind'],
        }),
      ),
    ) as { trust: string; editPoints: { static: string; verify: string } }

    expect(out.trust).toContain('static-site')
    expect(out.trust).not.toContain('migrations')
    expect(out.editPoints.static).toContain('createSiteBuilder')
    expect(out.editPoints.static).toContain('devDependencies')
    expect(out.editPoints.static).toContain('read_package_doc')
    expect(out.editPoints.verify).not.toContain('SQLITE_PATH')
    expect(out.editPoints.verify).not.toContain('getQueryClient')
    expect(out.editPoints.verify).not.toContain('npm start')
  })

  it('emits lean Node static orientation and port 4173 for type="static", framework="none"', () => {
    const out = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          project: 'my-notes',
          type: 'static',
          framework: 'none',
          template: null,
          packages: ['@molecule/api-content-markdown', '@molecule/app-markdown-marked'],
        }),
      ),
    ) as {
      ports: { app: number }
      trust: string
      editPoints: { static: string; verify: string }
    }

    expect(out.ports).toEqual({ app: 4173 })
    expect(out.trust).toContain('Node + TypeScript static-site generator')
    expect(out.editPoints.static).toContain('src/site-hooks.ts')
    expect(out.editPoints.static).toContain('enrichPosts')
    expect(out.editPoints.static).toContain('extraFiles')
    expect(out.editPoints.static).toContain('posts/*.md')
    expect(out.editPoints.static).toContain("slugFrom: 'frontMatter'|'filename'")
    expect(out.editPoints.static).toContain('includeDrafts: false')
    expect(out.editPoints.static).toContain('@molecule/app-margin-notes-html')
    expect(out.editPoints.static).not.toContain('prerender.mjs')
  })

  it('reports verification state truthfully from CLI step maps, uses named renderApp import, and omits SQLite rules for Postgres scaffolds', () => {
    const unverified = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          project: 'blog',
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
        }),
      ),
    ) as { trust: string; editPoints: { verify: string } }
    expect(unverified.trust).toContain('Installed scaffold')
    expect(unverified.trust).not.toContain('Verified scaffold')
    expect(unverified.editPoints.verify).toContain(
      'import { renderApp } from "../test-utils/renderApp.js"',
    )
    expect(unverified.editPoints.verify).toContain('fix: true')

    const stepMapVerified = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          project: 'blog',
          type: 'full-stack',
          framework: 'react',
          verified: { typecheck: 'passed', lint: 'passed', build: 'passed', unit: 'skipped' },
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
        }),
      ),
    ) as { trust: string }
    expect(stepMapVerified.trust).toContain('Verified scaffold')

    const failedStep = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          project: 'blog',
          type: 'full-stack',
          framework: 'react',
          verified: { typecheck: 'failed', lint: 'passed', build: 'passed' },
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
        }),
      ),
    ) as { trust: string }
    expect(failedStep.trust).toContain('Installed scaffold')
    expect(failedStep.trust).not.toContain('Verified scaffold')

    const pg = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          project: 'saas',
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-postgresql', '@molecule/api-resource-user'],
        }),
      ),
    ) as { trust: string; editPoints: { api: string; verify: string } }
    expect(pg.trust).toContain('DATABASE_URL')
    expect(pg.editPoints.verify).toContain('503 retries x2')
    expect(pg.editPoints.api).toContain('provisionUser(resource,input)')

    const e2eDir = mkdtempSync(join(tmpdir(), 'scaffold-compact-e2e-'))
    try {
      mkdirSync(join(e2eDir, 'app'), { recursive: true })
      writeFileSync(join(e2eDir, 'app', 'playwright.config.ts'), 'export default {}\n')
      const withE2E = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            project: 'blog',
            path: e2eDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
        ),
      ) as { editPoints: { verify: string } }
      expect(withE2E.editPoints.verify).toContain('Playwright E2E is configured')
      expect(withE2E.editPoints.verify).not.toContain('No Playwright/dev-server curls')

      writeFileSync(
        join(e2eDir, 'app', 'package.json'),
        JSON.stringify({ name: 'blog-app', dependencies: { react: '19.0.0' } }),
      )
      const withoutPlaywrightDep = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            project: 'blog',
            path: e2eDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
        ),
      ) as { editPoints: { verify: string } }
      expect(withoutPlaywrightDep.editPoints.verify).not.toContain('Playwright E2E is configured')
      expect(withoutPlaywrightDep.editPoints.verify).toContain('No Playwright/dev-server curls')
    } finally {
      rmSync(e2eDir, { recursive: true, force: true })
    }

    const pgTplDir = mkdtempSync(join(tmpdir(), 'scaffold-compact-pg-tpl-'))
    try {
      mkdirSync(join(pgTplDir, 'api'), { recursive: true })
      writeFileSync(
        join(pgTplDir, 'api', 'package.json'),
        JSON.stringify({
          name: 'blog-api',
          dependencies: { '@molecule/api-database-postgresql': '1.4.7' },
        }),
      )
      const unverifiedTpl = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            project: 'blog',
            path: pgTplDir,
            template: 'blog',
            type: 'full-stack',
            framework: 'react',
            packages: [],
          }),
        ),
      ) as { trust: string; editPoints: { verify: string } }
      expect(unverifiedTpl.trust).not.toContain('typecheck+lint+build passed')
      expect(unverifiedTpl.editPoints.verify).toContain('DATABASE_URL')
      expect(unverifiedTpl.editPoints.verify).not.toContain('SQLITE_PATH')

      const verifiedTpl = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            project: 'blog',
            path: pgTplDir,
            template: 'blog',
            type: 'full-stack',
            framework: 'react',
            verified: { typecheck: 'passed', lint: 'passed', build: 'passed' },
            packages: [],
          }),
        ),
      ) as { trust: string }
      expect(verifiedTpl.trust).toContain('typecheck+lint+build passed')
    } finally {
      rmSync(pgTplDir, { recursive: true, force: true })
    }
    expect(pg.trust).not.toContain('SQLITE_PATH')
    expect(pg.editPoints.api).not.toContain('SQLite rejects NOW()')
    expect(pg.editPoints.api).not.toContain('@molecule/api-database-sqlite')
    expect(pg.editPoints.verify).toContain('DATABASE_URL')
    expect(pg.editPoints.verify).not.toContain('SQLITE_PATH')
  })

  it('emits editMap for existing scaffold files, valid IconName hints, and static Node E2E truth', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-editmap-'))
    try {
      mkdirSync(join(dir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'components'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'locales'), { recursive: true })
      writeFileSync(join(dir, 'api', 'src', 'handlers', 'index.ts'), 'export default {}\n')
      writeFileSync(join(dir, 'app', 'src', 'App.tsx'), 'export const App = () => null\n')
      writeFileSync(join(dir, 'app', 'src', 'branding.ts'), 'export const APP_NAME = "Blog"\n')
      writeFileSync(join(dir, 'app', 'src', 'locales', 'brand.ts'), 'export default {}\n')
      writeFileSync(join(dir, 'app', 'src', 'theme.css'), ':root {}\n')
      writeFileSync(join(dir, 'app', 'src', 'index.css'), ':root {}\n')
      const out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            project: 'blog',
            path: dir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
        ),
      ) as {
        trust: string
        editMap?: { api?: string[]; app?: string[] }
        editPoints: { app: string }
      }
      expect(out.editMap?.api).toContain('api/src/handlers/index.ts')
      expect(out.editMap?.app).toContain('app/src/App.tsx')
      expect(out.editMap?.app).toContain('app/src/branding.ts')
      expect(out.editMap?.app).toContain('app/src/locales/brand.ts')
      expect(out.editMap?.app).toContain('app/src/theme.css')
      expect(out.editMap?.app).toContain('app/src/index.css')
      expect(out.trust).toContain('flat {email,password,username?,name?}')
      expect(out.editPoints.app).toContain("cm.flex({direction:'row'|'col'")
      expect(out.editPoints.app).toContain('theme.css:--color-{background,')
      expect(out.editPoints.app).toContain("NOT 'edit'")
      expect(out.editPoints.app).toContain('LoadErrorBanner(message,onRetry={query.refetch})')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }

    const staticDir = mkdtempSync(join(tmpdir(), 'scaffold-compact-static-e2e-'))
    try {
      mkdirSync(join(staticDir, 'src'), { recursive: true })
      writeFileSync(
        join(staticDir, 'src', 'site.ts'),
        'export function resolveSiteConfig() { return {} }\nexport function loadEnvFile() {}\n',
      )
      writeFileSync(
        join(staticDir, 'src', 'content.ts'),
        'export interface Post {\n  slug: string\n  blocks: unknown[]\n}\nexport async function loadPosts() { return [] }\n',
      )
      writeFileSync(join(staticDir, 'vitest.config.ts'), 'export default {}\n')
      writeFileSync(join(staticDir, 'playwright.config.ts'), 'export default {}\n')
      writeFileSync(
        join(staticDir, 'package.json'),
        JSON.stringify({ name: 'site', devDependencies: { '@playwright/test': '1.50.0' } }),
      )
      const staticOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            project: 'site',
            path: staticDir,
            type: 'static',
            framework: 'none',
            packages: ['@molecule/api-content-markdown'],
          }),
        ),
      ) as {
        trust: string
        editMap?: { static?: string[] }
        editPoints: { static: string; verify: string }
      }
      expect(staticOut.editMap?.static).toContain('src/site.ts')
      expect(staticOut.editMap?.static).toContain('vitest.config.ts')
      expect(staticOut.editMap?.static).toContain('playwright.config.ts')
      expect(staticOut.trust).toContain('typecheck,lint,build,unit,e2e')
      expect(staticOut.editPoints.static).toContain('resolveSiteConfig')
      expect(staticOut.editPoints.static).toContain('loadEnvFile')
      expect(staticOut.editPoints.static).toContain('Post fields: slug, blocks')
      expect(staticOut.editPoints.static).not.toContain('loadDotEnv')
      expect(staticOut.editPoints.static).not.toContain('parseMarkdownFile')
      expect(staticOut.editPoints.static).toContain('vitest.config.ts (excludes dist/ and e2e/)')
      expect(staticOut.editPoints.verify).toContain('Playwright is already configured')
      expect(staticOut.editPoints.verify).toContain('typecheck,lint,build,unit,e2e')
    } finally {
      rmSync(staticDir, { recursive: true, force: true })
    }
  })

  it('static/node fallback contracts match real exported symbols in templates/static/node/src/*.ts.tpl', () => {
    const out = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          project: 'site',
          type: 'static',
          framework: 'none',
          packages: ['@molecule/api-content-markdown'],
        }),
      ),
    ) as { editPoints: { static: string } }
    const text = out.editPoints.static
    for (const realExport of [
      'loadEnvFile',
      'resolveSiteConfig',
      'resolveMountedDir',
      'initContentBonds',
      'loadPosts',
      'collectTags',
      'paginate',
      'renderLayout',
      'renderHomePage',
      'renderPostPage',
      'renderTagsPage',
      'renderTagPage',
      'renderAboutPage',
      'renderNotFoundPage',
      'siteHooks',
      'buildSite',
    ]) {
      expect(text).toContain(realExport)
    }
    for (const staleName of [
      'siteConfig',
      'loadDotEnv',
      'loadPost,',
      'parseMarkdownFile',
      'renderTagsIndex',
    ]) {
      expect(text).not.toContain(staleName)
    }
  })

  it('attributes getQueryClient to @molecule/app-query (not @molecule/app-query-react) and keeps populated full-stack & static-node payloads compact', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-budget-'))
    try {
      mkdirSync(join(dir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(dir, 'api', 'src', 'types'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'resources'), { recursive: true })
      writeFileSync(
        join(dir, 'api', 'src', 'handlers', 'articles.ts'),
        "router.get('/articles', h)\nrouter.post('/articles', h)\n",
      )
      writeFileSync(
        join(dir, 'api', 'src', 'types', 'contracts.ts'),
        'export interface Article { id: string; slug: string }\n',
      )
      writeFileSync(
        join(dir, 'app', 'src', 'resources', 'articles.ts'),
        'export function useArticles() { return null }\n',
      )
      const fullStackRaw = compactScaffoldResult(
        JSON.stringify({
          project: 'fieldnotes',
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
            '@molecule/app-tag-input-react',
            '@molecule/app-ui-react',
            '@molecule/app-ui-tailwind',
            '@molecule/app-query-react',
            '@molecule/app-query-memory',
            '@molecule/app-routing-react-router',
            '@molecule/app-header-react',
            '@molecule/app-shell-layout-react',
            '@molecule/app-http-fetch',
            '@molecule/app-i18n-i18next',
            '@molecule/app-theme-css-variables',
            '@molecule/app-storage-localstorage',
            '@molecule/api-http-express',
            '@molecule/api-jwt-jsonwebtoken',
            '@molecule/api-password-bcrypt',
            '@molecule/api-secrets-env',
          ],
          capabilityMap: [{ name: '@molecule/app-auth' }],
        }),
      )
      expect(fullStackRaw).toContain("getQueryClient().invalidate(['/path']) '@molecule/app-query'")
      expect(fullStackRaw).toContain("getQueryClient().clear() ('@molecule/app-query')")
      expect(fullStackRaw).not.toContain('Query(@molecule/app-query-react): useQuery(')
      expect(fullStackRaw.length).toBeLessThanOrEqual(6500)

      const staticRaw = compactScaffoldResult(
        JSON.stringify({
          project: 'notes',
          type: 'static',
          framework: 'none',
          template: null,
          packages: ['@molecule/api-content-markdown', '@molecule/app-markdown-marked'],
        }),
      )
      expect(staticRaw).toContain('headStyles')
      expect(staticRaw).toContain('defineSiteHooks')
      expect(staticRaw.length).toBeLessThanOrEqual(2500)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
