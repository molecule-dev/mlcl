import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { METHODS as nodeHttpMethods } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { SERVER_INSTRUCTIONS_MAX_CHARS, serverInstructions } from '../../../mcp/src/instructions.js'
import {
  compactScaffoldResult,
  findSupersededPackageOverlaps,
  formatAddPackageFileChanges,
  SCAFFOLD_COMPACT_MAX_CHARS,
  SCAFFOLD_COMPACT_TARGET_CHARS,
  SCAFFOLD_STATIC_NODE_TARGET_CHARS,
  scaffoldProjectCliArgs,
  snapshotProjectFiles,
} from '../../../mcp/src/scaffold-args.js'
import type { Registry } from '../schema.js'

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
    expect(out.editPoints.verify).toContain('renderRoute(initialPath)')
    expect(out.editPoints.verify).toContain('MemoryRouter signInPath={false}')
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

  it('extracts compact resourceModels and general resource contracts from registry metadata without hardcoded resource paths', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-models-'))
    try {
      const regFile = join(dir, 'registry.json')
      writeFileSync(
        regFile,
        JSON.stringify({
          packages: {
            '@molecule/api-resource-article': {
              type: 'resource',
              category: 'articles',
              routes: [
                { method: 'get', path: '/articles', handler: 'list' },
                { method: 'get', path: '/articles/tags', handler: 'tags' },
                { method: 'put', path: '/articles/:slug', handler: 'update' },
              ],
              expressRouter:
                "const opts = { preserveSlug: input.data.preserveSlug ?? 'published' }\n",
              declarations: {
                PaginatedArticles:
                  'export interface PaginatedArticles { data: Article[]; total: number; limit: number; offset: number }',
              },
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
            '@molecule/api-resource-comment': {
              type: 'resource',
              category: 'comments',
              routes: [
                { method: 'get', path: '/:resourceType/:resourceId/comments', handler: 'list' },
                { method: 'post', path: '/:resourceType/:resourceId/comments', handler: 'create' },
              ],
              declarations: {
                PaginatedResult:
                  'export interface PaginatedResult<T> { data: T[]; total: number; limit: number; offset: number }',
              },
              responseRecord: {
                name: 'Comment',
                fields: [
                  { name: 'id', type: 'string' },
                  { name: 'resourceType', type: 'string' },
                  { name: 'resourceId', type: 'string' },
                  { name: 'userId', type: 'string | null' },
                  { name: 'authorName', type: 'string | null', optional: true },
                  { name: 'body', type: 'string' },
                ],
              },
            },
            '@molecule/api-resource-bookmark': {
              type: 'resource',
              category: 'bookmarks',
              routes: [
                { method: 'get', path: '/bookmarks', handler: 'list' },
                { method: 'delete', path: '/bookmarks/:resourceType/:resourceId', handler: 'del' },
              ],
              responseRecord: {
                name: 'Bookmark',
                fields: [
                  { name: 'id', type: 'string' },
                  { name: 'resourceType', type: 'string' },
                  { name: 'resourceId', type: 'string' },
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
              '@molecule/api-resource-bookmark',
            ],
          }),
          regFile,
        ),
      ) as { resourceModels?: Record<string, string>; editPoints: { api: string } }
      expect(out.resourceModels?.Article).toBe(
        "id, slug, tagList:string[], author?:{ id: string;username: string | null } | null, status:'draft' | 'published'",
      )
      expect(out.resourceModels?.Comment).toContain('authorName?:string | null')
      expect(out.resourceModels?.Comment).toContain('body')
      expect(out.resourceModels?.Bookmark).toBe('id, resourceType, resourceId')
      // General polymorphic hints: never hardcode article-specific comment paths or stale preserveSlug:true.
      expect(out.editPoints.api).not.toContain('/api/article/:id/comments')
      expect(out.editPoints.api).not.toContain('preserveSlug:true')
      expect(out.editPoints.api).toContain("preserveSlug:'published'")
      expect(out.editPoints.api).toContain('/:resourceType/:resourceId/comments')
      expect(out.editPoints.api).toContain('/bookmarks/:resourceType/:resourceId')
      expect(out.editPoints.api).toContain('{data:Article[],total,limit,offset}')
      expect(out.editPoints.api).toContain('{data:Comment[],total,limit,offset}')
      // Bookmark has NO verified paginated envelope metadata: must NOT fabricate `{total,limit,offset}`!
      expect(out.editPoints.api).not.toContain('{data:Bookmark[],total,limit,offset}')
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
    expect(raw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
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
    expect(out.editPoints.verify).toContain('renderRoute(initialPath,{session?})')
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
    expect(out.editPoints.api).toContain('signupUser(input,client?)->{response,user?,accessToken?}')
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
    expect(out.trust).toContain('build-time @molecule/api-* packages')
    expect(out.trust).toContain('framework-free @molecule/app-* HTML UI packages')
    expect(out.trust).toContain(
      'search_packages({ query: "<interaction>", stack: "app", framework: "none" })',
    )
    expect(out.trust).not.toContain('search independently across applicable layers')
    expect(out.trust).not.toContain('margin-notes')
    expect(out.trust).not.toContain('\u2014')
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
    expect(out.trust).toContain('@molecule/api-static-site')
    expect(out.trust).toContain('src/{site,content,render,site-hooks}.ts')
    expect(out.trust).toContain('build-time @molecule/api-* packages')
    expect(out.trust).toContain('framework-free @molecule/app-* HTML UI packages')
    expect(out.trust).toContain(
      'search_packages({ query: "<interaction>", stack: "app", framework: "none" })',
    )
    expect(out.trust).not.toContain('search independently across applicable layers')
    expect(out.trust).not.toContain('margin-notes')
    expect(out.trust).not.toContain('\u2014')
    expect(out.editPoints.static).toContain('src/site-hooks.ts')
    expect(out.editPoints.static).toContain('enrichPosts')
    expect(out.editPoints.static).toContain('extraFiles')
    expect(out.editPoints.static).toContain('posts/*.md')
    expect(out.editPoints.static).toContain("slugFrom: 'frontMatter'|'filename'")
    expect(out.editPoints.static).toContain('includeDrafts: false')
    expect(out.editPoints.static).toContain('loaded BEFORE site.css')
    expect(out.editPoints.static).toContain(
      'Batch search_packages({ queries }) and add_package({ names }).',
    )
    expect(out.editPoints.static).not.toContain('@molecule/app-margin-notes-html')
    expect(out.editPoints.static).not.toContain('marginNotesStyleTag')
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
      'import { renderRoute, renderApp } from "../test-utils/renderApp.js"',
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
      expect(withE2E.editPoints.verify).not.toContain('ad-hoc headless browsers')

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
      expect(withoutPlaywrightDep.editPoints.verify).toContain('no ad-hoc headless browsers')
      expect(withoutPlaywrightDep.editPoints.verify).toContain('@sparticuz/chromium')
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
      writeFileSync(
        join(staticDir, 'vitest.config.ts'),
        "export default { test: { exclude: ['dist/**', 'e2e/**'] } }\n",
      )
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

  it('extracts named value re-exports from real static/node scaffolded src/*.ts files within budget', async () => {
    const { createStaticNodeProject } = await import('../scaffold.js')
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-real-static-'))
    try {
      await createStaticNodeProject(dir, 'real-static-site')
      const raw = compactScaffoldResult(
        JSON.stringify({
          project: 'real-static-site',
          path: dir,
          type: 'static',
          framework: 'none',
          packages: ['@molecule/api-static-site', '@molecule/api-content-markdown'],
        }),
      )
      expect(raw.length).toBeLessThanOrEqual(SCAFFOLD_STATIC_NODE_TARGET_CHARS)
      const parsed = JSON.parse(raw) as { editPoints: { static: string } }
      for (const sym of [
        'loadEnvFile',
        'normalizeBasePath',
        'normalizeSiteUrl',
        'resolveMountedDir',
        'resolveSiteConfig',
        'withBase',
        'absoluteUrl',
        'collectTags',
        'paginate',
        'initContentBonds',
        'loadPosts',
        'defineSiteHooks',
        'siteHooks',
        'buildSite',
        'mergeBuildSiteHooks',
        'verifyStagedOutput',
        'renderLayout',
        'renderHomePage',
        'renderPostPage',
        'renderTagsPage',
        'renderTagPage',
        'renderAboutPage',
        'renderNotFoundPage',
      ]) {
        expect(parsed.editPoints.static, sym).toContain(sym)
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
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
      expect(fullStackRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)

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
      expect(staticRaw.length).toBeLessThanOrEqual(SCAFFOLD_STATIC_NODE_TARGET_CHARS)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('keeps a multi-resource React + SQLite + articles + comments scaffold payload under 7,800 chars with concrete appResources types', async () => {
    const { readFileSync } = await import('node:fs')
    const { buildSharedResourceRuntime, planAppResourceModule } =
      await import('../app-resource-modules.js')
    const { formatGeneratedSource } = await import('../format.js')
    const regFile = join(import.meta.dirname, '..', '..', '..', 'registry.json')
    const reg = JSON.parse(readFileSync(regFile, 'utf8')) as Registry
    const factory = reg.packages['@molecule/app-query-react']!.decisionGuide!.resourceModules!
    const sharedContracts = {
      importPath: '../types/api.js',
      exportedTypes: new Set([
        'Article',
        'CreateArticleInput',
        'UpdateArticleInput',
        'Comment',
        'CreateCommentInput',
        'UpdateCommentInput',
        'PaginatedResponse',
      ]),
    }
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-multi-resource-'))
    try {
      // Simulate post-sync registry where article/comment `expressRouter` are thin factory stubs
      // (zero dependence on the legacy inline router!) with NO installed node_modules in `dir`.
      const syncedReg = structuredClone(reg) as {
        packages: Record<string, { expressRouter?: string }>
      }
      syncedReg.packages['@molecule/api-resource-article']!.expressRouter =
        "import { createArticleRouter } from '@molecule/api-resource-article/express'\nexport default createArticleRouter({ enableFavoritesFilter: true })\n"
      syncedReg.packages['@molecule/api-resource-comment']!.expressRouter =
        "import { createCommentRouter } from '@molecule/api-resource-comment/express'\nexport default createCommentRouter({ allowGuestComments: false })\n"
      const syncedRegFile = join(dir, 'synced-registry.json')
      writeFileSync(syncedRegFile, JSON.stringify(syncedReg))
      mkdirSync(join(dir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(dir, 'api', 'src', 'types'), { recursive: true })
      mkdirSync(join(dir, 'api', 'src', 'test-utils'), { recursive: true })
      mkdirSync(join(dir, 'api', 'migrations'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'resources'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'pages'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'components'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'locales', 'en'), { recursive: true })
      writeFileSync(join(dir, 'api', 'src', 'server.ts'), 'export async function create() {}\n')
      writeFileSync(join(dir, 'api', 'src', 'test-utils', 'testServer.ts'), '')
      writeFileSync(join(dir, 'api', 'src', 'handlers', 'index.ts'), '')
      writeFileSync(join(dir, 'api', 'migrations', '1796235110932_users.sql'), '')
      writeFileSync(
        join(dir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "import { createArticleRouter } from '@molecule/api-resource-article'",
          'const router = createArticleRouter({',
          '  enableFeed: false,',
          '  enableFavorites: false,',
          '})',
          'export default router',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(dir, 'api', 'src', 'handlers', 'comments.ts'),
        [
          "import { createCommentRouter } from '@molecule/api-resource-comment'",
          'export default createCommentRouter({',
          '  allowGuestComments: false,',
          '})',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(dir, 'api', 'src', 'handlers', 'auth.ts'),
        "router.post('/users', h)\nrouter.post('/users/log-in', h)\nrouter.get('/users/me', h)\nrouter.post('/users/logout', h)\n",
      )
      writeFileSync(
        join(dir, 'api', 'src', 'types', 'contracts.ts'),
        [
          "export type { Article, ArticleAuthor, ArticleStatus, CreateArticleInput, ListArticlesOptions, PaginatedArticles, TagCount, UpdateArticleInput } from '@molecule/api-resource-article'",
          "export type { Comment, CommentAuthor, CreateCommentInput, PaginatedResult, PaginationOptions, UpdateCommentInput } from '@molecule/api-resource-comment'",
          'export interface PaginatedResponse<T> { data: T[]; total: number; limit: number; offset: number }',
        ].join('\n'),
      )
      for (const rel of [
        'App.tsx',
        'routes.tsx',
        'branding.ts',
        'theme.css',
        'index.css',
        'components/Header.tsx',
        'locales/brand.ts',
        'locales/en/ui.ts',
        'pages/Home.tsx',
        'pages/Login.tsx',
        'pages/Signup.tsx',
      ]) {
        writeFileSync(join(dir, 'app', 'src', rel), '')
      }
      const rt = await formatGeneratedSource(
        buildSharedResourceRuntime(factory, true),
        join(dir, 'app', 'src', 'resources', '_runtime.ts'),
      )
      const artMod = planAppResourceModule(
        '@molecule/api-resource-article',
        reg.packages['@molecule/api-resource-article'],
        factory,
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
        factory,
        '@molecule/app-query-react',
        'app',
        true,
        new Set(),
        sharedContracts,
        './_runtime.js',
      )!
      writeFileSync(join(dir, 'app', 'src', 'resources', '_runtime.ts'), rt)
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

      const raw = compactScaffoldResult(
        JSON.stringify({
          project: 'margin',
          path: dir,
          type: 'full-stack',
          framework: 'react',
          template: null,
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-search-sqlite',
            '@molecule/api-search',
            '@molecule/api-resource-user',
            '@molecule/api-resource-device',
            '@molecule/api-resource-article',
            '@molecule/api-resource-comment',
            '@molecule/api-middleware-body-parser',
            '@molecule/api-middleware-cookie-parser',
            '@molecule/api-process-lifecycle',
            '@molecule/api-process-lifecycle-express',
            '@molecule/api-utilities-validation',
            '@molecule/app-tag-input-react',
            '@molecule/app-device',
            '@molecule/app-fonts',
            '@molecule/app-platform',
            '@molecule/app-styling',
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
          capabilityMap: [
            { name: '@molecule/api-resource-user' },
            { name: '@molecule/app-auth' },
            { name: '@molecule/app-http' },
            { name: '@molecule/app-query-react' },
          ],
        }),
        syncedRegFile,
      )
      expect(raw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(raw).not.toContain('Parameters<ReturnType<')
      const parsed = JSON.parse(raw) as {
        mountedRoutes?: Record<string, string[]>
        existingFiles?: { apiHandlers?: string[] }
        resourceModels?: Record<string, string>
        contracts?: {
          ui?: string
          header?: string
          forms?: string
          pagination?: string
          tests?: string
        }
        editMap?: { api?: string[]; app?: string[] }
        editPoints?: Record<string, string>
        appResources?: Record<string, string[]>
      }
      // Mandatory UI, form, pagination, and test contracts MUST survive budget enforcement.
      expect(parsed.contracts?.ui).toContain('@molecule/app-ui-react')
      expect(parsed.contracts?.ui).toContain('getClassMap()')
      expect(parsed.contracts?.ui).toContain('theme.css')
      expect(parsed.contracts?.ui).toContain('@utility')
      expect(parsed.contracts?.ui).toContain('cm.appStyle(name)')
      expect(parsed.contracts?.ui).toContain('useListRoute()')
      expect(parsed.contracts?.forms).toContain('<Form noValidate onFormSubmit={...}>')
      expect(parsed.contracts?.pagination).toContain('<Pagination')
      expect(parsed.contracts?.pagination).toContain('useListRoute()')
      expect(parsed.contracts?.tests).toContain('startTestApi')
      expect(parsed.contracts?.tests).toContain('waitForCondition')
      // M1: factory-based router stubs populate mountedRoutes accurately (base routes without disabled optional routes).
      expect(parsed.mountedRoutes?.['articles.ts']).toEqual([
        'POST /api/articles',
        'GET /api/articles',
        'GET /api/articles/tags',
        'GET /api/articles/:slug',
        'PUT /api/articles/:slug',
        'DELETE /api/articles/:slug',
      ])
      expect(parsed.mountedRoutes?.['comments.ts']).toEqual(
        expect.arrayContaining([
          'POST /api/:resourceType/:resourceId/comments',
          'GET /api/:resourceType/:resourceId/comments',
          'GET /api/:resourceType/:resourceId/comments/count',
          'GET /api/comments/:commentId',
          'PUT /api/comments/:commentId',
          'DELETE /api/comments/:commentId',
          'GET /api/comments/:commentId/replies',
        ]),
      )
      expect(parsed.existingFiles?.apiHandlers).toBeUndefined()
      expect(parsed.resourceModels?.Article).toBeTruthy()
      expect(parsed.resourceModels?.Comment).toBeTruthy()
      expect(parsed.editMap?.api?.length).toBeGreaterThan(0)
      expect(parsed.editMap?.app?.length).toBeGreaterThan(0)
      expect(parsed.editPoints?.api).toContain(
        'api/src/handlers/comments.ts(allowGuestComments:false)',
      )
      expect(parsed.editPoints?.api).toContain("preserveSlug:'published'")
      expect(parsed.editPoints?.api).not.toContain('preserveSlug:true')
      expect(parsed.appResources?.['_runtime.ts']).toBeUndefined()
      const articleSigs = parsed.appResources?.['articles.ts']?.join(' ') ?? ''
      const commentSigs = parsed.appResources?.['comments.ts']?.join(' ') ?? ''
      expect(articleSigs).toContain('CreateArticleInput')
      expect(commentSigs).toContain('CreateCommentInput')
      // Known static suboperations emit concrete return types (no speculative <T=unknown>) and never convert required nullable args into optional (`?:`).
      expect(articleSigs).toContain('useArticleTags(params?:QueryParams):Query<TagCount[]>')
      expect(commentSigs).toContain(
        'useCommentCount(resourceType:string|null|undefined,resourceId:string|null|undefined,params?:QueryParams):Query<{ count:number }>',
      )
      expect(commentSigs).not.toMatch(/useComment\([^)]*\?:/)
      expect(commentSigs).toMatch(/useComment\(resourceType:[^?)]+,resourceId:[^?)]+,id:[^?)]+\)/)

      // M1 optional feature toggle: exporting reactionsRouter adds favorite routes to mountedRoutes['articles.ts'].
      writeFileSync(
        join(dir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "import { createArticleRouter } from '@molecule/api-resource-article'",
          'const router = createArticleRouter({ enableFeed: false, enableFavorites: false, enableFavoritesFilter: true })',
          'export const reactionsRouter = createArticleRouter.reactions()',
          'export default router',
        ].join('\n') + '\n',
      )
      const withReactions = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            project: 'margin',
            path: dir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-article', '@molecule/api-resource-reaction'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(withReactions.mountedRoutes?.['articles.ts']).toContain(
        'POST /api/articles/:slug/favorite',
      )
      expect(withReactions.mountedRoutes?.['articles.ts']).toContain(
        'DELETE /api/articles/:slug/favorite',
      )
      expect(withReactions.mountedRoutes?.['articles.ts']).not.toContain('GET /api/articles/feed')

      // M2: hard serialized <= 7,800-char budget holds even with 32 configured capabilities + auth guidance
      // while preserving ok, path, ports, envToSet, unbondedCores, mountedRoutes, appResources, and editMap.
      const crowdedRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'margin',
          path: dir,
          type: 'full-stack',
          framework: 'react',
          template: null,
          envToSet: { JWT_PRIVATE_KEY: 'generated', SQLITE_PATH: 'api/data/app.db' },
          unbondedCores: [
            { core: '@molecule/api-cache', providers: ['@molecule/api-cache-redis'] },
          ],
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-search-sqlite',
            '@molecule/api-resource-user',
            '@molecule/api-resource-article',
            '@molecule/api-resource-comment',
            '@molecule/app-auth',
            ...Array.from({ length: 28 }, (_, i) => `@molecule/api-feature-extra-${i}`),
          ],
          capabilityMap: Array.from({ length: 32 }, (_, i) => ({
            name: `@molecule/api-capability-${String(i).padStart(2, '0')}`,
          })),
        }),
        syncedRegFile,
      )
      expect(crowdedRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      const crowded = JSON.parse(crowdedRaw) as {
        ok?: boolean
        path?: string
        ports?: { api?: number; app?: number }
        envToSet?: Record<string, string>
        unbondedCores?: unknown[]
        contracts?: { ui?: string; forms?: string; pagination?: string }
        mountedRoutes?: Record<string, string[]>
        appResources?: Record<string, string[]>
        editMap?: { api?: string[]; app?: string[] }
      }
      expect(crowded.contracts?.ui).toContain('@molecule/app-ui-react')
      expect(crowded.contracts?.ui).toContain('getClassMap()')
      expect(crowded.contracts?.forms).toContain('<Form noValidate onFormSubmit={...}>')
      expect(crowded.contracts?.pagination).toContain('<Pagination')
      expect(crowded.ok).toBe(true)
      expect(crowded.path).toBe(dir)
      expect(crowded.ports).toEqual({ api: 4000, app: 3000 })
      expect(crowded.envToSet).toEqual({
        JWT_PRIVATE_KEY: 'generated',
        SQLITE_PATH: 'api/data/app.db',
      })
      expect(crowded.unbondedCores).toHaveLength(1)
      expect(crowded.mountedRoutes?.['articles.ts']?.length).toBeGreaterThan(0)
      expect(crowded.mountedRoutes?.['comments.ts']?.length).toBeGreaterThan(0)
      expect(crowded.appResources?.['articles.ts']?.length).toBeGreaterThan(0)
      expect(crowded.appResources?.['comments.ts']?.length).toBeGreaterThan(0)
      expect(crowded.editMap?.api?.length).toBeGreaterThan(0)
      expect(crowded.editMap?.app?.length).toBeGreaterThan(0)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('preserves required nullable arguments and generic type parameters via TypeScript AST in extractAppResources', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-m3-'))
    try {
      const resDir = join(dir, 'app', 'src', 'resources')
      mkdirSync(resDir, { recursive: true })
      writeFileSync(
        join(resDir, 'items.ts'),
        [
          'type IdParam = string | null | undefined',
          'export interface Item { id: string }',
          'export function useItem(id: string | null): ReturnType<typeof useQuery<Item | null>> { return null as never }',
          'export function useNested(parentId: IdParam, id: string | number | null | undefined): ReturnType<typeof useQuery<Item | null>> { return null as never }',
          'export function useTags<T = unknown>(params?: Record<string, unknown>): ReturnType<typeof useQuery<T>> { return null as never }',
        ].join('\n') + '\n',
      )
      const out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            project: 'items-app',
            path: dir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite'],
          }),
        ),
      ) as { appResources?: Record<string, string[]> }
      expect(out.appResources?.['items.ts']).toEqual([
        'Item',
        'useItem(id: string | null): Query<Item|null>',
        'useNested(parentId:string|null|undefined,id:string|number|null|undefined): Query<Item|null>',
        'useTags<T=unknown>(params?: Record<string, unknown>): Query<T>',
      ])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('M1/M2/M3/Generality: verifies actual App/router.ts mounts, API-only root, <=7,800 budget on 8KB pendingSetup (Node+Python), dist/router.js defaults, and Vue/Postgres generality', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-r2-'))
    try {
      // M1: authoritative App/router.ts excludes unmounted handlers and unmounted optional feature routers.
      mkdirSync(join(dir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(dir, 'api', 'src', 'App'), { recursive: true })
      mkdirSync(join(dir, 'node_modules', '@molecule', 'api-resource-article', 'dist'), {
        recursive: true,
      })
      writeFileSync(
        join(dir, 'node_modules', '@molecule', 'api-resource-article', 'package.json'),
        JSON.stringify({ name: '@molecule/api-resource-article', version: '1.12.0' }),
      )
      writeFileSync(
        join(dir, 'node_modules', '@molecule', 'api-resource-article', 'dist', 'router.js'),
        "export function createArticleRouter(options = {}) { const defaultPreserveSlug = options.preserveSlug ?? 'published'; return defaultPreserveSlug; }\n",
      )
      writeFileSync(
        join(dir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "import { createArticleRouter } from '@molecule/api-resource-article/express'",
          'const router = createArticleRouter({ enableFeed: false, enableFavorites: false })',
          'export const followsRouter = createArticleRouter.follows()',
          'export const reactionsRouter = createArticleRouter.reactions()',
          'export default router',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(dir, 'api', 'src', 'handlers', 'orphan.ts'),
        [
          "import { createCommentRouter } from '@molecule/api-resource-comment/express'",
          'export default createCommentRouter({ allowGuestComments: false })',
        ].join('\n') + '\n',
      )
      // Mount ONLY articleRouter and articleReactionsRouter (NOT followsRouter, NOT orphan.ts).
      writeFileSync(
        join(dir, 'api', 'src', 'App', 'router.ts'),
        [
          "import articleRouter, { reactionsRouter as articleReactionsRouter } from '../handlers/articles.js'",
          'export const router = Router()',
          'router.use(articleReactionsRouter)',
          'router.use(articleRouter)',
        ].join('\n') + '\n',
      )

      // Post-sync registry with thin factory stub (NO inline `preserveSlug: ... ?? 'published'`).
      const postSyncRegFile = join(dir, 'post-sync-registry.json')
      writeFileSync(
        postSyncRegFile,
        JSON.stringify({
          packages: {
            '@molecule/api-resource-article': {
              type: 'resource',
              category: 'articles',
              expressRouter:
                "import { createArticleRouter } from '@molecule/api-resource-article/express'\nexport default createArticleRouter({ enableFeed: false, enableFavorites: false })\n",
              routes: [
                { method: 'get', path: '/articles', handler: 'list' },
                { method: 'get', path: '/articles/feed', handler: 'feed', optional: 'follows' },
                { method: 'put', path: '/articles/:slug', handler: 'update' },
                {
                  method: 'post',
                  path: '/articles/:slug/favorite',
                  handler: 'favorite',
                  optional: 'reactions',
                },
              ],
              responseRecord: { name: 'Article', fields: [{ name: 'id', type: 'string' }] },
            },
            '@molecule/api-resource-comment': {
              type: 'resource',
              category: 'comments',
              routes: [
                { method: 'get', path: '/:resourceType/:resourceId/comments', handler: 'list' },
              ],
            },
          },
        }),
      )

      const m1Out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'mounted-check',
            path: dir,
            type: 'full-stack',
            framework: 'vue',
            packages: ['@molecule/api-database-postgresql', '@molecule/api-resource-article'],
          }),
          postSyncRegFile,
        ),
      ) as {
        mountedRoutes?: Record<string, string[]>
        existingFiles?: { apiHandlers?: string[] }
        contracts?: Record<string, string>
        editPoints: { migrations?: string; api?: string; app?: string; verify?: string }
      }

      // M1: orphan.ts excluded from mountedRoutes and listed in existingFiles.apiHandlers;
      // mounted reactionsRouter included; unmounted followsRouter excluded!
      expect(m1Out.mountedRoutes?.['orphan.ts']).toBeUndefined()
      expect(m1Out.existingFiles?.apiHandlers).toEqual(['orphan.ts'])
      expect(m1Out.mountedRoutes?.['articles.ts']).toContain('GET /api/articles')
      expect(m1Out.mountedRoutes?.['articles.ts']).toContain('POST /api/articles/:slug/favorite')
      expect(m1Out.mountedRoutes?.['articles.ts']).not.toContain('GET /api/articles/feed')

      // M3: preserveSlug:'published' derived from installed dist/router.js even after registry sync!
      expect(m1Out.editPoints.api).toContain("preserveSlug:'published'")
      expect(m1Out.editPoints.api).not.toContain('preserveSlug:true')

      // Generality: Vue + Postgres scaffold has ZERO React or SQLite instructions.
      expect(m1Out.editPoints.migrations).not.toContain('@molecule/api-search-sqlite')
      expect(m1Out.editPoints.migrations).not.toContain('FTS5')
      expect(m1Out.editPoints.app).toContain('@molecule/app-ui-vue')
      expect(m1Out.editPoints.app).not.toContain('@molecule/app-ui-react')
      expect(m1Out.editPoints.app).not.toContain('MemoryRouter')
      expect(m1Out.editPoints.app).not.toContain('useAuth')
      expect(m1Out.editPoints.verify).not.toContain('MemoryRouter')
      expect(m1Out.contracts?.ui).toContain('@molecule/app-ui-vue')
      expect(JSON.stringify(m1Out.contracts)).not.toContain('@molecule/app-ui-react')

      // M1: API-only project inspects `<projectPath>/src/handlers` (not `api/src/handlers`).
      const apiOnlyDir = join(dir, 'api-only')
      mkdirSync(join(apiOnlyDir, 'src', 'handlers'), { recursive: true })
      mkdirSync(join(apiOnlyDir, 'src', 'App'), { recursive: true })
      writeFileSync(
        join(apiOnlyDir, 'src', 'handlers', 'articles.ts'),
        "import { createArticleRouter } from '@molecule/api-resource-article/express'\nexport default createArticleRouter({ enableFeed: false })\n",
      )
      writeFileSync(
        join(apiOnlyDir, 'src', 'App', 'router.ts'),
        "import articleRouter from '../handlers/articles.js'\nexport const router = Router()\nrouter.use(articleRouter)\n",
      )
      const apiOnlyOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'svc',
            path: apiOnlyDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-article'],
          }),
          postSyncRegFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(apiOnlyOut.mountedRoutes?.['articles.ts']).toContain('GET /api/articles')

      // M2: hard <= 7,800-char budget holds for BOTH Node AND Python scaffolds even with an 8,000-char pendingSetup entry.
      const hugePending = `Configure external service: ${'x'.repeat(8_000)}`
      const nodeOver = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'node-big',
          path: dir,
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-article'],
          pendingSetup: [hugePending],
        }),
        postSyncRegFile,
      )
      expect(nodeOver.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_MAX_CHARS)
      const nodeOverParsed = JSON.parse(nodeOver) as {
        ok?: boolean
        path?: string
        pendingSetup?: string[]
      }
      expect(nodeOverParsed.ok).toBe(true)
      expect(nodeOverParsed.path).toBe(dir)
      expect(nodeOverParsed.pendingSetup?.[0]).toContain('Configure external service:')

      const pythonOver = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'py-big',
          path: dir,
          type: 'full-stack',
          framework: 'react',
          backend: 'python',
          packages: ['molecule-database-sqlite'],
          pendingSetup: [hugePending],
        }),
      )
      expect(pythonOver.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_MAX_CHARS)
      const pythonOverParsed = JSON.parse(pythonOver) as {
        ok?: boolean
        backend?: string
        pendingSetup?: string[]
      }
      expect(pythonOverParsed.ok).toBe(true)
      expect(pythonOverParsed.backend).toBe('python')
      expect(pythonOverParsed.pendingSetup?.[0]).toContain('Configure external service:')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('Round-3 M1/M2/M3/Generality: authoritative mount graph, nested prefixes, enableFavorites DELETE, 9KB error-key ceiling, Python error, registry-only defaults, and API-only generality', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-r3-'))
    try {
      const regFile = join(dir, 'synced-registry.json')
      writeFileSync(
        regFile,
        JSON.stringify({
          packages: {
            '@molecule/api-resource-article': {
              type: 'resource',
              category: 'articles',
              expressRouter:
                "import { createArticleRouter } from '@molecule/api-resource-article/express'\nexport default createArticleRouter({ enableFavoritesFilter: true })\n",
              declarations: {
                UpdateArticleInput:
                  "interface UpdateArticleInput {\n  title?: string;\n  preserveSlug?: boolean | 'published';\n}",
              },
              routes: [
                { method: 'get', path: '/articles', handler: 'list' },
                { method: 'put', path: '/articles/:slug', handler: 'update' },
                {
                  method: 'post',
                  path: '/articles/:slug/favorite',
                  handler: 'favorite',
                  optional: 'reactions',
                },
                {
                  method: 'delete',
                  path: '/articles/:slug/favorite',
                  handler: 'unfavorite',
                  optional: 'reactions',
                },
              ],
              responseRecord: { name: 'Article', fields: [{ name: 'id', type: 'string' }] },
            },
            '@molecule/api-resource-comment': {
              type: 'resource',
              category: 'comments',
              expressRouter:
                "import { createCommentRouter } from '@molecule/api-resource-comment/express'\nexport default createCommentRouter({ allowGuestComments: false })\n",
              routes: [
                { method: 'get', path: '/:resourceType/:resourceId/comments', handler: 'list' },
              ],
              responseRecord: { name: 'Comment', fields: [{ name: 'id', type: 'string' }] },
            },
          },
        }),
      )

      // M1(a): When App/router.ts exists and does NOT mount handlers/index.ts, handlers mounted
      // only in handlers/index.ts must NOT be advertised in mountedRoutes.
      const unmountedDir = join(dir, 'unmounted-index')
      mkdirSync(join(unmountedDir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(unmountedDir, 'api', 'src', 'App'), { recursive: true })
      writeFileSync(
        join(unmountedDir, 'api', 'src', 'handlers', 'articles.ts'),
        "import { createArticleRouter } from '@molecule/api-resource-article/express'\nexport default createArticleRouter()\n",
      )
      writeFileSync(
        join(unmountedDir, 'api', 'src', 'handlers', 'index.ts'),
        "import { Router } from 'express'\nimport articlesRouter from './articles.js'\nconst router = Router()\nrouter.use('/blog', articlesRouter)\nexport default router\n",
      )
      writeFileSync(
        join(unmountedDir, 'api', 'src', 'App', 'router.ts'),
        "import { Router } from 'express'\nexport const router = Router()\n",
      )
      const unmountedOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'unmounted',
            path: unmountedDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]>; existingFiles?: { apiHandlers?: string[] } }
      expect(unmountedOut.mountedRoutes).toBeUndefined()
      expect(unmountedOut.existingFiles?.apiHandlers).toEqual(['articles.ts'])

      // M1(b) + M1(c) + M3 (registry-only without node_modules!):
      // Nested parent mount prefixes (`router.use('/v1', handlersRouter)` -> `handlers/index.ts` `router.use('/blog', articlesRouter)`)
      // plus same-file nested sub-router (`sub.use('/nested', commentsRouter); router.use('/v2', sub)`),
      // plus `enableFavorites: true` emitting BOTH POST and DELETE favorite routes,
      // plus `preserveSlug:'published'` preserved with ZERO installed node_modules!
      const nestedDir = join(dir, 'nested-mounts')
      mkdirSync(join(nestedDir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(nestedDir, 'api', 'src', 'App'), { recursive: true })
      writeFileSync(
        join(nestedDir, 'api', 'src', 'handlers', 'articles.ts'),
        "import { createArticleRouter } from '@molecule/api-resource-article/express'\nexport default createArticleRouter({ enableFavorites: true })\n",
      )
      writeFileSync(
        join(nestedDir, 'api', 'src', 'handlers', 'comments.ts'),
        "import { createCommentRouter } from '@molecule/api-resource-comment/express'\nexport default createCommentRouter({ allowGuestComments: false })\n",
      )
      writeFileSync(
        join(nestedDir, 'api', 'src', 'handlers', 'index.ts'),
        "import { Router } from 'express'\nimport articlesRouter from './articles.js'\nconst handlersRouter = Router()\nhandlersRouter.use('/blog', articlesRouter)\nexport default handlersRouter\n",
      )
      writeFileSync(
        join(nestedDir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import handlersRouter from '../handlers/index.js'",
          "import commentsRouter from '../handlers/comments.js'",
          'export const router = Router()',
          "router.use('/v1', handlersRouter)",
          'const sub = Router()',
          "sub.use('/nested', commentsRouter)",
          "router.use('/v2', sub)",
        ].join('\n') + '\n',
      )
      const nestedOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'nested',
            path: nestedDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-article', '@molecule/api-resource-comment'],
          }),
          regFile,
        ),
      ) as {
        mountedRoutes?: Record<string, string[]>
        editPoints: { api?: string }
      }
      expect(nestedOut.mountedRoutes?.['articles.ts']).toEqual([
        'GET /api/v1/blog/articles',
        'PUT /api/v1/blog/articles/:slug',
        'POST /api/v1/blog/articles/:slug/favorite',
        'DELETE /api/v1/blog/articles/:slug/favorite',
      ])
      expect(nestedOut.mountedRoutes?.['comments.ts']).toEqual([
        'GET /api/v2/nested/:resourceType/:resourceId/comments',
      ])
      // M3: registry-only (no node_modules in nestedDir, thin factory expressRouter) preserves `preserveSlug:'published'`.
      expect(nestedOut.editPoints.api).toContain("preserveSlug:'published'")
      expect(nestedOut.editPoints.api).not.toContain('preserveSlug:true')

      // M2(a): unbounded object keys inside `error` (9,054-char error object) + deep nesting stay <= 7,800 chars and valid JSON.
      const hugeKey = `err_${'k'.repeat(9_000)}`
      const hugeErrRaw = compactScaffoldResult(
        JSON.stringify({
          ok: false,
          project: 'err-overflow',
          path: nestedDir,
          type: 'full-stack',
          framework: 'react',
          error: {
            [hugeKey]: 'boom',
            deep: { a: { b: { c: { d: { e: 'z'.repeat(9_000) } } } } },
          },
          packages: ['@molecule/api-database-sqlite'],
        }),
        regFile,
      )
      expect(hugeErrRaw.length).toBeLessThanOrEqual(7_800)
      const hugeErrParsed = JSON.parse(hugeErrRaw) as { ok?: boolean; error?: unknown }
      expect(hugeErrParsed.ok).toBe(false)
      expect(hugeErrParsed.error).toBeDefined()

      // M2(b): Python error output preserves `error` AND enforces <= 7,800 chars on oversized error keys.
      const pyErr = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: false,
            path: nestedDir,
            type: 'api',
            backend: 'python',
            error: 'uv executable not found on PATH',
            packages: ['molecule-database-sqlite'],
          }),
        ),
      ) as { ok?: boolean; backend?: string; error?: string }
      expect(pyErr.ok).toBe(false)
      expect(pyErr.backend).toBe('python')
      expect(pyErr.error).toBe('uv executable not found on PATH')

      const pyHugeErrRaw = compactScaffoldResult(
        JSON.stringify({
          ok: false,
          path: nestedDir,
          type: 'api',
          backend: 'python',
          error: { [hugeKey]: 'python failure' },
          packages: ['molecule-database-sqlite'],
        }),
      )
      expect(pyHugeErrRaw.length).toBeLessThanOrEqual(7_800)
      expect((JSON.parse(pyHugeErrRaw) as { error?: unknown }).error).toBeDefined()

      // Round-4 M1: unused local routers in App/router.ts and exported child sub-routers must NOT
      // be promoted to roots or advertised without their parent prefix!
      const unusedLocalDir = join(dir, 'unused-local-router')
      mkdirSync(join(unusedLocalDir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(unusedLocalDir, 'api', 'src', 'App'), { recursive: true })
      writeFileSync(
        join(unusedLocalDir, 'api', 'src', 'handlers', 'articles.ts'),
        "import { createArticleRouter } from '@molecule/api-resource-article/express'\nexport default createArticleRouter()\n",
      )
      writeFileSync(
        join(unusedLocalDir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import articlesRouter from '../handlers/articles.js'",
          'export const router = Router()',
          'const unusedSub = Router()',
          "unusedSub.use('/blog', articlesRouter)",
        ].join('\n') + '\n',
      )
      const unusedLocalOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'unused-local',
            path: unusedLocalDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(unusedLocalOut.mountedRoutes).toBeUndefined()

      const exportedChildDir = join(dir, 'exported-child-subrouter')
      mkdirSync(join(exportedChildDir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(exportedChildDir, 'api', 'src', 'App'), { recursive: true })
      writeFileSync(
        join(exportedChildDir, 'api', 'src', 'handlers', 'articles.ts'),
        "import { createArticleRouter } from '@molecule/api-resource-article/express'\nexport default createArticleRouter()\n",
      )
      writeFileSync(
        join(exportedChildDir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import articlesRouter from '../handlers/articles.js'",
          'export const subRouter = Router()',
          "subRouter.use('/nested', articlesRouter)",
          'export const router = Router()',
          "router.use('/v1', subRouter)",
        ].join('\n') + '\n',
      )
      const exportedChildOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'exported-child',
            path: exportedChildDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(exportedChildOut.mountedRoutes?.['articles.ts']).toEqual([
        'GET /api/v1/nested/articles',
        'PUT /api/v1/nested/articles/:slug',
      ])
      expect(exportedChildOut.mountedRoutes?.['articles.ts']).not.toContain(
        'GET /api/nested/articles',
      )

      // Round-5 M1(a): unused helper function declaring a shadowed local `const router = Router()`
      // must NOT pollute the module-level `export const router` with unreachable routes.
      const shadowedHelperDir = join(dir, 'shadowed-helper-router')
      mkdirSync(join(shadowedHelperDir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(shadowedHelperDir, 'api', 'src', 'App'), { recursive: true })
      writeFileSync(
        join(shadowedHelperDir, 'api', 'src', 'handlers', 'articles.ts'),
        "import { createArticleRouter } from '@molecule/api-resource-article/express'\nexport default createArticleRouter()\n",
      )
      writeFileSync(
        join(shadowedHelperDir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import articlesRouter from '../handlers/articles.js'",
          'export const router = Router()',
          'function unusedHelper() {',
          '  const router = Router()',
          "  router.use('/dead', articlesRouter)",
          '  return router',
          '}',
          'void unusedHelper',
        ].join('\n') + '\n',
      )
      const shadowedHelperOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'shadowed-helper',
            path: shadowedHelperDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(shadowedHelperOut.mountedRoutes).toBeUndefined()

      // Round-5 M1(b): default-exported child routers (both same-file `export default child`
      // mounted by `router.use('/v1', child)` AND separate-file `export default Router().use(...)`)
      // ALWAYS inherit their parent `/v1` prefix and NEVER lose it!
      const defaultChildDir = join(dir, 'default-child-router')
      mkdirSync(join(defaultChildDir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(defaultChildDir, 'api', 'src', 'App'), { recursive: true })
      writeFileSync(
        join(defaultChildDir, 'api', 'src', 'handlers', 'articles.ts'),
        "import { createArticleRouter } from '@molecule/api-resource-article/express'\nexport default createArticleRouter()\n",
      )
      writeFileSync(
        join(defaultChildDir, 'api', 'src', 'handlers', 'comments.ts'),
        "import { createCommentRouter } from '@molecule/api-resource-comment/express'\nexport default createCommentRouter()\n",
      )
      writeFileSync(
        join(defaultChildDir, 'api', 'src', 'App', 'child.ts'),
        [
          "import { Router } from 'express'",
          "import commentsRouter from '../handlers/comments.js'",
          "export default Router().use('/inline', commentsRouter)",
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(defaultChildDir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import articlesRouter from '../handlers/articles.js'",
          "import childRouter from './child.js'",
          'const localChild = Router()',
          "localChild.use('/nested', articlesRouter)",
          'export const router = Router()',
          "router.use('/v1', localChild)",
          "router.use('/v2', childRouter)",
          'export default localChild',
        ].join('\n') + '\n',
      )
      const defaultChildOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'default-child',
            path: defaultChildDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-article', '@molecule/api-resource-comment'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(defaultChildOut.mountedRoutes?.['articles.ts']).toEqual([
        'GET /api/v1/nested/articles',
        'PUT /api/v1/nested/articles/:slug',
      ])
      expect(defaultChildOut.mountedRoutes?.['articles.ts']).not.toContain(
        'GET /api/nested/articles',
      )
      expect(defaultChildOut.mountedRoutes?.['comments.ts']).toEqual([
        'GET /api/v2/inline/:resourceType/:resourceId/comments',
      ])

      // Round-6 M1(a) + M1(b):
      // (a) Shadowed local router inside a mounted handler file must NOT advertise unreachable routes.
      // (b) Chained default exports (`const child = Router().use('/sub', sub); export default child`
      //     and `const leaf = Router().get('/chained-leaf', h); export default leaf`) MUST preserve
      //     their full mounted routes under the parent prefix.
      const r6RouterDir = join(dir, 'r6-handler-shadow-and-chain')
      mkdirSync(join(r6RouterDir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(r6RouterDir, 'api', 'src', 'App'), { recursive: true })
      writeFileSync(
        join(r6RouterDir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "import { Router } from 'express'",
          "import { createArticleRouter } from '@molecule/api-resource-article/express'",
          'const router = createArticleRouter()',
          "router.get('/live-extra', () => {})",
          'function unusedShadowHelper() {',
          '  const router = Router()',
          "  router.get('/hidden-shadow', () => {})",
          '  return router',
          '}',
          'void unusedShadowHelper',
          'export default router',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r6RouterDir, 'api', 'src', 'handlers', 'leaf.ts'),
        [
          "import { Router } from 'express'",
          "const leaf = Router().get('/chained-leaf', () => {})",
          'export default leaf',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r6RouterDir, 'api', 'src', 'App', 'chained-child.ts'),
        [
          "import { Router } from 'express'",
          "import articlesRouter from '../handlers/articles.js'",
          "const child = Router().use('/sub', articlesRouter)",
          'export default child',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r6RouterDir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import chainedChild from './chained-child.js'",
          "import leafRouter from '../handlers/leaf.js'",
          'export const router = Router()',
          "router.use('/v1', chainedChild)",
          "router.use('/v2', leafRouter)",
        ].join('\n') + '\n',
      )
      const r6Out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'r6-router',
            path: r6RouterDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(r6Out.mountedRoutes?.['articles.ts']).toContain('GET /api/v1/sub/articles')
      expect(r6Out.mountedRoutes?.['articles.ts']).toContain('GET /api/v1/sub/live-extra')
      expect(r6Out.mountedRoutes?.['articles.ts']).not.toContain('GET /api/v1/sub/hidden-shadow')
      expect(r6Out.mountedRoutes?.['articles.ts']).not.toContain('GET /api/hidden-shadow')
      expect(r6Out.mountedRoutes?.['leaf.ts']).toEqual(['GET /api/v2/chained-leaf'])

      // Round-7 M1:
      // (a) Default re-export in `handlers/index.ts` (`export { default } from './child.js'`)
      //     preserves chained child routes and parent mount prefixes (both mounted via App/router.ts
      //     AND when handlers/index.ts is the root entry router).
      // (b) Destructured block-local (`{ const { router } = ... }`) and loop-local
      //     (`for (const { router } of ...)`, `for (const [router] of ...)`) shadowed routers
      //     NEVER advertise unreachable routes.
      const r7RouterDir = join(dir, 'r7-reexport-and-destructure-shadow')
      mkdirSync(join(r7RouterDir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(r7RouterDir, 'api', 'src', 'App'), { recursive: true })
      writeFileSync(
        join(r7RouterDir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "import { Router } from 'express'",
          "import { createArticleRouter } from '@molecule/api-resource-article/express'",
          'const router = createArticleRouter()',
          "router.get('/real-route', () => {})",
          '{',
          '  const { router } = { router: Router() }',
          "  router.get('/block-destructured-shadow', () => {})",
          '}',
          'for (const { router } of [{ router: Router() }]) {',
          "  router.get('/loop-obj-shadow', () => {})",
          '}',
          'for (const [router] of [[Router()]]) {',
          "  router.get('/loop-arr-shadow', () => {})",
          '}',
          'export default router',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r7RouterDir, 'api', 'src', 'handlers', 'child.ts'),
        [
          "import { Router } from 'express'",
          "import articlesRouter from './articles.js'",
          "const child = Router().use('/reexported', articlesRouter)",
          'export default child',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r7RouterDir, 'api', 'src', 'handlers', 'index.ts'),
        "export { default } from './child.js'\n",
      )
      writeFileSync(
        join(r7RouterDir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import handlersRouter from '../handlers/index.js'",
          "import orphanRouter from '../handlers/articles.js'",
          'export const router = Router()',
          "router.use('/v3', handlersRouter)",
          '{',
          '  const { router } = { router: Router() }',
          "  router.use('/dead-block', orphanRouter)",
          '}',
          'for (const { router } of [{ router: Router() }]) {',
          "  router.use('/dead-loop', orphanRouter)",
          '}',
        ].join('\n') + '\n',
      )
      const r7Out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'r7-router',
            path: r7RouterDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(r7Out.mountedRoutes?.['articles.ts']).toContain('GET /api/v3/reexported/articles')
      expect(r7Out.mountedRoutes?.['articles.ts']).toContain('GET /api/v3/reexported/real-route')
      for (const forbidden of [
        'block-destructured-shadow',
        'loop-obj-shadow',
        'loop-arr-shadow',
        'dead-block',
        'dead-loop',
      ]) {
        expect(JSON.stringify(r7Out.mountedRoutes)).not.toContain(forbidden)
      }

      // Also verify `export { default } from './child.js'` when `handlers/index.ts` is the root entry
      // (no `App/router.ts` present).
      rmSync(join(r7RouterDir, 'api', 'src', 'App', 'router.ts'))
      const r7RootBarrelOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'r7-root-barrel',
            path: r7RouterDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(r7RootBarrelOut.mountedRoutes?.['articles.ts']).toContain(
        'GET /api/reexported/articles',
      )
      expect(r7RootBarrelOut.mountedRoutes?.['articles.ts']).toContain(
        'GET /api/reexported/real-route',
      )

      // Round-8 M1:
      // (a) Destructured `switch` scope in both `App/router.ts` and `handlers/*.ts` must NEVER
      //     advertise unreachable routes.
      // (b) Default re-export barrel renamed from `index.ts` to `barrel.ts` preserves all
      //     reachable chained child routes under its parent mount prefix.
      // (c) Shadowed loop-only mounts inside a transitive sub-router (without App/router.ts)
      //     must NEVER advertise the unmounted handler file.
      const r8Dir = join(dir, 'r8-switch-barrel-loop')
      mkdirSync(join(r8Dir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(r8Dir, 'api', 'src', 'App'), { recursive: true })
      writeFileSync(
        join(r8Dir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "import { Router } from 'express'",
          "import { createArticleRouter } from '@molecule/api-resource-article/express'",
          'const router = createArticleRouter()',
          "router.get('/live-r8', () => {})",
          "switch (process.env.NODE_ENV) { case 'x': const { router } = { router: Router() }; router.get('/dead-switch-handler', () => {}); break }",
          'export default router',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r8Dir, 'api', 'src', 'handlers', 'child.ts'),
        [
          "import { Router } from 'express'",
          "import articlesRouter from './articles.js'",
          "const child = Router().use('/from-barrel', articlesRouter)",
          'export default child',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r8Dir, 'api', 'src', 'handlers', 'barrel.ts'),
        "export { default } from './child.js'\n",
      )
      writeFileSync(
        join(r8Dir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import barrelRouter from '../handlers/barrel.js'",
          "import orphanArticles from '../handlers/articles.js'",
          'export const router = Router()',
          "router.use('/v4', barrelRouter)",
          "switch (process.env.NODE_ENV) { case 'x': const { router } = { router: Router() }; router.use('/dead-switch-mount', orphanArticles); break }",
        ].join('\n') + '\n',
      )
      const r8Out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'r8-barrel',
            path: r8Dir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(r8Out.mountedRoutes?.['articles.ts']).toContain('GET /api/v4/from-barrel/articles')
      expect(r8Out.mountedRoutes?.['articles.ts']).toContain('GET /api/v4/from-barrel/live-r8')
      expect(JSON.stringify(r8Out.mountedRoutes)).not.toContain('dead-switch-handler')
      expect(JSON.stringify(r8Out.mountedRoutes)).not.toContain('dead-switch-mount')

      // Shadowed loop-only mount via transitive sub-router (no App/router.ts).
      const r8LoopDir = join(dir, 'r8-shadowed-loop-only')
      mkdirSync(join(r8LoopDir, 'api', 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(r8LoopDir, 'api', 'src', 'handlers', 'articles.ts'),
        "import { createArticleRouter } from '@molecule/api-resource-article/express'\nexport default createArticleRouter()\n",
      )
      writeFileSync(
        join(r8LoopDir, 'api', 'src', 'handlers', 'sub.ts'),
        [
          "import { Router } from 'express'",
          "import articlesRouter from './articles.js'",
          'const sub = Router()',
          'for (const { sub } of [{ sub: Router() }]) {',
          "  sub.use('/dead-loop-only', articlesRouter)",
          '}',
          'export default sub',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r8LoopDir, 'api', 'src', 'handlers', 'index.ts'),
        "import { Router } from 'express'\nimport sub from './sub.js'\nconst router = Router()\nrouter.use('/v5', sub)\nexport default router\n",
      )
      const r8LoopOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'r8-loop-only',
            path: r8LoopDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(r8LoopOut.mountedRoutes?.['articles.ts']).toBeUndefined()

      // Round-9 M4:
      // (a) A default re-export barrel (`export { default } from './child.js'`) containing an
      //     unmounted named router (`export const router = Router(); router.get('/unmounted', ...)`)
      //     must NEVER advertise the unmounted named router's routes.
      // (b) `export { child as default }` (equivalent to `export default child`) MUST preserve
      //     both literal and factory routes on `child`.
      const r9Dir = join(dir, 'r9-barrel-unmounted-and-named-default')
      mkdirSync(join(r9Dir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(r9Dir, 'api', 'src', 'App'), { recursive: true })
      writeFileSync(
        join(r9Dir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "import { createArticleRouter } from '@molecule/api-resource-article/express'",
          'const child = createArticleRouter()',
          "child.get('/via-named-default', () => {})",
          'export { child as default }',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r9Dir, 'api', 'src', 'handlers', 'child.ts'),
        [
          "import { Router } from 'express'",
          "import articlesRouter from './articles.js'",
          "const child = Router().use('/from-r9-barrel', articlesRouter)",
          'export { child as default }',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r9Dir, 'api', 'src', 'handlers', 'barrel.ts'),
        [
          "import { Router } from 'express'",
          'export const router = Router()',
          "router.get('/unmounted-barrel-named', () => {})",
          "export { default } from './child.js'",
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r9Dir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import barrelRouter from '../handlers/barrel.js'",
          'export const router = Router()',
          "router.use('/v6', barrelRouter)",
        ].join('\n') + '\n',
      )
      const r9Out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'r9-barrel',
            path: r9Dir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(r9Out.mountedRoutes?.['articles.ts']).toContain('GET /api/v6/from-r9-barrel/articles')
      expect(r9Out.mountedRoutes?.['articles.ts']).toContain(
        'GET /api/v6/from-r9-barrel/via-named-default',
      )
      expect(r9Out.mountedRoutes?.['barrel.ts']).toBeUndefined()
      expect(JSON.stringify(r9Out.mountedRoutes)).not.toContain('unmounted-barrel-named')

      // Round-10 M4: moving `export { child as default } from './articles.js'` into a re-export
      // barrel (where `articles.ts` exports `export const child = createArticleRouter()` with
      // literal routes) MUST preserve all reachable factory + literal routes under the parent prefix.
      const r10Dir = join(dir, 'r10-reexport-named-as-default')
      mkdirSync(join(r10Dir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(r10Dir, 'api', 'src', 'App'), { recursive: true })
      writeFileSync(
        join(r10Dir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "import { createArticleRouter } from '@molecule/api-resource-article/express'",
          'export const child = createArticleRouter({ enableFavorites: true })',
          "child.get('/named-literal', () => {})",
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r10Dir, 'api', 'src', 'handlers', 'barrel.ts'),
        [
          "import { Router } from 'express'",
          'export const router = Router()',
          "router.get('/unmounted-barrel', () => {})",
          "export { child as default } from './articles.js'",
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r10Dir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import barrelRouter from '../handlers/barrel.js'",
          'export const router = Router()',
          "router.use('/v7', barrelRouter)",
        ].join('\n') + '\n',
      )
      const r10Out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'r10-reexport-named',
            path: r10Dir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(r10Out.mountedRoutes?.['articles.ts']).toEqual([
        'GET /api/v7/articles',
        'PUT /api/v7/articles/:slug',
        'POST /api/v7/articles/:slug/favorite',
        'DELETE /api/v7/articles/:slug/favorite',
        'GET /api/v7/named-literal',
      ])
      expect(r10Out.mountedRoutes?.['barrel.ts']).toBeUndefined()
      expect(JSON.stringify(r10Out.mountedRoutes)).not.toContain('unmounted-barrel')

      // Round-11 M5: re-export barrels MUST preserve ALL factory + chained literal routes even
      // when (a) the factory call chains `.get(...)` directly AND (b) `export { child }` /
      // `export { child as default }` appears BEFORE `const child = ...`.
      const r11Dir = join(dir, 'r11-chained-factory-and-early-export')
      mkdirSync(join(r11Dir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(r11Dir, 'api', 'src', 'App'), { recursive: true })
      writeFileSync(
        join(r11Dir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "import { createArticleRouter } from '@molecule/api-resource-article/express'",
          'export { child }',
          "const child = createArticleRouter({ enableFavorites: true }).get('/chained-extra', () => {})",
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r11Dir, 'api', 'src', 'handlers', 'comments.ts'),
        [
          "import { createCommentRouter } from '@molecule/api-resource-comment/express'",
          'export { commentsChild as default }',
          "const commentsChild = createCommentRouter().post('/chained-comment', () => {})",
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r11Dir, 'api', 'src', 'handlers', 'barrel.ts'),
        "export { child as default } from './articles.js'\n",
      )
      writeFileSync(
        join(r11Dir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import barrelRouter from '../handlers/barrel.js'",
          "import commentsRouter from '../handlers/comments.js'",
          'export const router = Router()',
          "router.use('/v8', barrelRouter)",
          "router.use('/v9', commentsRouter)",
        ].join('\n') + '\n',
      )
      const r11Out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'r11-chained',
            path: r11Dir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-article', '@molecule/api-resource-comment'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(r11Out.mountedRoutes?.['articles.ts']).toEqual([
        'GET /api/v8/articles',
        'PUT /api/v8/articles/:slug',
        'POST /api/v8/articles/:slug/favorite',
        'DELETE /api/v8/articles/:slug/favorite',
        'GET /api/v8/chained-extra',
      ])
      expect(r11Out.mountedRoutes?.['comments.ts']).toEqual([
        'GET /api/v9/:resourceType/:resourceId/comments',
        'POST /api/v9/chained-comment',
      ])

      // Round-4 M2: deeply nested Python error (6,000 levels deep, >18KB raw JSON that triggers
      // RangeError in bare JSON.stringify) stays <= 7,800 chars, valid JSON, AND preserves warnings
      // even when hitting the minimal fallback!
      const deepDepth = 6_000
      const deepPythonRaw =
        JSON.stringify({
          ok: false,
          path: nestedDir,
          type: 'api',
          backend: 'python',
          warnings: ['Keep this critical Python migration warning'],
          packages: ['molecule-database-sqlite'],
        }).slice(0, -1) +
        ',"error":' +
        '{"a":'.repeat(deepDepth) +
        '1' +
        '}'.repeat(deepDepth) +
        '}'
      expect(deepPythonRaw.length).toBeGreaterThan(18_000)
      const deepPythonCompact = compactScaffoldResult(deepPythonRaw)
      expect(deepPythonCompact.length).toBeLessThanOrEqual(7_800)
      const deepPythonParsed = JSON.parse(deepPythonCompact) as {
        ok?: boolean
        backend?: string
        error?: unknown
        warnings?: string[]
      }
      expect(deepPythonParsed.ok).toBe(false)
      expect(deepPythonParsed.backend).toBe('python')
      expect(deepPythonParsed.error).toBeDefined()
      expect(deepPythonParsed.warnings).toContain('Keep this critical Python migration warning')

      // Minimal fallback explicitly retains bounded warnings alongside error/pendingSetup.
      const minimalTriggerRaw = compactScaffoldResult(
        JSON.stringify({
          ok: false,
          path: nestedDir,
          type: 'full-stack',
          framework: 'react',
          warnings: ['Important fallback warning'],
          error: {
            k1: 'x'.repeat(2_000),
            k2: 'y'.repeat(2_000),
            k3: 'z'.repeat(2_000),
            k4: 'w'.repeat(2_000),
          },
          pendingSetup: Array.from({ length: 12 }, (_, i) => `setup-${i}: ${'a'.repeat(1_000)}`),
          packages: ['@molecule/api-database-sqlite'],
        }),
        regFile,
      )
      expect(minimalTriggerRaw.length).toBeLessThanOrEqual(7_800)
      const minimalTriggerParsed = JSON.parse(minimalTriggerRaw) as { warnings?: string[] }
      expect(minimalTriggerParsed.warnings?.[0]).toContain('Important fallback warning')

      // Generality: API-only scaffolds (with and without auth) NEVER emit React or UI testing instructions.
      for (const pkgs of [
        ['@molecule/api-database-sqlite', '@molecule/api-resource-article'],
        [
          '@molecule/api-database-postgresql',
          '@molecule/api-resource-user',
          '@molecule/api-resource-article',
        ],
      ]) {
        const apiOnlyRaw = compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'api-svc',
            path: nestedDir,
            type: 'api',
            packages: pkgs,
          }),
          regFile,
        )
        const apiOnly = JSON.parse(apiOnlyRaw) as {
          trust: string
          contracts?: Record<string, string>
          editPoints: { app?: string; verify?: string }
        }
        expect(apiOnly.contracts?.ui).toBeUndefined()
        expect(apiOnly.contracts?.forms).toBeUndefined()
        expect(apiOnly.contracts?.header).toBeUndefined()
        expect(apiOnly.contracts?.shell).toBeUndefined()
        expect(apiOnly.contracts?.tests).toMatch(
          /startTestApi|import \{ create \} from '\.\.\/server\.js'/,
        )
        expect(apiOnly.editPoints.app).toBeUndefined()
        for (const forbidden of [
          'MemoryRouter',
          'renderApp',
          'jsdom',
          '@molecule/app-ui-react',
          '@molecule/app-query',
          'UI tests',
          'UI(jsdom)',
          'Header/AppLayout',
          'Login/Signup',
        ]) {
          expect(apiOnly.editPoints.verify).not.toContain(forbidden)
          expect(apiOnly.trust).not.toContain(forbidden)
        }
      }

      // Round-12 MEDIUM 4: chained literal routes and factory calls wrapped in parentheses, `as`,
      // `satisfies`, `!`, and angle-bracket `<Router>` assertions MUST retain every mounted route.
      const wrappedDir = join(dir, 'wrapped-routers')
      mkdirSync(join(wrappedDir, 'api', 'src', 'App'), { recursive: true })
      mkdirSync(join(wrappedDir, 'api', 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(wrappedDir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "import type { Router } from 'express'",
          "import { createArticleRouter } from '@molecule/api-resource-article/express'",
          'const h = () => {}',
          "const child = ((((<Router>createArticleRouter({ enableFavorites: true } as const)).get('/wrapped-a', h) as Router).post('/wrapped-b', h) satisfies Router)!.put('/wrapped-c', h));",
          "((<Router>child).delete('/wrapped-d', h) as Router).patch('/wrapped-e', h);",
          'export default <Router>child',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(wrappedDir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import articleRouter from '../handlers/articles.js'",
          'export const router = Router()',
          'router.use(<Router>articleRouter)',
        ].join('\n') + '\n',
      )
      const wrappedOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'wrapped-check',
            path: wrappedDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      const wrappedRoutes = wrappedOut.mountedRoutes?.['articles.ts'] ?? []
      expect(wrappedRoutes).toContain('GET /api/articles')
      expect(wrappedRoutes).toContain('POST /api/articles/:slug/favorite')
      expect(wrappedRoutes).toContain('DELETE /api/articles/:slug/favorite')
      expect(wrappedRoutes).toContain('GET /api/wrapped-a')
      expect(wrappedRoutes).toContain('POST /api/wrapped-b')
      expect(wrappedRoutes).toContain('PUT /api/wrapped-c')
      expect(wrappedRoutes).toContain('DELETE /api/wrapped-d')
      expect(wrappedRoutes).toContain('PATCH /api/wrapped-e')

      // Round-13 MEDIUM 4: aliased factory imports (`import { createArticleRouter as makeArticles }`),
      // local variable factory aliases (`const build = makeArticles`), and namespace imports
      // (`import * as articleExpress` + `const make = articleExpress.createArticleRouter`) MUST
      // retain all mounted factory and literal routes.
      const aliasedDir = join(dir, 'aliased-factories')
      mkdirSync(join(aliasedDir, 'api', 'src', 'App'), { recursive: true })
      mkdirSync(join(aliasedDir, 'api', 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(aliasedDir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "import { createArticleRouter as makeArticles } from '@molecule/api-resource-article/express'",
          'const h = () => {}',
          'const buildArticles = makeArticles',
          "const child = buildArticles({ enableFavorites: true }).get('/alias-extra', h)",
          'export default child',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(aliasedDir, 'api', 'src', 'handlers', 'articles-ns.ts'),
        [
          "import * as articleExpress from '@molecule/api-resource-article/express'",
          'const h = () => {}',
          'const make = articleExpress.createArticleRouter',
          "export default make({ enableFavorites: true }).post('/ns-extra', h)",
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(aliasedDir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import articleRouter from '../handlers/articles.js'",
          "import nsRouter from '../handlers/articles-ns.js'",
          'export const router = Router()',
          'router.use(articleRouter)',
          "router.use('/v2', nsRouter)",
        ].join('\n') + '\n',
      )
      const aliasedOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'aliased-check',
            path: aliasedDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      const aliasRoutes = aliasedOut.mountedRoutes?.['articles.ts'] ?? []
      expect(aliasRoutes).toContain('GET /api/articles')
      expect(aliasRoutes).toContain('POST /api/articles/:slug/favorite')
      expect(aliasRoutes).toContain('DELETE /api/articles/:slug/favorite')
      expect(aliasRoutes).toContain('GET /api/alias-extra')
      const nsRoutes = aliasedOut.mountedRoutes?.['articles-ns.ts'] ?? []
      expect(nsRoutes).toContain('GET /api/v2/articles')
      expect(nsRoutes).toContain('POST /api/v2/articles/:slug/favorite')
      expect(nsRoutes).toContain('DELETE /api/v2/articles/:slug/favorite')
      expect(nsRoutes).toContain('POST /api/v2/ns-extra')

      // Round-14 MEDIUM 7: exporting a chained router through another variable AND aliasing a
      // factory namespace (`const ns = articleExpress; const base = ns.createArticleRouter(...).get(...);
      // const exported = base.post(...); export default exported`) MUST preserve all factory + literal routes.
      const chainedAliasDir = join(dir, 'chained-alias-factories')
      mkdirSync(join(chainedAliasDir, 'api', 'src', 'App'), { recursive: true })
      mkdirSync(join(chainedAliasDir, 'api', 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(chainedAliasDir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "import * as articleExpress from '@molecule/api-resource-article/express'",
          'const h = () => {}',
          'const ns = articleExpress',
          "const base = ns.createArticleRouter({ enableFavorites: true }).get('/chain-a', h)",
          "const exported = base.post('/chain-b', h)",
          'export default exported',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(chainedAliasDir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import articleRouter from '../handlers/articles.js'",
          'const root = Router()',
          'const exportedRoot = root',
          'exportedRoot.use(articleRouter)',
          'export const router = exportedRoot',
        ].join('\n') + '\n',
      )
      const chainedAliasOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'chained-alias-check',
            path: chainedAliasDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      const chainedAliasRoutes = chainedAliasOut.mountedRoutes?.['articles.ts'] ?? []
      expect(chainedAliasRoutes).toContain('GET /api/articles')
      expect(chainedAliasRoutes).toContain('POST /api/articles/:slug/favorite')
      expect(chainedAliasRoutes).toContain('DELETE /api/articles/:slug/favorite')
      expect(chainedAliasRoutes).toContain('GET /api/chain-a')
      expect(chainedAliasRoutes).toContain('POST /api/chain-b')

      // Round-15 MEDIUM 6 + MEDIUM 7 + LOW 1:
      // - `.head()` and `.options()` chained before `.post()` preserve all factory + literal routes
      // - two separate router instances created from the same namespace (`r1` mounted, `r2` unmounted)
      //   NEVER alias each other, so `r2`'s routes are NOT advertised
      // - >6 sequential variable aliases (8 hops) propagate all factory + chained literal routes cleanly.
      const r15Dir = join(dir, 'r15-router-cases')
      mkdirSync(join(r15Dir, 'api', 'src', 'App'), { recursive: true })
      mkdirSync(join(r15Dir, 'api', 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(r15Dir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "import * as articleExpress from '@molecule/api-resource-article/express'",
          'const h = () => {}',
          'const ns = articleExpress',
          "const r1 = ns.createArticleRouter({ enableFavorites: true }).head('/ping', h).options('/opts', h).post('/after-head-opts', h)",
          "const r2 = ns.createArticleRouter({ enableFavorites: false }).get('/unmounted-sibling', h)",
          'void r2',
          'const a1 = r1',
          'const a2 = a1',
          'const a3 = a2',
          'const a4 = a3',
          'const a5 = a4',
          'const a6 = a5',
          'const a7 = a6',
          "const a8 = a7.put('/after-eight-aliases', h)",
          'export default a8',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r15Dir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import articleRouter from '../handlers/articles.js'",
          'export const router = Router()',
          'router.use(articleRouter)',
        ].join('\n') + '\n',
      )
      const r15Out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'r15-check',
            path: r15Dir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      const r15Routes = r15Out.mountedRoutes?.['articles.ts'] ?? []
      expect(r15Routes).toContain('GET /api/articles')
      expect(r15Routes).toContain('POST /api/articles/:slug/favorite')
      expect(r15Routes).toContain('DELETE /api/articles/:slug/favorite')
      expect(r15Routes).toContain('HEAD /api/ping')
      expect(r15Routes).toContain('OPTIONS /api/opts')
      expect(r15Routes).toContain('POST /api/after-head-opts')
      expect(r15Routes).toContain('PUT /api/after-eight-aliases')
      expect(r15Routes).not.toContain('GET /api/unmounted-sibling')

      // Round-16 MEDIUM 5: complete Node `http.METHODS` (`acl`, `query`, `m-search`, etc.) and
      // bracket-form calls (`['head']`, `['m-search']`, `['use']`, `ns['createArticleRouter']`)
      // MUST preserve all mounted factory and literal routes.
      const r16Dir = join(dir, 'r16-bracket-http-methods')
      mkdirSync(join(r16Dir, 'api', 'src', 'App'), { recursive: true })
      mkdirSync(join(r16Dir, 'api', 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(r16Dir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "import * as articleExpress from '@molecule/api-resource-article/express'",
          'const h = () => {}',
          "const base = articleExpress['createArticleRouter']({ enableFavorites: true })",
          "  .acl('/perm', h)",
          "  .query('/search-q', h)",
          "  ['m-search']('/discover', h)",
          "  ['head']('/bhead', h)",
          "  .post('/after-bracket', h)",
          'export default base',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r16Dir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import articleRouter from '../handlers/articles.js'",
          'export const router = Router()',
          "router['use'](articleRouter)",
        ].join('\n') + '\n',
      )
      const r16Out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'r16-check',
            path: r16Dir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-article'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      const r16Routes = r16Out.mountedRoutes?.['articles.ts'] ?? []
      expect(r16Routes).toContain('GET /api/articles')
      expect(r16Routes).toContain('POST /api/articles/:slug/favorite')
      expect(r16Routes).toContain('DELETE /api/articles/:slug/favorite')
      expect(r16Routes).toContain('ACL /api/perm')
      expect(r16Routes).toContain('QUERY /api/search-q')
      expect(r16Routes).toContain('M-SEARCH /api/discover')
      expect(r16Routes).toContain('HEAD /api/bhead')
      expect(r16Routes).toContain('POST /api/after-bracket')

      // Round-17 MEDIUM: aliased chained bracket mount (`const child = live; export default Router()['use']('/v1', child)`)
      // MUST preserve all 35+ Node HTTP methods registered on `live.ts` (parity with direct `live`).
      const r17Dir = join(dir, 'r17-aliased-bracket-use')
      mkdirSync(join(r17Dir, 'api', 'src', 'App'), { recursive: true })
      mkdirSync(join(r17Dir, 'api', 'src', 'handlers'), { recursive: true })
      const methodLines = nodeHttpMethods.map(
        (m, idx) => `router['${m.toLowerCase()}']('/m-${idx}', h)`,
      )
      writeFileSync(
        join(r17Dir, 'api', 'src', 'handlers', 'live.ts'),
        [
          "import { Router } from 'express'",
          'const h = () => {}',
          'const router = Router()',
          ...methodLines,
          'export default router',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r17Dir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import live from '../handlers/live.js'",
          'const child = live',
          "export default Router()['use']('/v1', child)",
        ].join('\n') + '\n',
      )
      const r17Out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'r17-check',
            path: r17Dir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      const r17Routes = r17Out.mountedRoutes?.['live.ts'] ?? []
      expect(r17Routes.length).toBe(nodeHttpMethods.length)
      for (let idx = 0; idx < nodeHttpMethods.length; idx++) {
        expect(r17Routes).toContain(`${nodeHttpMethods[idx]!} /api/v1/m-${idx}`)
      }

      // Round-18 MEDIUM: array mounts (`Router()['use']('/v1', [child])`) AND direct local alias
      // re-exports (`const child = live; export default child`) MUST preserve all mounted routes.
      for (const [subName, routerSrc, expectedPrefix] of [
        [
          'r18-array-mount',
          [
            "import { Router } from 'express'",
            "import live from '../handlers/live.js'",
            'const child = live',
            "export default Router()['use']('/v1', [child])",
          ].join('\n') + '\n',
          '/v1',
        ],
        [
          'r18-exported-alias',
          [
            "import live from '../handlers/live.js'",
            'const child = live',
            'export default child',
          ].join('\n') + '\n',
          '',
        ],
      ] as const) {
        const r18Dir = join(dir, subName)
        mkdirSync(join(r18Dir, 'api', 'src', 'App'), { recursive: true })
        mkdirSync(join(r18Dir, 'api', 'src', 'handlers'), { recursive: true })
        writeFileSync(
          join(r18Dir, 'api', 'src', 'handlers', 'live.ts'),
          [
            "import { Router } from 'express'",
            'const h = () => {}',
            'const router = Router()',
            ...methodLines,
            'export default router',
          ].join('\n') + '\n',
        )
        writeFileSync(join(r18Dir, 'api', 'src', 'App', 'router.ts'), routerSrc)
        const r18Out = JSON.parse(
          compactScaffoldResult(
            JSON.stringify({
              ok: true,
              project: subName,
              path: r18Dir,
              type: 'full-stack',
              framework: 'react',
              packages: ['@molecule/api-database-sqlite'],
            }),
            regFile,
          ),
        ) as { mountedRoutes?: Record<string, string[]> }
        const r18Routes = r18Out.mountedRoutes?.['live.ts'] ?? []
        expect(r18Routes.length, subName).toBe(nodeHttpMethods.length)
        for (let idx = 0; idx < nodeHttpMethods.length; idx++) {
          expect(r18Routes, subName).toContain(
            `${nodeHttpMethods[idx]!} /api${expectedPrefix}/m-${idx}`,
          )
        }
      }

      // Round-19 MEDIUM 2 & 3:
      // - `.use(['/v1', '/v2'], [child])` expands ONLY `/api/v1/...` and `/api/v2/...` (never bare `/api/ping`)
      // - chained `router.route('/ping').get(h).post(h)` and `router['route']('/alt')['put'](h)` are captured.
      const r19Dir = join(dir, 'r19-array-prefix-and-route')
      mkdirSync(join(r19Dir, 'api', 'src', 'App'), { recursive: true })
      mkdirSync(join(r19Dir, 'api', 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(r19Dir, 'api', 'src', 'handlers', 'ping.ts'),
        [
          "import { Router } from 'express'",
          'const h = () => {}',
          'const router = Router()',
          "router.route('/ping').get(h).post(h)",
          "router['route']('/alt')['put'](h)",
          'export default router',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r19Dir, 'api', 'src', 'handlers', 'comments.ts'),
        [
          "import { createCommentRouter } from '@molecule/api-resource-comment/express'",
          'export default createCommentRouter({})',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(r19Dir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import pingRouter from '../handlers/ping.js'",
          "import commentRouter from '../handlers/comments.js'",
          'const child = pingRouter',
          'export const router = Router()',
          "router.use(['/v1', '/v2'], [child])",
          "router.use('/v1', commentRouter)",
        ].join('\n') + '\n',
      )
      const r19Out = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'r19-check',
            path: r19Dir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-comment'],
          }),
          regFile,
        ),
      ) as { mountedRoutes?: Record<string, string[]>; editPoints: { api?: string } }
      const pingRoutes = r19Out.mountedRoutes?.['ping.ts'] ?? []
      expect(pingRoutes).toContain('GET /api/v1/ping')
      expect(pingRoutes).toContain('POST /api/v1/ping')
      expect(pingRoutes).toContain('PUT /api/v1/alt')
      expect(pingRoutes).toContain('GET /api/v2/ping')
      expect(pingRoutes).toContain('POST /api/v2/ping')
      expect(pingRoutes).toContain('PUT /api/v2/alt')
      expect(pingRoutes).not.toContain('GET /api/ping')
      expect(pingRoutes).not.toContain('POST /api/ping')
      // Round-19 MEDIUM 4: `editPoints.api` preserves the `/v1` mount prefix for `createCommentRouter({})`.
      expect(r19Out.mountedRoutes?.['comments.ts']).toContain(
        'GET /api/v1/:resourceType/:resourceId/comments',
      )
      expect(r19Out.editPoints.api).toContain('/api/v1/:resourceType/:resourceId/comments')
      expect(r19Out.editPoints.api).not.toContain('/api/:resourceType/:resourceId/comments')

      // Round-19 MEDIUM 5: real registry resources never get fabricated `{total,limit,offset}`!
      // `@molecule/api-resource-address` returns `{data:Address[]}`, `@molecule/api-resource-tag`
      // returns bare `Tag[]` (not `{total,limit,offset}`), while installed paginated resources report
      // their actual `Paginated*` fields (`total,limit,offset` vs `total,page,limit`).
      const realRegPath = join(process.cwd(), 'registry.json')
      const addrTagOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'addr-tag',
            type: 'api',
            packages: [
              '@molecule/api-database-sqlite',
              '@molecule/api-resource-address',
              '@molecule/api-resource-tag',
            ],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(addrTagOut.editPoints.api).toContain('Address:list->{data:Address[]}')
      expect(addrTagOut.editPoints.api).not.toContain('Address[],total,limit,offset')
      expect(addrTagOut.editPoints.api).not.toContain('Tag[],total,limit,offset')

      // Installed packages report exact response shapes from `dist/handlers/` and `dist/types.d.ts`:
      // - `booking` (not in registry Paginated declarations): `{data:Booking[],total,page,limit}`
      // - `tag` (`findMany` + `res.json(tags)`): bare `Tag[]`
      // - `product` (`res.json({ data: products.map(...), page, perPage })`): `{data:Product[],page,perPage}`
      // - `address` (`listAddresses` returns `Promise<Address[]>` but handler wraps in `{ data: addresses }`): `{data:Address[]}`
      const installedEnvDir = join(dir, 'r19-installed-envelopes')
      for (const pkgName of [
        'api-resource-booking',
        'api-resource-tag',
        'api-resource-product',
        'api-resource-address',
      ]) {
        const pkgRoot = join(installedEnvDir, 'api', 'node_modules', '@molecule', pkgName)
        mkdirSync(join(pkgRoot, 'dist', 'handlers'), { recursive: true })
        writeFileSync(
          join(pkgRoot, 'package.json'),
          JSON.stringify({ name: `@molecule/${pkgName}`, version: '1.0.0' }),
        )
      }
      writeFileSync(
        join(
          installedEnvDir,
          'api',
          'node_modules',
          '@molecule',
          'api-resource-booking',
          'dist',
          'handlers',
          'getBookings.js',
        ),
        `export async function getBookings(req, res) {\n  const result = { data: rows, total, page, limit };\n  res.json(result);\n}\n`,
      )
      writeFileSync(
        join(
          installedEnvDir,
          'api',
          'node_modules',
          '@molecule',
          'api-resource-tag',
          'dist',
          'handlers',
          'list.js',
        ),
        `import { findMany } from '@molecule/api-database';\nexport async function list(_req, res) {\n  const tags = await findMany('tags', {});\n  res.json(tags);\n}\n`,
      )
      writeFileSync(
        join(
          installedEnvDir,
          'api',
          'node_modules',
          '@molecule',
          'api-resource-product',
          'dist',
          'handlers',
          'list.js',
        ),
        `export async function list(_req, res) {\n  res.json({ data: products.map(normalizePrice), page, perPage });\n}\n`,
      )
      writeFileSync(
        join(
          installedEnvDir,
          'api',
          'node_modules',
          '@molecule',
          'api-resource-address',
          'dist',
          'service.d.ts',
        ),
        'export declare function listAddresses(userId: string): Promise<Address[]>;\n',
      )
      writeFileSync(
        join(
          installedEnvDir,
          'api',
          'node_modules',
          '@molecule',
          'api-resource-address',
          'dist',
          'handlers',
          'list.js',
        ),
        `export async function list(_req, res) {\n  const addresses = await listAddresses(userId);\n  res.json({ data: addresses });\n}\n`,
      )
      const installedEnvOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'installed-env',
            path: installedEnvDir,
            type: 'full-stack',
            framework: 'react',
            packages: [
              '@molecule/api-database-sqlite',
              '@molecule/api-resource-booking',
              '@molecule/api-resource-tag',
              '@molecule/api-resource-product',
              '@molecule/api-resource-address',
            ],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(installedEnvOut.editPoints.api).toContain(
        'Booking:list->{data:Booking[],total,page,limit}',
      )
      expect(installedEnvOut.editPoints.api).toContain('Tag:list->Tag[]')
      expect(installedEnvOut.editPoints.api).toContain(
        'Product:list->{data:Product[],page,perPage}',
      )
      expect(installedEnvOut.editPoints.api).toContain('Address:list->{data:Address[]}')
      expect(installedEnvOut.editPoints.api).not.toContain('Tag[],total,limit,offset')
      expect(installedEnvOut.editPoints.api).not.toContain('Booking[],total,limit,offset')
      expect(installedEnvOut.editPoints.api).not.toContain('Address[],total,limit,offset')

      // Round-19 MEDIUM 6: app-only scaffold (`type: 'app'`) NEVER invents port 4000, a backend
      // server, or SQLite migrations!
      const appOnlyOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'web-only',
            type: 'app',
            framework: 'react',
            packages: ['@molecule/app-ui-react'],
          }),
          realRegPath,
        ),
      ) as {
        ports?: Record<string, number>
        trust: string
        editPoints: { api?: string; migrations?: string; app?: string; verify?: string }
      }
      expect(appOnlyOut.ports).toEqual({ app: 3000 })
      expect(appOnlyOut.editPoints.api).toBeUndefined()
      expect(appOnlyOut.editPoints.migrations).toBeUndefined()
      expect(appOnlyOut.trust).toContain(':3000')
      expect(appOnlyOut.trust).not.toContain(':4000')
      expect(appOnlyOut.trust).not.toContain('SQLITE_PATH')
      expect(appOnlyOut.trust).not.toContain('migrations(')
      expect(appOnlyOut.editPoints.verify).not.toContain('SQLITE_PATH')
      expect(appOnlyOut.editPoints.verify).not.toContain('DATABASE_URL')

      // Round-20 MEDIUM 3: const array prefix alias (`const prefixes = ['/v1', '/v2']; router.use(prefixes, [child])`)
      // expands both prefixes cleanly and NEVER falls back to unprefixed `/api/ping`.
      const aliasPrefixDir = join(dir, 'r20-alias-prefixes')
      mkdirSync(join(aliasPrefixDir, 'src', 'App'), { recursive: true })
      mkdirSync(join(aliasPrefixDir, 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(aliasPrefixDir, 'src', 'handlers', 'ping.ts'),
        `import { Router } from 'express'\nconst r = Router()\nr.get('/ping', (_req, res) => res.json({ ok: true }))\nexport default r\n`,
      )
      writeFileSync(
        join(aliasPrefixDir, 'src', 'handlers', 'index.ts'),
        `import { Router } from 'express'\nimport ping from './ping.js'\nconst basePrefixes = ['/v1', '/v2'] as const\nconst prefixes = basePrefixes\nconst child = ping\nconst router = Router()\nrouter.use(prefixes, [child])\nexport default router\n`,
      )
      writeFileSync(
        join(aliasPrefixDir, 'src', 'App', 'router.ts'),
        `import { Router } from 'express'\nimport handlers from '../handlers/index.js'\nexport const router = Router()\nrouter.use(handlers)\n`,
      )
      const aliasPrefixOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'alias-prefix-api',
            path: aliasPrefixDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite'],
          }),
          realRegPath,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(aliasPrefixOut.mountedRoutes?.['ping.ts']).toContain('GET /api/v1/ping')
      expect(aliasPrefixOut.mountedRoutes?.['ping.ts']).toContain('GET /api/v2/ping')
      expect(aliasPrefixOut.mountedRoutes?.['ping.ts']).not.toContain('GET /api/ping')

      // Round-20 MEDIUM 4: a `Book` handler returning `await listBooks()` typed `Promise<Book[]>`
      // alongside an unrelated `PaginatedReviews { data: Review[]; total: number }` (or even a
      // generic `PaginatedResult<T>`) MUST report bare `Book:list->Book[]` and NEVER fabricate
      // `Book:list->{data:Book[],total}` from an unrelated `Paginated*` interface!
      const unrelatedPagRegPath = join(dir, 'r20-book-registry.json')
      writeFileSync(
        unrelatedPagRegPath,
        JSON.stringify({
          packages: {
            '@molecule/api-resource-book': {
              type: 'resource',
              category: 'book',
              routes: [{ method: 'get', path: '/books', handler: 'list' }],
              responseRecord: {
                name: 'Book',
                fields: [
                  { name: 'id', type: 'string' },
                  { name: 'title', type: 'string' },
                ],
              },
              declarations: {
                PaginatedReviews:
                  'export interface PaginatedReviews { data: Review[]; total: number; }',
              },
            },
            '@molecule/api-resource-shelf': {
              type: 'resource',
              category: 'shelf',
              routes: [{ method: 'get', path: '/shelves', handler: 'list' }],
              responseRecord: {
                name: 'Shelf',
                fields: [{ name: 'id', type: 'string' }],
              },
              declarations: {
                PaginatedReviews:
                  'export interface PaginatedReviews { data: Review[]; total: number; }',
              },
            },
          },
        }),
      )
      const bookDir = join(dir, 'r20-book-app')
      const bookPkgRoot = join(bookDir, 'api', 'node_modules', '@molecule', 'api-resource-book')
      mkdirSync(join(bookPkgRoot, 'dist', 'handlers'), { recursive: true })
      writeFileSync(
        join(bookPkgRoot, 'package.json'),
        JSON.stringify({ name: '@molecule/api-resource-book', version: '1.0.0' }),
      )
      writeFileSync(
        join(bookPkgRoot, 'dist', 'handlers', 'list.js'),
        `import { listBooks } from '../service.js';\nexport async function list(_req, res) {\n  res.json(await listBooks({ limit: 20 }));\n}\n`,
      )
      writeFileSync(
        join(bookPkgRoot, 'dist', 'service.d.ts'),
        `export declare function listBooks(opts?: { limit?: number }): Promise<Book[]>;\n`,
      )
      writeFileSync(
        join(bookPkgRoot, 'dist', 'types.d.ts'),
        `export interface Book { id: string; title: string; }\nexport interface Review { id: string; rating: number; }\nexport interface PaginatedReviews { data: Review[]; total: number; }\nexport interface PaginatedResult<T> { data: T[]; total: number; }\n`,
      )
      const bookOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'book-app',
            path: bookDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-book', '@molecule/api-resource-shelf'],
          }),
          unrelatedPagRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(bookOut.editPoints.api).toContain('Book:list->Book[]')
      expect(bookOut.editPoints.api).not.toContain('Book:list->{data:Book[],total}')
      expect(bookOut.editPoints.api).not.toContain('Shelf:list->{data:Shelf[],total}')

      // Round-21 HIGH 8: meta-frameworks (nextjs, astro, nuxt, sveltekit, react-native-web) MUST
      // recommend their real UI package from registry.json (NEVER nonexistent `@molecule/app-ui-nextjs`).
      for (const [fw, expectedUiPkg] of [
        ['nextjs', '@molecule/app-ui-react'],
        ['astro', '@molecule/app-ui-react'],
        ['nuxt', '@molecule/app-ui-vue'],
        ['sveltekit', '@molecule/app-ui-svelte'],
        ['react-native-web', '@molecule/app-ui-react-native'],
      ] as const) {
        const fwOut = JSON.parse(
          compactScaffoldResult(
            JSON.stringify({
              ok: true,
              project: `fw-${fw}`,
              type: 'app',
              framework: fw,
              packages: [expectedUiPkg],
            }),
            realRegPath,
          ),
        ) as { contracts?: { ui?: string; forms?: string }; editPoints: { app?: string } }
        expect(fwOut.contracts?.ui).toContain(expectedUiPkg)
        expect(fwOut.contracts?.ui).not.toContain(`@molecule/app-ui-${fw}`)
        expect(fwOut.editPoints.app).toContain(expectedUiPkg)
        expect(fwOut.editPoints.app).not.toContain(`@molecule/app-ui-${fw}`)
      }

      // Round-21 MEDIUM 2: standalone feature factory (`createArticleFollowsRouter()`) mounted at `/v1`
      // emits ONLY its feed route (`GET /api/v1/articles/feed`), NEVER the 6 unrelated main article routes.
      const standaloneFeatDir = join(dir, 'r21-standalone-follows')
      mkdirSync(join(standaloneFeatDir, 'src', 'App'), { recursive: true })
      mkdirSync(join(standaloneFeatDir, 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(standaloneFeatDir, 'src', 'handlers', 'follows.ts'),
        `import { createArticleFollowsRouter } from '@molecule/api-resource-article/express'\nexport default createArticleFollowsRouter()\n`,
      )
      writeFileSync(
        join(standaloneFeatDir, 'src', 'handlers', 'index.ts'),
        `import { Router } from 'express'\nimport follows from './follows.js'\nconst router = Router()\nrouter.use('/v1', follows)\nexport default router\n`,
      )
      writeFileSync(
        join(standaloneFeatDir, 'src', 'App', 'router.ts'),
        `import { Router } from 'express'\nimport handlers from '../handlers/index.js'\nexport const router = Router()\nrouter.use(handlers)\n`,
      )
      const standaloneFeatOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'follows-only',
            path: standaloneFeatDir,
            type: 'api',
            packages: ['@molecule/api-resource-article'],
          }),
          realRegPath,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(standaloneFeatOut.mountedRoutes?.['follows.ts']).toEqual(['GET /api/v1/articles/feed'])

      // Round-21 MEDIUM 3: block-scoped `{ const prefixes = ['/a', '/b']; router.use(prefixes, [child]) }`
      // resolves lexically scoped prefixes cleanly without falling back to unprefixed `/api/ping`.
      const blockPrefixDir = join(dir, 'r21-block-prefixes')
      mkdirSync(join(blockPrefixDir, 'src', 'App'), { recursive: true })
      mkdirSync(join(blockPrefixDir, 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(blockPrefixDir, 'src', 'handlers', 'ping.ts'),
        `import { Router } from 'express'\nconst r = Router()\nr.get('/ping', (_req, res) => res.json({ ok: true }))\nexport default r\n`,
      )
      writeFileSync(
        join(blockPrefixDir, 'src', 'handlers', 'index.ts'),
        `import { Router } from 'express'\nimport ping from './ping.js'\nconst child = ping\nconst router = Router()\n{\n  const prefixes = ['/a', '/b']\n  router.use(prefixes, [child])\n}\nexport default router\n`,
      )
      writeFileSync(
        join(blockPrefixDir, 'src', 'App', 'router.ts'),
        `import { Router } from 'express'\nimport handlers from '../handlers/index.js'\nexport const router = Router()\nrouter.use(handlers)\n`,
      )
      const blockPrefixOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'block-prefix-api',
            path: blockPrefixDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite'],
          }),
          realRegPath,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(blockPrefixOut.mountedRoutes?.['ping.ts']).toContain('GET /api/a/ping')
      expect(blockPrefixOut.mountedRoutes?.['ping.ts']).toContain('GET /api/b/ping')
      expect(blockPrefixOut.mountedRoutes?.['ping.ts']).not.toContain('GET /api/ping')

      // Round-21 MEDIUM 4: commented-out `// res.json({ data: rows, total })` AND `.map(x => x)`
      // on a bare-array `Book` handler still report `Book:list->Book[]` (NEVER fabricating pagination).
      writeFileSync(
        join(bookPkgRoot, 'dist', 'handlers', 'list.js'),
        `import { listBooks } from '../service.js';\n// res.json({ data: rows, total })\nexport async function list(_req, res) {\n  const books = await listBooks({ limit: 20 });\n  res.json(books.map((b) => b));\n}\n`,
      )
      const bookCommentMapOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'book-comment-map',
            path: bookDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-book'],
          }),
          unrelatedPagRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(bookCommentMapOut.editPoints.api).toContain('Book:list->Book[]')
      expect(bookCommentMapOut.editPoints.api).not.toContain('Book:list->{data:Book[],total}')

      // Round-21 MEDIUM 5: failed installs NEVER claim "Installed scaffold." and ALWAYS preserve
      // `installFailure` and `pendingSetup` even under extreme diagnostic budget pressure!
      const failedInstallRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'failed-install',
          type: 'full-stack',
          framework: 'react',
          installSkipped: false,
          installFailure: 'ERESOLVE could not resolve dependency tree',
          pendingSetup: ['npm install'],
          packages: ['@molecule/api-database-sqlite'],
        }),
        realRegPath,
      )
      const failedInstallOut = JSON.parse(failedInstallRaw) as {
        trust: string
        installFailure?: string
        pendingSetup?: string[]
      }
      expect(failedInstallOut.trust).not.toContain('Installed scaffold.')
      expect(failedInstallOut.trust).toContain('install failed')
      expect(failedInstallOut.installFailure).toContain('ERESOLVE')
      expect(failedInstallOut.pendingSetup).toEqual(['npm install'])

      const pressuredFailedRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'pressured-failed-install',
          type: 'full-stack',
          framework: 'react',
          installSkipped: false,
          installFailure: 'ERESOLVE conflict on package foo',
          pendingSetup: ['npm install', `extra: ${'z'.repeat(9_000)}`],
          warnings: [`warn: ${'w'.repeat(9_000)}`],
          error: Object.fromEntries(
            Array.from({ length: 40 }, (_, i) => [`k_${i}_${'x'.repeat(200)}`, 'v'.repeat(300)]),
          ),
          packages: ['@molecule/api-database-sqlite'],
        }),
        realRegPath,
      )
      expect(pressuredFailedRaw.length).toBeLessThanOrEqual(7_800)
      const pressuredFailedOut = JSON.parse(pressuredFailedRaw) as {
        installFailure?: string
        pendingSetup?: string[]
      }
      expect(pressuredFailedOut.installFailure).toContain('ERESOLVE')
      expect(JSON.stringify(pressuredFailedOut.pendingSetup)).toContain('npm install')

      // Round-22 MEDIUM 5: property-call standalone factory `createArticleRouter.follows()` mounted
      // at `/v1` reports ONLY `GET /api/v1/articles/feed` (matching `createArticleFollowsRouter()`).
      const propFactoryDir = join(dir, 'r22-prop-follows')
      mkdirSync(join(propFactoryDir, 'src', 'App'), { recursive: true })
      mkdirSync(join(propFactoryDir, 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(propFactoryDir, 'src', 'handlers', 'follows.ts'),
        `import { createArticleRouter } from '@molecule/api-resource-article/express'\nexport default createArticleRouter.follows()\n`,
      )
      writeFileSync(
        join(propFactoryDir, 'src', 'handlers', 'index.ts'),
        `import { Router } from 'express'\nimport follows from './follows.js'\nconst router = Router()\nrouter.use('/v1', follows)\nexport default router\n`,
      )
      writeFileSync(
        join(propFactoryDir, 'src', 'App', 'router.ts'),
        `import { Router } from 'express'\nimport handlers from '../handlers/index.js'\nexport const router = Router()\nrouter.use(handlers)\n`,
      )
      const propFactoryOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'prop-follows-only',
            path: propFactoryDir,
            type: 'api',
            packages: ['@molecule/api-resource-article'],
          }),
          realRegPath,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(propFactoryOut.mountedRoutes?.['follows.ts']).toEqual(['GET /api/v1/articles/feed'])

      // Round-22 MEDIUM 6: handler envelope inference is strictly function-scoped, so an unrelated
      // later function declaring `const rows = { data: [], total: 0 }` NEVER corrupts `list`'s `findMany()`.
      writeFileSync(
        join(bookPkgRoot, 'dist', 'handlers', 'list.js'),
        [
          "import { findMany } from '@molecule/api-database';",
          'export async function list(_req, res) {',
          "  const rows = await findMany('books', {});",
          '  res.json(rows);',
          '}',
          'function unrelatedLaterHelper() {',
          '  const rows = { data: [], total: 0 };',
          '  return rows;',
          '}',
          '',
        ].join('\n'),
      )
      const bookScopedOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'book-scoped',
            path: bookDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-resource-book'],
          }),
          unrelatedPagRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(bookScopedOut.editPoints.api).toContain('Book:list->Book[]')
      expect(bookScopedOut.editPoints.api).not.toContain('Book:list->{data:Book[],total}')

      // Round-22 MEDIUM 7: oversized 8,000-char `injectFailure.api` stays preserved (never dropped)
      // and NEVER reports `"Installed scaffold."`.
      const injectFailedRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'inject-failed',
          type: 'full-stack',
          framework: 'react',
          installSkipped: false,
          injectFailure: { api: `ERR_INJECT: ${'e'.repeat(8_000)}` },
          packages: ['@molecule/api-database-sqlite'],
        }),
        realRegPath,
      )
      expect(injectFailedRaw.length).toBeLessThanOrEqual(7_800)
      const injectFailedOut = JSON.parse(injectFailedRaw) as {
        trust?: string
        injectFailure?: { api?: string }
      }
      expect(injectFailedOut.trust ?? '').not.toContain('Installed scaffold.')
      expect(injectFailedOut.trust ?? '').toContain('inject failed')
      expect(injectFailedOut.injectFailure?.api).toContain('ERR_INJECT:')

      // Round-22 MEDIUM 8: Svelte and SvelteKit point at `src/lib/locales/en/ui.ts` (matching registry.json).
      for (const fw of ['svelte', 'sveltekit'] as const) {
        const svelteOut = JSON.parse(
          compactScaffoldResult(
            JSON.stringify({
              ok: true,
              project: `fw-${fw}`,
              type: 'full-stack',
              framework: fw,
              packages: ['@molecule/api-database-sqlite', '@molecule/app-ui-svelte'],
            }),
            realRegPath,
          ),
        ) as { contracts?: { forms?: string }; editPoints: { app?: string } }
        expect(svelteOut.contracts?.forms).toContain('app/src/lib/locales/en/ui.ts')
        expect(svelteOut.editPoints.app).toContain('app/src/lib/locales/en/ui.ts')
        expect(svelteOut.editPoints.app).not.toContain('app/src/locales/en/ui.ts')
      }

      // Round-22 MEDIUM 9: `status-page-edge` (Cloudflare Workers) receives Wrangler/KV guidance
      // with ZERO Node Express `npm start`, SQLite migrations, or `startTestApi` instructions.
      const edgeOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'edge-status',
            type: 'status-page-edge',
            packages: ['@molecule/api-monitoring'],
          }),
          realRegPath,
        ),
      ) as {
        ports?: Record<string, number>
        trust: string
        editPoints: { worker?: string; api?: string; migrations?: string; verify?: string }
      }
      expect(edgeOut.ports).toEqual({ worker: 8787 })
      expect(edgeOut.trust).toContain('Cloudflare Workers')
      expect(edgeOut.trust).toContain('wrangler dev')
      expect(edgeOut.trust).not.toContain('npm start')
      expect(edgeOut.trust).not.toContain('SQLITE_PATH')
      expect(edgeOut.trust).not.toContain(':4000')
      expect(edgeOut.editPoints.worker).toContain('wrangler.toml')
      expect(edgeOut.editPoints.api).toBeUndefined()
      expect(edgeOut.editPoints.migrations).toBeUndefined()
      expect(edgeOut.editPoints.verify).not.toContain('startTestApi')

      // Round-23 MEDIUM 3: list handler returning `{ items: [] }` followed by a `stats` handler
      // returning `{ data: [], total: 0 }` MUST NOT cross handler boundaries to fabricate
      // `Tag:list->{data:Tag[],total}`.
      const siblingHandlerDir = join(dir, 'r23-sibling-handler')
      const tagPkgRoot = join(
        siblingHandlerDir,
        'api',
        'node_modules',
        '@molecule',
        'api-resource-tag',
      )
      mkdirSync(join(tagPkgRoot, 'dist', 'handlers'), { recursive: true })
      writeFileSync(
        join(tagPkgRoot, 'package.json'),
        JSON.stringify({ name: '@molecule/api-resource-tag', version: '1.0.0' }),
      )
      writeFileSync(
        join(tagPkgRoot, 'dist', 'handlers', 'list.js'),
        [
          'export async function list(_req, res) {',
          '  res.json({ items: [] });',
          '}',
          'export async function stats(_req, res) {',
          '  res.json({ data: [], total: 0 });',
          '}',
          '',
        ].join('\n'),
      )
      const siblingHandlerOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'sibling-handler',
            path: siblingHandlerDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-tag'],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(siblingHandlerOut.editPoints.api).not.toContain('Tag:list->{data:Tag[],total}')

      // Round-23 MEDIUM 4: mounting `createArticleRouter({ enableFeed: true })` at `/v1` AND
      // `followsRouter` (`createArticleFollowsRouter()`) at `/v2` preserves BOTH feed routes.
      const dualFeedDir = join(dir, 'r23-dual-feed')
      mkdirSync(join(dualFeedDir, 'src', 'App'), { recursive: true })
      mkdirSync(join(dualFeedDir, 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(dualFeedDir, 'src', 'handlers', 'articles.ts'),
        [
          "import { createArticleFollowsRouter, createArticleRouter } from '@molecule/api-resource-article/express'",
          'export default createArticleRouter({ enableFeed: true })',
          'export const followsRouter = createArticleFollowsRouter()',
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(dualFeedDir, 'src', 'handlers', 'index.ts'),
        [
          "import { Router } from 'express'",
          "import articles, { followsRouter } from './articles.js'",
          'const router = Router()',
          "router.use('/v1', articles)",
          "router.use('/v2', followsRouter)",
          'export default router',
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(dualFeedDir, 'src', 'App', 'router.ts'),
        "import { Router } from 'express'\nimport handlers from '../handlers/index.js'\nexport const router = Router()\nrouter.use(handlers)\n",
      )
      const dualFeedOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'dual-feed',
            path: dualFeedDir,
            type: 'api',
            packages: ['@molecule/api-resource-article'],
          }),
          realRegPath,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(dualFeedOut.mountedRoutes?.['articles.ts']).toContain('GET /api/v1/articles/feed')
      expect(dualFeedOut.mountedRoutes?.['articles.ts']).toContain('GET /api/v2/articles/feed')

      // Round-23 MEDIUM 5: Svelte/SvelteKit keep resources at `src/resources/*.ts` AND pick the
      // actual locale on disk (e.g. French-only `app/src/lib/locales/fr/ui.ts`) instead of `en`.
      const frSvelteDir = join(dir, 'r23-fr-svelte')
      mkdirSync(join(frSvelteDir, 'app', 'src', 'lib', 'locales', 'fr'), { recursive: true })
      mkdirSync(join(frSvelteDir, 'app', 'src', 'resources'), { recursive: true })
      writeFileSync(
        join(frSvelteDir, 'app', 'src', 'lib', 'locales', 'fr', 'ui.ts'),
        'export const ui = {}\n',
      )
      const frSvelteOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'fr-svelte',
            path: frSvelteDir,
            type: 'full-stack',
            framework: 'svelte',
            packages: ['@molecule/api-database-sqlite', '@molecule/app-ui-svelte'],
          }),
          realRegPath,
        ),
      ) as {
        contracts?: { forms?: string }
        editMap?: { app?: string[] }
        editPoints: { app?: string }
      }
      expect(frSvelteOut.contracts?.forms).toContain('app/src/lib/locales/fr/ui.ts')
      expect(frSvelteOut.editPoints.app).toContain('app/src/lib/locales/fr/ui.ts')
      expect(frSvelteOut.editPoints.app).toContain('app/src/resources/*.ts')
      expect(frSvelteOut.editPoints.app).not.toContain('app/src/lib/resources')
      expect(frSvelteOut.editPoints.app).not.toContain('locales/en/ui.ts')
      expect(frSvelteOut.editMap?.app).toContain('app/src/lib/locales/fr/ui.ts')

      // Round-23 MEDIUM 6: Cloudflare API scaffold (`wrangler.jsonc` + `src/server.ts` + D1) stays
      // on API port 4000 / `src/server.ts` / D1 (NOT misclassified as `status-page-edge` KV :8787).
      const cfApiDir = join(dir, 'r23-cf-api')
      mkdirSync(join(cfApiDir, 'src'), { recursive: true })
      writeFileSync(
        join(cfApiDir, 'wrangler.jsonc'),
        '{\n  "name": "cf-api",\n  "main": "./src/server.ts",\n  "d1_databases": [{ "binding": "DB" }]\n}\n',
      )
      writeFileSync(
        join(cfApiDir, 'src', 'server.ts'),
        'export default { fetch() { return new Response("ok") } }\n',
      )
      const cfApiOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'cf-api',
            path: cfApiDir,
            type: 'api',
            packages: ['@molecule/api-database-d1'],
          }),
          realRegPath,
        ),
      ) as {
        ports?: Record<string, number>
        trust: string
        editMap?: { api?: string[]; worker?: string[] }
        editPoints: { api?: string; worker?: string }
      }
      expect(cfApiOut.ports).toEqual({ api: 4000 })
      expect(cfApiOut.trust).toContain('Cloudflare D1')
      expect(cfApiOut.trust).not.toContain('8787')
      expect(cfApiOut.trust).not.toContain('STATUS_KV')
      expect(cfApiOut.editMap?.api).toContain('src/server.ts')
      expect(cfApiOut.editMap?.api).toContain('wrangler.jsonc')
      expect(cfApiOut.editPoints.worker).toBeUndefined()
      expect(cfApiOut.editPoints.api).toContain('Cloudflare Workers/D1')

      // Round-23 MEDIUM 7: custom auth contract (`auth-contract.json` mounting `POST /sessions`)
      // MUST NOT emit hardcoded `/users/log-in` instructions.
      const customAuthDir = join(dir, 'r23-custom-auth')
      mkdirSync(join(customAuthDir, 'api', 'src', 'App'), { recursive: true })
      writeFileSync(
        join(customAuthDir, 'auth-contract.json'),
        JSON.stringify({
          routes: [
            { method: 'post', path: '/accounts', handler: 'create' },
            { method: 'post', path: '/sessions', handler: 'logIn' },
            { method: 'get', path: '/sessions/current', handler: 'readSelf' },
          ],
          response: { envelope: 'session', accessTokenField: 'sessionToken' },
        }),
      )
      const customAuthOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'custom-auth',
            path: customAuthDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { trust: string }
      expect(customAuthOut.trust).toContain('POST /api/accounts')
      expect(customAuthOut.trust).toContain('POST /api/sessions')
      expect(customAuthOut.trust).toContain('GET /api/sessions/current')
      expect(customAuthOut.trust).toContain('token:sessionToken')
      expect(customAuthOut.trust).not.toContain('/users/log-in')
      expect(customAuthOut.trust).not.toContain('POST /accounts')
      // Round-24 MEDIUM 6 + Round-28 MEDIUM 2: custom `/accounts` + `session.sessionToken`
      // contract MUST NOT recommend stock `signupUser` and MUST normalize `/accounts` to
      // server-root `/api/accounts` in `apiTestRule`.
      const customAuthFull = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'custom-auth-full',
            path: customAuthDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(customAuthFull.editPoints.api).not.toContain('signupUser(')
      expect(customAuthFull.editPoints.api).toContain('POST /api/accounts')
      expect(customAuthFull.editPoints.api).not.toContain('POST /accounts')

      // Round-24 MEDIUM 4: renamed Express response parameter (`list(req, response)`) MUST NOT
      // fall through to a sibling `stats(req, res)` handler returning `{ data: [], total: 0 }`.
      writeFileSync(
        join(tagPkgRoot, 'dist', 'handlers', 'list.js'),
        [
          'export async function list(_req, response) {',
          '  response.json({ items: [] });',
          '}',
          'export async function stats(_req, res) {',
          '  res.json({ data: [], total: 0 });',
          '}',
          '',
        ].join('\n'),
      )
      const renamedResOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'renamed-res-param',
            path: siblingHandlerDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-tag'],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(renamedResOut.editPoints.api).not.toContain('Tag:list->{data:Tag[],total}')

      // Round-24 MEDIUM 5: mounted custom auth routes (`auth.ts` mounting `POST /sessions` at `/v2`
      // WITHOUT `auth-contract.json`) report `/api/v2/sessions` in `trust` instead of `/users/log-in`.
      const mountedAuthDir = join(dir, 'r24-mounted-auth')
      mkdirSync(join(mountedAuthDir, 'src', 'App'), { recursive: true })
      mkdirSync(join(mountedAuthDir, 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(mountedAuthDir, 'src', 'handlers', 'auth.ts'),
        `import { Router } from 'express'\nconst r = Router()\nr.post('/sessions', (_req, res) => res.json({ ok: true }))\nexport default r\n`,
      )
      writeFileSync(
        join(mountedAuthDir, 'src', 'handlers', 'index.ts'),
        `import { Router } from 'express'\nimport auth from './auth.js'\nconst router = Router()\nrouter.use('/v2', auth)\nexport default router\n`,
      )
      writeFileSync(
        join(mountedAuthDir, 'src', 'App', 'router.ts'),
        `import { Router } from 'express'\nimport handlers from '../handlers/index.js'\nexport const router = Router()\nrouter.use(handlers)\n`,
      )
      const mountedAuthOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'mounted-auth',
            path: mountedAuthDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { mountedRoutes?: Record<string, string[]>; trust: string; editPoints: { api?: string } }
      expect(mountedAuthOut.mountedRoutes?.['auth.ts']).toContain('POST /api/v2/sessions')
      expect(mountedAuthOut.trust).toContain('POST /api/v2/sessions')
      expect(mountedAuthOut.trust).not.toContain('/users/log-in')
      expect(mountedAuthOut.editPoints.api).not.toContain('signupUser(')

      // Round-25 MEDIUM 1: prefixed login (`POST /api/v2/users/log-in`) and auth-only mounted
      // custom routes (even without `@molecule/api-resource-user` or `auth-contract.json`) NEVER
      // recommend stock `signupUser(` (which hardcodes `/api/users` and `body.accessToken`).
      const mountedAuthNoUserPkgOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'mounted-auth-no-user-pkg',
            path: mountedAuthDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite'],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string } }
      expect(mountedAuthNoUserPkgOut.trust).toContain('POST /api/v2/sessions')
      expect(mountedAuthNoUserPkgOut.editPoints.api).not.toContain('signupUser(')
      expect(mountedAuthNoUserPkgOut.editPoints.api).toContain('POST /api/v2/sessions')

      const prefixedLoginDir = join(dir, 'r25-prefixed-login')
      mkdirSync(join(prefixedLoginDir, 'src', 'App'), { recursive: true })
      mkdirSync(join(prefixedLoginDir, 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(prefixedLoginDir, 'src', 'handlers', 'auth.ts'),
        `import { Router } from 'express'\nconst r = Router()\nr.post('/users/log-in', (_req, res) => res.json({ ok: true }))\nexport default r\n`,
      )
      writeFileSync(
        join(prefixedLoginDir, 'src', 'handlers', 'index.ts'),
        `import { Router } from 'express'\nimport auth from './auth.js'\nconst router = Router()\nrouter.use('/v2', auth)\nexport default router\n`,
      )
      writeFileSync(
        join(prefixedLoginDir, 'src', 'App', 'router.ts'),
        `import { Router } from 'express'\nimport handlers from '../handlers/index.js'\nexport const router = Router()\nrouter.use(handlers)\n`,
      )
      const prefixedLoginOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'prefixed-login',
            path: prefixedLoginDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string } }
      expect(prefixedLoginOut.trust).toContain('POST /api/v2/users/log-in')
      expect(prefixedLoginOut.editPoints.api).not.toContain('signupUser(')

      // Round-24 MEDIUM 7: Cloudflare D1 + `@molecule/api-resource-user` advertises
      // `.dev.vars/JWT_HMAC_SECRET` rather than Node `JWT_PRIVATE_KEY/JWT_PUBLIC_KEY`.
      const cfAuthOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'cf-auth-api',
            path: cfApiDir,
            type: 'api',
            packages: ['@molecule/api-database-d1', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { editPoints: { verify?: string } }
      expect(cfAuthOut.editPoints.verify).toContain('.dev.vars/JWT_HMAC_SECRET')
      expect(cfAuthOut.editPoints.verify).not.toContain('JWT_PRIVATE_KEY')
      expect(cfAuthOut.editPoints.verify).not.toContain('JWT_PUBLIC_KEY')

      // Round-24 MEDIUM 8: plain Express `export const followsRouter = Router().get('/accounts/followed', h)`
      // mounted at `/v2` reports ONLY `GET /api/v2/accounts/followed` and NEVER fabricates `/api/v2/articles/feed`.
      const plainFollowsDir = join(dir, 'r24-plain-follows')
      mkdirSync(join(plainFollowsDir, 'src', 'App'), { recursive: true })
      mkdirSync(join(plainFollowsDir, 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(plainFollowsDir, 'src', 'handlers', 'articles.ts'),
        [
          "import { Router } from 'express'",
          "import { createArticleRouter } from '@molecule/api-resource-article/express'",
          'export default createArticleRouter()',
          "export const followsRouter = Router().get('/accounts/followed', (_req, res) => res.json([]))",
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(plainFollowsDir, 'src', 'handlers', 'index.ts'),
        [
          "import { Router } from 'express'",
          "import articles, { followsRouter } from './articles.js'",
          'const router = Router()',
          "router.use('/v1', articles)",
          "router.use('/v2', followsRouter)",
          'export default router',
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(plainFollowsDir, 'src', 'App', 'router.ts'),
        "import { Router } from 'express'\nimport handlers from '../handlers/index.js'\nexport const router = Router()\nrouter.use(handlers)\n",
      )
      const plainFollowsOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'plain-follows',
            path: plainFollowsDir,
            type: 'api',
            packages: ['@molecule/api-resource-article'],
          }),
          realRegPath,
        ),
      ) as { mountedRoutes?: Record<string, string[]> }
      expect(plainFollowsOut.mountedRoutes?.['articles.ts']).toContain(
        'GET /api/v2/accounts/followed',
      )
      expect(plainFollowsOut.mountedRoutes?.['articles.ts']).not.toContain(
        'GET /api/v2/articles/feed',
      )

      // Round-25 MEDIUM 1: `authors.ts` (NOT an auth handler!) mounted alongside stock auth MUST
      // NOT be misclassified as auth or suppress stock `/users/log-in` / `signupUser(`.
      const authorsDir = join(dir, 'r25-authors-not-auth')
      mkdirSync(join(authorsDir, 'src', 'App'), { recursive: true })
      mkdirSync(join(authorsDir, 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(authorsDir, 'src', 'handlers', 'authors.ts'),
        `import { Router } from 'express'\nconst r = Router()\nr.get('/authors', (_req, res) => res.json([]))\nexport default r\n`,
      )
      writeFileSync(
        join(authorsDir, 'src', 'handlers', 'index.ts'),
        `import { Router } from 'express'\nimport authors from './authors.js'\nconst router = Router()\nrouter.use(authors)\nexport default router\n`,
      )
      writeFileSync(
        join(authorsDir, 'src', 'App', 'router.ts'),
        `import { Router } from 'express'\nimport handlers from '../handlers/index.js'\nexport const router = Router()\nrouter.use(handlers)\n`,
      )
      const authorsOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'authors-app',
            path: authorsDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string } }
      expect(authorsOut.trust).toContain('POST /users/log-in')
      expect(authorsOut.trust).not.toContain('auth(GET /api/authors)')
      expect(authorsOut.editPoints.api).toContain('signupUser(')

      // Round-25 MEDIUM 2: stock paths (`/users`, `/users/log-in`) with custom `response.userField: 'account'`
      // MUST omit `signupUser(` (which only reads `user` or `props`).
      const customUserFieldDir = join(dir, 'r25-custom-user-field')
      mkdirSync(join(customUserFieldDir, 'api', 'src'), { recursive: true })
      writeFileSync(
        join(customUserFieldDir, 'auth-contract.json'),
        JSON.stringify({
          routes: [
            { method: 'post', path: '/users', handler: 'create' },
            { method: 'post', path: '/users/log-in', handler: 'logIn' },
          ],
          response: { accessTokenField: 'accessToken', userField: 'account' },
        }),
      )
      const customUserFieldOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'custom-user-field',
            path: customUserFieldDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string } }
      expect(customUserFieldOut.trust).toContain('user:account')
      expect(customUserFieldOut.editPoints.api).not.toContain('signupUser(')

      // Round-25 MEDIUM 3: `getBookings` returning `{ items: [] }` beside a sibling `list` returning
      // `{ data: [], total: 0 }` MUST NOT produce `Booking:list->{data:Booking[],total}`.
      const bookingSiblingDir = join(dir, 'r25-booking-sibling')
      const bookingPkgRoot = join(
        bookingSiblingDir,
        'api',
        'node_modules',
        '@molecule',
        'api-resource-booking',
      )
      mkdirSync(join(bookingPkgRoot, 'dist', 'handlers'), { recursive: true })
      writeFileSync(
        join(bookingPkgRoot, 'package.json'),
        JSON.stringify({ name: '@molecule/api-resource-booking', version: '1.0.0' }),
      )
      writeFileSync(
        join(bookingPkgRoot, 'dist', 'handlers', 'getBookings.js'),
        [
          'export async function getBookings(_req, res) {',
          '  res.json({ items: [] });',
          '}',
          'export async function list(_req, res) {',
          '  res.json({ data: [], total: 0 });',
          '}',
          '',
        ].join('\n'),
      )
      const bookingSiblingOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'booking-sibling',
            path: bookingSiblingDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-booking'],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(bookingSiblingOut.editPoints.api).not.toContain('Booking:list->{data:Booking[],total}')

      // Round-25 MEDIUM 4: Fastify runtime emits `.env.local/JWT_HMAC_SECRET` and Fastify
      // `createServer`/`app.inject` test guidance (NEVER Express `create(0)` or `startTestApi`).
      const fastifyDir = join(dir, 'r25-fastify')
      mkdirSync(join(fastifyDir, 'src'), { recursive: true })
      writeFileSync(
        join(fastifyDir, 'src', 'server.ts'),
        `import { createServer } from '@molecule/api-server-default-fastify'\nconst app = await createServer({})\nawait app.listen({ host: '0.0.0.0', port: 4000 })\n`,
      )
      const fastifyOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'fastify-api',
            path: fastifyDir,
            type: 'api',
            packages: [
              '@molecule/api-server-default-fastify',
              '@molecule/api-bonds-default-fastify',
              '@molecule/api-jwt-webcrypto',
              '@molecule/api-database-sqlite',
              '@molecule/api-resource-user',
            ],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string; verify?: string } }
      expect(fastifyOut.editPoints.verify).toContain('.env.local/JWT_HMAC_SECRET')
      expect(fastifyOut.editPoints.verify).not.toContain('.dev.vars')
      expect(fastifyOut.editPoints.api).toContain('app.inject')
      expect(fastifyOut.editPoints.api).not.toContain('create(0)')
      expect(fastifyOut.editPoints.api).not.toContain('startTestApi')

      // Round-25 MEDIUM 5: Cloudflare D1 scaffolds (`@molecule/api-database-cloudflare-d1` or
      // Cloudflare wrangler API) MUST NOT recommend `withTransaction` (which throws on D1),
      // while SQLite/Postgres scaffolds keep `withTransaction`.
      const d1PkgOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'd1-api',
            path: cfApiDir,
            type: 'api',
            packages: ['@molecule/api-database-cloudflare-d1'],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string } }
      expect(d1PkgOut.trust).not.toContain('withTransaction')
      expect(d1PkgOut.editPoints.api).not.toContain('withTransaction')
      expect(d1PkgOut.editPoints.api).toContain('Cloudflare D1')

      const pgKeepTxOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'pg-api',
            type: 'api',
            packages: ['@molecule/api-database-postgresql'],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(pgKeepTxOut.editPoints.api).toContain('withTransaction')

      // Round-26 MEDIUM 1: re-exported handler alias (`export { bookings as getBookings }` and
      // `export const getBookings = bookings`) where `bookings` returns `{ items: [] }` alongside
      // an unmounted sibling `list` returning `{ data: [], total: 0 }` MUST NOT produce
      // `Booking:list->{data:Booking[],total}`.
      const reExportAliasDir = join(dir, 'r26-reexport-alias')
      const reExportPkgRoot = join(
        reExportAliasDir,
        'api',
        'node_modules',
        '@molecule',
        'api-resource-booking',
      )
      mkdirSync(join(reExportPkgRoot, 'dist', 'handlers'), { recursive: true })
      writeFileSync(
        join(reExportPkgRoot, 'package.json'),
        JSON.stringify({ name: '@molecule/api-resource-booking', version: '1.0.0' }),
      )
      writeFileSync(
        join(reExportPkgRoot, 'dist', 'handlers', 'getBookings.js'),
        [
          'async function bookings(_req, res) {',
          '  res.json({ items: [] });',
          '}',
          'export { bookings as getBookings };',
          'export async function list(_req, res) {',
          '  res.json({ data: [], total: 0 });',
          '}',
          '',
        ].join('\n'),
      )
      const reExportAliasOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'reexport-alias',
            path: reExportAliasDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-booking'],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(reExportAliasOut.editPoints.api).not.toContain('Booking:list->{data:Booking[],total}')

      // Variable alias (`export const getBookings = bookings`) alongside sibling `list`.
      writeFileSync(
        join(reExportPkgRoot, 'dist', 'handlers', 'getBookings.js'),
        [
          'const bookings = async (_req, res) => {',
          '  res.json({ items: [] });',
          '};',
          'export const getBookings = bookings;',
          'export async function list(_req, res) {',
          '  res.json({ data: [], total: 0 });',
          '}',
          '',
        ].join('\n'),
      )
      const varAliasOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'var-alias',
            path: reExportAliasDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-booking'],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(varAliasOut.editPoints.api).not.toContain('Booking:list->{data:Booking[],total}')

      // Cross-file re-export (`export { bookings as getBookings } from './bookings.js'`) alongside
      // sibling `list`.
      writeFileSync(
        join(reExportPkgRoot, 'dist', 'handlers', 'bookings.js'),
        ['export async function bookings(_req, res) {', '  res.json({ items: [] });', '}', ''].join(
          '\n',
        ),
      )
      writeFileSync(
        join(reExportPkgRoot, 'dist', 'handlers', 'getBookings.js'),
        [
          "export { bookings as getBookings } from './bookings.js';",
          'export async function list(_req, res) {',
          '  res.json({ data: [], total: 0 });',
          '}',
          '',
        ].join('\n'),
      )
      const crossFileReExportOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'cross-file-reexport',
            path: reExportAliasDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-booking'],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(crossFileReExportOut.editPoints.api).not.toContain(
        'Booking:list->{data:Booking[],total}',
      )

      // Positive control: `export { bookings as getBookings }` where `bookings` actually returns
      // `{ data: [], total: 0 }` beside a sibling `list` returning `{ items: [] }` MUST report
      // `Booking:list->{data:Booking[],total}`.
      writeFileSync(
        join(reExportPkgRoot, 'dist', 'handlers', 'getBookings.js'),
        [
          'async function bookings(_req, res) {',
          '  res.json({ data: [], total: 0 });',
          '}',
          'export { bookings as getBookings };',
          'export async function list(_req, res) {',
          '  res.json({ items: [] });',
          '}',
          '',
        ].join('\n'),
      )
      const reExportAliasPosOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'reexport-alias-positive',
            path: reExportAliasDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-booking'],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(reExportAliasPosOut.editPoints.api).toContain('Booking:list->{data:Booking[],total}')

      // Round-26 MEDIUM 2: custom auth file `auth-routes.ts` mounted without
      // `@molecule/api-resource-user` MUST NOT report `no auth scaffolded` and MUST report
      // `POST /api/v2/sessions` without recommending stock `signupUser(`.
      const authRoutesDir = join(dir, 'r26-auth-routes')
      mkdirSync(join(authRoutesDir, 'src', 'App'), { recursive: true })
      mkdirSync(join(authRoutesDir, 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(authRoutesDir, 'src', 'handlers', 'auth-routes.ts'),
        `import { Router } from 'express'\nconst r = Router()\nr.post('/sessions', (_req, res) => res.json({ ok: true }))\nexport default r\n`,
      )
      writeFileSync(
        join(authRoutesDir, 'src', 'handlers', 'index.ts'),
        `import { Router } from 'express'\nimport authRoutes from './auth-routes.js'\nconst router = Router()\nrouter.use('/v2', authRoutes)\nexport default router\n`,
      )
      writeFileSync(
        join(authRoutesDir, 'src', 'App', 'router.ts'),
        `import { Router } from 'express'\nimport handlers from '../handlers/index.js'\nexport const router = Router()\nrouter.use(handlers)\n`,
      )
      const authRoutesOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'auth-routes-no-user-pkg',
            path: authRoutesDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite'],
          }),
          realRegPath,
        ),
      ) as {
        mountedRoutes?: Record<string, string[]>
        trust: string
        editPoints: { migrations?: string; api?: string; verify?: string }
      }
      expect(authRoutesOut.mountedRoutes?.['auth-routes.ts']).toContain('POST /api/v2/sessions')
      expect(authRoutesOut.trust).toContain('POST /api/v2/sessions')
      expect(authRoutesOut.trust).not.toContain('no auth scaffolded')
      expect(authRoutesOut.trust).not.toContain('no auth/login scaffolded')
      // Round-27 MEDIUM 3: custom auth without `@molecule/api-resource-user` or JWT packages
      // MUST NOT invent JWT, `users` table/FK, or absent `@molecule/api-resource-user` helpers.
      expect(authRoutesOut.trust).not.toContain('JWT')
      expect(authRoutesOut.trust).not.toContain('users(')
      expect(authRoutesOut.editPoints.migrations).not.toContain('>users')
      expect(authRoutesOut.editPoints.migrations).not.toContain('REFERENCES "users"')
      expect(authRoutesOut.editPoints.api).not.toContain('signupUser(')
      expect(authRoutesOut.editPoints.api).not.toContain('@molecule/api-resource-user')
      expect(authRoutesOut.editPoints.api).not.toContain('getPublicProfiles')
      expect(authRoutesOut.editPoints.api).not.toContain('provisionUser')
      expect(authRoutesOut.editPoints.api).toContain('POST /api/v2/sessions')
      expect(authRoutesOut.editPoints.verify).not.toContain('JWT_PRIVATE_KEY')

      // Round-26 MEDIUM 3: full-stack Fastify scaffold MUST NOT advertise
      // `npm start (serves app/dist)` because `fastify.ts.tpl` only mounts the API.
      const fastifyFullDir = join(dir, 'r26-fastify-fullstack')
      mkdirSync(join(fastifyFullDir, 'api', 'src'), { recursive: true })
      mkdirSync(join(fastifyFullDir, 'app', 'src'), { recursive: true })
      writeFileSync(
        join(fastifyFullDir, 'api', 'src', 'server.ts'),
        `import { createServer } from '@molecule/api-server-default-fastify'\nconst app = await createServer({})\nawait app.listen({ host: '0.0.0.0', port: 4000 })\n`,
      )
      const fastifyFullOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'fastify-fullstack',
            path: fastifyFullDir,
            type: 'full-stack',
            framework: 'react',
            packages: [
              '@molecule/api-server-default-fastify',
              '@molecule/api-bonds-default-fastify',
              '@molecule/api-jwt-webcrypto',
              '@molecule/api-database-sqlite',
              '@molecule/api-resource-user',
            ],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string; verify?: string } }
      expect(fastifyFullOut.trust).not.toContain('serves app/dist')
      expect(fastifyFullOut.trust).toContain('npm start (API only)')
      expect(fastifyFullOut.editPoints.verify).toContain('.env.local/JWT_HMAC_SECRET')
      expect(fastifyFullOut.editPoints.api).toContain('app.inject')

      const expressFullOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'express-fullstack',
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { trust: string }
      expect(expressFullOut.trust).toContain('npm start (serves app/dist)')

      // Round-27 MEDIUM 1: `export { default as getBookings }` (same-file named default function,
      // cross-file named default function, and cross-file arrow default with renamed response
      // param) MUST resolve the default handler and NEVER fall back to sibling `list`.
      writeFileSync(
        join(reExportPkgRoot, 'dist', 'handlers', 'getBookings.js'),
        [
          'export default async function bookings(_req, res) {',
          '  res.json({ items: [] });',
          '}',
          'export { default as getBookings };',
          'export async function list(_req, res) {',
          '  res.json({ data: [], total: 0 });',
          '}',
          '',
        ].join('\n'),
      )
      const localDefaultAliasOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'local-default-alias',
            path: reExportAliasDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-booking'],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(localDefaultAliasOut.editPoints.api).not.toContain(
        'Booking:list->{data:Booking[],total}',
      )

      // Cross-file `export { default as getBookings } from './bookings.js'` targeting named default.
      writeFileSync(
        join(reExportPkgRoot, 'dist', 'handlers', 'bookings.js'),
        [
          'export default async function bookings(_req, res) {',
          '  res.json({ items: [] });',
          '}',
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(reExportPkgRoot, 'dist', 'handlers', 'getBookings.js'),
        [
          "export { default as getBookings } from './bookings.js';",
          'export async function list(_req, res) {',
          '  res.json({ data: [], total: 0 });',
          '}',
          '',
        ].join('\n'),
      )
      const crossDefaultNamedOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'cross-default-named',
            path: reExportAliasDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-booking'],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(crossDefaultNamedOut.editPoints.api).not.toContain(
        'Booking:list->{data:Booking[],total}',
      )

      // Cross-file `export { default as getBookings } from './bookings.js'` targeting inline arrow
      // default with renamed response parameter.
      writeFileSync(
        join(reExportPkgRoot, 'dist', 'handlers', 'bookings.js'),
        [
          'export default async (_req, response) => {',
          '  response.json({ items: [] });',
          '};',
          '',
        ].join('\n'),
      )
      const crossDefaultArrowOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'cross-default-arrow',
            path: reExportAliasDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-booking'],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(crossDefaultArrowOut.editPoints.api).not.toContain(
        'Booking:list->{data:Booking[],total}',
      )

      // Positive control: `export { default as getBookings } from './bookings.js'` where default
      // returns `{ data: [], total: 0 }` beside sibling `list` returning `{ items: [] }`.
      writeFileSync(
        join(reExportPkgRoot, 'dist', 'handlers', 'bookings.js'),
        [
          'export default async function bookings(_req, res) {',
          '  res.json({ data: [], total: 0 });',
          '}',
          '',
        ].join('\n'),
      )
      const crossDefaultPosOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'cross-default-positive',
            path: reExportAliasDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-booking'],
          }),
          realRegPath,
        ),
      ) as { editPoints: { api?: string } }
      expect(crossDefaultPosOut.editPoints.api).toContain('Booking:list->{data:Booking[],total}')

      // Round-27 MEDIUM 2: direct `router.post('/auth/login', login)` in `src/App/router.ts`
      // without `@molecule/api-resource-user`, `auth-contract.json`, or `handlers/auth*.ts` MUST
      // NOT report `no auth scaffolded` and MUST omit absent user-package helpers / `signupUser(`.
      const directRouterAuthDir = join(dir, 'r27-direct-router-auth')
      mkdirSync(join(directRouterAuthDir, 'src', 'App'), { recursive: true })
      writeFileSync(
        join(directRouterAuthDir, 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          'const login = (_req: unknown, res: { json: (v: unknown) => void }) => res.json({ ok: true })',
          'export const router = Router()',
          "router.post('/auth/login', login)",
          '',
        ].join('\n'),
      )
      const directRouterAuthOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'direct-router-auth',
            path: directRouterAuthDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite'],
          }),
          realRegPath,
        ),
      ) as {
        trust: string
        editPoints: { migrations?: string; api?: string; verify?: string }
      }
      expect(directRouterAuthOut.trust).toContain('POST /api/auth/login')
      expect(directRouterAuthOut.trust).not.toContain('no auth scaffolded')
      expect(directRouterAuthOut.trust).not.toContain('no auth/login scaffolded')
      expect(directRouterAuthOut.trust).not.toContain('JWT')
      expect(directRouterAuthOut.trust).not.toContain('users(')
      expect(directRouterAuthOut.editPoints.migrations).not.toContain('REFERENCES "users"')
      expect(directRouterAuthOut.editPoints.api).not.toContain('signupUser(')
      expect(directRouterAuthOut.editPoints.api).not.toContain('@molecule/api-resource-user')
      expect(directRouterAuthOut.editPoints.api).toContain('POST /api/auth/login')
      expect(directRouterAuthOut.editPoints.verify).not.toContain('JWT_PRIVATE_KEY')

      // Round-27 MEDIUM 3 complement: custom auth WITH `@molecule/api-jwt-jsonwebtoken` (and no
      // `@molecule/api-resource-user`) keeps JWT guidance while still omitting `users` FK and
      // `@molecule/api-resource-user` helpers.
      const customAuthWithJwtOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'custom-auth-jwt-only',
            path: authRoutesDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-jwt-jsonwebtoken'],
          }),
          realRegPath,
        ),
      ) as {
        trust: string
        editPoints: { migrations?: string; api?: string; verify?: string }
      }
      expect(customAuthWithJwtOut.trust).toContain('JWT')
      expect(customAuthWithJwtOut.trust).not.toContain('users(')
      expect(customAuthWithJwtOut.editPoints.migrations).not.toContain('REFERENCES "users"')
      expect(customAuthWithJwtOut.editPoints.api).not.toContain('@molecule/api-resource-user')
      expect(customAuthWithJwtOut.editPoints.verify).toContain('JWT_PRIVATE_KEY/JWT_PUBLIC_KEY')

      // Round-28 MEDIUM 1: accounting ledger `/accounts` CRUD handler mounted alongside direct
      // `router.post('/auth/login', login)` MUST NOT misclassify `/accounts` as auth or hide
      // `POST /api/auth/login` (and with stock `@molecule/api-resource-user`, keeps stock auth).
      const ledgerAccountsDir = join(dir, 'r28-ledger-accounts')
      mkdirSync(join(ledgerAccountsDir, 'src', 'App'), { recursive: true })
      mkdirSync(join(ledgerAccountsDir, 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(ledgerAccountsDir, 'src', 'handlers', 'accounts.ts'),
        [
          "import { Router } from 'express'",
          'const router = Router()',
          "router.get('/', (_req, res) => res.json([]))",
          "router.get('/:id', (_req, res) => res.json({}))",
          "router.post('/', (_req, res) => res.status(201).json({}))",
          "router.put('/:id', (_req, res) => res.json({}))",
          "router.delete('/:id', (_req, res) => res.status(204).end())",
          'export default router',
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(ledgerAccountsDir, 'src', 'handlers', 'index.ts'),
        [
          "import { Router } from 'express'",
          "import accountsRouter from './accounts.js'",
          'const router = Router()',
          "router.use('/accounts', accountsRouter)",
          'export default router',
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(ledgerAccountsDir, 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import handlers from '../handlers/index.js'",
          'const login = (_req: unknown, res: { json: (v: unknown) => void }) => res.json({ ok: true })',
          'export const router = Router()',
          "router.post('/auth/login', login)",
          'router.use(handlers)',
          '',
        ].join('\n'),
      )
      const ledgerWithDirectAuthOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'ledger-direct-auth',
            path: ledgerAccountsDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite'],
          }),
          realRegPath,
        ),
      ) as {
        mountedRoutes?: Record<string, string[]>
        trust: string
        editPoints: { api?: string }
      }
      expect(ledgerWithDirectAuthOut.mountedRoutes?.['accounts.ts']).toContain('GET /api/accounts')
      expect(ledgerWithDirectAuthOut.trust).toContain('auth(POST /api/auth/login)')
      expect(ledgerWithDirectAuthOut.trust).not.toContain('auth(GET /api/accounts')
      expect(ledgerWithDirectAuthOut.trust).not.toContain('no auth scaffolded')
      expect(ledgerWithDirectAuthOut.editPoints.api).toContain('POST /api/auth/login')
      expect(ledgerWithDirectAuthOut.editPoints.api).not.toContain('POST /api/accounts')
      expect(ledgerWithDirectAuthOut.editPoints.api).not.toContain('signupUser(')

      // Ledger `/accounts` CRUD with stock `@molecule/api-resource-user` (no direct `/auth/login`)
      // MUST NOT hijack stock auth into `/api/accounts`.
      writeFileSync(
        join(ledgerAccountsDir, 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import handlers from '../handlers/index.js'",
          'export const router = Router()',
          'router.use(handlers)',
          '',
        ].join('\n'),
      )
      const ledgerWithStockAuthOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'ledger-stock-auth',
            path: ledgerAccountsDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string } }
      expect(ledgerWithStockAuthOut.trust).toContain('POST /users/log-in')
      expect(ledgerWithStockAuthOut.trust).not.toContain('auth(GET /api/accounts')
      expect(ledgerWithStockAuthOut.editPoints.api).toContain('signupUser(')

      // Round-28 MEDIUM 2: already-prefixed `path: '/api/accounts'` and shorthand `signupPath`
      // MUST normalize cleanly to `POST /api/accounts` and NEVER double-prefix `/api/api/`.
      const prefixedContractDir = join(dir, 'r28-prefixed-auth-contract')
      mkdirSync(join(prefixedContractDir, 'api', 'src'), { recursive: true })
      writeFileSync(
        join(prefixedContractDir, 'auth-contract.json'),
        JSON.stringify({
          routes: [
            { method: 'post', path: '/api/accounts', handler: 'create' },
            { method: 'post', path: '/api/sessions', handler: 'logIn' },
          ],
          response: { envelope: 'session', accessTokenField: 'sessionToken' },
        }),
      )
      const prefixedContractOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'prefixed-auth-contract',
            path: prefixedContractDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string } }
      expect(prefixedContractOut.trust).toContain('POST /api/accounts')
      expect(prefixedContractOut.trust).toContain('POST /api/sessions')
      expect(prefixedContractOut.trust).not.toContain('/api/api/')
      expect(prefixedContractOut.editPoints.api).toContain('POST /api/accounts')
      expect(prefixedContractOut.editPoints.api).not.toContain('/api/api/')
      expect(prefixedContractOut.editPoints.api).not.toContain('signupUser(')

      // Shorthand `signupPath: '/accounts'` in `auth-contract.json` also normalizes to `/api/accounts`.
      writeFileSync(
        join(prefixedContractDir, 'auth-contract.json'),
        JSON.stringify({ signupPath: '/accounts', loginPath: '/sessions' }),
      )
      const shorthandContractOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'shorthand-auth-contract',
            path: prefixedContractDir,
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string } }
      expect(shorthandContractOut.trust).toContain('POST /api/accounts')
      expect(shorthandContractOut.editPoints.api).toContain('POST /api/accounts')
      expect(shorthandContractOut.editPoints.api).not.toContain('POST /accounts')

      // Round-29 MEDIUM 1: non-auth quiz/game session routes (`POST /api/sessions`,
      // `POST /api/sessions/:id/join`, `POST /api/sessions/:id/start`, `GET /api/sessions/:id/results`,
      // `GET /api/leaderboard/session/:sessionId`) MUST NOT be treated as auth or override
      // `POST /api/auth/login`.
      const quizSessionsDir = join(dir, 'r29-quiz-sessions')
      mkdirSync(join(quizSessionsDir, 'src', 'App'), { recursive: true })
      mkdirSync(join(quizSessionsDir, 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(quizSessionsDir, 'src', 'handlers', 'sessions.ts'),
        [
          "import { Router } from 'express'",
          'const router = Router()',
          "router.post('/', (_req, res) => res.status(201).json({}))",
          "router.get('/:id', (_req, res) => res.json({}))",
          "router.get('/:id/results', (_req, res) => res.json({}))",
          "router.post('/:id/join', (_req, res) => res.json({}))",
          "router.post('/:id/start', (_req, res) => res.json({}))",
          'export default router',
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(quizSessionsDir, 'src', 'handlers', 'leaderboard.ts'),
        [
          "import { Router } from 'express'",
          'const router = Router()',
          "router.get('/session/:sessionId', (_req, res) => res.json([]))",
          'export default router',
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(quizSessionsDir, 'src', 'handlers', 'index.ts'),
        [
          "import { Router } from 'express'",
          "import leaderboardRouter from './leaderboard.js'",
          "import sessionsRouter from './sessions.js'",
          'const router = Router()',
          "router.use('/sessions', sessionsRouter)",
          "router.use('/leaderboard', leaderboardRouter)",
          'export default router',
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(quizSessionsDir, 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import handlers from '../handlers/index.js'",
          'const login = (_req: unknown, res: { json: (v: unknown) => void }) => res.json({ ok: true })',
          'export const router = Router()',
          'router.use(handlers)',
          "router.post('/auth/login', login)",
          '',
        ].join('\n'),
      )
      const quizSessionsOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'quiz-sessions-auth',
            path: quizSessionsDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite'],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string } }
      expect(quizSessionsOut.trust).toContain('auth(POST /api/auth/login)')
      expect(quizSessionsOut.trust).not.toContain('/sessions/:id/join')
      expect(quizSessionsOut.trust).not.toContain('/sessions/:id/start')
      expect(quizSessionsOut.trust).not.toContain('/leaderboard/session')
      expect(quizSessionsOut.trust).not.toContain('no auth scaffolded')
      expect(quizSessionsOut.editPoints.api).toContain('POST /api/auth/login')
      expect(quizSessionsOut.editPoints.api).not.toContain('/sessions/:id/join')
      expect(quizSessionsOut.editPoints.api).not.toContain('POST /api/sessions)')

      // Same quiz/game handlers WITH stock `@molecule/api-resource-user` (no direct `/auth/login`)
      // MUST keep stock `POST /users/log-in` and `signupUser(`.
      writeFileSync(
        join(quizSessionsDir, 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import handlers from '../handlers/index.js'",
          'export const router = Router()',
          'router.use(handlers)',
          '',
        ].join('\n'),
      )
      const quizSessionsStockOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'quiz-sessions-stock-auth',
            path: quizSessionsDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string } }
      expect(quizSessionsStockOut.trust).toContain('POST /users/log-in')
      expect(quizSessionsStockOut.trust).not.toContain('/sessions/:id/join')
      expect(quizSessionsStockOut.editPoints.api).toContain('signupUser(')

      // Priority check: even when a bare `POST /sessions` precedes `POST /auth/login` directly on
      // `App/router.ts`, explicit `POST /api/auth/login` MUST win over generic `POST /api/sessions`.
      const priorityDir = join(dir, 'r29-auth-priority')
      mkdirSync(join(priorityDir, 'src', 'App'), { recursive: true })
      writeFileSync(
        join(priorityDir, 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          'const h = (_req: unknown, res: { json: (v: unknown) => void }) => res.json({ ok: true })',
          'export const router = Router()',
          "router.post('/sessions', h)",
          "router.post('/auth/login', h)",
          '',
        ].join('\n'),
      )
      const priorityOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'auth-priority',
            path: priorityDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite'],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string } }
      expect(priorityOut.trust).toContain('auth(POST /api/auth/login')
      expect(priorityOut.editPoints.api).toContain('(POST /api/auth/login)')
      expect(priorityOut.editPoints.api).not.toContain('(POST /api/sessions)')

      // Round-30 MEDIUM 1: split domain-session routes (direct `POST /sessions` in `App/router.ts`
      // combined with separately mounted `/sessions/:id/join` and `/sessions/:id/start`) MUST NOT
      // override installed stock `@molecule/api-resource-user` auth OR misclassify as auth when
      // no auth package is installed.
      const splitSessionsDir = join(dir, 'r30-split-sessions')
      mkdirSync(join(splitSessionsDir, 'src', 'App'), { recursive: true })
      mkdirSync(join(splitSessionsDir, 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(splitSessionsDir, 'src', 'handlers', 'session-actions.ts'),
        [
          "import { Router } from 'express'",
          'const router = Router()',
          "router.post('/:id/join', (_req, res) => res.json({}))",
          "router.post('/:id/start', (_req, res) => res.json({}))",
          'export default router',
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(splitSessionsDir, 'src', 'handlers', 'index.ts'),
        [
          "import { Router } from 'express'",
          "import sessionActions from './session-actions.js'",
          'const router = Router()',
          "router.use('/sessions', sessionActions)",
          'export default router',
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(splitSessionsDir, 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import handlers from '../handlers/index.js'",
          'const createSession = (_req: unknown, res: { json: (v: unknown) => void }) => res.json({ ok: true })',
          'export const router = Router()',
          "router.post('/sessions', createSession)",
          'router.use(handlers)',
          '',
        ].join('\n'),
      )
      const splitSessionsStockOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'split-sessions-stock-auth',
            path: splitSessionsDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string } }
      expect(splitSessionsStockOut.trust).toContain('POST /users/log-in')
      expect(splitSessionsStockOut.trust).not.toContain('auth(POST /api/sessions)')
      expect(splitSessionsStockOut.editPoints.api).toContain('signupUser(')

      const splitSessionsNoAuthOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'split-sessions-no-auth',
            path: splitSessionsDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite'],
          }),
          realRegPath,
        ),
      ) as { trust: string }
      expect(splitSessionsNoAuthOut.trust).toContain('no auth scaffolded')
      expect(splitSessionsNoAuthOut.trust).not.toContain('auth(POST /api/sessions)')

      // Even a bare direct `POST /sessions` without sub-actions MUST NOT override installed
      // `@molecule/api-resource-user` when no `auth-contract.json` or `auth*.ts` is present.
      const bareSessionWithStockOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'bare-session-stock-auth',
            path: priorityDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string } }
      // priorityDir also has `POST /auth/login`, so rewrite a bare-only dir to verify cleanly.
      expect(bareSessionWithStockOut.trust).toContain('POST /api/auth/login')
      const bareOnlyDir = join(dir, 'r30-bare-session-only')
      mkdirSync(join(bareOnlyDir, 'src', 'App'), { recursive: true })
      writeFileSync(
        join(bareOnlyDir, 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          'const h = (_req: unknown, res: { json: (v: unknown) => void }) => res.json({ ok: true })',
          'export const router = Router()',
          "router.post('/sessions', h)",
          '',
        ].join('\n'),
      )
      const bareOnlyStockOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'bare-only-session-stock-auth',
            path: bareOnlyDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string } }
      expect(bareOnlyStockOut.trust).toContain('POST /users/log-in')
      expect(bareOnlyStockOut.trust).not.toContain('auth(POST /api/sessions)')
      expect(bareOnlyStockOut.editPoints.api).toContain('signupUser(')

      // Round-31 MEDIUM 1(a): domain session join route declared directly inside mounted
      // `handlers/index.ts` (both `router.post('/sessions/:id/join', ...)` under root mount and
      // `router.post('/:id/join', ...)` under `/sessions` mount) MUST suppress classifying
      // `POST /sessions` as auth.
      const indexJoinDir = join(dir, 'r31-handlers-index-join')
      mkdirSync(join(indexJoinDir, 'src', 'App'), { recursive: true })
      mkdirSync(join(indexJoinDir, 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(indexJoinDir, 'src', 'handlers', 'index.ts'),
        [
          "import { Router } from 'express'",
          'const router = Router()',
          "router.post('/sessions/:id/join', (_req, res) => res.json({}))",
          'export default router',
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(indexJoinDir, 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import handlers from '../handlers/index.js'",
          'const createSession = (_req: unknown, res: { json: (v: unknown) => void }) => res.json({ ok: true })',
          'export const router = Router()',
          "router.post('/sessions', createSession)",
          'router.use(handlers)',
          '',
        ].join('\n'),
      )
      const indexJoinNoAuthOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'handlers-index-join-no-auth',
            path: indexJoinDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite'],
          }),
          realRegPath,
        ),
      ) as { trust: string }
      expect(indexJoinNoAuthOut.trust).toContain('no auth scaffolded')
      expect(indexJoinNoAuthOut.trust).not.toContain('auth(POST /api/sessions)')

      // Prefixed mount variant: `router.use('/sessions', handlers)` with `router.post('/:id/join')`
      // directly in `handlers/index.ts`.
      writeFileSync(
        join(indexJoinDir, 'src', 'handlers', 'index.ts'),
        [
          "import { Router } from 'express'",
          'const router = Router()',
          "router.post('/:id/join', (_req, res) => res.json({}))",
          'export default router',
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(indexJoinDir, 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import handlers from '../handlers/index.js'",
          'const createSession = (_req: unknown, res: { json: (v: unknown) => void }) => res.json({ ok: true })',
          'export const router = Router()',
          "router.post('/sessions', createSession)",
          "router.use('/sessions', handlers)",
          '',
        ].join('\n'),
      )
      const indexPrefixedJoinOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'handlers-index-prefixed-join',
            path: indexJoinDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite'],
          }),
          realRegPath,
        ),
      ) as { trust: string }
      expect(indexPrefixedJoinOut.trust).toContain('no auth scaffolded')
      expect(indexPrefixedJoinOut.trust).not.toContain('auth(POST /api/sessions)')

      // Round-31 MEDIUM 1(b): parameterized `/sessions/:id/register` sub-action MUST NOT match
      // `explicitAuthRouteRe` or override installed stock `@molecule/api-resource-user` auth.
      const sessionRegisterDir = join(dir, 'r31-session-register')
      mkdirSync(join(sessionRegisterDir, 'src', 'App'), { recursive: true })
      mkdirSync(join(sessionRegisterDir, 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(sessionRegisterDir, 'src', 'handlers', 'sessions.ts'),
        [
          "import { Router } from 'express'",
          'const router = Router()',
          "router.post('/', (_req, res) => res.status(201).json({}))",
          "router.post('/:id/register', (_req, res) => res.json({}))",
          "router.post('/:id/login', (_req, res) => res.json({}))",
          'export default router',
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(sessionRegisterDir, 'src', 'handlers', 'index.ts'),
        [
          "import { Router } from 'express'",
          "import sessionsRouter from './sessions.js'",
          'const router = Router()',
          "router.use('/sessions', sessionsRouter)",
          'export default router',
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(sessionRegisterDir, 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import handlers from '../handlers/index.js'",
          'export const router = Router()',
          'router.use(handlers)',
          '',
        ].join('\n'),
      )
      const sessionRegisterStockOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'session-register-stock-auth',
            path: sessionRegisterDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
          }),
          realRegPath,
        ),
      ) as { trust: string; editPoints: { api?: string } }
      expect(sessionRegisterStockOut.trust).toContain('POST /users/log-in')
      expect(sessionRegisterStockOut.trust).not.toContain('/sessions/:id/register')
      expect(sessionRegisterStockOut.trust).not.toContain('/sessions/:id/login')
      expect(sessionRegisterStockOut.editPoints.api).toContain('signupUser(')

      const sessionRegisterNoAuthOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'session-register-no-auth',
            path: sessionRegisterDir,
            type: 'api',
            packages: ['@molecule/api-database-sqlite'],
          }),
          realRegPath,
        ),
      ) as { trust: string }
      expect(sessionRegisterNoAuthOut.trust).toContain('no auth scaffolded')
      expect(sessionRegisterNoAuthOut.trust).not.toContain('/sessions/:id/register')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('surfaces registry supersedes overlap hints without blocking explicit package requests and reports brandingCommand when applicable', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-overlaps-branding-'))
    try {
      // Explicit overlapping packages pass through scaffoldProjectCliArgs untouched.
      const explicitArgs = scaffoldProjectCliArgs({
        name: '.',
        type: 'full-stack',
        packages: '@molecule/api-resource-article,@molecule/api-resource-tag',
      })
      expect(explicitArgs).toContain('--packages')
      expect(explicitArgs).toContain('@molecule/api-resource-article,@molecule/api-resource-tag')

      // Unit check on an unrelated custom supersedes pair (zero hardcoded package names).
      expect(
        findSupersededPackageOverlaps(
          ['@molecule/api-uploads-s3', '@molecule/api-uploads-filesystem'],
          {
            '@molecule/api-uploads-s3': { supersedes: ['@molecule/api-uploads-filesystem'] },
            '@molecule/api-uploads-filesystem': {},
          },
        ),
      ).toEqual([
        {
          package: '@molecule/api-uploads-s3',
          supersedes: ['@molecule/api-uploads-filesystem'],
          removeCommand: expect.stringContaining('remove @molecule/api-uploads-filesystem'),
        },
      ])

      // Full-stack scaffold with real registry supersedes overlap + root generate-icons script.
      mkdirSync(join(dir, 'full', 'api', 'src'), { recursive: true })
      mkdirSync(join(dir, 'full', 'app', 'scripts'), { recursive: true })
      writeFileSync(
        join(dir, 'full', 'package.json'),
        JSON.stringify({
          name: 'demo',
          workspaces: ['api', 'app'],
          scripts: { 'generate-icons': 'npm run generate-icons --workspace=app' },
        }),
      )
      writeFileSync(
        join(dir, 'full', 'app', 'scripts', 'generate-icons.mjs'),
        'console.log("icons")\n',
      )
      const fullOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'demo',
            path: join(dir, 'full'),
            type: 'full-stack',
            framework: 'react',
            packages: [
              '@molecule/api-database-sqlite',
              '@molecule/api-resource-article',
              '@molecule/api-resource-tag',
            ],
          }),
        ),
      ) as {
        packageOverlaps?: Array<{ package: string; supersedes: string[]; removeCommand: string }>
        brandingCommand?: string
      }
      expect(fullOut.packageOverlaps).toEqual([
        {
          package: '@molecule/api-resource-article',
          supersedes: ['@molecule/api-resource-tag'],
          removeCommand: expect.stringContaining('remove @molecule/api-resource-tag'),
        },
      ])
      expect(fullOut.brandingCommand).toBe('npm run generate-icons')

      // Full-stack project without root generate-icons forwarder reports workspace command.
      mkdirSync(join(dir, 'legacy-full', 'api', 'src'), { recursive: true })
      mkdirSync(join(dir, 'legacy-full', 'app', 'scripts'), { recursive: true })
      writeFileSync(
        join(dir, 'legacy-full', 'package.json'),
        JSON.stringify({ name: 'legacy', workspaces: ['api', 'app'], scripts: {} }),
      )
      writeFileSync(
        join(dir, 'legacy-full', 'app', 'scripts', 'generate-icons.mjs'),
        'console.log("icons")\n',
      )
      const legacyOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'legacy',
            path: join(dir, 'legacy-full'),
            type: 'full-stack',
            framework: 'react',
            packages: ['@molecule/api-database-sqlite'],
          }),
        ),
      ) as { brandingCommand?: string; packageOverlaps?: unknown }
      expect(legacyOut.brandingCommand).toBe('npm run generate-icons --workspace=app')
      expect(legacyOut.packageOverlaps).toBeUndefined()

      // API-only and static-node projects omit brandingCommand.
      mkdirSync(join(dir, 'api-only', 'src'), { recursive: true })
      const apiOnlyOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'svc',
            path: join(dir, 'api-only'),
            type: 'api',
            packages: ['@molecule/api-database-sqlite'],
          }),
        ),
      ) as { brandingCommand?: string }
      expect(apiOnlyOut.brandingCommand).toBeUndefined()

      mkdirSync(join(dir, 'static-node', 'src'), { recursive: true })
      const staticNodeOut = JSON.parse(
        compactScaffoldResult(
          JSON.stringify({
            ok: true,
            project: 'notes',
            path: join(dir, 'static-node'),
            type: 'static',
            framework: 'none',
            packages: ['@molecule/api-content-markdown'],
          }),
        ),
      ) as { brandingCommand?: string }
      expect(staticNodeOut.brandingCommand).toBeUndefined()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('preserves contracts.forms and contracts.pagination under <=4,500 budget on non-benchmark inventory/booking and oversized projects, and keeps static-node <=2,500', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-priority-'))
    try {
      // Non-benchmark full-stack inventory + room booking app with routes, typed clients, and many capabilities.
      const invDir = join(dir, 'warehouse-bookings')
      mkdirSync(join(invDir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(invDir, 'api', 'src', 'types'), { recursive: true })
      mkdirSync(join(invDir, 'api', 'src', 'test-utils'), { recursive: true })
      mkdirSync(join(invDir, 'api', 'migrations'), { recursive: true })
      mkdirSync(join(invDir, 'app', 'src', 'resources'), { recursive: true })
      mkdirSync(join(invDir, 'app', 'src', 'pages'), { recursive: true })
      mkdirSync(join(invDir, 'app', 'src', 'components'), { recursive: true })
      mkdirSync(join(invDir, 'app', 'src', 'locales', 'en'), { recursive: true })
      writeFileSync(join(invDir, 'api', 'src', 'server.ts'), 'export async function create() {}\n')
      writeFileSync(join(invDir, 'api', 'src', 'test-utils', 'testServer.ts'), '')
      writeFileSync(
        join(invDir, 'api', 'src', 'handlers', 'index.ts'),
        [
          "import inventoryRouter from './inventory.js'",
          "import bookingsRouter from './bookings.js'",
          'const router = Router()',
          "router.use('/inventory', inventoryRouter)",
          "router.use('/bookings', bookingsRouter)",
          'export default router',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(invDir, 'api', 'src', 'handlers', 'inventory.ts'),
        [
          "router.get('/', listItems)",
          "router.post('/', createItem)",
          "router.get('/:id', getItem)",
          "router.patch('/:id', updateItem)",
          "router.delete('/:id', deleteItem)",
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(invDir, 'api', 'src', 'handlers', 'bookings.ts'),
        [
          "router.get('/', listBookings)",
          "router.post('/', createBooking)",
          "router.get('/:id', getBooking)",
          "router.post('/:id/cancel', cancelBooking)",
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(invDir, 'api', 'src', 'types', 'contracts.ts'),
        [
          'export interface InventoryItem { id: string; sku: string; stock: number }',
          'export interface Booking { id: string; itemId: string; startAt: string; endAt: string }',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(invDir, 'app', 'src', 'resources', 'inventory.ts'),
        [
          'export interface InventoryItem { id: string; sku: string; stock: number }',
          'export function useInventoryPage(params?: { page?: number; q?: string }): Promise<{ data: InventoryItem[]; total: number }> { return null as never }',
          'export async function createInventoryItem(input: { sku: string; stock: number }): Promise<InventoryItem> { return null as never }',
          'export async function updateInventoryItem(id: string, input: { stock: number }): Promise<InventoryItem> { return null as never }',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(invDir, 'app', 'src', 'resources', 'bookings.ts'),
        [
          'export interface Booking { id: string; itemId: string; startAt: string; endAt: string }',
          'export function useBookingsPage(params?: { page?: number }): Promise<{ data: Booking[]; total: number }> { return null as never }',
          'export async function createBooking(input: { itemId: string; startAt: string; endAt: string }): Promise<Booking> { return null as never }',
          'export async function cancelBooking(id: string): Promise<Booking> { return null as never }',
        ].join('\n') + '\n',
      )
      for (const rel of [
        'App.tsx',
        'branding.ts',
        'theme.css',
        'index.css',
        'components/Header.tsx',
        'locales/en/ui.ts',
        'pages/Home.tsx',
        'pages/Login.tsx',
        'pages/Signup.tsx',
      ]) {
        writeFileSync(join(invDir, 'app', 'src', rel), '')
      }

      const invRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'warehouse-bookings',
          path: invDir,
          type: 'full-stack',
          framework: 'react',
          template: null,
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-search-sqlite',
            '@molecule/api-resource-user',
            '@molecule/app-auth',
            '@molecule/app-ui-react',
            '@molecule/app-routing-react-router',
            ...Array.from({ length: 16 }, (_, i) => `@molecule/api-extra-${i}`),
          ],
          capabilityMap: Array.from({ length: 18 }, (_, i) => ({
            name: `@molecule/cap-${String(i).padStart(2, '0')}`,
          })),
        }),
        undefined,
        7_500,
      )
      expect(invRaw.length).toBeLessThanOrEqual(7_500)
      const inv = JSON.parse(invRaw) as {
        ok?: boolean
        mountedRoutes?: Record<string, string[]>
        appResources?: Record<string, string[]>
        editMap?: { api?: string[]; app?: string[] }
        contracts?: { forms?: string; pagination?: string; tests?: string }
        trust?: string
        editPoints?: { verify?: string }
        continuation?: string
        installedFeatures?: string[]
        configuredCapabilities?: string[]
      }
      expect(inv.ok).toBe(true)
      expect(inv.mountedRoutes?.['inventory.ts']).toContain('GET /api/inventory')
      expect(inv.mountedRoutes?.['bookings.ts']).toContain('POST /api/bookings/:id/cancel')
      expect(inv.appResources?.['inventory.ts']?.join(' ')).toContain('useInventoryPage')
      expect(inv.appResources?.['bookings.ts']?.join(' ')).toContain('cancelBooking')
      expect(inv.editMap?.api?.length).toBeGreaterThan(0)
      expect(inv.editMap?.app?.length).toBeGreaterThan(0)
      expect(inv.contracts?.forms).toContain('<Form noValidate onFormSubmit={...}>')
      expect(inv.contracts?.pagination).toContain('<Pagination')
      expect(inv.contracts?.pagination).toContain('useListRoute()')
      expect(inv.contracts?.tests).toContain('waitForCondition')
      expect(inv.trust).toContain('Installed scaffold')
      expect(inv.editPoints?.verify).toContain('check_project')
      // Secondary inventories shed BEFORE contracts; continuation points only to targeted lookups (never whole declared-capabilities.md).
      expect(inv.installedFeatures).toBeUndefined()
      expect(inv.configuredCapabilities).toBeUndefined()
      expect(inv.continuation).toContain('read_package_doc({ name, symbols:')
      expect(inv.continuation).not.toContain('declared-capabilities.md')

      // Genuinely oversized project with 6 resource handlers + 6 client files keeps contracts.forms/pagination <= 4,500.
      const bigDir = join(dir, 'big-erp')
      mkdirSync(join(bigDir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(bigDir, 'api', 'src', 'types'), { recursive: true })
      mkdirSync(join(bigDir, 'app', 'src', 'resources'), { recursive: true })
      const idxImports: string[] = []
      const idxMounts: string[] = []
      for (const res of ['orders', 'shipments', 'invoices', 'vendors', 'warehouses', 'audits']) {
        idxImports.push(`import ${res}Router from './${res}.js'`)
        idxMounts.push(`router.use('/${res}', ${res}Router)`)
        writeFileSync(
          join(bigDir, 'api', 'src', 'handlers', `${res}.ts`),
          Array.from(
            { length: 8 },
            (_, i) => `router.get('/action-${i}/:id', h${i})\nrouter.post('/action-${i}', p${i})`,
          ).join('\n') + '\n',
        )
        writeFileSync(
          join(bigDir, 'app', 'src', 'resources', `${res}.ts`),
          Array.from(
            { length: 10 },
            (_, i) =>
              `export async function op${i}For${res}(id: string, payload: Record<string, unknown>): Promise<{ ok: boolean; id: string }> { return null as never }`,
          ).join('\n') + '\n',
        )
      }
      writeFileSync(
        join(bigDir, 'api', 'src', 'handlers', 'index.ts'),
        `${idxImports.join('\n')}\nconst router = Router()\n${idxMounts.join('\n')}\nexport default router\n`,
      )
      const bigRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'big-erp',
          path: bigDir,
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
        }),
      )
      expect(bigRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      const big = JSON.parse(bigRaw) as {
        contracts?: { forms?: string; pagination?: string }
        mountedRoutes?: Record<string, string[]>
        appResources?: Record<string, string[]>
      }
      expect(big.contracts?.forms).toContain('<Form noValidate onFormSubmit={...}>')
      expect(big.contracts?.pagination).toContain('<Pagination')
      expect(Object.keys(big.mountedRoutes ?? {}).length).toBeGreaterThan(0)
      expect(Object.keys(big.appResources ?? {}).length).toBeGreaterThan(0)

      // Static-node project with disk files + extra capabilities stays <= 2,500 chars.
      const snDir = join(dir, 'static-docs')
      mkdirSync(join(snDir, 'src'), { recursive: true })
      mkdirSync(join(snDir, 'public'), { recursive: true })
      writeFileSync(join(snDir, 'src', 'site.ts'), 'export function resolveSiteConfig() {}\n')
      writeFileSync(join(snDir, 'src', 'content.ts'), 'export function loadPosts() {}\n')
      writeFileSync(join(snDir, 'src', 'render.ts'), 'export function renderLayout() {}\n')
      writeFileSync(join(snDir, 'src', 'site-hooks.ts'), 'export const siteHooks = {}\n')
      writeFileSync(join(snDir, 'src', 'build.ts'), 'export async function buildSite() {}\n')
      writeFileSync(join(snDir, 'src', 'dev.ts'), '')
      writeFileSync(join(snDir, 'public', 'site.css'), '')
      const snRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'static-docs',
          path: snDir,
          type: 'static',
          framework: 'none',
          template: null,
          packages: ['@molecule/api-content-markdown', '@molecule/app-markdown-marked'],
          capabilityMap: Array.from({ length: 16 }, (_, i) => ({
            name: `@molecule/static-cap-${i}`,
          })),
        }),
      )
      expect(snRaw.length).toBeLessThanOrEqual(SCAFFOLD_STATIC_NODE_TARGET_CHARS)
      const sn = JSON.parse(snRaw) as {
        ports?: { app?: number }
        editMap?: { static?: string[] }
        editPoints?: { verify?: string }
      }
      expect(sn.ports).toEqual({ app: 4173 })
      expect(sn.editMap?.static).toContain('src/site-hooks.ts')
      expect(sn.editPoints?.verify).toContain('check_project')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('emits unambiguous ESM test helper imports, truthful alreadyWired contracts, anti-bulk-cat trust guidance, and zero em-dashes', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-already-wired-'))
    try {
      mkdirSync(join(dir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(dir, 'api', 'src', 'types'), { recursive: true })
      mkdirSync(join(dir, 'api', 'src', 'test-utils'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'components'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'pages'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'test-utils'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'locales', 'en'), { recursive: true })
      mkdirSync(join(dir, 'app', 'e2e'), { recursive: true })
      for (const rel of [
        'api/src/server.ts',
        'api/src/handlers/index.ts',
        'api/src/types/contracts.ts',
        'api/src/test-utils/testServer.ts',
        'app/src/App.tsx',
        'app/src/components/Header.tsx',
        'app/src/components/AppLayout.tsx',
        'app/src/components/AuthGuard.tsx',
        'app/src/components/UserMenu.tsx',
        'app/src/pages/Login.tsx',
        'app/src/pages/Signup.tsx',
        'app/src/test-utils/renderApp.tsx',
        'app/src/locales/en/ui.ts',
        'app/e2e/global-setup.ts',
        'app/e2e/smoke.spec.ts',
        'app/playwright.config.ts',
      ]) {
        writeFileSync(join(dir, rel), '')
      }

      const raw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'desk-booking',
          path: dir,
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
        }),
      )
      expect(raw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(raw).not.toContain('\u2014')
      // Never emit misleading path-as-argument test helper calls.
      expect(raw).not.toContain('startTestApi("../test-utils/testServer.js")')
      expect(raw).not.toContain("startTestApi('../test-utils/testServer.js'")
      expect(raw).not.toContain('waitForCondition("../test-utils/renderApp.js")')
      expect(raw).not.toContain('create(0)("../server.js")')

      const parsed = JSON.parse(raw) as {
        alreadyWired?: Record<string, string>
        contracts?: { tests?: string }
        trust?: string
        editPoints?: { api?: string }
      }
      expect(parsed.contracts?.tests).toContain(
        "import { startTestApi } from '../test-utils/testServer.js' (startTestApi())",
      )
      expect(parsed.contracts?.tests).toContain('restart()')
      expect(parsed.contracts?.tests).toContain('re-acquire createClient')
      expect(parsed.contracts?.tests).toContain(
        "import { renderRoute, renderApp, waitForCondition } from '../test-utils/renderApp.js' (renderRoute(initialPath,{session?,fetch?})|renderApp(el))",
      )
      expect(parsed.trust).toContain(
        'Trust already-wired scaffold files and editMap contracts; only open files you are about to edit (never bulk-cat boilerplate files).',
      )
      expect(parsed.alreadyWired).toBeDefined()
      for (const rel of [
        'api/src/server.ts',
        'api/src/test-utils/testServer.ts',
        'app/src/components/AppLayout.tsx',
        'app/src/components/AuthGuard.tsx',
        'app/src/components/UserMenu.tsx',
        'app/src/pages/Login.tsx',
        'app/src/pages/Signup.tsx',
        'app/src/test-utils/renderApp.tsx',
        'app/e2e/global-setup.ts',
        'app/e2e/smoke.spec.ts',
      ]) {
        expect(parsed.alreadyWired?.[rel], rel).toBeTruthy()
      }

      // No-auth, no-E2E project omits absent auth & e2e files from alreadyWired and keeps fallback create(0) import syntax clean.
      const noAuthDir = join(dir, 'no-auth-no-helper')
      mkdirSync(join(noAuthDir, 'api', 'src'), { recursive: true })
      mkdirSync(join(noAuthDir, 'app', 'src', 'components'), { recursive: true })
      writeFileSync(join(noAuthDir, 'api', 'src', 'server.ts'), 'export async function create() {}')
      writeFileSync(join(noAuthDir, 'app', 'src', 'components', 'AppLayout.tsx'), '')
      const noAuthRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'catalog',
          path: noAuthDir,
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite'],
        }),
      )
      expect(noAuthRaw).not.toContain('create(0)("../server.js")')
      expect(noAuthRaw).not.toContain('create(0)(../server.js')
      const noAuth = JSON.parse(noAuthRaw) as {
        alreadyWired?: Record<string, string>
        contracts?: { tests?: string }
      }
      expect(noAuth.contracts?.tests).toContain("import { create } from '../server.js' (create(0))")
      expect(noAuth.alreadyWired?.['api/src/server.ts']).toContain('create')
      expect(noAuth.alreadyWired?.['app/src/components/AppLayout.tsx']).toContain('AppLayout')
      expect(noAuth.alreadyWired?.['app/src/pages/Login.tsx']).toBeUndefined()
      expect(noAuth.alreadyWired?.['app/e2e/smoke.spec.ts']).toBeUndefined()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('Wave 22: separates editMap from alreadyWired (no testServer.ts in editMap, surfaces devSeed.ts), never drops alreadyWired while trust references it, and retains startTestApi restart, renderRoute, and Production README under compaction', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-wave22-'))
    try {
      mkdirSync(join(dir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(dir, 'api', 'src', 'types'), { recursive: true })
      mkdirSync(join(dir, 'api', 'src', 'test-utils'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'components'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'pages'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'resources'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'test-utils'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'locales', 'en'), { recursive: true })
      for (const rel of [
        'api/src/server.ts',
        'api/src/devSeed.ts',
        'api/src/handlers/index.ts',
        'api/src/types/contracts.ts',
        'api/src/test-utils/testServer.ts',
        'app/src/App.tsx',
        'app/src/routes.tsx',
        'app/src/pages/Home.tsx',
        'app/src/pages/Login.tsx',
        'app/src/pages/Signup.tsx',
        'app/src/components/AppLayout.tsx',
        'app/src/components/AuthGuard.tsx',
        'app/src/components/UserMenu.tsx',
        'app/src/components/Header.tsx',
        'app/src/test-utils/renderApp.tsx',
        'app/src/locales/en/ui.ts',
      ]) {
        writeFileSync(join(dir, rel), '')
      }
      // Create heavy resource exports to force Step 3 + Step 4 compaction against the 4,500-char cap.
      writeFileSync(
        join(dir, 'app', 'src', 'resources', 'articles.ts'),
        Array.from(
          { length: 14 },
          (_, i) =>
            `export async function articleAction${i}(slug: string, payload: Record<string, unknown>): Promise<Record<string, unknown>> { return {} }`,
        ).join('\n') + '\n',
      )
      writeFileSync(
        join(dir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "router.get('/articles', h)",
          "router.post('/articles', h)",
          "router.get('/articles/:slug', h)",
          "router.put('/articles/:slug', h)",
          "router.delete('/articles/:slug', h)",
        ].join('\n') + '\n',
      )

      const raw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'fieldnotes',
          path: dir,
          type: 'full-stack',
          framework: 'react',
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-resource-user',
            '@molecule/api-resource-article',
            '@molecule/app-ui-react',
            '@molecule/app-query-react',
            '@molecule/app-routing-react-router',
          ],
        }),
      )
      expect(raw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(raw).not.toContain('\u2014')

      const parsed = JSON.parse(raw) as {
        editMap?: { api?: string[]; app?: string[] }
        alreadyWired?: Record<string, string> | string[]
        trust?: string
        contracts?: { tests?: string }
        editPoints?: { verify?: string }
      }
      // 1. Clean separation: editable entry points in editMap; infrastructure in alreadyWired.
      expect(parsed.editMap?.api).toContain('api/src/handlers/index.ts')
      expect(parsed.editMap?.api).toContain('api/src/devSeed.ts')
      expect(parsed.editMap?.api).not.toContain('api/src/test-utils/testServer.ts')
      expect(parsed.editMap?.api).not.toContain('api/src/server.ts')
      expect(parsed.editMap?.app).toContain('app/src/pages/Home.tsx')
      expect(parsed.editMap?.app).not.toContain('app/src/components/AppLayout.tsx')
      expect(parsed.editMap?.app).not.toContain('app/src/components/AuthGuard.tsx')

      // 2. Compaction NEVER drops alreadyWired while trust still tells the agent to trust alreadyWired.
      expect(parsed.alreadyWired).toBeDefined()
      const wiredPaths = Array.isArray(parsed.alreadyWired)
        ? parsed.alreadyWired
        : Object.keys(parsed.alreadyWired ?? {})
      expect(wiredPaths).toContain('api/src/server.ts')
      expect(wiredPaths).toContain('api/src/test-utils/testServer.ts')
      expect(wiredPaths).toContain('app/src/components/AppLayout.tsx')
      expect(wiredPaths).toContain('app/src/components/AuthGuard.tsx')
      expect(wiredPaths).toContain('app/src/test-utils/renderApp.tsx')

      // 3. startTestApi restart + client re-acquisition, renderRoute, and Production README survive compaction!
      expect(parsed.contracts?.tests).toContain('startTestApi()')
      expect(parsed.contracts?.tests).toContain('restart()')
      expect(parsed.contracts?.tests).toContain('re-acquire createClient')
      expect(parsed.contracts?.tests).toContain('renderRoute(initialPath')
      expect(parsed.editPoints?.verify).toContain('npm run build && NODE_ENV=production npm start')
      expect(parsed.editPoints?.verify).toContain('.env.example')
      expect(parsed.editPoints?.verify).toContain('JWT_PRIVATE_KEY/JWT_PUBLIC_KEY')

      // 4. Even under extreme diagnostic pressure forcing Step 6/7 ceiling, `trust` NEVER references an absent `alreadyWired`
      //    and `contracts.ui` survives compaction.
      const extremeRaw = compactScaffoldResult(
        JSON.stringify({
          ok: false,
          project: 'fieldnotes',
          path: dir,
          type: 'full-stack',
          framework: 'react',
          installFailure: 'E'.repeat(12_000),
          pendingSetup: Array.from({ length: 20 }, (_, i) => `setup item ${i} ${'S'.repeat(200)}`),
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
        }),
      )
      expect(extremeRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      const extreme = JSON.parse(extremeRaw) as {
        trust?: string
        alreadyWired?: unknown
        editMap?: unknown
        contracts?: { ui?: string; forms?: string; pagination?: string }
      }
      expect(extreme.contracts?.ui).toContain('@molecule/app-ui-react')
      expect(extreme.contracts?.ui).toContain('getClassMap()')
      if (!extreme.alreadyWired && extreme.trust) {
        expect(extreme.trust).not.toContain('alreadyWired')
      }
      if (!extreme.editMap && extreme.trust) {
        expect(extreme.trust).not.toContain('editMap')
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('Wave 23: emits mandatory React and cross-framework contracts.ui, preserves it through every compaction tier on heavy non-blog scaffolds, and keeps trust field references truthful', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-wave23-'))
    try {
      mkdirSync(join(dir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(dir, 'api', 'src', 'types'), { recursive: true })
      mkdirSync(join(dir, 'api', 'src', 'test-utils'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'resources'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'components'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'pages'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'test-utils'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'locales', 'en'), { recursive: true })
      for (const rel of [
        'api/src/server.ts',
        'api/src/handlers/index.ts',
        'api/src/types/contracts.ts',
        'api/src/test-utils/testServer.ts',
        'app/src/App.tsx',
        'app/src/routes.tsx',
        'app/src/pages/Home.tsx',
        'app/src/components/AppLayout.tsx',
        'app/src/components/Header.tsx',
        'app/src/theme.css',
        'app/src/index.css',
        'app/src/test-utils/renderApp.tsx',
        'app/src/locales/en/ui.ts',
      ]) {
        writeFileSync(join(dir, rel), '')
      }
      // Heavy non-blog warehouse/booking domain with 6 resource handlers and 6 client modules.
      for (const entity of ['warehouses', 'items', 'bookings', 'shipments', 'invoices', 'audits']) {
        writeFileSync(
          join(dir, 'api', 'src', 'handlers', `${entity}.ts`),
          [
            `router.get('/${entity}', h)`,
            `router.post('/${entity}', h)`,
            `router.get('/${entity}/:id', h)`,
            `router.patch('/${entity}/:id', h)`,
            `router.delete('/${entity}/:id', h)`,
          ].join('\n') + '\n',
        )
        writeFileSync(
          join(dir, 'app', 'src', 'resources', `${entity}.ts`),
          Array.from(
            { length: 8 },
            (_, i) =>
              `export async function ${entity}Op${i}(id: string, input: Record<string, unknown>): Promise<Record<string, unknown>> { return {} }`,
          ).join('\n') + '\n',
        )
      }

      const heavyRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'warehouse-ops',
          path: dir,
          type: 'full-stack',
          framework: 'react',
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-resource-user',
            '@molecule/app-ui-react',
            '@molecule/app-ui-tailwind',
            '@molecule/app-query-react',
            '@molecule/app-routing-react-router',
            ...Array.from({ length: 24 }, (_, i) => `@molecule/api-extra-${i}`),
          ],
          capabilityMap: Array.from({ length: 24 }, (_, i) => ({
            name: `@molecule/cap-${i}`,
          })),
        }),
      )
      expect(heavyRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(heavyRaw).not.toContain('\u2014')
      const heavy = JSON.parse(heavyRaw) as {
        contracts?: { ui?: string; forms?: string; pagination?: string; tests?: string }
        trust?: string
        alreadyWired?: unknown
        editMap?: unknown
        editPoints?: unknown
      }
      expect(heavy.contracts?.ui).toContain('@molecule/app-ui-react')
      expect(heavy.contracts?.ui).toContain('getClassMap()')
      expect(heavy.contracts?.ui).toContain('no custom page/component .css files')
      expect(heavy.contracts?.ui).toContain('no raw class strings')
      expect(heavy.contracts?.ui).toContain('theme.css')
      expect(heavy.contracts?.ui).toContain('@utility in index.css + AppStyles + cm.appStyle(name)')
      expect(heavy.contracts?.ui).toContain('useListRoute()')
      expect(heavy.contracts?.forms).toContain('<Form noValidate onFormSubmit={...}>')
      expect(heavy.contracts?.pagination).toContain('<Pagination')
      expect(heavy.contracts?.tests).toContain('createClient() per actor')
      expect(heavy.contracts?.tests).toContain(
        "import { startTestApi } from '../test-utils/testServer.js'",
      )
      expect(heavy.contracts?.tests).toContain(
        "import { renderRoute, renderApp, waitForCondition } from '../test-utils/renderApp.js'",
      )
      expect(heavyRaw).not.toContain('startTestApi()(')
      expect(heavyRaw).not.toContain("startTestApi('../test-utils/testServer.js'")
      if (heavy.trust) {
        if (!heavy.alreadyWired) expect(heavy.trust).not.toContain('alreadyWired')
        if (!heavy.editMap) expect(heavy.trust).not.toContain('editMap')
        if (!heavy.editPoints) expect(heavy.trust).not.toContain('editPoints')
      }

      // M4 regression: compaction NEVER mangles ESM imports/calls or strips `|null` nullable types
      // across heavy multi-resource scaffolds.
      const regFile = join(import.meta.dirname, '..', '..', '..', 'registry.json')
      writeFileSync(
        join(dir, 'api', 'src', 'handlers', 'articles.ts'),
        "import { createArticleRouter } from '@molecule/api-resource-article'\nexport default createArticleRouter({ enableFeed: false })\n",
      )
      writeFileSync(
        join(dir, 'api', 'src', 'handlers', 'comments.ts'),
        "import { createCommentRouter } from '@molecule/api-resource-comment'\nexport default createCommentRouter({ allowGuestComments: false })\n",
      )
      const nullableRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'nullable-check',
          path: dir,
          type: 'full-stack',
          framework: 'react',
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-resource-user',
            '@molecule/api-resource-article',
            '@molecule/api-resource-comment',
            '@molecule/app-ui-react',
            '@molecule/app-query-react',
            '@molecule/app-routing-react-router',
          ],
        }),
        regFile,
      )
      expect(nullableRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(nullableRaw).not.toContain('startTestApi()(')
      expect(nullableRaw).not.toContain("startTestApi('../test-utils/testServer.js'")
      const nullableParsed = JSON.parse(nullableRaw) as {
        contracts?: { ui?: string; tests?: string }
        resourceModels?: Record<string, string>
      }
      expect(nullableParsed.contracts?.ui).toContain('@molecule/app-ui-react')
      if (nullableParsed.contracts?.tests?.includes('startTestApi')) {
        expect(nullableParsed.contracts.tests).toContain(
          "import { startTestApi } from '../test-utils/testServer.js'",
        )
      }
      if (nullableParsed.contracts?.tests?.includes('renderRoute')) {
        expect(nullableParsed.contracts.tests).toContain(
          "import { renderRoute, renderApp, waitForCondition } from '../test-utils/renderApp.js'",
        )
      }
      if (nullableParsed.resourceModels?.Article?.includes('username')) {
        expect(nullableParsed.resourceModels.Article).toContain('username:string|null')
      }
      if (nullableParsed.resourceModels?.Comment?.includes('authorName')) {
        expect(nullableParsed.resourceModels.Comment).toContain('authorName?:string|null')
      }

      // Non-React (Vue) gets aligned contracts.ui referencing @molecule/app-ui-vue (no React leaks).
      const vueRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'warehouse-vue',
          path: dir,
          type: 'full-stack',
          framework: 'vue',
          packages: ['@molecule/api-database-postgresql', '@molecule/app-ui-vue'],
        }),
      )
      expect(vueRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      const vue = JSON.parse(vueRaw) as { contracts?: { ui?: string } }
      expect(vue.contracts?.ui).toContain('@molecule/app-ui-vue')
      expect(vue.contracts?.ui).toContain('getClassMap()')
      expect(vue.contracts?.ui).toContain('@utility in index.css + AppStyles + cm.appStyle(name)')
      expect(vue.contracts?.ui).not.toContain('useListRoute')
      expect(vue.contracts?.ui).not.toContain('@molecule/app-ui-react')

      // Pathological oversized multi-diagnostic payload still stays <= 4,500 (<= 7,800 hard cap),
      // keeps contracts.ui intact, and never tells caller to trust dropped fields.
      const pathologicalRaw = compactScaffoldResult(
        JSON.stringify({
          ok: false,
          project: 'warehouse-ops',
          path: dir,
          type: 'full-stack',
          framework: 'react',
          installFailure: 'INSTALL_ERR '.repeat(1_000),
          injectFailure: 'INJECT_ERR '.repeat(1_000),
          pendingSetup: Array.from({ length: 30 }, (_, i) => `pending-${i}: ${'P'.repeat(400)}`),
          warnings: Array.from({ length: 30 }, (_, i) => `warn-${i}: ${'W'.repeat(400)}`),
          errors: Array.from({ length: 30 }, (_, i) => `err-${i}: ${'E'.repeat(400)}`),
          packages: ['@molecule/api-database-sqlite', '@molecule/app-ui-react'],
        }),
      )
      expect(pathologicalRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(pathologicalRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_MAX_CHARS)
      const pathological = JSON.parse(pathologicalRaw) as {
        contracts?: { ui?: string }
        trust?: string
        alreadyWired?: unknown
        editMap?: unknown
        editPoints?: unknown
      }
      expect(pathological.contracts?.ui).toContain('@molecule/app-ui-react')
      expect(pathological.contracts?.ui).toContain('getClassMap()')
      if (pathological.trust) {
        if (!pathological.alreadyWired) expect(pathological.trust).not.toContain('alreadyWired')
        if (!pathological.editMap) expect(pathological.trust).not.toContain('editMap')
        if (!pathological.editPoints) expect(pathological.trust).not.toContain('editPoints')
      }

      // Extreme Step 7 ceiling (massive path + all diagnostic keys saturated):
      // contracts.ui budget is reserved BEFORE optional metadata/diagnostics so no early
      // Step 7 compaction return can drop contracts.ui.
      const extremeCeilingRaw = compactScaffoldResult(
        JSON.stringify({
          ok: false,
          project: 'x'.repeat(200),
          path: '/tmp/' + 'deep-segment/'.repeat(350),
          type: 'full-stack',
          framework: 'react',
          installFailure: 'INSTALL_FAIL '.repeat(500),
          injectFailure: 'INJECT_FAIL '.repeat(500),
          pendingSetup: Array.from({ length: 20 }, (_, i) => `pending-${i}-${'P'.repeat(200)}`),
          unbondedCores: Array.from({ length: 20 }, (_, i) => ({
            core: `@molecule/core-${i}`,
            providers: [`@molecule/provider-${i}`],
          })),
          warnings: Array.from({ length: 20 }, (_, i) => `warn-${i}-${'W'.repeat(200)}`),
          errors: Array.from({ length: 20 }, (_, i) => `err-${i}-${'E'.repeat(200)}`),
          error: 'ROOT_ERROR '.repeat(500),
          message: 'ROOT_MSG '.repeat(500),
          envToSet: Object.fromEntries(
            Array.from({ length: 20 }, (_, i) => [`KEY_${i}`, 'V'.repeat(200)]),
          ),
          packages: ['@molecule/api-database-sqlite', '@molecule/app-ui-react'],
        }),
      )
      expect(extremeCeilingRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      const extremeCeiling = JSON.parse(extremeCeilingRaw) as {
        contracts?: { ui?: string }
      }
      expect(extremeCeiling.contracts?.ui).toContain('@molecule/app-ui-react')
      expect(extremeCeiling.contracts?.ui).toContain('getClassMap()')
      expect(extremeCeiling.contracts?.ui).toContain('theme.css')

      // Absent path => editMap is omitted, so trust must NEVER instruct caller to trust editMap.
      const noPathRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'no-path-app',
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
        }),
      )
      const noPath = JSON.parse(noPathRaw) as {
        editMap?: unknown
        alreadyWired?: unknown
        trust?: string
      }
      expect(noPath.editMap).toBeUndefined()
      expect(noPath.trust).not.toContain('editMap')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('Wave 25: emits compact executable integration contract (auth/non-auth/custom auth, DTOs, access policy, inferred UI hooks, infra, runnable test snippets, read_package_doc continuation) across all project shapes', async () => {
    const { summarizeAuthContractForAgent } = await import('../auth-contract.js')
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-wave25-'))
    try {
      // 1. Direct auth-contract summary helper: default + custom contracts.
      const defaultAuthSummary = summarizeAuthContractForAgent()
      expect(defaultAuthSummary).toContain('POST /users 201/400/403')
      expect(defaultAuthSummary).toContain('POST /users/log-in 200/206/403')
      expect(defaultAuthSummary).toContain('session auth 401')
      const customAuthSummary = summarizeAuthContractForAgent({
        origin: 'openapi',
        scheme: 'Token',
        cookie: true,
        requestEnvelopes: { login: 'credentials', register: 'account' },
        response: { envelope: 'session', accessTokenField: 'sessionToken', userField: 'member' },
        routes: [
          { method: 'post', path: '/accounts', handler: 'create' },
          { method: 'post', path: '/sessions', handler: 'logIn' },
          { method: 'get', path: '/sessions/current', handler: 'readSelf' },
        ],
      })
      expect(customAuthSummary).toContain('POST /api/accounts')
      expect(customAuthSummary).toContain('POST /api/sessions')
      expect(customAuthSummary).toContain('scheme:Token')
      expect(customAuthSummary).toContain('cookie:true')
      expect(customAuthSummary).toContain('req:{login:credentials,register:account}')
      expect(customAuthSummary).toContain('env:session')
      expect(customAuthSummary).toContain('token:sessionToken')
      expect(customAuthSummary).toContain('auth 401')

      // 2. Full-stack React + SQLite + default auth + multiple resources (DTOs + access policy + inferred UI hooks).
      const fsDir = join(dir, 'fs-auth-multi')
      mkdirSync(join(fsDir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(fsDir, 'api', 'src', 'types'), { recursive: true })
      mkdirSync(join(fsDir, 'api', 'src', 'test-utils'), { recursive: true })
      mkdirSync(join(fsDir, 'app', 'src', 'resources'), { recursive: true })
      mkdirSync(join(fsDir, 'app', 'src', 'pages'), { recursive: true })
      mkdirSync(join(fsDir, 'app', 'src', 'locales', 'en'), { recursive: true })
      writeFileSync(join(fsDir, 'api', 'src', 'server.ts'), 'export async function create() {}\n')
      writeFileSync(join(fsDir, 'api', 'src', 'devSeed.ts'), 'export async function devSeed() {}\n')
      writeFileSync(
        join(fsDir, 'api', 'src', 'test-utils', 'testServer.ts'),
        'export async function startTestApi() {}\n',
      )
      writeFileSync(
        join(fsDir, 'api', '.env.example'),
        'SQLITE_PATH=./data/app.db\nAPP_ORIGIN=http://localhost:3000\n# COMMENTED_SECRET=nope\n',
      )
      writeFileSync(join(fsDir, 'api', 'src', 'handlers', 'index.ts'), 'export default router\n')
      writeFileSync(join(fsDir, 'api', 'src', 'types', 'contracts.ts'), 'export interface X {}\n')
      writeFileSync(join(fsDir, 'app', 'src', 'App.tsx'), '')
      writeFileSync(join(fsDir, 'app', 'src', 'pages', 'Home.tsx'), '')
      writeFileSync(join(fsDir, 'app', 'src', 'locales', 'en', 'ui.ts'), '')
      writeFileSync(join(fsDir, 'app', 'vite.config.ts'), 'export default {}\n')
      // Generated UI resource client without explicit return annotations: AST infers Query<T> and Promise<T>.
      writeFileSync(
        join(fsDir, 'app', 'src', 'resources', 'tickets.ts'),
        [
          'export function useTickets(params?: { status?: string }) { return useQuery<PaginatedResponse<Ticket>>(params) }',
          'export async function createTicket(input: CreateTicketInput) { return post<Ticket>("/tickets", input) }',
        ].join('\n') + '\n',
      )

      const regFile = join(dir, 'wave25-registry.json')
      writeFileSync(
        regFile,
        JSON.stringify({
          packages: {
            '@molecule/api-resource-ticket': {
              type: 'resource',
              category: 'tickets',
              routes: [
                { method: 'get', path: '/tickets', handler: 'list' },
                { method: 'post', path: '/tickets', handler: 'create' },
              ],
              expressRouter:
                "router.get('/tickets', list)\nrouter.post('/tickets', requireAuth, create)\n",
              declarations: {
                PaginatedTickets:
                  'export interface PaginatedTickets { data: Ticket[]; total: number; limit: number; offset: number }',
                CreateTicketInput:
                  'export interface CreateTicketInput { subject: string; body: string; priority?: string }',
              },
              responseRecord: {
                name: 'Ticket',
                fields: [
                  { name: 'id', type: 'string' },
                  { name: 'subject', type: 'string' },
                  { name: 'priority', type: 'string', optional: true },
                ],
              },
            },
          },
        }),
      )

      const fsRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'helpdesk',
          path: fsDir,
          type: 'full-stack',
          framework: 'react',
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-resource-user',
            '@molecule/api-resource-ticket',
          ],
        }),
        regFile,
      )
      expect(fsRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(fsRaw).not.toContain('\u2014')
      const fsOut = JSON.parse(fsRaw) as {
        infra?: string
        trust: string
        editMap?: { api?: string[]; app?: string[] }
        appResources?: Record<string, string[]>
        contracts?: { tests?: string; ui?: string }
        editPoints: { api?: string; verify?: string }
        continuation?: string
      }
      expect(fsOut.trust).toContain('201/400/403|200/206/403')
      expect(fsOut.trust).toContain('401')
      expect(fsOut.infra).toContain('db:SQLITE_PATH(api/data/app.db,init)')
      expect(fsOut.infra).toContain('seed:api/src/devSeed.ts')
      expect(fsOut.infra).toContain('proxy:Vite /api->:4000')
      expect(fsOut.infra).toContain('APP_ORIGIN')
      expect(fsOut.infra).not.toContain('COMMENTED_SECRET')
      expect(fsOut.infra).not.toContain('http://localhost')
      expect(fsOut.editPoints.api).toContain('create:{subject,body,priority?}')
      expect(fsOut.editPoints.api).toContain('access:read=public,write=auth')
      expect(fsOut.editPoints.api).toContain('list->{data:Ticket[],total,limit,offset}')
      expect(fsOut.appResources?.['tickets.ts']).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/^useTickets\(.*\): ?Query<PaginatedResponse<Ticket>>$/),
          expect.stringMatching(/^createTicket\(.*\): ?Promise<Ticket>$/),
        ]),
      )
      expect(fsOut.contracts?.tests).toContain('startTestApi()')
      expect(fsOut.contracts?.tests).toContain('renderRoute(initialPath,{session?,fetch?})')
      expect(fsOut.editPoints.verify).toContain('check_project')

      // 3. Non-auth full-stack: omits JWT/auth statuses, keeps infra + runnable helpers.
      const noAuthRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'public-catalog',
          path: fsDir,
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-ticket'],
        }),
        regFile,
      )
      expect(noAuthRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      const noAuthOut = JSON.parse(noAuthRaw) as {
        infra?: string
        trust: string
        contracts?: { tests?: string }
      }
      expect(noAuthOut.infra).toContain('SQLITE_PATH')
      expect(noAuthOut.infra).not.toContain('JWT_PRIVATE_KEY')
      expect(noAuthOut.trust).toContain('no auth/login scaffolded')
      expect(noAuthOut.trust).not.toContain('201/400/403')
      expect(noAuthOut.contracts?.tests).not.toContain('authClient.logout')

      // 4. Custom auth-contract.json (scheme + cookie + requestEnvelopes + response envelope): respects custom contract cleanly.
      const customAuthDir = join(dir, 'fs-custom-auth')
      mkdirSync(join(customAuthDir, 'api', 'src'), { recursive: true })
      writeFileSync(
        join(customAuthDir, 'auth-contract.json'),
        JSON.stringify({
          scheme: 'Token',
          cookie: true,
          requestEnvelopes: { login: 'credentials' },
          routes: [
            { method: 'post', path: '/accounts', handler: 'create' },
            { method: 'post', path: '/sessions', handler: 'logIn' },
            { method: 'get', path: '/sessions/me', handler: 'readSelf' },
          ],
          response: { envelope: 'session', accessTokenField: 'sessionToken' },
        }),
      )
      const customRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'custom-sso',
          path: customAuthDir,
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
        }),
      )
      expect(customRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      const customOut = JSON.parse(customRaw) as { trust: string }
      expect(customOut.trust).toContain('POST /api/accounts')
      expect(customOut.trust).toContain('POST /api/sessions')
      expect(customOut.trust).toContain('scheme:Token')
      expect(customOut.trust).toContain('cookie:true')
      expect(customOut.trust).toContain('req:{login:credentials}')
      expect(customOut.trust).toContain('env:session')
      expect(customOut.trust).toContain('token:sessionToken')
      expect(customOut.trust).toContain('auth 401')
      expect(customOut.trust).not.toContain('/users/log-in')

      // 5. Continuation points to read_package_doc (never whole app/src/resources/ directory) when details are shed.
      const shedRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'shed-check',
          path: fsDir,
          type: 'full-stack',
          framework: 'react',
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-resource-user',
            ...Array.from({ length: 18 }, (_, i) => `@molecule/api-extra-${i}`),
          ],
          capabilityMap: Array.from({ length: 18 }, (_, i) => ({ name: `@molecule/cap-${i}` })),
        }),
        undefined,
        4_500,
      )
      expect(shedRaw.length).toBeLessThanOrEqual(4_500)
      const shedOut = JSON.parse(shedRaw) as { continuation?: string }
      expect(shedOut.continuation).toContain('read_package_doc({ name, symbols:')
      expect(shedOut.continuation).not.toContain('app/src/resources/')
      expect(shedOut.continuation).not.toContain('declared-capabilities.md')

      // 6. Static-node + Non-React (Vue/Postgres) + Oversized cap.
      const snRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'static-notes',
          type: 'static',
          framework: 'none',
          packages: ['@molecule/api-content-markdown', '@molecule/app-markdown-marked'],
        }),
      )
      expect(snRaw.length).toBeLessThanOrEqual(SCAFFOLD_STATIC_NODE_TARGET_CHARS)
      const snOut = JSON.parse(snRaw) as { infra?: string; ports: { app: number } }
      expect(snOut.ports).toEqual({ app: 4173 })
      expect(snOut.infra).toContain('out:dist/')

      const vuePgRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'vue-erp',
          type: 'full-stack',
          framework: 'vue',
          packages: ['@molecule/api-database-postgresql', '@molecule/app-ui-vue'],
        }),
      )
      expect(vuePgRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      const vuePgOut = JSON.parse(vuePgRaw) as { infra?: string; contracts?: { ui?: string } }
      expect(vuePgOut.infra).toContain('DATABASE_URL')
      expect(vuePgOut.infra).toContain('proxy:Vite /api->:4000')
      expect(vuePgOut.contracts?.ui).toContain('@molecule/app-ui-vue')
      expect(vuePgOut.contracts?.ui).not.toContain('@molecule/app-ui-react')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('Wave 26: verifies every emitted path and symbol exists across real React (auth/no-auth), Vue, API-only, and static-node projects, fixes auth test-cleanup conflict, and omits unconditional declared-capabilities.md continuation', async () => {
    const { existsSync, readFileSync } = await import('node:fs')
    const { addPackages, createApiProject, createAppProject, createStaticNodeProject } =
      await import('../scaffold.js')
    const regFile = join(import.meta.dirname, '..', '..', '..', 'registry.json')
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-wave26-'))

    const assertAllEmittedPathsExist = (
      rootDir: string,
      parsed: {
        editMap?: Record<string, string[]>
        alreadyWired?: Record<string, string> | string[]
      },
    ): void => {
      for (const list of Object.values(parsed.editMap ?? {})) {
        for (const rel of list) {
          expect(existsSync(join(rootDir, rel)), `editMap path missing: ${rel}`).toBe(true)
        }
      }
      const wiredPaths = Array.isArray(parsed.alreadyWired)
        ? parsed.alreadyWired
        : Object.keys(parsed.alreadyWired ?? {})
      for (const rel of wiredPaths) {
        expect(existsSync(join(rootDir, rel)), `alreadyWired path missing: ${rel}`).toBe(true)
      }
    }

    try {
      // 1. Real full-stack React + auth + E2E project.
      const reactAuthDir = join(dir, 'react-auth')
      await createApiProject(join(reactAuthDir, 'api'), 'field-api')
      await addPackages(join(reactAuthDir, 'api'), [
        '@molecule/api-database-sqlite',
        '@molecule/api-resource-user',
      ])
      await createAppProject(join(reactAuthDir, 'app'), 'field-app', 'react', false, '', {}, [
        '@molecule/app-auth',
        '@molecule/app-ui-react',
        '@molecule/app-query-react',
        '@molecule/app-routing-react-router',
      ])
      mkdirSync(join(reactAuthDir, 'app', 'e2e'), { recursive: true })
      writeFileSync(join(reactAuthDir, 'app', 'playwright.config.ts'), 'export default {}\n')
      writeFileSync(
        join(reactAuthDir, 'app', 'e2e', 'global-setup.ts'),
        'export default async () => {}\n',
      )
      writeFileSync(join(reactAuthDir, 'app', 'e2e', 'smoke.spec.ts'), 'export {}\n')

      const reactAuthRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'field',
          path: reactAuthDir,
          type: 'full-stack',
          framework: 'react',
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-resource-user',
            '@molecule/app-auth',
            '@molecule/app-ui-react',
            '@molecule/app-query-react',
            '@molecule/app-routing-react-router',
            '@playwright/test',
          ],
          capabilityMap: Array.from({ length: 14 }, (_, i) => ({ name: `@molecule/cap-${i}` })),
        }),
        regFile,
      )
      expect(reactAuthRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(reactAuthRaw).not.toContain('\u2014')
      expect(reactAuthRaw).not.toContain('declared-capabilities.md')
      expect(reactAuthRaw).not.toContain('authClient.logout()')

      const reactAuth = JSON.parse(reactAuthRaw) as {
        editMap?: Record<string, string[]>
        alreadyWired?: Record<string, string>
        contracts?: {
          ui?: string
          shell?: string
          header?: string
          tests?: string
        }
        editPoints?: { verify?: string }
        continuation?: string
      }
      assertAllEmittedPathsExist(reactAuthDir, reactAuth)
      expect(reactAuth.contracts?.shell).toContain('AppRoot')
      expect(reactAuth.contracts?.shell).toContain('routes:AppRoute[]')
      expect(reactAuth.contracts?.shell).toContain('Home.tsx')
      expect(reactAuth.contracts?.shell).toContain('APP_NAME')
      expect(reactAuth.contracts?.shell).toContain('app/src/locales/en/ui.ts')
      expect(reactAuth.contracts?.tests).toContain('expectHttpResponse')
      expect(reactAuth.contracts?.tests).toContain('isolated rate-limits')
      expect(reactAuth.contracts?.tests).toContain(
        'cover >= 2 custom domain pages via unit renderRoute or e2e',
      )
      expect(reactAuth.contracts?.tests).not.toContain('authClient.logout')
      expect(reactAuth.editPoints?.verify).not.toContain('authClient.logout')
      expect(reactAuth.editPoints?.verify).toContain('expectHttpResponse')
      expect(reactAuth.alreadyWired?.['app/src/bootstrap.tsx']).toContain('RouteAccess')
      expect(reactAuth.alreadyWired?.['app/src/components/AppLayout.tsx']).toContain(
        "layout:'none'",
      )
      expect(reactAuth.alreadyWired?.['app/src/components/AuthGuard.tsx']).toContain('privateViews')
      expect(reactAuth.alreadyWired?.['app/src/components/UserMenu.tsx']).toContain('/login')
      expect(reactAuth.alreadyWired?.['app/src/__tests__/navigation.test.tsx']).toContain(
        'aria-current',
      )
      expect(reactAuth.alreadyWired?.['app/src/components/Header.test.tsx']).toContain(
        'a[href="/"]',
      )
      expect(reactAuth.alreadyWired?.['api/src/test-utils/testServer.ts']).toContain(
        'rate-limit isolation',
      )
      expect(reactAuth.alreadyWired?.['app/src/test-utils/renderApp.tsx']).toContain(
        'cleanupMountedApps',
      )
      expect(reactAuth.alreadyWired?.['app/e2e/smoke.spec.ts']).toContain('expectHttpResponse')
      if (reactAuth.continuation) {
        expect(reactAuth.continuation).toContain('read_package_doc')
        expect(reactAuth.continuation).not.toContain('declared-capabilities.md')
      }

      // Verify every advertised symbol actually exists in the generated source files!
      const appSrc = readFileSync(join(reactAuthDir, 'app/src/App.tsx'), 'utf8')
      for (const sym of ['AppRoot', 'routes', 'App']) {
        expect(appSrc, `App.tsx missing ${sym}`).toMatch(
          new RegExp(`\\bexport\\s+(?:function|const)\\s+${sym}\\b`),
        )
      }
      const brandingSrc = readFileSync(join(reactAuthDir, 'app/src/branding.ts'), 'utf8')
      for (const sym of [
        'APP_NAME',
        'LOGO_SIZE',
        'WEBSITE_URL',
        'APP_DESCRIPTION',
        'BRAND_COLOR',
      ]) {
        expect(brandingSrc, `branding.ts missing ${sym}`).toContain(`export const ${sym}`)
      }
      const authGuardSrc = readFileSync(
        join(reactAuthDir, 'app/src/components/AuthGuard.tsx'),
        'utf8',
      )
      for (const sym of [
        'AuthGuard',
        'RouteAccess',
        'AppRoute',
        'privateViews',
        'getSafeRedirectFrom',
      ]) {
        expect(authGuardSrc, `AuthGuard.tsx missing ${sym}`).toContain(sym)
      }
      const renderAppSrc = readFileSync(
        join(reactAuthDir, 'app/src/test-utils/renderApp.tsx'),
        'utf8',
      )
      for (const sym of [
        'renderRoute',
        'renderApp',
        'waitForCondition',
        'createTestSession',
        'jsonResponse',
        'mockFetch',
        'cleanupMountedApps',
      ]) {
        expect(renderAppSrc, `renderApp.tsx missing ${sym}`).toContain(`export `)
        expect(renderAppSrc, `renderApp.tsx missing ${sym}`).toContain(sym)
      }
      const testServerSrc = readFileSync(
        join(reactAuthDir, 'api/src/test-utils/testServer.ts'),
        'utf8',
      )
      for (const sym of ['startTestApi', 'signupUser', 'assertLogoutRevokes', 'resetRateLimits']) {
        expect(testServerSrc, `testServer.ts missing ${sym}`).toContain(sym)
      }

      // 2. Real full-stack React WITHOUT auth: omits AuthGuard/UserMenu/session, keeps signInPath=false.
      const reactNoAuthDir = join(dir, 'react-noauth')
      await createApiProject(join(reactNoAuthDir, 'api'), 'pub-api')
      await createAppProject(join(reactNoAuthDir, 'app'), 'pub-app', 'react', false, '', {}, [])
      const reactNoAuthRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'pub',
          path: reactNoAuthDir,
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite', '@molecule/app-ui-react'],
        }),
        regFile,
      )
      expect(reactNoAuthRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(reactNoAuthRaw).not.toContain('\u2014')
      const reactNoAuth = JSON.parse(reactNoAuthRaw) as {
        editMap?: Record<string, string[]>
        alreadyWired?: Record<string, string>
        contracts?: { shell?: string; tests?: string }
      }
      assertAllEmittedPathsExist(reactNoAuthDir, reactNoAuth)
      expect(reactNoAuth.alreadyWired?.['app/src/components/AuthGuard.tsx']).toBeUndefined()
      expect(reactNoAuth.alreadyWired?.['app/src/components/UserMenu.tsx']).toBeUndefined()
      expect(reactNoAuth.alreadyWired?.['app/src/bootstrap.tsx']).toContain('signInPath=false')
      expect(reactNoAuth.contracts?.shell).not.toContain('awaitSession')
      expect(reactNoAuth.contracts?.tests).not.toContain('{session?}')

      // 3. Real Vue full-stack project: all paths exist, zero React leaks.
      const vueDir = join(dir, 'vue-app')
      await createApiProject(join(vueDir, 'api'), 'vue-api')
      await createAppProject(join(vueDir, 'app'), 'vue-web', 'vue', false, '', {}, [])
      const vueRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'vue-web',
          path: vueDir,
          type: 'full-stack',
          framework: 'vue',
          packages: ['@molecule/api-database-sqlite', '@molecule/app-ui-vue'],
        }),
        regFile,
      )
      expect(vueRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(vueRaw).not.toContain('\u2014')
      const vueParsed = JSON.parse(vueRaw) as {
        editMap?: Record<string, string[]>
        alreadyWired?: Record<string, string>
        contracts?: { ui?: string }
      }
      assertAllEmittedPathsExist(vueDir, vueParsed)
      expect(vueParsed.contracts?.ui).toContain('@molecule/app-ui-vue')
      expect(vueParsed.contracts?.ui).not.toContain('@molecule/app-ui-react')
      expect(vueParsed.alreadyWired?.['app/src/components/AppLayout.vue']).toBeTruthy()

      // 4. Real API-only project: all paths exist, no app/ entries.
      const apiOnlyDir = join(dir, 'api-only')
      await createApiProject(apiOnlyDir, 'svc-api')
      const apiOnlyRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'svc-api',
          path: apiOnlyDir,
          type: 'api',
          packages: ['@molecule/api-database-sqlite'],
        }),
        regFile,
      )
      expect(apiOnlyRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(apiOnlyRaw).not.toContain('\u2014')
      const apiOnly = JSON.parse(apiOnlyRaw) as {
        editMap?: Record<string, string[]>
        alreadyWired?: Record<string, string>
      }
      assertAllEmittedPathsExist(apiOnlyDir, apiOnly)
      expect(apiOnly.alreadyWired?.['src/test-utils/testServer.ts']).toContain(
        'rate-limit isolation',
      )
      expect(apiOnly.editMap?.app).toBeUndefined()

      // 5. Real static Node project: all paths exist and payload stays <= 2,500 chars.
      const staticDir = join(dir, 'static-node')
      await createStaticNodeProject(staticDir, 'field-notes')
      const staticRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'field-notes',
          path: staticDir,
          type: 'static',
          framework: 'none',
          packages: ['@molecule/api-content-markdown', '@molecule/app-markdown-marked'],
        }),
        regFile,
      )
      expect(staticRaw.length).toBeLessThanOrEqual(SCAFFOLD_STATIC_NODE_TARGET_CHARS)
      expect(staticRaw).not.toContain('\u2014')
      expect(staticRaw).not.toContain('declared-capabilities.md')
      const staticParsed = JSON.parse(staticRaw) as {
        editMap?: Record<string, string[]>
        alreadyWired?: Record<string, string>
      }
      assertAllEmittedPathsExist(staticDir, staticParsed)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('Wave 27 P0.1/P0.4/P1.1: removes routine /users/me 401 E2E advice, emits concrete framework-free static UI discovery without project-name inference, and surfaces source-derived full-stack contracts within budgets', async () => {
    const { addPackages, createApiProject, createAppProject, createStaticNodeProject } =
      await import('../scaffold.js')
    const regFile = join(import.meta.dirname, '..', '..', '..', 'registry.json')
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-wave27-'))

    try {
      // 1. P0.1 + P1.1: Real full-stack React + auth + E2E project stays <= 4,500 chars,
      //    never suggests expecting routine GET /api/users/me 401s in E2E tests, and surfaces
      //    source-derived DTO ownership, caller-visible errors, auth callbacks, and starter API test helpers.
      const fsDir = join(dir, 'full-stack-e2e')
      await createApiProject(join(fsDir, 'api'), 'notes-api')
      await addPackages(join(fsDir, 'api'), [
        '@molecule/api-database-sqlite',
        '@molecule/api-resource-user',
      ])
      await createAppProject(join(fsDir, 'app'), 'notes-app', 'react', false, '', {}, [
        '@molecule/app-auth',
        '@molecule/app-http',
        '@molecule/app-ui-react',
        '@molecule/app-query-react',
        '@molecule/app-routing-react-router',
      ])
      mkdirSync(join(fsDir, 'app', 'src', 'types'), { recursive: true })
      writeFileSync(
        join(fsDir, 'app', 'src', 'types', 'api.d.ts'),
        "export type * from '../../../api/src/types/contracts.js'\n",
      )
      mkdirSync(join(fsDir, 'app', 'src', 'bonds'), { recursive: true })
      writeFileSync(
        join(fsDir, 'app', 'src', 'bonds', 'http-default.ts'),
        [
          "import { createFetchClient, setAuthGate, setAuthTokenSource, setClient } from '@molecule/app-http'",
          "import { getQueryClient } from '@molecule/app-query'",
          "import { authClient } from './auth-default.js'",
          'export const httpClient = createFetchClient({ baseURL: "/api", withCredentials: true })',
          'setAuthTokenSource(() => authClient.getAccessToken())',
          'httpClient.onAuthError(() => { void authClient.validateSession?.() })',
          'authClient.addEventListener((e) => { if (e.type === "logout") getQueryClient().clear() })',
          'export function setupHttp() { setClient(httpClient); setAuthGate(() => authClient.whenRestored?.() ?? Promise.resolve()) }',
        ].join('\n') + '\n',
      )
      mkdirSync(join(fsDir, 'app', 'e2e'), { recursive: true })
      writeFileSync(join(fsDir, 'app', 'playwright.config.ts'), 'export default {}\n')
      writeFileSync(join(fsDir, 'app', 'e2e', 'global-setup.ts'), 'export default async () => {}\n')
      writeFileSync(join(fsDir, 'app', 'e2e', 'smoke.spec.ts'), 'export {}\n')

      const fsRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'notes',
          path: fsDir,
          type: 'full-stack',
          framework: 'react',
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-resource-user',
            '@molecule/app-auth',
            '@molecule/app-http',
            '@molecule/app-ui-react',
            '@molecule/app-query-react',
            '@molecule/app-routing-react-router',
            '@playwright/test',
          ],
        }),
        regFile,
      )
      expect(fsRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(fsRaw).not.toContain('\u2014')
      // P0.1: never suggest expecting a routine GET /api/users/me 401 in E2E guidance.
      expect(fsRaw).not.toContain('GET /api/users/me')

      const fsParsed = JSON.parse(fsRaw) as {
        contracts?: { api?: string; auth?: string; tests?: string }
        alreadyWired?: Record<string, string>
        editPoints?: { verify?: string }
      }
      expect(fsParsed.contracts?.tests).toContain('expectHttpResponse')
      expect(fsParsed.contracts?.tests).toContain('intentional error actions')
      expect(fsParsed.contracts?.tests).not.toContain('/api/users/me')
      expect(fsParsed.editPoints?.verify).toContain('expectHttpResponse')
      expect(fsParsed.editPoints?.verify).not.toContain('/api/users/me')
      // P1.1: source-derived DTO ownership, caller-visible errors, auth callbacks, and starter API helpers.
      expect(fsParsed.contracts?.api).toContain(
        'DTO:api/src/types/contracts.ts->app/src/types/api.d.ts',
      )
      expect(fsParsed.contracts?.api).toContain('err:{error,errorKey?}(400/401/403/404/413/500)')
      expect(fsParsed.contracts?.auth).toContain('onAuthError(validateSession)')
      expect(fsParsed.contracts?.auth).toContain('setAuthGate(whenRestored)')
      expect(fsParsed.contracts?.auth).toContain('authEvents->queryCache.clear')
      expect(fsParsed.contracts?.tests).toContain('signupUser')
      expect(fsParsed.contracts?.tests).toContain('createClient() per actor')
      expect(fsParsed.contracts?.tests).toContain('assertLogoutRevokes')
      expect(fsParsed.alreadyWired?.['api/src/test-utils/testServer.ts']).toContain('signupUser')
      expect(fsParsed.alreadyWired?.['api/src/test-utils/testServer.ts']).toContain(
        'assertLogoutRevokes',
      )

      // 2. P1.1 omission control: customized project with trimmed testServer.ts & no contracts/bonds
      //    NEVER fabricates removed helpers, DTO re-exports, error shapes, or auth callbacks.
      const customDir = join(dir, 'custom-incomplete')
      mkdirSync(join(customDir, 'api', 'src', 'test-utils'), { recursive: true })
      mkdirSync(join(customDir, 'app', 'src'), { recursive: true })
      writeFileSync(
        join(customDir, 'api', 'src', 'server.ts'),
        'export async function create() { return null }\n',
      )
      writeFileSync(
        join(customDir, 'api', 'src', 'test-utils', 'testServer.ts'),
        [
          'export async function startTestApi() {',
          '  return { createClient: () => ({}), cleanup: async () => {} }',
          '}',
        ].join('\n') + '\n',
      )
      const customRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'custom-app',
          path: customDir,
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
        }),
        regFile,
      )
      expect(customRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      const customParsed = JSON.parse(customRaw) as {
        contracts?: { api?: string; auth?: string; tests?: string }
        alreadyWired?: Record<string, string>
        editPoints?: { api?: string }
      }
      expect(customParsed.contracts?.api).toBeUndefined()
      expect(customParsed.contracts?.auth).toBeUndefined()
      expect(customParsed.contracts?.tests).toContain('createClient() per actor')
      expect(customParsed.contracts?.tests).not.toContain('signupUser')
      expect(customParsed.contracts?.tests).not.toContain('assertLogoutRevokes')
      expect(customParsed.alreadyWired?.['api/src/test-utils/testServer.ts']).toBe(
        'startTestApi(): createClient/actor,cleanup',
      )

      // 3. P0.4 static-node discovery:
      //    (a) Never infers intent from project_name and stays <= 2,500 chars with concrete lookup hint.
      const snDir = join(dir, 'static-node')
      await createStaticNodeProject(snDir, 'sticky-margin-notes-reader')
      const snNoIntentRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'sticky-margin-notes-reader',
          path: snDir,
          type: 'static',
          framework: 'none',
          packages: [
            '@molecule/api-static-site',
            '@molecule/api-content-markdown',
            '@molecule/app-markdown-marked',
          ],
        }),
        regFile,
      )
      expect(snNoIntentRaw.length).toBeLessThanOrEqual(SCAFFOLD_STATIC_NODE_TARGET_CHARS)
      expect(snNoIntentRaw).not.toContain('\u2014')
      const snNoIntent = JSON.parse(snNoIntentRaw) as { trust: string }
      expect(snNoIntent.trust).toContain(
        'search_packages({ query: "<interaction>", stack: "app", framework: "none" })',
      )
      expect(snNoIntent.trust).not.toContain('search independently across applicable layers')
      expect(snNoIntent.trust).not.toContain('@molecule/app-margin-notes-html')

      //    (b) Shows installed framework-free @molecule/app-* matches FIRST (capped at 2),
      //        excludes framework-bound and hidden packages, and stays <= 2,500 chars using neutral mock registry.
      const mockRegFile = join(dir, 'mock-static-registry.json')
      writeFileSync(
        mockRegFile,
        JSON.stringify({
          appFrameworks: {
            react: { dependencies: { react: '19.0.0', 'react-dom': '19.0.0' } },
          },
          packages: {
            '@molecule/app-accordion-html': {
              stack: 'app',
              type: 'feature',
              label: 'Accordion HTML',
              description: 'Framework-free collapsible sections for static pages',
              runtimeDependencies: [],
            },
            '@molecule/app-lightbox-html': {
              stack: 'app',
              type: 'feature',
              label: 'Lightbox HTML',
              description: 'Framework-free zoomable gallery overlay for static pages',
              runtimeDependencies: [],
            },
            '@molecule/app-toc-drawer-html': {
              stack: 'app',
              type: 'feature',
              label: 'TOC Drawer HTML',
              description: 'Framework-free slide-out outline drawer',
              runtimeDependencies: [],
            },
            '@molecule/app-hidden-widget-html': {
              stack: 'app',
              type: 'feature',
              selection: 'scaffold-only',
              label: 'Hidden Widget',
              description: 'Internal scaffold-only helper',
              runtimeDependencies: [],
            },
            '@molecule/app-gallery-react': {
              stack: 'app',
              type: 'feature',
              framework: 'react',
              label: 'Gallery React',
              description: 'React gallery widget',
              runtimeDependencies: ['react'],
            },
          },
        }),
      )
      const snInstalledRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'field-guide',
          path: snDir,
          type: 'static',
          framework: 'none',
          packages: [
            '@molecule/api-static-site',
            '@molecule/api-content-markdown',
            '@molecule/app-markdown-marked',
            '@molecule/app-accordion-html',
            '@molecule/app-lightbox-html',
            '@molecule/app-toc-drawer-html',
            '@molecule/app-hidden-widget-html',
            '@molecule/app-gallery-react',
          ],
        }),
        mockRegFile,
      )
      expect(snInstalledRaw.length).toBeLessThanOrEqual(SCAFFOLD_STATIC_NODE_TARGET_CHARS)
      const snInstalled = JSON.parse(snInstalledRaw) as { trust: string }
      expect(snInstalled.trust).toContain(
        'Installed: @molecule/app-accordion-html (Accordion HTML), @molecule/app-lightbox-html (Lightbox HTML).',
      )
      // Capped at 2 installed items; 3rd item, hidden package, and React-bound package are excluded.
      expect(snInstalled.trust).not.toContain('@molecule/app-toc-drawer-html')
      expect(snInstalled.trust).not.toContain('@molecule/app-hidden-widget-html')
      expect(snInstalled.trust).not.toContain('@molecule/app-gallery-react')
      expect(snInstalled.trust).toContain(
        'search_packages({ query: "<interaction>", stack: "app", framework: "none" })',
      )
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('Wave 28 L3: answers all 6 scaffold-trust questions from real generated projects, surfaces custom helpers, handles missing capabilities and constrained budgets, and reports exact add_package file changes', async () => {
    const { addPackages, createApiProject, createAppProject } = await import('../scaffold.js')
    const regFile = join(import.meta.dirname, '..', '..', '..', 'registry.json')
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-wave28-l3-'))

    try {
      // 1. Real generated full-stack React + auth + query + E2E project:
      //    fits within SCAFFOLD_COMPACT_TARGET_CHARS (6,200) while preserving behavioral
      //    `alreadyWired` summaries (NOT stripped to bare filenames!) and answering all 6 questions.
      const fsDir = join(dir, 'full-stack-trust')
      await createApiProject(join(fsDir, 'api'), 'ops-api')
      await addPackages(join(fsDir, 'api'), [
        '@molecule/api-database-sqlite',
        '@molecule/api-resource-user',
      ])
      await createAppProject(join(fsDir, 'app'), 'ops-app', 'react', false, '', {}, [
        '@molecule/app-auth',
        '@molecule/app-http',
        '@molecule/app-ui-react',
        '@molecule/app-query',
        '@molecule/app-query-react',
        '@molecule/app-routing-react-router',
      ])
      mkdirSync(join(fsDir, 'app', 'e2e'), { recursive: true })
      writeFileSync(join(fsDir, 'app', 'playwright.config.ts'), 'export default {}\n')
      writeFileSync(join(fsDir, 'app', 'e2e', 'global-setup.ts'), 'export default async () => {}\n')
      writeFileSync(join(fsDir, 'app', 'e2e', 'smoke.spec.ts'), 'export {}\n')

      const fsPayload = JSON.stringify({
        ok: true,
        project: 'ops-portal',
        path: fsDir,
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
          '@playwright/test',
        ],
      })
      const fsRaw = compactScaffoldResult(fsPayload, regFile)
      expect(fsRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(fsRaw).not.toContain('\u2014')
      const fsParsed = JSON.parse(fsRaw) as {
        alreadyWired?: Record<string, string>
        contracts?: {
          ui?: string
          header?: string
          auth?: string
          runtime?: string
          query?: string
          tests?: string
        }
        editPoints?: { verify?: string }
      }

      // Q1: `alreadyWired` preserves compact behavioral summaries (object map, NOT bare filename array).
      expect(Array.isArray(fsParsed.alreadyWired)).toBe(false)
      expect(fsParsed.alreadyWired?.['app/src/components/UserMenu.tsx']).toContain(
        'returns null on /login,/signup',
      )
      expect(fsParsed.alreadyWired?.['app/src/__tests__/navigation.test.tsx']).toContain(
        'omits /login+/signup in header on /login',
      )
      // Q2: Header/theme switch rule + inherited test behavior.
      expect(fsParsed.contracts?.header).toContain('themeToggle={null}')
      expect(fsParsed.contracts?.header).toContain('dark')
      // Q3: Callable signatures & response types of starter helpers + query API.
      expect(fsParsed.contracts?.tests).toContain(
        'TestResponse<T>{status,ok,body,headers,text,setCookies}',
      )
      expect(fsParsed.contracts?.tests).toContain('signupUser({email,password,username?,name?}')
      expect(fsParsed.contracts?.tests).toContain('createClient() per actor ({headers?,cookies?})')
      expect(fsParsed.contracts?.tests).toContain('assertLogoutRevokes(tokenOrOpts?)')
      expect(fsParsed.contracts?.tests).toContain('{container,rerender,unmount}')
      expect(fsParsed.contracts?.query).toContain("status:'idle'|'loading'|'success'|'error'")
      // Q4: Auth states, logout destination, and auth-page affordance.
      expect(fsParsed.contracts?.auth).toContain(
        'states:loading|authenticated|unauthenticated|unavailable',
      )
      expect(fsParsed.contracts?.auth).toContain('private->/login,public stays guest')
      expect(fsParsed.contracts?.auth).toContain('UserMenu returns null on /login,/signup')
      // Q5: Local runtime URLs vs sandbox :5173 and VITE_API_URL contract.
      expect(fsParsed.contracts?.runtime).toContain('http://localhost:3000')
      expect(fsParsed.contracts?.runtime).toContain('http://localhost:4000')
      expect(fsParsed.contracts?.runtime).toContain('VITE_API_URL')
      expect(fsParsed.contracts?.runtime).toContain('never sandbox :5173')
      // Q6: Single supported verification command.
      expect(fsParsed.editPoints?.verify).toContain('check_project')

      // 2. Custom helpers in `testServer.ts` and `renderApp.tsx` are discovered mechanically.
      const customDir = join(dir, 'custom-helpers')
      mkdirSync(join(customDir, 'api', 'src', 'test-utils'), { recursive: true })
      mkdirSync(join(customDir, 'app', 'src', 'test-utils'), { recursive: true })
      writeFileSync(
        join(customDir, 'api', 'src', 'server.ts'),
        'export async function create() { return null }\n',
      )
      writeFileSync(
        join(customDir, 'api', 'src', 'test-utils', 'testServer.ts'),
        [
          'export interface TestApiHandle {',
          '  createClient(opts?: { headers?: Record<string, string> }): unknown',
          '  seedInventoryItem(sku: string, qty?: number): Promise<unknown>',
          '  cleanup(): Promise<void>',
          '}',
          'export async function startTestApi(): Promise<TestApiHandle> {',
          '  return { createClient: () => ({}), seedInventoryItem: async () => ({}), cleanup: async () => {} }',
          '}',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(customDir, 'app', 'src', 'test-utils', 'renderApp.tsx'),
        [
          'export async function renderRoute(path: string) { return { container: null, rerender: async () => {}, unmount: async () => {} } }',
          'export async function renderInventoryScreen(sku: string) { return renderRoute(`/items/${sku}`) }',
        ].join('\n') + '\n',
      )
      const customRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'warehouse',
          path: customDir,
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/api-database-sqlite', '@molecule/app-ui-react'],
        }),
        regFile,
      )
      expect(customRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      const customParsed = JSON.parse(customRaw) as {
        alreadyWired?: Record<string, string>
        contracts?: { auth?: string; query?: string; tests?: string }
      }
      expect(customParsed.contracts?.tests).toContain('seedInventoryItem(sku,qty?)')
      expect(customParsed.contracts?.tests).toContain('renderInventoryScreen(sku)')
      expect(customParsed.alreadyWired?.['api/src/test-utils/testServer.ts']).toContain(
        'seedInventoryItem(sku,qty?)',
      )
      // Missing capabilities: no auth, no query package -> never fabricated!
      expect(customParsed.contracts?.auth).toBeUndefined()
      expect(customParsed.contracts?.query).toBeUndefined()
      expect(customParsed.contracts?.tests).not.toContain('signupUser')
      expect(customParsed.contracts?.tests).not.toContain('assertLogoutRevokes')

      // 3. Constrained budgets (`4_200`, `2_800`, `1_500`) strictly hold with valid JSON and preserved `contracts.ui`.
      for (const cap of [4_200, 2_800, 1_500]) {
        const bounded = compactScaffoldResult(fsPayload, regFile, cap)
        expect(bounded.length).toBeLessThanOrEqual(cap)
        expect(bounded).not.toContain('\u2014')
        const parsed = JSON.parse(bounded) as {
          ok?: boolean
          contracts?: { ui?: string }
          alreadyWired?: unknown
          trust?: string
        }
        expect(parsed.ok).toBe(true)
        expect(parsed.contracts?.ui).toContain('@molecule/app-ui-react')
        if (!parsed.alreadyWired && parsed.trust) {
          expect(parsed.trust).not.toContain('alreadyWired')
        }
      }

      // 4. `add_package` file-change snapshot reports exact created/modified files and "(no app/src files modified)".
      const addDir = join(dir, 'add-package-diff')
      mkdirSync(join(addDir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(addDir, 'app', 'src', 'pages'), { recursive: true })
      writeFileSync(join(addDir, 'api', 'package.json'), '{"dependencies":{}}\n')
      writeFileSync(join(addDir, 'api', 'src', 'handlers', 'index.ts'), 'export {}\n')
      writeFileSync(join(addDir, 'app', 'src', 'pages', 'Home.tsx'), 'export function Home() {}\n')

      const beforeApiAdd = snapshotProjectFiles(addDir)
      writeFileSync(
        join(addDir, 'api', 'package.json'),
        '{"dependencies":{"@molecule/api-resource-comment":"1.0.0"}}\n',
      )
      writeFileSync(join(addDir, 'api', 'src', 'handlers', 'comments.ts'), 'export default {}\n')
      const afterApiAdd = snapshotProjectFiles(addDir)
      const apiOnlyChangeLine = formatAddPackageFileChanges(beforeApiAdd, afterApiAdd, addDir)
      expect(apiOnlyChangeLine).toBe(
        'Files changed: created [api/src/handlers/comments.ts]; modified [api/package.json] (no app/src files modified).',
      )

      const beforeAppAdd = snapshotProjectFiles(addDir)
      mkdirSync(join(addDir, 'app', 'src', 'resources'), { recursive: true })
      writeFileSync(
        join(addDir, 'app', 'src', 'resources', 'comments.ts'),
        'export const listComments = () => []\n',
      )
      const afterAppAdd = snapshotProjectFiles(addDir)
      const appChangeLine = formatAddPackageFileChanges(beforeAppAdd, afterAppAdd, addDir)
      expect(appChangeLine).toBe('Files changed: created [app/src/resources/comments.ts].')
      expect(appChangeLine).not.toContain('no app/src files modified')

      const noChangeLine = formatAddPackageFileChanges(afterAppAdd, afterAppAdd, addDir)
      expect(noChangeLine).toBe('Files changed: none (no app/src files modified).')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('Wave 29 L2: preserves alreadyWired behavioral summaries, ClassMap patterns, /health/ready startup polling, and browser verification discoverability on realistic multi-resource full-stack scaffolds', async () => {
    const { addPackages, createApiProject, createAppProject, createStaticNodeProject } =
      await import('../scaffold.js')
    const regFile = join(import.meta.dirname, '..', '..', '..', 'registry.json')
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-wave29-l2-'))

    try {
      // 1. Realistic multi-resource full-stack scaffold (articles + auth + comments, 21 mountedRoutes,
      //    14 typed appResources, 86 packages) WITHOUT and WITH E2E enabled.
      const fsDir = join(dir, 'fieldnotes-multi')
      await createApiProject(join(fsDir, 'api'), 'fieldnotes-api')
      await addPackages(join(fsDir, 'api'), [
        '@molecule/api-database-sqlite',
        '@molecule/api-search-sqlite',
        '@molecule/api-resource-user',
        '@molecule/api-resource-article',
        '@molecule/api-resource-comment',
      ])
      await createAppProject(join(fsDir, 'app'), 'fieldnotes-app', 'react', false, '', {}, [
        '@molecule/app-auth',
        '@molecule/app-http',
        '@molecule/app-ui-react',
        '@molecule/app-query',
        '@molecule/app-query-react',
        '@molecule/app-routing-react-router',
        '@molecule/app-tag-input-react',
      ])
      writeFileSync(
        join(fsDir, 'api', 'src', 'App', 'router.ts'),
        [
          "import { Router } from 'express'",
          "import handlers from '../handlers/index.js'",
          'export const router = Router()',
          'router.use(handlers)',
        ].join('\n') + '\n',
      )
      mkdirSync(join(fsDir, 'api', 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(fsDir, 'api', 'src', 'handlers', 'articles.ts'),
        "import { createArticleRouter } from '@molecule/api-resource-article'\nexport default createArticleRouter({ enableFeed: false })\n",
      )
      writeFileSync(
        join(fsDir, 'api', 'src', 'handlers', 'comments.ts'),
        "import { createCommentRouter } from '@molecule/api-resource-comment'\nexport default createCommentRouter({ allowGuestComments: false })\n",
      )
      writeFileSync(
        join(fsDir, 'api', 'src', 'handlers', 'auth.ts'),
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
        join(fsDir, 'api', 'src', 'handlers', 'index.ts'),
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
      mkdirSync(join(fsDir, 'app', 'src', 'types'), { recursive: true })
      writeFileSync(
        join(fsDir, 'app', 'src', 'types', 'api.d.ts'),
        "export type * from '../../../api/src/types/contracts.js'\n",
      )
      mkdirSync(join(fsDir, 'app', 'src', 'bonds'), { recursive: true })
      writeFileSync(
        join(fsDir, 'app', 'src', 'bonds', 'http-default.ts'),
        [
          "import { createFetchClient, setAuthGate, setAuthTokenSource, setClient } from '@molecule/app-http'",
          "import { getQueryClient } from '@molecule/app-query'",
          'setAuthTokenSource(() => null)',
          'httpClient.onAuthError(() => { void authClient.validateSession?.() })',
          'authClient.addEventListener((e) => { if (e.type === "logout") getQueryClient().clear() })',
          'setAuthGate(() => authClient.whenRestored?.() ?? Promise.resolve())',
        ].join('\n') + '\n',
      )
      mkdirSync(join(fsDir, 'app', 'src', 'resources'), { recursive: true })
      writeFileSync(
        join(fsDir, 'app', 'src', 'resources', 'articles.ts'),
        [
          'export function useArticles(params?: QueryParams): Query<Article[]> { return null as never }',
          'export function useArticlesPage(params?: QueryParams): Query<PaginatedResponse<Article>> { return null as never }',
          'export function useArticle(id: string | number | null | undefined): Query<Article | null> { return null as never }',
          'export function useArticleTags(params?: QueryParams): Query<TagCount[]> { return null as never }',
          'export async function createArticle(input: CreateArticleInput): Promise<Article> { return null as never }',
          'export async function updateArticle(id: string | number, input: UpdateArticleInput): Promise<Article> { return null as never }',
          'export async function deleteArticle(id: string | number): Promise<void> {}',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(fsDir, 'app', 'src', 'resources', 'comments.ts'),
        [
          'export function useComments(resourceType: string | null | undefined, resourceId: string | null | undefined, params?: QueryParams): Query<Comment[]> { return null as never }',
          'export function useCommentsPage(resourceType: string | null | undefined, resourceId: string | null | undefined, params?: QueryParams): Query<PaginatedResponse<Comment>> { return null as never }',
          'export function useComment(resourceType: string | null | undefined, resourceId: string | null | undefined, id: string | number | null | undefined): Query<Comment | null> { return null as never }',
          'export function useCommentCount(resourceType: string | null | undefined, resourceId: string | null | undefined, params?: QueryParams): Query<{ count: number }> { return null as never }',
          'export async function createComment(resourceType: string, resourceId: string, input: CreateCommentInput): Promise<Comment> { return null as never }',
          'export async function updateComment(resourceType: string, resourceId: string, id: string | number, input: UpdateCommentInput): Promise<Comment> { return null as never }',
          'export async function deleteComment(resourceType: string, resourceId: string, id: string | number): Promise<void> {}',
        ].join('\n') + '\n',
      )

      const basePayload = {
        ok: true,
        project: 'fieldnotes',
        path: fsDir,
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
          ...Array.from({ length: 74 }, (_, i) => `@molecule/pkg-${i}`),
        ],
      }

      // 1a. Without E2E: stays <= 6,200 chars, preserves alreadyWired behavioral summaries (NOT bare filenames!),
      //     ClassMap key patterns, /health/ready 503 polling, DTO ownership, auth, tests, and local browser check hint.
      const noE2ERaw = compactScaffoldResult(JSON.stringify(basePayload), regFile)
      expect(noE2ERaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(noE2ERaw).not.toContain('\u2014')
      const noE2E = JSON.parse(noE2ERaw) as {
        alreadyWired?: Record<string, string> | string[]
        mountedRoutes?: Record<string, string[]>
        appResources?: Record<string, string[]>
        contracts?: {
          ui?: string
          api?: string
          auth?: string
          runtime?: string
          tests?: string
        }
        trust?: string
        editPoints?: { verify?: string }
      }
      expect(Object.keys(noE2E.mountedRoutes ?? {})).toEqual([
        'articles.ts',
        'auth.ts',
        'comments.ts',
      ])
      expect(Object.keys(noE2E.appResources ?? {})).toEqual(['articles.ts', 'comments.ts'])
      expect(Array.isArray(noE2E.alreadyWired)).toBe(false)
      const wiredNoE2E = noE2E.alreadyWired as Record<string, string>
      expect(wiredNoE2E['api/src/server.ts']).toContain('/health/ready')
      expect(wiredNoE2E['api/src/server.ts']).toContain('503')
      expect(wiredNoE2E['api/src/test-utils/testServer.ts']).toContain('startTestApi()')
      expect(wiredNoE2E['api/src/test-utils/testServer.ts']).toContain('signupUser')
      expect(wiredNoE2E['api/src/test-utils/testServer.ts']).toContain('assertLogoutRevokes')
      expect(wiredNoE2E['app/src/components/UserMenu.tsx']).toContain('/login,/signup')
      expect(wiredNoE2E['app/src/test-utils/renderApp.tsx']).toContain('renderRoute')
      expect(noE2E.contracts?.ui).toContain("borderWidth(1,'top')")
      expect(noE2E.contracts?.ui).toContain("flex({direction:'col',wrap:'wrap'})")
      expect(noE2E.contracts?.ui).toContain("when({from:'md'}).flexDirection('row')")
      expect(noE2E.contracts?.ui).toContain('wordBreak(')
      expect(noE2E.contracts?.api).toContain(
        'DTO:api/src/types/contracts.ts->app/src/types/api.d.ts',
      )
      expect(noE2E.contracts?.runtime).toContain('/health/ready')
      expect(noE2E.contracts?.runtime).toContain('503')
      expect(noE2E.contracts?.tests).toContain('startTestApi')
      expect(noE2E.contracts?.tests).toContain('renderRoute')
      // P0.5: non-E2E scaffold responses drop Playwright setup noise while withE2E keeps it.
      expect(noE2E.editPoints?.verify).not.toContain('e2e:true')
      expect(noE2E.editPoints?.verify).not.toContain('preflight-browser,e2e')
      expect(noE2E.editPoints?.verify).not.toContain('/tmp')
      expect(noE2E.trust).toContain('alreadyWired')

      // 1b. With E2E enabled: ALSO stays <= 6,200 chars and STILL retains alreadyWired behavioral summaries!
      mkdirSync(join(fsDir, 'app', 'e2e'), { recursive: true })
      writeFileSync(join(fsDir, 'app', 'playwright.config.ts'), 'export default {}\n')
      writeFileSync(join(fsDir, 'app', 'e2e', 'global-setup.ts'), 'export default async () => {}\n')
      writeFileSync(join(fsDir, 'app', 'e2e', 'smoke.spec.ts'), 'export {}\n')
      const withE2ERaw = compactScaffoldResult(
        JSON.stringify({
          ...basePayload,
          packages: [...basePayload.packages, '@playwright/test'],
        }),
        regFile,
      )
      expect(withE2ERaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(withE2ERaw).not.toContain('\u2014')
      const withE2E = JSON.parse(withE2ERaw) as {
        alreadyWired?: Record<string, string> | string[]
        contracts?: { ui?: string; runtime?: string; tests?: string }
        editPoints?: { verify?: string }
      }
      expect(Array.isArray(withE2E.alreadyWired)).toBe(false)
      const wiredWithE2E = withE2E.alreadyWired as Record<string, string>
      expect(wiredWithE2E['api/src/server.ts']).toContain('/health/ready')
      expect(wiredWithE2E['api/src/test-utils/testServer.ts']).toContain('startTestApi()')
      expect(wiredWithE2E['app/e2e/smoke.spec.ts']).toContain('expectHttpResponse')
      expect(withE2E.contracts?.tests).toContain('expectHttpResponse')
      expect(withE2E.editPoints?.verify).toContain('preflight-browser,e2e')

      // 2. Non-blog multi-resource counterexample (inventory + orders + auth) proves generality.
      const invDir = join(dir, 'warehouse-multi')
      await createApiProject(join(invDir, 'api'), 'warehouse-api')
      await addPackages(join(invDir, 'api'), [
        '@molecule/api-database-sqlite',
        '@molecule/api-resource-user',
      ])
      await createAppProject(join(invDir, 'app'), 'warehouse-app', 'react', false, '', {}, [
        '@molecule/app-auth',
        '@molecule/app-http',
        '@molecule/app-ui-react',
        '@molecule/app-query-react',
        '@molecule/app-routing-react-router',
      ])
      writeFileSync(
        join(invDir, 'api', 'src', 'App', 'router.ts'),
        "import { Router } from 'express'\nimport handlers from '../handlers/index.js'\nexport const router = Router()\nrouter.use(handlers)\n",
      )
      mkdirSync(join(invDir, 'api', 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(invDir, 'api', 'src', 'handlers', 'inventory.ts'),
        "import { Router } from 'express'\nconst r = Router()\nr.get('/items', h)\nr.post('/items', h)\nr.patch('/items/:id', h)\nr.delete('/items/:id', h)\nexport default r\n",
      )
      writeFileSync(
        join(invDir, 'api', 'src', 'handlers', 'orders.ts'),
        "import { Router } from 'express'\nconst r = Router()\nr.get('/orders', h)\nr.post('/orders', h)\nr.patch('/orders/:id', h)\nexport default r\n",
      )
      writeFileSync(
        join(invDir, 'api', 'src', 'handlers', 'index.ts'),
        "import { Router } from 'express'\nimport inv from './inventory.js'\nimport ord from './orders.js'\nconst r = Router()\nr.use(inv)\nr.use(ord)\nexport default r\n",
      )
      mkdirSync(join(invDir, 'app', 'src', 'resources'), { recursive: true })
      writeFileSync(
        join(invDir, 'app', 'src', 'resources', 'items.ts'),
        'export function useItems(params?: QueryParams): Query<Item[]> { return null as never }\nexport async function createItem(input: CreateItemInput): Promise<Item> { return null as never }\n',
      )
      writeFileSync(
        join(invDir, 'app', 'src', 'resources', 'orders.ts'),
        'export function useOrders(params?: QueryParams): Query<Order[]> { return null as never }\nexport async function createOrder(input: CreateOrderInput): Promise<Order> { return null as never }\n',
      )
      const invRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'warehouse',
          path: invDir,
          type: 'full-stack',
          framework: 'react',
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-resource-user',
            '@molecule/app-auth',
            '@molecule/app-http',
            '@molecule/app-ui-react',
            '@molecule/app-query-react',
            '@molecule/app-routing-react-router',
          ],
        }),
        regFile,
      )
      expect(invRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(invRaw).not.toContain('\u2014')
      const invParsed = JSON.parse(invRaw) as {
        alreadyWired?: Record<string, string> | string[]
        contracts?: { ui?: string; runtime?: string }
      }
      expect(Array.isArray(invParsed.alreadyWired)).toBe(false)
      expect((invParsed.alreadyWired as Record<string, string>)['api/src/server.ts']).toContain(
        '/health/ready',
      )
      expect(invParsed.contracts?.ui).toContain("borderWidth(1,'top')")
      expect(invParsed.contracts?.runtime).toContain('/health/ready')

      // 3. API-only project: reports /health/ready startup polling and emits ZERO Playwright/browser noise.
      const apiOnlyDir = join(dir, 'orders-api-only')
      await createApiProject(apiOnlyDir, 'orders-api')
      const apiOnlyRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'orders-api',
          path: apiOnlyDir,
          type: 'api',
          packages: ['@molecule/api-database-sqlite'],
        }),
        regFile,
      )
      expect(apiOnlyRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(apiOnlyRaw).not.toContain('\u2014')
      const apiOnly = JSON.parse(apiOnlyRaw) as {
        alreadyWired?: Record<string, string>
        contracts?: { runtime?: string }
        editPoints?: { verify?: string }
      }
      expect(apiOnly.alreadyWired?.['src/server.ts']).toContain('/health/ready')
      expect(apiOnly.contracts?.runtime).toContain('/health/ready')
      expect(apiOnly.editPoints?.verify).not.toContain('preflight-browser')
      expect(apiOnly.editPoints?.verify).not.toContain('e2e:true')

      // 4. Static-node project stays <= 2,500 chars and surfaces project-local browser check option.
      const staticDir = join(dir, 'docs-static')
      await createStaticNodeProject(staticDir, 'docs-static')
      const staticRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'docs-static',
          path: staticDir,
          type: 'static',
          framework: 'none',
          packages: ['@molecule/api-content-markdown', '@molecule/app-markdown-marked'],
        }),
        regFile,
      )
      expect(staticRaw.length).toBeLessThanOrEqual(SCAFFOLD_STATIC_NODE_TARGET_CHARS)
      expect(staticRaw).not.toContain('\u2014')

      // 5. Extreme constrained cap keeps syncTrustFieldReferences 100% consistent.
      const tightRaw = compactScaffoldResult(JSON.stringify(basePayload), regFile, 1_500)
      expect(tightRaw.length).toBeLessThanOrEqual(1_500)
      const tight = JSON.parse(tightRaw) as {
        alreadyWired?: unknown
        editMap?: unknown
        trust?: string
        contracts?: { ui?: string }
      }
      expect(tight.contracts?.ui).toContain('@molecule/app-ui-react')
      if (!tight.alreadyWired && tight.trust) {
        expect(tight.trust).not.toContain('alreadyWired')
      }
      if (!tight.editMap && tight.trust) {
        expect(tight.trust).not.toContain('editMap')
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('preserves the untruncated snap-together trust rule through compaction, browserReadiness attachment, and turn-0 host instructions', async () => {
    const { attachBrowserReadinessWithinBudget } = await import('../../../mcp/src/server.js')
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-trust-preserve-'))
    try {
      const apiHandlersDir = join(dir, 'api', 'src', 'handlers')
      const appResDir = join(dir, 'app', 'src', 'resources')
      const appCompDir = join(dir, 'app', 'src', 'components')
      const appPagesDir = join(dir, 'app', 'src', 'pages')
      const appE2eDir = join(dir, 'app', 'e2e')
      for (const d of [apiHandlersDir, appResDir, appCompDir, appPagesDir, appE2eDir]) {
        mkdirSync(d, { recursive: true })
      }
      writeFileSync(join(dir, 'api', 'src', 'server.ts'), 'export function create() {}\n')
      writeFileSync(join(apiHandlersDir, 'index.ts'), 'export const handlers = []\n')
      writeFileSync(
        join(apiHandlersDir, 'articles.ts'),
        [
          "router.post('/api/articles', create)",
          "router.get('/api/articles', list)",
          "router.get('/api/articles/:slug', read)",
          "router.put('/api/articles/:slug', update)",
          "router.delete('/api/articles/:slug', del)",
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(apiHandlersDir, 'comments.ts'),
        [
          "router.post('/api/:resourceType/:resourceId/comments', create)",
          "router.get('/api/:resourceType/:resourceId/comments', list)",
          "router.delete('/api/comments/:commentId', del)",
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(appResDir, 'articles.ts'),
        [
          'export function useArticles(params?: Record<string, unknown>) { return params }',
          'export function useArticlesPage(params?: Record<string, unknown>) { return params }',
          'export function useArticle(id: string | null) { return id }',
          'export async function createArticle(input: Record<string, unknown>) { return input }',
          'export async function updateArticle(id: string, input: Record<string, unknown>) { return { id, input } }',
          'export async function deleteArticle(id: string) { return id }',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(appResDir, 'comments.ts'),
        [
          'export function useComments(type: string, id: string) { return { type, id } }',
          'export async function createComment(type: string, id: string, input: Record<string, unknown>) { return { type, id, input } }',
          'export async function deleteComment(id: string) { return id }',
        ].join('\n') + '\n',
      )
      writeFileSync(join(appPagesDir, 'Login.tsx'), 'export function Login() { return null }\n')
      writeFileSync(join(appPagesDir, 'Signup.tsx'), 'export function Signup() { return null }\n')
      writeFileSync(join(appPagesDir, 'Home.tsx'), 'export function Home() { return null }\n')
      writeFileSync(join(appCompDir, 'Header.tsx'), 'export function Header() { return null }\n')
      writeFileSync(
        join(appCompDir, 'UserMenu.tsx'),
        'export function UserMenu() { return null }\n',
      )
      writeFileSync(
        join(appCompDir, 'AuthGuard.tsx'),
        'export function AuthGuard() { return null }\n',
      )
      writeFileSync(join(appE2eDir, 'smoke.spec.ts'), 'export {}\n')

      const compacted = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'margins',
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
            '@molecule/app-ui-react',
            '@molecule/app-header-react',
            '@molecule/app-theme-css-variables',
          ],
        }),
      )
      const withReadiness = attachBrowserReadinessWithinBudget(
        JSON.parse(compacted) as Record<string, unknown>,
        {
          status: 'missing-libs',
          browser: 'chromium',
          missingLibs: ['libnspr4.so', 'libnss3.so', 'libgbm.so.1'],
          requiresPrivilegedInstall: true,
          fixCommand:
            "bash -o pipefail -c 'sudo npx playwright install-deps chromium 2>&1 | tail -n 20'",
          summary:
            'Playwright chromium missing Linux libs (libnspr4.so, libnss3.so, libgbm.so.1). Install OS libs with administrator privileges.',
        },
        dir,
        SCAFFOLD_COMPACT_TARGET_CHARS,
        true,
      )
      expect(withReadiness).not.toBeNull()
      expect(withReadiness!.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      const parsed = JSON.parse(withReadiness!) as {
        trust?: string
        alreadyWired?: Record<string, string>
        editMap?: Record<string, string[]>
        browserReadiness?: { requiresPrivilegedInstall?: boolean; nextAction?: string }
      }
      expect(parsed.trust).toBeDefined()
      expect(parsed.trust!).not.toMatch(/\.\.\.$/)
      expect(parsed.trust!).toMatch(/only open (?:edited files|files you are about to edit)/)
      expect(parsed.trust!).toMatch(
        /Trust (?:alreadyWired\+editMap|alreadyWired|editMap|already-wired scaffold files)/,
      )
      expect(parsed.alreadyWired).toBeDefined()
      expect(parsed.editMap).toBeDefined()
      expect(parsed.browserReadiness?.requiresPrivilegedInstall).toBe(true)
      expect(parsed.browserReadiness?.nextAction).toBeUndefined()

      // Even under tight pressure where readiness pushes past the cap, `trust` must NEVER be sliced with `...`.
      const tightBudget = Math.max(4_500, compacted.length + 40)
      const tightWithReadiness = attachBrowserReadinessWithinBudget(
        JSON.parse(compacted) as Record<string, unknown>,
        {
          status: 'missing-libs',
          browser: 'chromium',
          missingLibs: ['libnspr4.so', 'libnss3.so', 'libgbm.so.1'],
          requiresPrivilegedInstall: true,
          fixCommand:
            "bash -o pipefail -c 'sudo npx playwright install-deps chromium 2>&1 | tail -n 20'",
          summary:
            'Playwright chromium missing Linux libs (libnspr4.so, libnss3.so, libgbm.so.1). Install OS libs with administrator privileges.',
        },
        dir,
        tightBudget,
        true,
      )
      expect(tightWithReadiness).not.toBeNull()
      expect(tightWithReadiness!.length).toBeLessThanOrEqual(tightBudget)
      const tightParsed = JSON.parse(tightWithReadiness!) as {
        trust?: string
        browserReadiness?: { requiresPrivilegedInstall?: boolean; nextAction?: string }
      }
      expect(tightParsed.trust).toBeDefined()
      expect(tightParsed.trust!).not.toMatch(/\.\.\.$/)
      expect(tightParsed.trust!).toMatch(/only open (?:edited files|files you are about to edit)/)
      expect(tightParsed.browserReadiness?.requiresPrivilegedInstall).toBe(true)
      expect(tightParsed.browserReadiness?.nextAction).toBeUndefined()

      // Turn-0 host instructions must surface the snap-together trust rule directly.
      const agentInitTpl = readFileSync(
        join(import.meta.dirname, '../../../templates/shared/agent-init-section.md.tpl'),
        'utf8',
      )
      expect(agentInitTpl).toContain('Trust the scaffold')
      expect(agentInitTpl).toContain('alreadyWired')
      expect(agentInitTpl).not.toContain('\u2014')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('Wave 29e P0 #3: never corrupts APP_NAME to APP_NAME.ts and preserves B37 contract facts across missing-browser variants within budget', async () => {
    const { attachBrowserReadinessWithinBudget } = await import('../../../mcp/src/server.js')
    const dir = mkdtempSync(join(tmpdir(), 'mlcl-wave29e-b37-compact-'))
    try {
      const apiHandlersDir = join(dir, 'api', 'src', 'handlers')
      const apiTypesDir = join(dir, 'api', 'src', 'types')
      const apiTestUtilsDir = join(dir, 'api', 'src', 'test-utils')
      const appSrcDir = join(dir, 'app', 'src')
      const appResDir = join(appSrcDir, 'resources')
      const appPagesDir = join(appSrcDir, 'pages')
      const appCompDir = join(appSrcDir, 'components')
      const appLocalesDir = join(appSrcDir, 'locales', 'en')
      const appTestUtilsDir = join(appSrcDir, 'test-utils')
      const appE2eDir = join(dir, 'app', 'e2e')
      for (const d of [
        apiHandlersDir,
        apiTypesDir,
        apiTestUtilsDir,
        appResDir,
        appPagesDir,
        appCompDir,
        appLocalesDir,
        appTestUtilsDir,
        appE2eDir,
      ]) {
        mkdirSync(d, { recursive: true })
      }

      // Write realistic B37 full-stack files on disk so every compactor path runs for real.
      writeFileSync(
        join(apiHandlersDir, 'index.ts'),
        "import { Router } from 'express'\nconst router = Router()\nexport default router\n",
      )
      writeFileSync(
        join(apiHandlersDir, 'articles.ts'),
        [
          "router.get('/api/articles', list)",
          "router.post('/api/articles', create)",
          "router.get('/api/articles/:slug', read)",
          "router.put('/api/articles/:slug', update)",
          "router.delete('/api/articles/:slug', del)",
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(apiHandlersDir, 'comments.ts'),
        [
          "router.post('/api/:resourceType/:resourceId/comments', create)",
          "router.get('/api/:resourceType/:resourceId/comments', list)",
          "router.delete('/api/comments/:commentId', del)",
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(apiTypesDir, 'contracts.ts'),
        [
          'export interface Article { id: string; slug: string; title: string; body: string }',
          'export interface Comment { id: string; body: string }',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(apiTestUtilsDir, 'testServer.ts'),
        [
          'export async function startTestApi() { return { signupUser: async () => ({}), createClient: () => ({}), cleanup: async () => {} } }',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(appSrcDir, 'branding.ts'),
        "export const APP_NAME = 'Fieldnotes'\nexport const APP_SHORT_NAME = 'FN'\n",
      )
      writeFileSync(join(appSrcDir, 'theme.css'), ':root { --mol-primary: #2563eb; }\n')
      writeFileSync(
        join(appSrcDir, 'index.css'),
        '@import "tailwindcss";\n@utility prose-card { padding: 1rem; }\n',
      )
      writeFileSync(join(appLocalesDir, 'ui.ts'), 'export default { title: "Fieldnotes" }\n')
      writeFileSync(
        join(appSrcDir, 'App.tsx'),
        'export const routes = [{ path: "/", element: null }]\nexport default function App() { return null }\n',
      )
      writeFileSync(join(appCompDir, 'Header.tsx'), 'export function Header() { return null }\n')
      writeFileSync(
        join(appCompDir, 'UserMenu.tsx'),
        'export function UserMenu() { return null }\n',
      )
      writeFileSync(
        join(appCompDir, 'AuthGuard.tsx'),
        'export function AuthGuard() { return null }\n',
      )
      writeFileSync(join(appPagesDir, 'Home.tsx'), 'export function Home() { return null }\n')
      writeFileSync(join(appPagesDir, 'Login.tsx'), 'export function Login() { return null }\n')
      writeFileSync(join(appPagesDir, 'Signup.tsx'), 'export function Signup() { return null }\n')
      writeFileSync(
        join(appResDir, 'articles.ts'),
        [
          'export function useArticles(params?: Record<string, unknown>) { return params }',
          'export function useArticle(slug: string | null) { return slug }',
          'export async function createArticle(input: Record<string, unknown>) { return input }',
          'export async function updateArticle(slug: string, input: Record<string, unknown>) { return { slug, input } }',
          'export async function deleteArticle(slug: string) { return slug }',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(appResDir, 'comments.ts'),
        [
          'export function useComments(type: string, id: string) { return { type, id } }',
          'export async function createComment(type: string, id: string, input: Record<string, unknown>) { return { type, id, input } }',
          'export async function deleteComment(id: string) { return id }',
        ].join('\n') + '\n',
      )
      writeFileSync(
        join(appTestUtilsDir, 'renderApp.tsx'),
        'export function renderRoute(path: string) { return path }\nexport function renderApp(el: unknown) { return el }\n',
      )
      writeFileSync(join(dir, 'app', 'playwright.config.ts'), 'export default {}\n')
      writeFileSync(join(appE2eDir, 'global-setup.ts'), 'export default async () => {}\n')
      writeFileSync(join(appE2eDir, 'smoke.spec.ts'), 'export {}\n')

      const b37Packages = [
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
      ]
      const payload = JSON.stringify({
        ok: true,
        project: 'fieldnotes',
        path: dir,
        type: 'full-stack',
        framework: 'react',
        e2e: true,
        packages: [...b37Packages, ...Array.from({ length: 24 }, (_, i) => `@molecule/extra-${i}`)],
      })

      // Compact with the exact reservation server.ts uses for e2e full-stack scaffolds (6,320)
      // and verify every prioritized contract fact survives intact.
      const compacted = compactScaffoldResult(payload, undefined, 6_320)
      expect(compacted.length).toBeLessThanOrEqual(6_320)
      expect(compacted).not.toContain('APP_NAME.ts')
      expect(compacted).not.toContain('\u2014')

      const baseParsed = JSON.parse(compacted) as {
        trust?: string
        editBoundaries?: string[]
        contracts?: {
          shell?: string
          ui?: string
          api?: string
          tests?: string
        }
        editPoints?: { api?: string; verify?: string }
      }
      expect(baseParsed.contracts?.shell).toContain('branding.ts:APP_NAME')
      expect(baseParsed.contracts?.shell).not.toContain('APP_NAME.ts')
      expect(baseParsed.contracts?.ui).toContain('@utility in index.css')
      expect(baseParsed.contracts?.ui).toContain('AppStyles')
      expect(baseParsed.contracts?.ui).toContain('cm.appStyle(')
      expect(compacted).toContain('provisionUser')
      expect(compacted).toContain('no users INSERT')
      expect(compacted).toContain('expectHttpResponse')
      expect(compacted).toMatch(/only for intentional error actions|intentional errors only/)
      expect(compacted).toContain('no guest 401s')
      expect(compacted).toContain('startTestApi')
      expect(compacted).toContain('renderRoute')
      expect(baseParsed.editBoundaries?.length ?? 0).toBeGreaterThan(0)
      expect(baseParsed.trust).toBeDefined()
      expect(baseParsed.trust!).not.toMatch(/\.\.\.$/)

      // Verify under tight compaction where `c.shell` strips `i18n:...ui.ts` that `APP_NAME`
      // is STILL never corrupted to `APP_NAME.ts`.
      for (const tightCap of [4_800, 3_600, 2_800]) {
        const tight = compactScaffoldResult(payload, undefined, tightCap)
        expect(tight.length).toBeLessThanOrEqual(tightCap)
        expect(tight).not.toContain('APP_NAME.ts')
        expect(tight).not.toContain('\u2014')
      }

      // Attach every browser-readiness variant within the 6,800-char full-stack ceiling.
      const readinessVariants = [
        {
          label: 'missing-binary',
          readiness: {
            status: 'missing-binary' as const,
            browser: 'chromium',
            playwrightVersion: '1.64.1',
            revision: '1200',
            requiresPrivilegedInstall: false,
            nextAction: 'check_project({ steps: "preflight-browser", fix: true })',
            summary:
              'Playwright chromium binary missing. Run check_project({ steps: "preflight-browser", fix: true }) (blocks 15-60s; do not poll) or mlcl doctor --fix.',
          },
        },
        {
          label: 'non-root-missing-libs',
          readiness: {
            status: 'missing-libs' as const,
            browser: 'chromium',
            playwrightVersion: '1.64.1',
            revision: '1200',
            missingLibs: ['libnspr4.so', 'libnss3.so', 'libgbm.so.1'],
            requiresPrivilegedInstall: true,
            fixCommand: 'npx mlcl doctor --only browser-runtime --fix',
            summary:
              'Playwright chromium missing Linux libs (libnspr4.so, libnss3.so, libgbm.so.1); root/admin required (refusing automatic sudo). Run `npx mlcl doctor --only browser-runtime --fix`.',
          },
        },
        {
          label: 'root-missing-libs',
          readiness: {
            status: 'missing-libs' as const,
            browser: 'chromium',
            playwrightVersion: '1.64.1',
            revision: '1200',
            missingLibs: ['libnspr4.so', 'libnss3.so'],
            requiresPrivilegedInstall: false,
            nextAction: 'check_project({ steps: "preflight-browser", fix: true })',
            summary:
              'Playwright chromium missing Linux libs (libnspr4.so, libnss3.so). Run check_project({ steps: "preflight-browser", fix: true }) (blocks 15-60s; do not poll).',
          },
        },
        {
          label: 'ready',
          readiness: {
            status: 'ready' as const,
            browser: 'chromium',
            playwrightVersion: '1.64.1',
            revision: '1200',
            summary: 'Playwright chromium 1.64.1 ready.',
          },
        },
      ]

      for (const variant of readinessVariants) {
        const merged = attachBrowserReadinessWithinBudget(
          JSON.parse(compacted) as Record<string, unknown>,
          variant.readiness,
          dir,
          SCAFFOLD_COMPACT_TARGET_CHARS,
          true,
        )
        expect(merged, variant.label).not.toBeNull()
        expect(merged!.length, variant.label).toBeLessThanOrEqual(9_500)
        expect(merged!, variant.label).not.toContain('APP_NAME.ts')
        expect(merged!, variant.label).not.toContain('\u2014')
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
        expect(parsed.contracts?.shell, variant.label).toContain('branding.ts:APP_NAME')
        expect(parsed.contracts?.ui, variant.label).toContain('@utility in index.css')
        expect(merged!, variant.label).toContain('provisionUser')
        expect(merged!, variant.label).toMatch(
          /only for intentional error actions|intentional errors only/,
        )
        expect(merged!, variant.label).toContain('no guest 401s')
        expect(parsed.editBoundaries?.length ?? 0, variant.label).toBeGreaterThan(0)
        expect(parsed.trust, variant.label).toBeDefined()
        expect(parsed.trust!, variant.label).not.toMatch(/\.\.\.$/)
        expect(parsed.browserReadiness?.status, variant.label).toBe(variant.readiness.status)
        if (variant.readiness.requiresPrivilegedInstall === true) {
          expect(parsed.browserReadiness?.requiresPrivilegedInstall).toBe(true)
          expect(parsed.browserReadiness?.nextAction).toBeUndefined()
          expect(parsed.browserReadiness?.missingLibs).toContain('libnspr4.so')
          expect(parsed.browserReadiness?.fixCommand).toBe(
            'npx mlcl doctor --only browser-runtime --fix',
          )
        }
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('Wave 30 P1-F: four-page booking app fixture aligns forward-looking domain-page coverage across 0/1/2/3/4 pages, preserves auth ownership + AppStyles + valid Icon literals under tight compaction, and compiles typed AppStyles', async () => {
    const { existsSync } = await import('node:fs')
    const ts = (await import('typescript')).default
    const { createApiProject, createAppProject, addPackages } = await import('../scaffold.js')
    const { runStaticQualityChecks } = await import('../check-quality.js')
    const { analyzeAppCssPolicy } = await import('../check-css-policy.js')

    const dir = mkdtempSync(join(tmpdir(), 'mlcl-wave30-booking-'))
    const registryPath = join(import.meta.dirname, '..', '..', '..', 'registry.json')
    try {
      await createApiProject(join(dir, 'api'), 'booking-api')
      await addPackages(join(dir, 'api'), [
        '@molecule/api-database-sqlite',
        '@molecule/api-resource-user',
      ])
      const appPackages = [
        '@molecule/app-react',
        '@molecule/app-auth',
        '@molecule/app-http',
        '@molecule/app-ui-react',
        '@molecule/app-query',
        '@molecule/app-query-react',
        '@molecule/app-routing-react-router',
        '@molecule/app-header-react',
        '@molecule/app-fonts-inter',
      ]
      await createAppProject(join(dir, 'app'), 'booking-app', 'react', false, '', {}, appPackages)
      await addPackages(join(dir, 'app'), appPackages)

      const payload = JSON.stringify({
        ok: true,
        project: 'booking-app',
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
          '@molecule/app-header-react',
          '@molecule/app-fonts-inter',
          ...Array.from({ length: 30 }, (_, i) => `@molecule/pkg-${i}`),
        ],
      })

      // 1. Fresh scaffold (0 custom domain pages) already states the forward-looking >=3 if 4+ rule!
      const freshRaw = compactScaffoldResult(payload, registryPath)
      expect(freshRaw).not.toContain('\u2014')
      expect(freshRaw).toContain(
        'cover >= 2 custom domain pages via unit renderRoute or e2e (>=3 if 4+,1 if 1)',
      )
      const freshParsed = JSON.parse(freshRaw) as {
        editMap?: { app?: string[] }
        contracts?: { ui?: string; header?: string; auth?: string; tests?: string }
      }
      expect(freshParsed.editMap?.app).toContain('app/src/app-styles.d.ts')
      expect(freshParsed.contracts?.ui).toContain('app-styles.d.ts')
      expect(freshParsed.contracts?.header).toContain('UserMenu owns /login+/signup')

      // Under tight compaction (2,600 chars), auth ownership, AppStyles, valid Icon literals,
      // test entry points, and the forward-looking coverage rule ALL survive!
      const tightRaw = compactScaffoldResult(payload, registryPath, 2_600)
      expect(tightRaw.length).toBeLessThanOrEqual(2_600)
      expect(tightRaw).not.toContain('\u2014')
      expect(tightRaw).toContain('AppStyles')
      expect(tightRaw).toContain('app-styles.d.ts')
      expect(tightRaw).toContain("NOT 'edit'")
      expect(tightRaw).toContain('UserMenu owns /login+/signup')
      expect(tightRaw).toContain('>=3 if 4+')

      // 2. Exercise 1, 2, 3, and 4 domain pages and confirm check-quality.ts enforces the exact same rule.
      const pagesDir = join(dir, 'app', 'src', 'pages')
      const testsDir = join(dir, 'app', 'src', '__tests__')
      rmSync(testsDir, { recursive: true, force: true })
      mkdirSync(testsDir, { recursive: true })
      rmSync(join(dir, 'app', 'src', 'components', 'Header.test.tsx'), { force: true })
      const domainPages = [
        { file: 'Bookings.tsx', route: '/bookings' },
        { file: 'BookingDetail.tsx', route: '/bookings/1' },
        { file: 'Services.tsx', route: '/services' },
        { file: 'Availability.tsx', route: '/availability' },
      ] as const

      const writeRoutedTest = (routes: readonly string[]): void => {
        const calls = routes
          .map(
            (r, idx) =>
              `  it('route ${idx}', async () => { await renderRoute('${r}'); document.body.click(); fetch('/api/bookings'); expect(true).toBe(true) })`,
          )
          .join('\n')
        writeFileSync(
          join(testsDir, 'booking-flows.test.tsx'),
          [
            "import { renderRoute } from '../test-utils/renderApp.js'",
            'const okRes = () => new Response(JSON.stringify({ ok: true }), { status: 200 })',
            'const errRes = () => new Response(JSON.stringify({ error: "fail" }), { status: 500 })',
            "describe('booking flows', () => {",
            calls,
            "  it('retries 500', () => { expect(okRes().status).toBe(200); expect(errRes().status).toBe(500) })",
            '})',
          ].join('\n'),
        )
      }

      const hasCoverageError = (): boolean =>
        runStaticQualityChecks(dir, join(dir, 'app')).errors.some((e) =>
          e.includes('Frontend unit tests cover only'),
        )

      // 1 domain page: required = 1
      writeFileSync(
        join(pagesDir, domainPages[0].file),
        'export function Bookings() { return null }\n',
      )
      const onePageRaw = compactScaffoldResult(payload, registryPath)
      expect(onePageRaw).toContain(
        'cover custom domain page via unit renderRoute or e2e (2 if 2-3,>=3 if 4+)',
      )
      writeRoutedTest(['/bookings'])
      expect(hasCoverageError()).toBe(false)

      // 2 domain pages: required = 2 (1 fails, 2 passes)
      writeFileSync(
        join(pagesDir, domainPages[1].file),
        'export function BookingDetail() { return null }\n',
      )
      const twoPageRaw = compactScaffoldResult(payload, registryPath)
      expect(twoPageRaw).toContain(
        'cover >= 2 custom domain pages via unit renderRoute or e2e (>=3 if 4+)',
      )
      writeRoutedTest(['/bookings'])
      expect(hasCoverageError()).toBe(true)
      writeRoutedTest(['/bookings', '/bookings/1'])
      expect(hasCoverageError()).toBe(false)

      // 3 domain pages: required = 2 (1 fails, 2 passes)
      writeFileSync(
        join(pagesDir, domainPages[2].file),
        'export function Services() { return null }\n',
      )
      const threePageRaw = compactScaffoldResult(payload, registryPath)
      expect(threePageRaw).toContain(
        'cover >= 2 custom domain pages via unit renderRoute or e2e (>=3 if 4+)',
      )
      writeRoutedTest(['/bookings', '/bookings/1'])
      expect(hasCoverageError()).toBe(false)

      // 4 domain pages: required = 3 (2 fails, 3 passes!)
      writeFileSync(
        join(pagesDir, domainPages[3].file),
        'export function Availability() { return null }\n',
      )
      const fourPageRaw = compactScaffoldResult(payload, registryPath)
      expect(fourPageRaw).toContain(
        'cover >= 3 of 4 custom domain pages via unit renderRoute or e2e (1 if 1,2 if 2-3,>=3 if 4+)',
      )
      writeRoutedTest(['/bookings', '/bookings/1'])
      expect(hasCoverageError()).toBe(true)
      writeRoutedTest(['/bookings', '/bookings/1', '/services'])
      expect(hasCoverageError()).toBe(false)

      // 3. Compile custom typed AppStyles registration from scaffolded app/src/app-styles.d.ts!
      const appStylesSrc = readFileSync(join(dir, 'app', 'src', 'app-styles.d.ts'), 'utf8')
      expect(appStylesSrc).toContain('BEFORE calling `cm.appStyle')
      expect(appStylesSrc).not.toContain('\u2014')

      const cssResult = analyzeAppCssPolicy({
        hasTailwind: true,
        uiKit: '@molecule/app-ui-react',
        files: [
          {
            relPath: 'src/index.css',
            content: '@utility booking-ribbon {\n  border-left-width: 3px;\n}\n',
          },
        ],
      })
      expect(cssResult.diagnostics).toEqual([])

      let appUiTypes = [
        join(
          import.meta.dirname,
          '..',
          '..',
          '..',
          'node_modules',
          '@molecule',
          'app-ui',
          'dist',
          'index.d.ts',
        ),
        join(
          import.meta.dirname,
          '..',
          '..',
          '..',
          '..',
          'node_modules',
          '@molecule',
          'app-ui',
          'dist',
          'index.d.ts',
        ),
        join(
          import.meta.dirname,
          '..',
          '..',
          '..',
          '..',
          'molecule',
          'packages',
          'app',
          'core',
          'ui',
          'src',
          'index.ts',
        ),
      ].find((p) => existsSync(p))
      if (!appUiTypes) {
        appUiTypes = join(dir, 'app', 'src', 'app-ui-fallback.d.ts')
        writeFileSync(
          appUiTypes,
          [
            'export interface AppStyles {}',
            'export interface UIClassMap { appStyle(name: keyof AppStyles): string; }',
            'export declare function getClassMap(): UIClassMap;',
          ].join('\n'),
        )
      }
      expect(appUiTypes).toBeDefined()

      const augPath = join(dir, 'app', 'src', 'app-styles.d.ts')
      const goodUsage = join(dir, 'app', 'src', 'good-booking-style.ts')
      const badUsage = join(dir, 'app', 'src', 'bad-booking-style.ts')
      writeFileSync(
        augPath,
        "declare module '@molecule/app-ui' {\n  interface AppStyles {\n    'booking-ribbon': true\n  }\n}\nexport {}\n",
      )
      writeFileSync(
        goodUsage,
        "import { getClassMap } from '@molecule/app-ui'\nconst cm = getClassMap()\nexport const ribbon = cm.appStyle('booking-ribbon')\n",
      )
      writeFileSync(
        badUsage,
        "import { getClassMap } from '@molecule/app-ui'\nconst cm = getClassMap()\nexport const broken = cm.appStyle('unregistered-card')\n",
      )
      const prog = ts.createProgram([augPath, goodUsage, badUsage], {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext,
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        baseUrl: join(dir, 'app'),
        paths: { '@molecule/app-ui': [appUiTypes!] },
      })
      const goodDiags = ts.getPreEmitDiagnostics(prog).filter((d) => d.file?.fileName === goodUsage)
      const badDiags = ts.getPreEmitDiagnostics(prog).filter((d) => d.file?.fileName === badUsage)
      expect(goodDiags).toEqual([])
      expect(badDiags.some((d) => d.code === 2345)).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('Wave 31: surfaces exact UserMenu direct-logout vs drawer controls, renderRoute auto-init, static starter test assumptions, template JSDoc contracts, and bounded serverInstructions <= 2000 chars', () => {
    // 1. Server instructions stay strictly <= 2,000 chars with zero em-dashes in all modes.
    for (const face of ['local', 'hosted'] as const) {
      for (const mode of ['all', 'compact'] as const) {
        const text = serverInstructions(face, mode)
        expect(text.length, `${face}/${mode}`).toBeLessThanOrEqual(SERVER_INSTRUCTIONS_MAX_CHARS)
        expect(text, `${face}/${mode}`).not.toContain('\u2014')
      }
    }
    expect(serverInstructions('local', 'compact')).toContain('contract-first')
    expect(serverInstructions('local', 'compact')).not.toMatch(/<=\s*(?:8|20)\s*KB/i)
    expect(serverInstructions('local', 'compact')).toContain('doctor --fix')

    // 2. Direct-logout vs drawer UserMenu controls & renderRoute auto-init survive compactScaffoldResult.
    const dir = mkdtempSync(join(tmpdir(), 'mlcl-wave31-usermenu-'))
    try {
      mkdirSync(join(dir, 'api', 'src', 'test-utils'), { recursive: true })
      mkdirSync(join(dir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'components'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'test-utils'), { recursive: true })
      writeFileSync(
        join(dir, 'api', 'src', 'test-utils', 'testServer.ts'),
        'export async function startTestApi() { return { signupUser() {}, createClient() {}, assertLogoutRevokes() {}, restart() {}, cleanup() {} } }\n',
      )
      writeFileSync(
        join(dir, 'app', 'src', 'components', 'AuthGuard.tsx'),
        'export type RouteAccess = "public" | "private"\nexport function AuthGuard() { return null }\n',
      )
      writeFileSync(
        join(dir, 'app', 'src', 'components', 'UserMenu.tsx'),
        [
          'const AUTH_PATHS = new Set(["/login", "/signup"])',
          'export function UserMenu() {',
          '  if (AUTH_PATHS.has("/login")) return null',
          '  return <button data-mol-id="log-out">Log out</button>',
          '}',
        ].join('\n'),
      )
      writeFileSync(join(dir, 'app', 'src', 'components', 'Header.test.tsx'), 'export {}\n')
      writeFileSync(
        join(dir, 'app', 'src', 'test-utils', 'renderApp.tsx'),
        'function ensureProviders() {}\nexport function clearQueryCache() {}\nexport async function renderRoute() { ensureProviders(); clearQueryCache() }\nexport async function renderApp() {}\nexport async function waitForCondition() {}\n',
      )

      const makePayload = (): string =>
        JSON.stringify({
          ok: true,
          project: 'field-journal',
          path: dir,
          type: 'full-stack',
          framework: 'react',
          template: null,
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-resource-user',
            '@molecule/app-auth',
            '@molecule/app-ui-react',
            '@molecule/app-query',
            '@molecule/app-query-react',
            '@molecule/app-routing-react-router',
          ],
        })

      const directRaw = compactScaffoldResult(makePayload())
      expect(directRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(directRaw).not.toContain('\u2014')
      const direct = JSON.parse(directRaw) as {
        alreadyWired?: Record<string, string>
        contracts?: { auth?: string; tests?: string }
      }
      expect(direct.alreadyWired?.['app/src/components/UserMenu.tsx']).toContain(
        'data-mol-id="log-out"',
      )
      expect(direct.alreadyWired?.['app/src/components/UserMenu.tsx']).toContain('no dropdown')
      expect(direct.contracts?.auth).toContain('data-mol-id="log-out"')
      expect(direct.contracts?.auth).toContain('no dropdown')
      expect(direct.contracts?.tests).toContain('[auto setupProviders+clearQueryCache]')
      expect(direct.alreadyWired?.['app/src/components/Header.test.tsx']).toContain(
        'routes+isPrivateRouteLocation',
      )

      // Drawer mode (with SettingsPanel / MoleculeUserMenu) reports drawer trigger cleanly.
      writeFileSync(
        join(dir, 'app', 'src', 'components', 'UserMenu.tsx'),
        [
          'const AUTH_PATHS = new Set(["/login", "/signup"])',
          'export function UserMenu() {',
          '  if (AUTH_PATHS.has("/login")) return null',
          '  return <MoleculeUserMenu data-mol-id="user-menu" />',
          '}',
        ].join('\n'),
      )
      const drawerRaw = compactScaffoldResult(makePayload())
      expect(drawerRaw).not.toContain('\u2014')
      const drawer = JSON.parse(drawerRaw) as {
        alreadyWired?: Record<string, string>
        contracts?: { auth?: string }
      }
      expect(drawer.alreadyWired?.['app/src/components/UserMenu.tsx']).toContain(
        'drawer button[data-mol-id="user-menu"]+logout',
      )
      expect(drawer.alreadyWired?.['app/src/components/UserMenu.tsx']).not.toContain('no dropdown')
      expect(drawer.contracts?.auth).toContain('drawer button[data-mol-id="user-menu"]+logout')

      // 3. Static-node template starter test assumptions & template JSDoc contract headers.
      const renderAppTpl = readFileSync(
        join(
          import.meta.dirname,
          '..',
          '..',
          '..',
          'templates',
          'app',
          'react',
          'test-utils',
          'renderApp.tsx.tpl',
        ),
        'utf8',
      )
      const testServerTpl = readFileSync(
        join(
          import.meta.dirname,
          '..',
          '..',
          '..',
          'templates',
          'api',
          'test-utils',
          'testServer.ts.tpl',
        ),
        'utf8',
      )
      expect(renderAppTpl).toContain('@module')
      expect(renderAppTpl).toContain('setupProviders()')
      expect(renderAppTpl).not.toContain('\u2014')
      expect(testServerTpl).toContain('@module')
      expect(testServerTpl).toContain('startTestApi()')
      expect(testServerTpl).not.toContain('\u2014')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('Stage 1: emits useQuery({key,fetch,...}) instead of fn and never auto-attaches competing CRUD examples like content/markdown-blog', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mlcl-stage1-scaffold-'))
    try {
      mkdirSync(join(dir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'resources'), { recursive: true })
      mkdirSync(join(dir, 'app', 'node_modules', '@molecule', 'app-query-react', 'dist'), {
        recursive: true,
      })
      writeFileSync(join(dir, 'api', 'src', 'handlers', 'index.ts'), 'export default {}\n')
      writeFileSync(
        join(dir, 'app', 'src', 'resources', 'articles.ts'),
        'export function useArticlesPage() { return null }\n',
      )
      writeFileSync(
        join(dir, 'app', 'node_modules', '@molecule', 'app-query-react', 'dist', 'useQuery.d.ts'),
        'export interface UseQueryResult<T> { data: T | undefined; isLoading: boolean; }\n',
      )

      const withLoadingRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'editorial-blog',
          path: dir,
          type: 'full-stack',
          framework: 'react',
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-resource-user',
            '@molecule/api-resource-article',
            '@molecule/api-resource-comment',
            '@molecule/app-query',
            '@molecule/app-query-react',
            '@molecule/app-ui-react',
          ],
        }),
        undefined,
        undefined,
        { intent: 'markdown blog with articles, tags, and comments' },
      )
      expect(withLoadingRaw).not.toContain('\u2014')
      const withLoading = JSON.parse(withLoadingRaw) as {
        contracts?: { query?: string }
        example?: unknown
      }
      expect(withLoading.contracts?.query).toContain('useQuery({key,fetch,principal')
      expect(withLoading.contracts?.query).not.toContain('{key,fn,')
      expect(withLoading.example).toBeUndefined()

      // Without isLoading on installed .d.ts, still emits `fetch` (never `fn`).
      writeFileSync(
        join(dir, 'app', 'node_modules', '@molecule', 'app-query-react', 'dist', 'useQuery.d.ts'),
        'export interface UseQueryResult<T> { data: T | undefined; isFetching: boolean; }\n',
      )
      const withoutLoadingRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'editorial-blog',
          path: dir,
          type: 'full-stack',
          framework: 'react',
          packages: ['@molecule/app-query-react', '@molecule/app-ui-react'],
        }),
      )
      const withoutLoading = JSON.parse(withoutLoadingRaw) as {
        contracts?: { query?: string }
      }
      expect(withoutLoading.contracts?.query).toContain('useQuery({key,fetch,principal')
      expect(withoutLoading.contracts?.query).toContain('no isLoading')
      expect(withoutLoading.contracts?.query).not.toContain('{key,fn,')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('Wave 35 A3/A4: preserves compact guidance for independently failing secondary queries, array vs paginated response shapes, destination assertions, tracked .env.example, and <= 2000-char synchronous instructions', () => {
    const expectedE2eRule =
      'Omit `e2e` for routine full-stack apps and general requests to add tests. Use HTTP integration tests and rendered route tests. Set `e2e: true` when browser verification is requested or behavior depends on layout, focus, touch, scrolling or other browser features.'
    for (const [face, mode] of [
      ['local', 'all'],
      ['local', 'compact'],
      ['hosted', 'all'],
    ] as const) {
      const text = serverInstructions(face, mode)
      expect(text.length, `${face}/${mode}`).toBeLessThanOrEqual(SERVER_INSTRUCTIONS_MAX_CHARS)
      expect(text, `${face}/${mode}`).toContain(expectedE2eRule)
      expect(text, `${face}/${mode}`).toContain('ad-hoc headless browsers')
      expect(text, `${face}/${mode}`).toContain('@sparticuz/chromium')
      expect(text, `${face}/${mode}`).toContain('finite doc, build')
      expect(text, `${face}/${mode}`).toMatch(/wait polling/i)
      expect(text, `${face}/${mode}`).not.toContain('\u2014')
    }

    const dir = mkdtempSync(join(tmpdir(), 'mlcl-wave35-a3-'))
    try {
      const regFile = join(dir, 'registry.json')
      writeFileSync(
        regFile,
        JSON.stringify({
          packages: {
            '@molecule/api-resource-widget': {
              type: 'resource',
              category: 'widgets',
              routes: [
                { method: 'get', path: '/widgets', handler: 'list' },
                { method: 'get', path: '/widgets/categories', handler: 'categories' },
              ],
              expressRouter: [
                'export async function list(req, res) {',
                '  res.json({ data: [], total: 0, limit: 20, offset: 0 })',
                '}',
                'export async function categories(req, res) {',
                '  res.json(["alpha", "beta"])',
                '}',
              ].join('\n'),
              responseRecord: {
                name: 'Widget',
                fields: [
                  { name: 'id', type: 'string' },
                  { name: 'title', type: 'string' },
                ],
              },
            },
          },
        }),
      )
      const raw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'widget-desk',
          path: dir,
          type: 'full-stack',
          framework: 'react',
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-resource-user',
            '@molecule/api-resource-widget',
            '@molecule/app-query',
            '@molecule/app-query-react',
            '@molecule/app-ui-react',
          ],
        }),
        regFile,
      )
      expect(raw).not.toContain('\u2014')
      const parsed = JSON.parse(raw) as {
        contracts?: { query?: string; tests?: string }
        editPoints?: { api?: string; app?: string; verify?: string }
      }
      // 1. Independently failing queries including secondary controls.
      expect(parsed.contracts?.query).toContain('incl secondary')
      expect(parsed.contracts?.query).toContain('refetch')
      expect(parsed.editPoints?.app).toContain('incl secondary')
      // 2. Paginated list envelope vs secondary bare-array GET response shape.
      expect(parsed.editPoints?.api).toContain('list->{data:Widget[],total,limit,offset}')
      expect(parsed.editPoints?.api).toContain('/widgets/categories->array')
      // 3. Route coverage and destination assertions.
      expect(parsed.contracts?.tests).toContain('assert destinations')
      // 4. Existing verification command and tracked .env.example survive tight compaction!
      expect(parsed.editPoints?.verify).toContain('.env.example')
      expect(parsed.editPoints?.verify).toContain('check_project')

      const tight = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'widget-desk',
          path: dir,
          type: 'full-stack',
          framework: 'react',
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-resource-user',
            '@molecule/api-resource-widget',
            '@molecule/app-query',
            '@molecule/app-query-react',
            '@molecule/app-ui-react',
          ],
        }),
        regFile,
        2_400,
      )
      expect(tight.length).toBeLessThanOrEqual(2_400)
      expect(tight).toContain('.env.example')
      expect(tight).toContain('check_project')
      expect(tight).not.toContain('\u2014')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('Wave 37 Phase 5 (W37-03): preserves extensionPoints, runtimePlan, >12 DTO exports, editBoundaries extension files, and MockFetchRequest across static-node, static-node e2e, blog-e2e, and full-6res compaction', async () => {
    const { createStaticNodeProject } = await import('../scaffold.js')
    const { attachBrowserReadinessWithinBudget } = await import('../../../mcp/src/server.js')
    const regFile = join(import.meta.dirname, '..', '..', '..', 'registry.json')
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-w37-p5-'))
    try {
      // 1. Default static-node: extensionPoints.static + runtimePlan MUST survive!
      const staticDir = join(dir, 'static-default')
      await createStaticNodeProject(staticDir, 'static-default')
      const staticRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'static-default',
          path: staticDir,
          type: 'static',
          framework: 'none',
          packages: ['@molecule/api-static-site', '@molecule/api-content-markdown'],
        }),
        regFile,
      )
      expect(staticRaw.length).toBeLessThanOrEqual(SCAFFOLD_STATIC_NODE_TARGET_CHARS)
      expect(staticRaw).not.toContain('\u2014')
      const staticParsed = JSON.parse(staticRaw) as {
        extensionPoints?: { static?: string[] }
        runtimePlan?: { projectKind?: string; services?: unknown[] }
      }
      expect(staticParsed.extensionPoints?.static).toEqual(
        expect.arrayContaining([
          'src/site.ts',
          'src/content.ts',
          'src/render.ts',
          'src/site-hooks.ts',
        ]),
      )
      expect(staticParsed.runtimePlan?.services?.length ?? 0).toBeGreaterThan(0)

      // 2. Static-node e2e: extensionPoints.static + runtimePlan MUST survive with Playwright configured!
      const staticE2eDir = join(dir, 'static-e2e')
      await createStaticNodeProject(staticE2eDir, 'static-e2e')
      mkdirSync(join(staticE2eDir, 'e2e'), { recursive: true })
      writeFileSync(join(staticE2eDir, 'playwright.config.ts'), 'export default {}\n')
      writeFileSync(join(staticE2eDir, 'e2e', 'smoke.spec.ts'), 'export {}\n')
      const staticE2eRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'static-e2e',
          path: staticE2eDir,
          type: 'static',
          framework: 'none',
          packages: [
            '@molecule/api-static-site',
            '@molecule/api-content-markdown',
            '@playwright/test',
          ],
        }),
        regFile,
      )
      expect(staticE2eRaw.length).toBeLessThanOrEqual(SCAFFOLD_STATIC_NODE_TARGET_CHARS)
      const staticE2eParsed = JSON.parse(staticE2eRaw) as {
        extensionPoints?: { static?: string[] }
        runtimePlan?: { services?: unknown[] }
      }
      expect(staticE2eParsed.extensionPoints?.static).toEqual(
        expect.arrayContaining([
          'src/site.ts',
          'src/content.ts',
          'src/render.ts',
          'src/site-hooks.ts',
        ]),
      )
      expect(staticE2eParsed.runtimePlan?.services?.length ?? 0).toBeGreaterThan(0)

      // Helper to populate a realistic full-stack React + Express + E2E project with typed extension files.
      const buildFullStackFixture = (rootDir: string, resourceNames: readonly string[]): void => {
        mkdirSync(join(rootDir, 'api', 'src', 'handlers'), { recursive: true })
        mkdirSync(join(rootDir, 'api', 'src', 'types'), { recursive: true })
        mkdirSync(join(rootDir, 'api', 'src', 'test-utils'), { recursive: true })
        mkdirSync(join(rootDir, 'app', 'src', 'pages'), { recursive: true })
        mkdirSync(join(rootDir, 'app', 'src', 'components'), { recursive: true })
        mkdirSync(join(rootDir, 'app', 'src', 'resources'), { recursive: true })
        mkdirSync(join(rootDir, 'app', 'src', 'test-utils'), { recursive: true })
        mkdirSync(join(rootDir, 'app', 'e2e'), { recursive: true })
        writeFileSync(
          join(rootDir, 'api', 'src', 'server.ts'),
          'export async function create(port = 4000) { return { port } }\n',
        )
        writeFileSync(
          join(rootDir, 'api', 'src', 'resource-options.ts'),
          'export interface ResourceOptions { comments?: boolean }\nexport const resourceOptions: ResourceOptions = {}\nexport async function registerResourcePolicies(): Promise<void> {}\n',
        )
        writeFileSync(
          join(rootDir, 'api', 'src', 'devSeed.ts'),
          'export async function seedDevData(): Promise<void> {}\n',
        )
        const dtoExports = Array.from(
          { length: 16 },
          (_, i) =>
            `export interface DomainDto${String(i + 1).padStart(2, '0')} { id: string; title: string }`,
        )
        writeFileSync(
          join(rootDir, 'api', 'src', 'types', 'contracts.ts'),
          `${dtoExports.join('\n')}\n`,
        )
        const routerLines = [
          "import { Router } from 'express'",
          'const router = Router()',
          ...resourceNames.map((res) => `router.get('/${res}', (_req, res) => res.json([]))`),
          'export default router',
        ]
        writeFileSync(
          join(rootDir, 'api', 'src', 'handlers', 'index.ts'),
          `${routerLines.join('\n')}\n`,
        )
        writeFileSync(
          join(rootDir, 'api', 'src', 'test-utils', 'testServer.ts'),
          'export async function startTestApi() { return { createClient: () => ({}), restart: async () => {}, cleanup: async () => {} } }\nexport async function signupUser() { return {} }\nexport async function assertLogoutRevokes() { return {} }\n',
        )
        for (const res of resourceNames) {
          writeFileSync(
            join(rootDir, 'app', 'src', 'resources', `${res}.ts`),
            `export function use_${res}() { return { data: [] } }\nexport async function create_${res}(input: { title: string }) { return input }\n`,
          )
        }
        writeFileSync(
          join(rootDir, 'app', 'src', 'routes.tsx'),
          "export const appRoutes = [{ path: '/', element: null }]\nexport const appPrivateViews = [] as const\n",
        )
        writeFileSync(
          join(rootDir, 'app', 'src', 'navigation.ts'),
          'export function getAppNavigation() { return { items: [] } }\n',
        )
        writeFileSync(
          join(rootDir, 'app', 'src', 'branding.ts'),
          "export const APP_NAME = 'Demo'\nexport const LOGO_SIZE = 32\nexport const WEBSITE_URL = 'https://example.com'\nexport const APP_DESCRIPTION = 'Demo'\nexport const BRAND_COLOR = '#2563eb'\n",
        )
        writeFileSync(
          join(rootDir, 'app', 'src', 'pages', 'Home.tsx'),
          'export function Home() { return null }\n',
        )
        writeFileSync(
          join(rootDir, 'app', 'src', 'theme.css'),
          ':root { --color-primary: #2563eb; }\n',
        )
        writeFileSync(
          join(rootDir, 'app', 'src', 'index.css'),
          '@utility card-pad { padding: 1rem; }\n',
        )
        writeFileSync(join(rootDir, 'app', 'src', 'app-colors.d.ts'), 'export {}\n')
        writeFileSync(join(rootDir, 'app', 'src', 'app-fonts.d.ts'), 'export {}\n')
        writeFileSync(join(rootDir, 'app', 'src', 'app-styles.d.ts'), 'export {}\n')
        writeFileSync(
          join(rootDir, 'app', 'src', 'test-utils', 'renderApp.tsx'),
          [
            'export interface MockFetchRequest { method: string; url: string; path: string; query: URLSearchParams; headers: Headers; body: unknown }',
            'export interface MockFetchController { calls: MockFetchRequest[]; reset: () => void }',
            'export function mockFetch() { return { calls: [], reset: () => {} } }',
            'export async function renderRoute(path: string) { return { path } }',
            'export async function renderApp() { return {} }',
            'export async function waitForCondition() { return true }',
            'export function setupProviders() {}',
            'export function clearQueryCache() {}',
          ].join('\n'),
        )
        writeFileSync(join(rootDir, 'app', 'playwright.config.ts'), 'export default {}\n')
        writeFileSync(join(rootDir, 'app', 'e2e', 'smoke.spec.ts'), 'export {}\n')
      }

      // 3. Blog-e2e (with 16 DTO exports): no 12-DTO cap, extensionPoints + runtimePlan +
      //    editBoundaries extension files + MockFetchRequest + reconciled devSeed wording survive!
      const blogDir = join(dir, 'blog-e2e')
      buildFullStackFixture(blogDir, ['articles', 'comments'])
      const blogRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'blog-e2e',
          path: blogDir,
          type: 'full-stack',
          framework: 'react',
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-resource-user',
            '@molecule/api-resource-article',
            '@molecule/api-resource-comment',
            '@molecule/app-auth',
            '@molecule/app-ui-react',
            '@molecule/app-query',
            '@molecule/app-query-react',
            '@molecule/app-routing-react-router',
            '@playwright/test',
          ],
        }),
        regFile,
      )
      expect(blogRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(blogRaw).not.toContain('\u2014')
      const blogParsed = JSON.parse(blogRaw) as {
        extensionPoints?: { api?: { contracts?: { exports?: string } } }
        runtimePlan?: { services?: unknown[] }
        editBoundaries?: string[]
        editMap?: Record<string, string[]>
        alreadyWired?: Record<string, string>
        contracts?: { tests?: string }
        trust?: string
      }
      expect(blogParsed.extensionPoints?.api?.contracts?.exports).toContain('DomainDto16')
      expect(blogParsed.runtimePlan?.services?.length ?? 0).toBeGreaterThan(0)
      expect(blogParsed.editMap).toBeDefined()
      expect(blogParsed.alreadyWired).toBeDefined()
      expect(blogParsed.contracts?.tests).toContain('MockFetchRequest')
      expect(blogParsed.contracts?.tests).toContain('MockFetchController')
      expect(blogParsed.trust).toContain('devSeed.ts')
      const blogBoundaries = (blogParsed.editBoundaries ?? []).join('\n')
      for (const expectedBoundary of [
        'routes.tsx:',
        'navigation.ts:',
        'resource-options.ts:',
        'devSeed.ts:',
        'handlers/index.ts:',
        'contracts.ts:',
      ]) {
        expect(blogBoundaries, `blog-e2e editBoundaries keeps ${expectedBoundary}`).toContain(
          expectedBoundary,
        )
      }

      // 4. Full-6res (6 resources + E2E + browserReadiness attachment): extensionPoints,
      //    runtimePlan, editBoundaries extension files, editMap, alreadyWired, and MockFetchRequest survive!
      const sixResDir = join(dir, 'full-6res')
      buildFullStackFixture(sixResDir, [
        'articles',
        'comments',
        'categories',
        'tags',
        'bookmarks',
        'notifications',
      ])
      const sixResRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'full-6res',
          path: sixResDir,
          type: 'full-stack',
          framework: 'react',
          packages: [
            '@molecule/api-database-sqlite',
            '@molecule/api-resource-user',
            '@molecule/api-resource-article',
            '@molecule/api-resource-comment',
            '@molecule/app-auth',
            '@molecule/app-ui-react',
            '@molecule/app-query',
            '@molecule/app-query-react',
            '@molecule/app-routing-react-router',
            '@playwright/test',
          ],
        }),
        regFile,
      )
      expect(sixResRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      const sixResParsed = JSON.parse(sixResRaw) as {
        extensionPoints?: unknown
        runtimePlan?: { services?: unknown[] }
        editBoundaries?: string[]
        editMap?: Record<string, string[]>
        alreadyWired?: Record<string, string>
        contracts?: { tests?: string }
      }
      expect(sixResParsed.extensionPoints).toBeDefined()
      expect(sixResParsed.runtimePlan?.services?.length ?? 0).toBeGreaterThan(0)
      expect(sixResParsed.editMap).toBeDefined()
      expect(sixResParsed.alreadyWired).toBeDefined()
      expect(sixResParsed.contracts?.tests).toContain('MockFetchRequest')
      const sixBoundaries = (sixResParsed.editBoundaries ?? []).join('\n')
      expect(sixBoundaries).toContain('routes.tsx:')
      expect(sixBoundaries).toContain('devSeed.ts:')

      const sixWithReadiness = attachBrowserReadinessWithinBudget(
        JSON.parse(sixResRaw) as Record<string, unknown>,
        {
          status: 'missing-binary',
          browser: 'chromium',
          summary: 'Install Chromium via check_project({ steps: "preflight-browser", fix: true }).',
        },
        sixResDir,
        SCAFFOLD_COMPACT_MAX_CHARS,
        true,
      )
      expect(sixWithReadiness).not.toBeNull()
      const sixReadinessParsed = JSON.parse(sixWithReadiness!) as {
        extensionPoints?: unknown
        runtimePlan?: unknown
        editMap?: unknown
        alreadyWired?: unknown
        contracts?: { tests?: string }
      }
      expect(sixReadinessParsed.extensionPoints).toBeDefined()
      expect(sixReadinessParsed.runtimePlan).toBeDefined()
      expect(sixReadinessParsed.editMap).toBeDefined()
      expect(sixReadinessParsed.alreadyWired).toBeDefined()
      expect(sixReadinessParsed.contracts?.tests).toContain('MockFetchRequest')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('preserves matched testServer helper lists during tight budget compression without fabricating signupAuthenticatedUser on legacy scaffolds', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-compact-testserver-fidelity-'))
    try {
      const regFile = join(dir, 'registry.json')
      const makeResource = (category: string): Record<string, unknown> => ({
        type: 'resource',
        category,
        routes: [
          { method: 'get', path: `/${category}`, handler: 'list' },
          { method: 'post', path: `/${category}`, handler: 'create' },
          { method: 'patch', path: `/${category}/:id`, handler: 'update' },
          { method: 'delete', path: `/${category}/:id`, handler: 'del' },
        ],
        responseRecord: {
          name: `${category[0]!.toUpperCase()}${category.slice(1)}Item`,
          fields: [
            { name: 'id', type: 'string' },
            { name: 'title', type: 'string' },
            { name: 'summary', type: 'string' },
            { name: 'status', type: "'draft' | 'published'" },
          ],
        },
      })
      const resourceNames = [
        'articles',
        'comments',
        'categories',
        'tags',
        'bookmarks',
        'notifications',
        'drafts',
      ]
      writeFileSync(
        regFile,
        JSON.stringify({
          packages: Object.fromEntries(
            resourceNames.map((res) => [`@molecule/api-resource-${res}`, makeResource(res)]),
          ),
        }),
      )

      const scaffoldFixture = (rootDir: string, includeCheckedHelper: boolean): void => {
        for (const rel of [
          'api/src/handlers',
          'api/src/types',
          'api/src/test-utils',
          'api/src/__tests__',
          'app/src/resources',
          'app/src/components',
          'app/src/pages',
          'app/src/test-utils',
          'app/e2e',
        ]) {
          mkdirSync(join(rootDir, rel), { recursive: true })
        }
        writeFileSync(
          join(rootDir, 'api', 'src', 'server.ts'),
          'export async function create(port = 4000) { return { port } }\n',
        )
        writeFileSync(
          join(rootDir, 'api', 'src', 'resource-options.ts'),
          'export interface ResourceOptions { comments?: boolean }\nexport const resourceOptions: ResourceOptions = {}\n',
        )
        writeFileSync(
          join(rootDir, 'api', 'src', 'devSeed.ts'),
          'export async function seedDevData(): Promise<void> {}\n',
        )
        writeFileSync(
          join(rootDir, 'api', 'src', 'types', 'contracts.ts'),
          Array.from(
            { length: 18 },
            (_, i) => `export interface Dto${String(i + 1).padStart(2, '0')} { id: string }`,
          ).join('\n') + '\n',
        )
        writeFileSync(
          join(rootDir, 'api', 'src', 'handlers', 'index.ts'),
          [
            "import { Router } from 'express'",
            'const router = Router()',
            ...resourceNames.map((res) => `router.get('/${res}', (_req, res) => res.json([]))`),
            'export default router',
          ].join('\n') + '\n',
        )
        writeFileSync(
          join(rootDir, 'api', 'src', 'test-utils', 'testServer.ts'),
          includeCheckedHelper
            ? [
                'export async function startTestApi() { return { createClient: () => ({}), signupAuthenticatedUser: async () => ({}), signupUser: async () => ({}), assertLogoutRevokes: async () => ({}), restart: async () => {}, cleanup: async () => {} } }',
                'export async function signupAuthenticatedUser() { return {} }',
                'export async function signupUser() { return {} }',
                'export async function assertLogoutRevokes() { return {} }',
                '',
              ].join('\n')
            : [
                'export async function startTestApi() { return { createClient: () => ({}), signupUser: async () => ({}), assertLogoutRevokes: async () => ({}), restart: async () => {}, cleanup: async () => {} } }',
                'export async function signupUser() { return {} }',
                'export async function assertLogoutRevokes() { return {} }',
                '',
              ].join('\n'),
        )
        for (const res of resourceNames) {
          writeFileSync(
            join(rootDir, 'app', 'src', 'resources', `${res}.ts`),
            `export function use_${res}() { return { data: [] } }\nexport async function create_${res}(input: { title: string; summary: string }) { return input }\n`,
          )
        }
        writeFileSync(
          join(rootDir, 'app', 'src', 'routes.tsx'),
          "export const appRoutes = [{ path: '/', element: null }]\nexport const appPrivateViews = [] as const\n",
        )
        writeFileSync(
          join(rootDir, 'app', 'src', 'navigation.ts'),
          'export function getAppNavigation() { return { items: [] } }\n',
        )
        writeFileSync(
          join(rootDir, 'app', 'src', 'components', 'UserMenu.tsx'),
          'export function UserMenu() { return null }\n',
        )
        writeFileSync(
          join(rootDir, 'app', 'src', 'test-utils', 'renderApp.tsx'),
          [
            'export interface MockFetchRequest { method: string; url: string; path: string }',
            'export interface MockFetchController { calls: MockFetchRequest[]; reset: () => void }',
            'export function mockFetch() { return { calls: [], reset: () => {} } }',
            'export async function renderRoute(path: string) { return { path } }',
            'export async function renderApp() { return {} }',
            'export async function waitForCondition() { return true }',
            'export function setupProviders() {}',
            'export function clearQueryCache() {}',
          ].join('\n'),
        )
        writeFileSync(join(rootDir, 'app', 'playwright.config.ts'), 'export default {}\n')
        writeFileSync(join(rootDir, 'app', 'e2e', 'smoke.spec.ts'), 'export {}\n')
      }

      const packages = [
        '@molecule/api-database-sqlite',
        '@molecule/api-resource-user',
        ...resourceNames.map((res) => `@molecule/api-resource-${res}`),
        '@molecule/app-auth',
        '@molecule/app-ui-react',
        '@molecule/app-query',
        '@molecule/app-query-react',
        '@molecule/app-routing-react-router',
        '@playwright/test',
      ]

      const legacyDir = join(dir, 'legacy-scaffold')
      scaffoldFixture(legacyDir, false)
      const legacyRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'legacy-scaffold',
          path: legacyDir,
          type: 'full-stack',
          framework: 'react',
          packages,
        }),
        regFile,
      )
      expect(legacyRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      expect(legacyRaw).not.toContain('signupAuthenticatedUser')
      const legacyParsed = JSON.parse(legacyRaw) as { alreadyWired?: Record<string, string> }
      const legacyTestServer = legacyParsed.alreadyWired?.['api/src/test-utils/testServer.ts']
      expect(legacyTestServer).toBeDefined()
      expect(legacyTestServer).toContain('signupUser')
      expect(legacyTestServer).not.toContain('signupAuthenticatedUser')

      const modernDir = join(dir, 'modern-scaffold')
      scaffoldFixture(modernDir, true)
      const modernRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'modern-scaffold',
          path: modernDir,
          type: 'full-stack',
          framework: 'react',
          packages,
        }),
        regFile,
      )
      expect(modernRaw.length).toBeLessThanOrEqual(SCAFFOLD_COMPACT_TARGET_CHARS)
      const modernParsed = JSON.parse(modernRaw) as { alreadyWired?: Record<string, string> }
      const modernTestServer = modernParsed.alreadyWired?.['api/src/test-utils/testServer.ts']
      expect(modernTestServer).toBeDefined()
      expect(modernTestServer).toContain('signupAuthenticatedUser')
      expect(modernTestServer).toContain('signupUser')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('W40-06: preserves mandatory ClassMap/CSS UI contract across full, constrained, and smallest 500-char fallback across React, Vue, native, API-only, and static; compiles class examples and rejects nonexistent calls', async () => {
    const ts = await import('typescript')
    const regFile = join(import.meta.dirname, '..', '..', '..', 'registry.json')
    const dir = mkdtempSync(join(tmpdir(), 'scaffold-w40-06-ui-'))
    try {
      mkdirSync(join(dir, 'api', 'src', 'handlers'), { recursive: true })
      mkdirSync(join(dir, 'api', 'src', 'types'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'pages'), { recursive: true })
      mkdirSync(join(dir, 'app', 'src', 'resources'), { recursive: true })
      writeFileSync(
        join(dir, 'app', 'src', 'theme.css'),
        ":root { --color-background: #fff; --color-primary: #111; }\n[data-mol-mode='dark'] { --color-background: #111; }\n",
      )
      writeFileSync(
        join(dir, 'app', 'src', 'app-colors.d.ts'),
        "declare module '@molecule/app-ui' {\n  interface AppColors {\n    accent: true\n  }\n}\nexport {}\n",
      )
      writeFileSync(
        join(dir, 'app', 'src', 'app-styles.d.ts'),
        "declare module '@molecule/app-ui' {\n  interface AppStyles {\n    'hero-glow': true\n  }\n}\nexport {}\n",
      )
      for (const entity of ['orders', 'invoices', 'shipments', 'returns', 'refunds']) {
        writeFileSync(
          join(dir, 'api', 'src', 'handlers', `${entity}.ts`),
          `router.get('/${entity}', h)\nrouter.post('/${entity}', h)\nrouter.get('/${entity}/:id', h)\n`,
        )
        writeFileSync(
          join(dir, 'app', 'src', 'resources', `${entity}.ts`),
          `export async function list_${entity}(page: number): Promise<unknown[]> { return [] }\nexport async function create_${entity}(input: Record<string, unknown>): Promise<unknown> { return {} }\n`,
        )
      }

      const reactPayload = JSON.stringify({
        ok: true,
        project: 'ledger-desk',
        path: dir,
        type: 'full-stack',
        framework: 'react',
        packages: [
          '@molecule/api-database-sqlite',
          '@molecule/api-resource-user',
          '@molecule/app-ui-react',
          '@molecule/app-ui-tailwind',
          '@molecule/app-query-react',
          '@molecule/app-routing-react-router',
          ...Array.from({ length: 24 }, (_, i) => `@molecule/extra-${i}`),
        ],
      })

      // 1. Normal, constrained (hits compact UI tightening), and smallest supported 500-char envelope.
      for (const [label, cap] of [
        ['normal', undefined],
        ['constrained-3200', 3_200],
        ['smallest-500', 500],
      ] as const) {
        const raw = compactScaffoldResult(reactPayload, regFile, cap)
        expect(raw.length, label).toBeLessThanOrEqual(cap ?? SCAFFOLD_COMPACT_TARGET_CHARS)
        expect(raw, label).not.toContain('\u2014')
        const parsed = JSON.parse(raw) as { contracts?: { ui?: string } }
        const ui = parsed.contracts?.ui ?? ''
        expect(ui, `${label} ui present`).toBeTruthy()
        expect(ui, `${label} kit`).toContain('@molecule/app-ui-react')
        expect(ui, `${label} getClassMap in render`).toMatch(
          /getClassMap\(\)\s+(?:inside|in)\s+render/,
        )
        expect(ui, `${label} cm.cn`).toContain('cm.cn')
        expect(ui, `${label} raw class restriction preserved`).toMatch(/no raw class/i)
        expect(ui, `${label} hardcoded palette restriction`).toMatch(/hardcoded palette/i)
        expect(ui, `${label} semantic colors`).toContain('semantic colors')
        expect(ui, `${label} AppColors declared`).toContain('AppColors')
        expect(ui, `${label} app-colors.d.ts`).toContain('app-colors.d.ts')
        expect(ui, `${label} cm.textTruncate string`).toMatch(/cm\.textTruncate\b[^,;]*str/i)
        expect(ui, `${label} cm.lineClamp(1) fn`).toMatch(/cm\.lineClamp\(1\)[^,;]*fn/i)
        expect(ui, `${label} custom css restriction`).toMatch(
          /no custom (?:page\/component )?\.css/i,
        )
        expect(ui, `${label} @utility`).toContain('@utility')
        expect(ui, `${label} AppStyles`).toContain('AppStyles')
        expect(ui, `${label} cm.appStyle(name)`).toContain('cm.appStyle(name)')
        expect(ui, `${label} app-styles.d.ts`).toContain('app-styles.d.ts')
        // Never allow ambiguous callable syntax like `cm.textTruncate(`.
        expect(ui, `${label} no callable textTruncate`).not.toContain('cm.textTruncate(')
      }

      // 2. Another web renderer (Vue): same mandatory web ClassMap/CSS fragment without React leaks.
      const vueRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'ledger-vue',
          path: dir,
          type: 'full-stack',
          framework: 'vue',
          packages: ['@molecule/api-database-sqlite', '@molecule/app-ui-vue'],
        }),
        regFile,
      )
      const vueUi = (JSON.parse(vueRaw) as { contracts?: { ui?: string } }).contracts?.ui ?? ''
      expect(vueUi).toContain('@molecule/app-ui-vue')
      expect(vueUi).toMatch(/getClassMap\(\)\s+(?:inside|in)\s+render/)
      expect(vueUi).toContain('cm.cn')
      expect(vueUi).toMatch(/no raw class/i)
      expect(vueUi).toContain('cm.textTruncate')
      expect(vueUi).toContain('cm.lineClamp(1)')
      expect(vueUi).toContain('cm.appStyle(name)')
      expect(vueUi).not.toContain('useListRoute')

      // 3. Native (react-native): ClassMap contract with ZERO web CSS leakage.
      const nativeDir = join(dir, 'native-app')
      mkdirSync(join(nativeDir, 'app', 'src'), { recursive: true })
      const nativeRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'ledger-mobile',
          path: nativeDir,
          type: 'app',
          framework: 'react-native',
          packages: ['@molecule/app-ui-react-native'],
        }),
        regFile,
      )
      expect(nativeRaw).not.toContain('\u2014')
      const nativeParsed = JSON.parse(nativeRaw) as {
        contracts?: { ui?: string }
        editPoints?: { app?: string }
      }
      expect(nativeParsed.contracts?.ui).toContain('@molecule/app-ui-react-native')
      expect(nativeParsed.contracts?.ui).toMatch(/getClassMap\(\)\s+(?:inside|in)\s+render/)
      expect(nativeParsed.contracts?.ui).toContain('cm.cn')
      expect(nativeParsed.contracts?.ui).toMatch(/no raw class/i)
      expect(nativeParsed.contracts?.ui).toContain('cm.textTruncate')
      expect(nativeParsed.contracts?.ui).toContain('cm.lineClamp(1)')
      expect(nativeRaw).not.toContain('theme.css')
      expect(nativeRaw).not.toContain('index.css')
      expect(nativeRaw).not.toContain('@utility')
      expect(nativeRaw).not.toContain('.css')

      // 4. API-only and static outputs: ZERO web ClassMap CSS injection.
      const apiOnlyRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'ledger-api',
          type: 'api',
          packages: ['@molecule/api-database-sqlite'],
        }),
        regFile,
      )
      expect(apiOnlyRaw).not.toContain('theme.css')
      expect(apiOnlyRaw).not.toContain('@utility')
      expect(apiOnlyRaw).not.toContain('AppStyles')
      expect(apiOnlyRaw).not.toContain('getClassMap')

      const staticOnlyRaw = compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'ledger-docs',
          type: 'static',
          framework: 'none',
          packages: ['@molecule/api-static-site'],
        }),
        regFile,
      )
      expect(staticOnlyRaw).not.toContain('theme.css')
      expect(staticOnlyRaw).not.toContain('@utility')
      expect(staticOnlyRaw).not.toContain('AppStyles')
      expect(staticOnlyRaw).not.toContain('getClassMap')

      // 5. Compile documented ClassMap examples against real @molecule/app-ui + AppColors/AppStyles
      //    (falling back to sibling molecule source or a faithful in-test .d.ts in isolated suites)
      //    and verify nonexistent calls (`cm.truncate()`, `cm.textTruncate()`, unregistered appStyle) fail tsc!
      const workspaceParent = join(import.meta.dirname, '..', '..', '..', '..')
      const installedUiEntry = join(
        workspaceParent,
        'node_modules',
        '@molecule',
        'app-ui',
        'dist',
        'index.d.ts',
      )
      const siblingUiEntry = join(
        workspaceParent,
        'molecule',
        'packages',
        'app',
        'core',
        'ui',
        'src',
        'index.ts',
      )
      const compileDir = join(dir, 'ts-check')
      mkdirSync(compileDir, { recursive: true })
      let uiEntry: string
      if (existsSync(installedUiEntry)) {
        uiEntry = installedUiEntry
      } else if (existsSync(siblingUiEntry)) {
        uiEntry = siblingUiEntry
      } else {
        uiEntry = join(compileDir, 'app-ui-fallback.d.ts')
        writeFileSync(
          uiEntry,
          [
            'export interface AppColors {}',
            'export interface AppStyles {}',
            'export type ColorName = keyof AppColors | "primary" | "secondary" | "surface" | "error";',
            'export type AppStyleName = keyof AppStyles;',
            'export interface UIClassMap {',
            '  cn(...classes: Array<string | false | null | undefined>): string;',
            '  readonly textTruncate: string;',
            '  lineClamp(lines: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | "none"): string;',
            '  bgColor(color: ColorName, alpha?: number): string;',
            '  appStyle(name: AppStyleName): string;',
            '}',
            'export declare function getClassMap(): UIClassMap;',
          ].join('\n'),
        )
      }
      const colorsDts = join(compileDir, 'app-colors.d.ts')
      const stylesDts = join(compileDir, 'app-styles.d.ts')
      const goodFile = join(compileDir, 'good.ts')
      const badFile = join(compileDir, 'bad.ts')
      writeFileSync(
        colorsDts,
        "declare module '@molecule/app-ui' {\n  interface AppColors { accent: true }\n}\nexport {}\n",
      )
      writeFileSync(
        stylesDts,
        "declare module '@molecule/app-ui' {\n  interface AppStyles { 'hero-glow': true }\n}\nexport {}\n",
      )
      writeFileSync(
        goodFile,
        [
          "import { getClassMap } from '@molecule/app-ui'",
          'export function renderClasses(): string {',
          '  const cm = getClassMap()',
          "  return cm.cn(cm.textTruncate, cm.lineClamp(1), cm.bgColor('accent'), cm.appStyle('hero-glow'))",
          '}',
        ].join('\n'),
      )
      writeFileSync(
        badFile,
        [
          "import { getClassMap } from '@molecule/app-ui'",
          'export function broken(): string {',
          '  const cm = getClassMap()',
          "  return cm.cn(cm.truncate(), cm.textTruncate(), cm.appStyle('missing-style'))",
          '}',
        ].join('\n'),
      )
      const compilerOpts: ts.CompilerOptions = {
        noEmit: true,
        strict: true,
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext,
        skipLibCheck: true,
        paths: { '@molecule/app-ui': [uiEntry] },
      }
      const goodProg = ts.createProgram([colorsDts, stylesDts, goodFile], compilerOpts)
      const goodDiags = ts
        .getPreEmitDiagnostics(goodProg)
        .filter((d) => d.file?.fileName === goodFile)
      expect(goodDiags.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))).toEqual([])

      const badProg = ts.createProgram([colorsDts, stylesDts, badFile], compilerOpts)
      const badCodes = ts
        .getPreEmitDiagnostics(badProg)
        .filter((d) => d.file?.fileName === badFile)
        .map((d) => d.code)
      expect(badCodes).toContain(2339) // Property 'truncate' does not exist
      expect(badCodes).toContain(2349) // Expression is not callable ('textTruncate')
      expect(badCodes).toContain(2345) // Unregistered AppStyles key
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
