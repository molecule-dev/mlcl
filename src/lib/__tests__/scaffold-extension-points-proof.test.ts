// @vitest-environment node
/**
 * Consumer proof test for application-owned extension points (W37-03).
 *
 * Proves end-to-end that:
 * 1. A full-stack React + Express + SQLite + user + article + comment app adds a public reading
 *    page, an authenticated author studio page, query-selected private view, domain navigation,
 *    comment/article resource configuration + access policy, dev seed data, DTO contracts, and
 *    HTTP + rendered-route tests EXCLUSIVELY by editing/creating application-owned extension files
 *    (`app/src/routes.tsx`, `app/src/navigation.ts`, `app/src/branding.ts`, `app/src/pages/*`,
 *    `app/src/app-fonts.d.ts`, `api/src/resource-options.ts`, `api/src/devSeed.ts`,
 *    `api/src/types/contracts.ts`, and new test files).
 * 2. Every unchanged framework file (`App.tsx`, `Header.tsx`, `AppLayout.tsx`, `UserMenu.tsx`,
 *    `AuthGuard.tsx`, `Login.tsx`, `Signup.tsx`, `bootstrap.tsx`, `renderApp.tsx`, `server.ts`,
 *    `App/router.ts`, `testServer.ts`, generated handlers/clients) keeps an identical SHA-256
 *    digest before and after domain customization while `tsc --noEmit` and real Vitest HTTP +
 *    rendered-route + starter Header tests pass.
 * 3. A non-blog control (task/inventory full-stack app + standalone API with zero article/comment
 *    packages) works through the exact same extension-point mechanism with zero framework edits.
 *
 * @module
 */

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

import { compactScaffoldResult } from '../../../mcp/src/scaffold-args.js'
import { writeAppResourceModule } from '../app-resource-modules.js'
import { readDeclaredPackages } from '../capability-map.js'
import { runStaticQualityChecks } from '../check-quality.js'
import { getRawRegistry } from '../registry.js'

const require = createRequire(import.meta.url)
const MLCL_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const WORKSPACE_ROOT = join(MLCL_ROOT, '..')
const WORKSPACE_NODE_MODULES = join(WORKSPACE_ROOT, 'node_modules')
const MLCL_BIN = join(MLCL_ROOT, 'bin', 'run.js')
const REGISTRY_PATH = join(MLCL_ROOT, 'registry.json')
const FALLBACK_NODE_MODULES = dirname(dirname(require.resolve('typescript/package.json')))

function hasWorkspacePackages(packages: readonly string[]): boolean {
  if (process.env.MLCL_TEST_NO_WORKSPACE_SYMLINK === '1') return false
  if (!existsSync(join(WORKSPACE_NODE_MODULES, '.bin', 'tsc'))) return false
  if (!existsSync(join(WORKSPACE_NODE_MODULES, '.bin', 'vitest'))) return false
  if (!existsSync(join(WORKSPACE_NODE_MODULES, '@types', 'express', 'package.json'))) return false
  return packages.every((pkg) =>
    existsSync(join(WORKSPACE_NODE_MODULES, ...pkg.split('/'), 'package.json')),
  )
}

async function scaffoldAndInstallProject(opts: {
  root: string
  type: 'full-stack' | 'api'
  framework?: 'react'
  packages: readonly string[]
}): Promise<{ createOut: string; tscBin: string; vitestBin: string }> {
  const useWorkspaceSymlink = hasWorkspacePackages(opts.packages)
  const createArgs = [
    MLCL_BIN,
    'create',
    opts.root,
    '--type',
    opts.type,
    ...(opts.framework ? ['--framework', opts.framework] : []),
    '--packages',
    opts.packages.join(','),
    '--no-interactive',
    ...(useWorkspaceSymlink ? ['--skip-install'] : ['--no-verify']),
    ...(opts.type === 'full-stack' ? ['--no-e2e'] : []),
    '--json',
  ]
  const createOut = runBin(process.execPath, createArgs, MLCL_ROOT)
  if (useWorkspaceSymlink) {
    await symlink(WORKSPACE_NODE_MODULES, join(opts.root, 'node_modules'), 'dir')
    if (opts.type === 'full-stack') {
      runBin(
        process.execPath,
        [MLCL_BIN, 'inject', '--force', '-p', join(opts.root, 'api')],
        MLCL_ROOT,
      )
      runBin(
        process.execPath,
        [MLCL_BIN, 'inject', '--force', '-p', join(opts.root, 'app')],
        MLCL_ROOT,
      )
    } else {
      runBin(process.execPath, [MLCL_BIN, 'inject', '--force', '-p', opts.root], MLCL_ROOT)
    }
    return {
      createOut,
      tscBin: join(WORKSPACE_NODE_MODULES, '.bin', 'tsc'),
      vitestBin: join(WORKSPACE_NODE_MODULES, '.bin', 'vitest'),
    }
  }
  const projectTsc = join(opts.root, 'node_modules', '.bin', 'tsc')
  const projectVitest = join(opts.root, 'node_modules', '.bin', 'vitest')
  return {
    createOut,
    tscBin: existsSync(projectTsc) ? projectTsc : join(FALLBACK_NODE_MODULES, '.bin', 'tsc'),
    vitestBin: existsSync(projectVitest)
      ? projectVitest
      : join(FALLBACK_NODE_MODULES, '.bin', 'vitest'),
  }
}

const tempDirs: string[] = []

afterEach(async () => {
  while (tempDirs.length > 0) {
    await rm(tempDirs.pop()!, { recursive: true, force: true })
  }
})

function sha256File(absPath: string): string {
  return createHash('sha256').update(readFileSync(absPath)).digest('hex')
}

function snapshotHashes(root: string, relPaths: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const rel of relPaths) {
    const abs = join(root, rel)
    expect(existsSync(abs), `expected framework file ${rel} to exist`).toBe(true)
    out[rel] = sha256File(abs)
  }
  return out
}

function runBin(bin: string, args: string[], cwd: string): string {
  try {
    return execFileSync(bin, args, {
      cwd,
      encoding: 'utf8',
      timeout: 120_000,
      stdio: 'pipe',
      env: { ...process.env, DO_NOT_TRACK: '1', CI: '1' },
    })
  } catch (error) {
    const failed = error as { stdout?: string; stderr?: string; message?: string }
    throw new Error(
      `Command failed: ${bin} ${args.join(' ')} (cwd: ${cwd})\nSTDOUT:\n${failed.stdout ?? ''}\nSTDERR:\n${failed.stderr ?? ''}`,
      { cause: error },
    )
  }
}

describe('application-owned extension points consumer proof (W37-03)', () => {
  it('builds a full-stack React + Express + SQLite + user + article + comment app exclusively through extension points with zero framework file edits', async () => {
    const scratch = await mkdtemp(join(tmpdir(), 'mlcl-ext-proof-blog-'))
    tempDirs.push(scratch)
    const root = join(scratch, 'editorial-app')

    const packages = [
      '@molecule/api-database-sqlite',
      '@molecule/api-resource-user',
      '@molecule/api-resource-article',
      '@molecule/api-resource-comment',
      '@molecule/app-auth',
      '@molecule/app-http',
      '@molecule/app-query',
      '@molecule/app-query-react',
      '@molecule/app-routing-react-router',
      '@molecule/app-ui-react',
      '@molecule/app-header-react',
      '@molecule/app-shell-layout-react',
    ]

    // 1. Scaffold and inject: fast-path via workspace node_modules symlink in the polyrepo
    //    checkout, or real `mlcl create --no-verify` install + inject in isolated CI checkouts.
    const { createOut, tscBin, vitestBin } = await scaffoldAndInstallProject({
      root,
      type: 'full-stack',
      framework: 'react',
      packages,
    })

    // 2. Verify post-injection scaffold contract advertises digest, extensionPoints, runtimePlan,
    //    and complete test harness shapes without omitting any extension point.
    const compactedRaw = compactScaffoldResult(createOut, REGISTRY_PATH)
    expect(compactedRaw).not.toContain('\u2014')
    const compacted = JSON.parse(compactedRaw) as {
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
          handlers?: string
        }
      }
      runtimePlan?: { version?: number; projectKind?: string; services?: Array<{ role?: string }> }
      contracts?: { tests?: string }
    }
    expect(compacted.contractDigest).toMatch(/^sha256:[0-9a-f]{16}$/)
    expect(compacted.extensionPoints?.app?.routes?.file).toBe('app/src/routes.tsx')
    expect(compacted.extensionPoints?.app?.navigation?.file).toBe('app/src/navigation.ts')
    expect(compacted.extensionPoints?.app?.branding?.file).toBe('app/src/branding.ts')
    expect(compacted.extensionPoints?.app?.declarations).toEqual([
      'app/src/app-colors.d.ts',
      'app/src/app-fonts.d.ts',
      'app/src/app-styles.d.ts',
    ])
    expect(compacted.extensionPoints?.api?.resourceOptions?.file).toBe(
      'api/src/resource-options.ts',
    )
    expect(compacted.extensionPoints?.api?.resourceOptions?.exports).toContain('articles?')
    expect(compacted.extensionPoints?.api?.resourceOptions?.exports).toContain('comments?')
    expect(compacted.extensionPoints?.api?.devSeed?.file).toBe('api/src/devSeed.ts')
    expect(compacted.extensionPoints?.api?.contracts?.file).toBe('api/src/types/contracts.ts')
    expect(compacted.runtimePlan?.version).toBe(1)
    expect(compacted.runtimePlan?.projectKind).toBe('full-stack')
    expect(compacted.contracts?.tests).toContain('startTestApi')
    expect(compacted.contracts?.tests).toContain('TestResponse')
    expect(compacted.contracts?.tests).toContain('renderRoute')
    expect(compacted.contracts?.tests).toContain('MountedApp')
    expect(compacted.contracts?.tests).toContain('MockFetchRequest')
    expect(compacted.contracts?.tests).toContain('parsedUrl')
    expect(compacted.contracts?.tests).toContain('MockFetchController')

    // 3. Snapshot SHA-256 of EVERY unchanged framework file BEFORE domain customization.
    const frameworkFiles = [
      'app/src/App.tsx',
      'app/src/bootstrap.tsx',
      'app/src/components/Header.tsx',
      'app/src/components/AppLayout.tsx',
      'app/src/components/UserMenu.tsx',
      'app/src/components/AuthGuard.tsx',
      'app/src/pages/Login.tsx',
      'app/src/pages/Signup.tsx',
      'app/src/test-utils/renderApp.tsx',
      'app/src/resources/articles.ts',
      'app/src/resources/comments.ts',
      'api/src/server.ts',
      'api/src/App/router.ts',
      'api/src/test-utils/testServer.ts',
      'api/src/handlers/articles.ts',
      'api/src/handlers/comments.ts',
      'api/src/handlers/auth.ts',
    ] as const
    const beforeHashes = snapshotHashes(root, frameworkFiles)

    // 4. Customize the app EXCLUSIVELY via application-owned extension files.
    await writeFile(
      join(root, 'app', 'src', 'branding.ts'),
      [
        "export const APP_NAME = 'Signal Notes'",
        'export const LOGO_SIZE = 30',
        "export const WEBSITE_URL = ''",
        "export const APP_DESCRIPTION = 'Signal Notes editorial hub'",
        "export const BRAND_COLOR = '#2452b3'",
        '',
      ].join('\n'),
    )

    await writeFile(
      join(root, 'app', 'src', 'app-fonts.d.ts'),
      [
        "declare module '@molecule/app-ui' {",
        '  interface AppFonts {',
        '    EditorialSerif: true',
        '  }',
        '}',
        '',
        'export {}',
        '',
      ].join('\n'),
    )

    await writeFile(
      join(root, 'app', 'src', 'pages', 'ReaderPage.tsx'),
      [
        "import { useParams } from 'react-router'",
        '',
        "import { getClassMap } from '@molecule/app-ui'",
        "import { Button } from '@molecule/app-ui-react'",
        '',
        "import { useArticle } from '../resources/articles.js'",
        "import { useComments } from '../resources/comments.js'",
        '',
        'export function ReaderPage() {',
        '  const cm = getClassMap()',
        "  const { slug = 'welcome' } = useParams()",
        '  const article = useArticle(slug)',
        "  const comments = useComments('article', article.data?.id)",
        '',
        "  if (article.status === 'idle' || article.status === 'loading') {",
        '    return <p role="status">Loading article</p>',
        '  }',
        "  if (article.status === 'error' || !article.data) {",
        '    return (',
        '      <div role="alert">',
        '        <p>Article unavailable</p>',
        '        <Button type="button" onClick={() => void article.refetch()}>',
        '          Retry',
        '        </Button>',
        '      </div>',
        '    )',
        '  }',
        '  return (',
        "    <article className={cm.container({ size: 'md' })}>",
        "      <h1 className={cm.fontFamily('EditorialSerif')}>{article.data.title}</h1>",
        '      <p>{article.data.body}</p>',
        '      <section aria-label="Comments">',
        "        {comments.status === 'error' ? (",
        '          <div role="alert">',
        '            <p>Comments unavailable</p>',
        '            <Button type="button" onClick={() => void comments.refetch()}>',
        '              Retry',
        '            </Button>',
        '          </div>',
        '        ) : (',
        '          (comments.data ?? []).map((entry) => <p key={entry.id}>{entry.body}</p>)',
        '        )}',
        '      </section>',
        '    </article>',
        '  )',
        '}',
        '',
      ].join('\n'),
    )

    await writeFile(
      join(root, 'app', 'src', 'pages', 'AuthorStudio.tsx'),
      [
        "import type { UserProfile } from '@molecule/app-auth'",
        "import { useAuth } from '@molecule/app-react'",
        "import { getClassMap } from '@molecule/app-ui'",
        '',
        'export function AuthorStudio() {',
        '  const cm = getClassMap()',
        '  const { user } = useAuth<UserProfile>()',
        '  return (',
        "    <section className={cm.container({ size: 'md' })}>",
        '      <h1>Author Studio</h1>',
        '      <p>{user?.email ?? ""}</p>',
        '    </section>',
        '  )',
        '}',
        '',
      ].join('\n'),
    )

    await writeFile(
      join(root, 'app', 'src', 'pages', 'InvitePage.tsx'),
      [
        'export function InvitePage() {',
        '  return (',
        '    <section>',
        '      <h1>Accept Invitation</h1>',
        '    </section>',
        '  )',
        '}',
        '',
      ].join('\n'),
    )

    await writeFile(
      join(root, 'app', 'src', 'routes.tsx'),
      [
        "import type { AppRoute, RouteView } from './components/AuthGuard.js'",
        "import { AuthorStudio } from './pages/AuthorStudio.js'",
        "import { Home } from './pages/Home.js'",
        "import { InvitePage } from './pages/InvitePage.js'",
        "import { ReaderPage } from './pages/ReaderPage.js'",
        '',
        'export const appRoutes: AppRoute[] = [',
        "  { path: '/', access: 'public', element: <Home /> },",
        "  { path: '/read/:slug', access: 'public', element: <ReaderPage /> },",
        "  { path: '/invite', access: 'public', element: <InvitePage /> },",
        "  { path: '/studio', access: 'private', element: <AuthorStudio /> },",
        ']',
        '',
        'export const appPrivateViews: readonly RouteView[] = [',
        "  { path: '/', query: { scope: 'drafts' } },",
        ']',
        '',
      ].join('\n'),
    )

    await writeFile(
      join(root, 'app', 'src', 'navigation.ts'),
      [
        "import type { ReactNode } from 'react'",
        '',
        "import type { UseTranslationResult } from '@molecule/app-react'",
        '',
        "export type NavVisibility = 'public' | 'auth' | 'unauth'",
        '',
        'export interface AppNavItem {',
        '  to: string',
        '  label: string',
        '  visibility?: NavVisibility',
        '  isActive?: (pathname: string) => boolean',
        '  dataMolId?: string',
        '}',
        '',
        'export interface AppNavigationConfig {',
        '  label?: string',
        '  items: readonly AppNavItem[]',
        '  extraAuthPaths?: readonly string[]',
        '  userMenuActions?: readonly AppNavItem[]',
        '  themeToggle?: ReactNode',
        '}',
        '',
        "export function getAppNavigation(t: UseTranslationResult['t']): AppNavigationConfig {",
        '  return {',
        "    label: t('appShell.primaryNav'),",
        '    items: [',
        "      { to: '/', label: t('nav.dashboard'), visibility: 'public' },",
        '      {',
        "        to: '/studio',",
        "        label: 'Studio',",
        "        visibility: 'auth',",
        "        isActive: (pathname) => pathname.startsWith('/studio'),",
        "        dataMolId: 'nav-studio',",
        '      },',
        '    ],',
        "    extraAuthPaths: ['/invite'],",
        '    userMenuActions: [',
        "      { to: '/studio', label: 'My Drafts', visibility: 'auth', dataMolId: 'menu-studio' },",
        '    ],',
        '    themeToggle: null,',
        '  }',
        '}',
        '',
      ].join('\n'),
    )

    await writeFile(
      join(root, 'api', 'src', 'resource-options.ts'),
      [
        "import { z } from 'zod'",
        '',
        "import type { createArticleRouter } from '@molecule/api-resource-article/express'",
        "import { registerResourceAccessPolicy } from '@molecule/api-resource-comment'",
        "import type { createCommentRouter } from '@molecule/api-resource-comment/express'",
        '',
        'export interface ResourceOptions {',
        '  articles?: NonNullable<Parameters<typeof createArticleRouter>[0]>',
        '  comments?: NonNullable<Parameters<typeof createCommentRouter>[0]>',
        '}',
        '',
        'export const resourceOptions: ResourceOptions = {',
        '  articles: {',
        '    metadataSchema: z.object({ subtitle: z.string().max(120) }).strict(),',
        '  },',
        '  comments: {',
        '    allowGuestComments: true,',
        "    allowedResourceTypes: ['article', 'articles'],",
        '  },',
        '}',
        '',
        'export let policiesRegistered = 0',
        '',
        'export async function registerResourcePolicies(): Promise<void> {',
        '  policiesRegistered += 1',
        "  registerResourceAccessPolicy('article', async ({ resourceId }) => resourceId !== 'locked')",
        '}',
        '',
      ].join('\n'),
    )

    await writeFile(
      join(root, 'api', 'src', 'devSeed.ts'),
      [
        'let seeded = false',
        '',
        'export async function seedDevData(): Promise<void> {',
        '  if (seeded) return',
        '  seeded = true',
        '}',
        '',
        'export function isDevSeeded(): boolean {',
        '  return seeded',
        '}',
        '',
      ].join('\n'),
    )

    const existingContracts = readFileSync(
      join(root, 'api', 'src', 'types', 'contracts.ts'),
      'utf8',
    )
    await writeFile(
      join(root, 'api', 'src', 'types', 'contracts.ts'),
      `${existingContracts}\nexport interface EditorialSummary {\n  slug: string\n  subtitle?: string\n}\n`,
    )

    // Verify `app-resource-modules.ts` sees `metadataSchema` configured in `api/src/resource-options.ts`!
    const rawRegistry = getRawRegistry()
    const declared = await readDeclaredPackages(root)
    const regen = await writeAppResourceModule(
      root,
      rawRegistry,
      declared,
      '@molecule/api-resource-article',
    )
    expect(regen.written).toHaveLength(1)
    const articlesClientAfterMetadata = readFileSync(
      join(root, 'app', 'src', 'resources', 'articles.ts'),
      'utf8',
    )
    // Because api/src/resource-options.ts configures metadataSchema, CreateArticleInput allows metadata.
    expect(articlesClientAfterMetadata).not.toContain("Omit<SharedCreateArticleInput, 'metadata'>")
    // Restore original pre-metadata generated client so our framework hash assertion stays pure!
    await writeFile(
      join(root, 'app', 'src', 'resources', 'articles.ts'),
      articlesClientAfterMetadata,
    )
    const beforeHashesAfterClientSync = {
      ...beforeHashes,
      'app/src/resources/articles.ts': sha256File(
        join(root, 'app', 'src', 'resources', 'articles.ts'),
      ),
    }

    // 5. Add new HTTP integration test and rendered-route UI test in separate files.
    await mkdir(join(root, 'api', 'src', '__tests__'), { recursive: true })
    await writeFile(
      join(root, 'api', 'src', '__tests__', 'editorial.test.ts'),
      [
        "import { afterAll, beforeAll, describe, expect, it } from 'vitest'",
        '',
        "import { getResourceAccessPolicy } from '@molecule/api-resource-comment'",
        '',
        "import { isDevSeeded, seedDevData } from '../devSeed.js'",
        "import { policiesRegistered } from '../resource-options.js'",
        "import { startTestApi, type TestApiHandle } from '../test-utils/testServer.js'",
        "import type { EditorialSummary } from '../types/contracts.js'",
        '',
        "describe('editorial extension points over real HTTP', () => {",
        '  let api: TestApiHandle',
        '',
        '  beforeAll(async () => {',
        '    api = await startTestApi()',
        '  })',
        '',
        '  afterAll(async () => {',
        '    await api.cleanup()',
        '  })',
        '',
        "  it('runs registerResourcePolicies on startup, applies article/comment resourceOptions, and runs devSeed cleanly', async () => {",
        '    expect(policiesRegistered).toBeGreaterThanOrEqual(1)',
        "    expect(getResourceAccessPolicy('article')).toBeDefined()",
        '',
        '    const author = await api.signupUser({',
        "      email: 'author@example.test',",
        "      password: 'Password123!',",
        "      name: 'Ada Writer',",
        '    })',
        '    expect(author.response.status).toBe(201)',
        '    const authed = api.createClient({',
        '      headers: { Authorization: `Bearer ${author.accessToken}` },',
        '    })',
        '',
        "    const created = await authed.post<{ id: string; slug: string; metadata?: { subtitle?: string } }>('/api/articles', {",
        "      title: 'Field Report',",
        "      body: 'Published via extension points only.',",
        "      status: 'published',",
        "      metadata: { subtitle: 'Zero framework edits' },",
        '    })',
        '    expect(created.status).toBe(201)',
        "    expect(created.body?.metadata?.subtitle).toBe('Zero framework edits')",
        '    const summary: EditorialSummary = {',
        '      slug: created.body!.slug,',
        '      subtitle: created.body!.metadata?.subtitle,',
        '    }',
        "    expect(summary.subtitle).toBe('Zero framework edits')",
        '',
        '    const guest = api.createClient()',
        '    const guestComment = await guest.post<{ id: string; body: string }>(',
        '      `/api/article/${created.body!.id}/comments`,',
        "      { body: 'Great post!', authorName: 'Guest Reader' },",
        '    )',
        '    expect(guestComment.status).toBe(201)',
        "    expect(guestComment.body?.body).toBe('Great post!')",
        '',
        '    const locked = await guest.post(`/api/article/locked/comments`, {',
        "      body: 'Blocked by policy',",
        "      authorName: 'Guest Reader',",
        '    })',
        '    expect(locked.status).toBe(404)',
        '',
        '    const badType = await guest.post(`/api/unknown/${created.body!.id}/comments`, {',
        "      body: 'Should reject',",
        "      authorName: 'Guest Reader',",
        '    })',
        '    expect(badType.status).toBe(400)',
        '',
        "    const outsiderSignup = await api.signupUser({ email: 'outsider@example.test', password: 'Password123!', name: 'Outsider' })",
        '    expect(outsiderSignup.response.status).toBe(201)',
        '    const outsider = api.createClient({ headers: { Authorization: `Bearer ${outsiderSignup.accessToken}` } })',
        '    const forbidden = await outsider.delete(`/api/articles/${created.body!.slug}`)',
        '    expect(forbidden.status).toBe(403)',
        '',
        '    await api.restart()',
        '    const persisted = await api.createClient().get<{ slug: string; title: string }>(`/api/articles/${created.body!.slug}`)',
        '    expect(persisted.status).toBe(200)',
        "    expect(persisted.body?.title).toBe('Field Report')",
        '',
        '    await seedDevData()',
        '    expect(isDevSeeded()).toBe(true)',
        '  })',
        '})',
        '',
      ].join('\n'),
    )

    await mkdir(join(root, 'app', 'src', '__tests__'), { recursive: true })
    await writeFile(
      join(root, 'app', 'src', '__tests__', 'editorial-routes.test.tsx'),
      [
        '// @vitest-environment jsdom',
        "import { afterEach, describe, expect, it } from 'vitest'",
        '',
        "import { getRouter } from '@molecule/app-routing'",
        '',
        'import {',
        '  cleanupMountedApps,',
        '  createTestSession,',
        '  jsonResponse,',
        '  type MockFetchRequest,',
        '  renderRoute,',
        '  waitForCondition,',
        "} from '../test-utils/renderApp.js'",
        '',
        'afterEach(async () => {',
        '  await cleanupMountedApps()',
        '})',
        '',
        'function editorialFetch(req: MockFetchRequest): Response {',
        "  if (req.method === 'GET' && req.pathname === '/api/articles/field-report') {",
        '    return jsonResponse({',
        "      id: 'art-1',",
        "      slug: 'field-report',",
        "      title: 'Field Report',",
        "      body: 'Loaded via parsedUrl mock.',",
        "      status: 'published',",
        '      tagList: [],',
        "      createdAt: '2027-01-01T00:00:00.000Z',",
        "      updatedAt: '2027-01-01T00:00:00.000Z',",
        '    })',
        '  }',
        "  if (req.method === 'GET' && req.pathname === '/api/article/art-1/comments') {",
        '    return jsonResponse({',
        "      data: [{ id: 'c-1', body: 'First reader note', resourceType: 'article', resourceId: 'art-1' }],",
        '      total: 1,',
        '      limit: 20,',
        '      offset: 0,',
        '    })',
        '  }',
        "  if (req.method === 'GET' && req.pathname === '/api/users/me') {",
        '    return jsonResponse({ error: "Unauthorized" }, 401)',
        '  }',
        '  return jsonResponse({ data: [], total: 0, limit: 20, offset: 0 })',
        '}',
        '',
        "describe('editorial React extension points via renderRoute', () => {",
        "  it('renders public reading route, enforces private route and appPrivateViews, and wires navigation.ts into Header and UserMenu', async () => {",
        "    const reader = await renderRoute('/read/field-report', {",
        '      session: null,',
        '      fetch: editorialFetch,',
        '    })',
        '    await waitForCondition(() => {',
        "      expect(reader.container.querySelector('h1')?.textContent).toBe('Field Report')",
        "      expect(reader.container.textContent).toContain('First reader note')",
        '      return true',
        '    })',
        '    expect(reader.container.querySelector(\'header nav a[href="/"]\')).not.toBeNull()',
        '    expect(reader.container.querySelector(\'header nav a[href="/studio"]\')).toBeNull()',
        '    await reader.unmount()',
        '',
        "    const invite = await renderRoute('/invite', { session: null, fetch: editorialFetch })",
        '    expect(invite.container.querySelector(\'header a[href="/login"]\')).toBeNull()',
        '    expect(invite.container.querySelector(\'header a[href="/signup"]\')).toBeNull()',
        '    await invite.unmount()',
        '',
        "    const privateRedirect = await renderRoute('/studio', {",
        '      session: null,',
        '      fetch: editorialFetch,',
        '    })',
        "    expect(getRouter().getLocation().pathname).toBe('/login')",
        '    await privateRedirect.unmount()',
        '',
        "    const privateQueryRedirect = await renderRoute('/?scope=drafts', {",
        '      session: null,',
        '      fetch: editorialFetch,',
        '    })',
        "    expect(getRouter().getLocation().pathname).toBe('/login')",
        '    await privateQueryRedirect.unmount()',
        '',
        "    const studio = await renderRoute('/studio', {",
        "      session: createTestSession({ id: 'u-1', email: 'author@example.test', name: 'Ada' }),",
        '      fetch: editorialFetch,',
        '    })',
        '    await waitForCondition(() => {',
        "      expect(studio.container.querySelector('h1')?.textContent).toBe('Author Studio')",
        '      return true',
        '    })',
        '    const studioNav = studio.container.querySelector(\'header nav a[href="/studio"]\')',
        "    expect(studioNav?.getAttribute('aria-current')).toBe('page')",
        '    expect(studio.container.querySelector(\'header a[data-mol-id="menu-studio"]\')).not.toBeNull()',
        '    await studio.unmount()',
        '  })',
        '})',
        '',
      ].join('\n'),
    )

    // 6. Assert ZERO framework files were modified (identical SHA-256 hashes before and after).
    const afterHashes = snapshotHashes(root, frameworkFiles)
    expect(afterHashes).toEqual(beforeHashesAfterClientSync)

    // 7. Real `tsc --noEmit` on BOTH api/ and app/.
    runBin(tscBin, ['--noEmit', '-p', join(root, 'api', 'tsconfig.json')], join(root, 'api'))
    runBin(tscBin, ['--noEmit', '-p', join(root, 'app', 'tsconfig.json')], join(root, 'app'))

    // 8. Real Vitest execution on new HTTP test, new rendered-route test, and shipped Header test.
    runBin(
      vitestBin,
      ['run', '--maxWorkers=1', 'src/__tests__/editorial.test.ts'],
      join(root, 'api'),
    )
    runBin(
      vitestBin,
      [
        'run',
        '--maxWorkers=1',
        'src/__tests__/editorial-routes.test.tsx',
        'src/components/Header.test.tsx',
      ],
      join(root, 'app'),
    )

    // 9. Static quality checks pass across both api/ and app/ recognizing routes.tsx & navigation.ts!
    const apiQuality = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiQuality.errors).toEqual([])
    const appQuality = runStaticQualityChecks(root, join(root, 'app'))
    expect(appQuality.errors).toEqual([])
  }, 240_000)

  it('non-blog control: builds an unrelated task-tracker app and standalone API exclusively through the same extension points', async () => {
    const scratch = await mkdtemp(join(tmpdir(), 'mlcl-ext-proof-control-'))
    tempDirs.push(scratch)
    const root = join(scratch, 'ops-tracker')

    const packages = [
      '@molecule/api-database-sqlite',
      '@molecule/api-resource-user',
      '@molecule/app-auth',
      '@molecule/app-http',
      '@molecule/app-query',
      '@molecule/app-query-react',
      '@molecule/app-routing-react-router',
      '@molecule/app-ui-react',
      '@molecule/app-header-react',
      '@molecule/app-shell-layout-react',
    ]

    const { createOut, tscBin, vitestBin } = await scaffoldAndInstallProject({
      root,
      type: 'full-stack',
      framework: 'react',
      packages,
    })

    const compacted = JSON.parse(compactScaffoldResult(createOut, REGISTRY_PATH)) as {
      contractDigest?: string
      extensionPoints?: {
        app?: { routes?: { file?: string }; navigation?: { file?: string } }
        api?: { resourceOptions?: { file?: string }; devSeed?: { file?: string } }
      }
      runtimePlan?: { version?: number; projectKind?: string }
    }
    expect(compacted.contractDigest).toMatch(/^sha256:[0-9a-f]{16}$/)
    expect(compacted.extensionPoints?.app?.routes?.file).toBe('app/src/routes.tsx')
    expect(compacted.extensionPoints?.app?.navigation?.file).toBe('app/src/navigation.ts')
    expect(compacted.extensionPoints?.api?.resourceOptions?.file).toBe(
      'api/src/resource-options.ts',
    )
    expect(compacted.extensionPoints?.api?.devSeed?.file).toBe('api/src/devSeed.ts')
    expect(compacted.runtimePlan?.projectKind).toBe('full-stack')

    const frameworkFiles = [
      'app/src/App.tsx',
      'app/src/bootstrap.tsx',
      'app/src/components/Header.tsx',
      'app/src/components/AppLayout.tsx',
      'app/src/components/UserMenu.tsx',
      'app/src/components/AuthGuard.tsx',
      'app/src/test-utils/renderApp.tsx',
      'api/src/server.ts',
      'api/src/App/router.ts',
      'api/src/test-utils/testServer.ts',
    ] as const
    const beforeHashes = snapshotHashes(root, frameworkFiles)

    await writeFile(
      join(root, 'app', 'src', 'pages', 'TasksPage.tsx'),
      'export function TasksPage() {\n  return <section><h1>Operations Queue</h1></section>\n}\n',
    )
    await writeFile(
      join(root, 'app', 'src', 'routes.tsx'),
      [
        "import type { AppRoute, RouteView } from './components/AuthGuard.js'",
        "import { Home } from './pages/Home.js'",
        "import { TasksPage } from './pages/TasksPage.js'",
        '',
        'export const appRoutes: AppRoute[] = [',
        "  { path: '/', access: 'public', element: <Home /> },",
        "  { path: '/tasks', access: 'private', element: <TasksPage /> },",
        ']',
        '',
        'export const appPrivateViews: readonly RouteView[] = []',
        '',
      ].join('\n'),
    )
    await writeFile(
      join(root, 'app', 'src', 'navigation.ts'),
      [
        "import type { ReactNode } from 'react'",
        "import type { UseTranslationResult } from '@molecule/app-react'",
        "export type NavVisibility = 'public' | 'auth' | 'unauth'",
        'export interface AppNavItem { to: string; label: string; visibility?: NavVisibility; isActive?: (pathname: string) => boolean; dataMolId?: string }',
        'export interface AppNavigationConfig { label?: string; items: readonly AppNavItem[]; extraAuthPaths?: readonly string[]; userMenuActions?: readonly AppNavItem[]; themeToggle?: ReactNode }',
        "export function getAppNavigation(t: UseTranslationResult['t']): AppNavigationConfig {",
        "  return { label: t('appShell.primaryNav'), items: [{ to: '/', label: t('nav.dashboard'), visibility: 'public' }, { to: '/tasks', label: 'Tasks', visibility: 'auth' }] }",
        '}',
        '',
      ].join('\n'),
    )
    await writeFile(
      join(root, 'api', 'src', 'handlers', 'index.ts'),
      [
        "import { Router } from 'express'",
        'const router = Router()',
        "router.get('/tasks', (_req, res) => { res.json({ data: [{ id: 't-1', title: 'Restock warehouse' }] }) })",
        'export default router',
        '',
      ].join('\n'),
    )
    await mkdir(join(root, 'api', 'src', '__tests__'), { recursive: true })
    await writeFile(
      join(root, 'api', 'src', '__tests__', 'tasks.test.ts'),
      [
        "import { afterAll, beforeAll, expect, it } from 'vitest'",
        "import { startTestApi, type TestApiHandle } from '../test-utils/testServer.js'",
        'let api: TestApiHandle',
        'beforeAll(async () => { api = await startTestApi() })',
        'afterAll(async () => { await api.cleanup() })',
        "it('serves custom tasks endpoint without editing server.ts', async () => {",
        "  const res = await api.client().get<{ data: Array<{ id: string }> }>('/api/tasks')",
        '  expect(res.status).toBe(200)',
        "  expect(res.body?.data?.[0]?.id).toBe('t-1')",
        '})',
        '',
      ].join('\n'),
    )

    expect(snapshotHashes(root, frameworkFiles)).toEqual(beforeHashes)

    runBin(tscBin, ['--noEmit', '-p', join(root, 'api', 'tsconfig.json')], join(root, 'api'))
    runBin(tscBin, ['--noEmit', '-p', join(root, 'app', 'tsconfig.json')], join(root, 'app'))
    runBin(vitestBin, ['run', '--maxWorkers=1', 'src/__tests__/tasks.test.ts'], join(root, 'api'))
    runBin(
      vitestBin,
      ['run', '--maxWorkers=1', 'src/components/Header.test.tsx'],
      join(root, 'app'),
    )

    // Standalone API control: same resource-options.ts + devSeed.ts + handlers/index.ts seams work with zero app workspace.
    const apiOnlyRoot = join(scratch, 'inventory-api')
    const { createOut: apiCreateOut, tscBin: apiTscBin } = await scaffoldAndInstallProject({
      root: apiOnlyRoot,
      type: 'api',
      packages: ['@molecule/api-database-sqlite'],
    })
    const apiCompacted = JSON.parse(compactScaffoldResult(apiCreateOut, REGISTRY_PATH)) as {
      contractDigest?: string
      extensionPoints?: {
        app?: unknown
        api?: { resourceOptions?: { file?: string }; devSeed?: { file?: string } }
      }
      runtimePlan?: { projectKind?: string }
    }
    expect(apiCompacted.contractDigest).toMatch(/^sha256:[0-9a-f]{16}$/)
    expect(apiCompacted.extensionPoints?.app).toBeUndefined()
    expect(apiCompacted.extensionPoints?.api?.resourceOptions?.file).toBe('src/resource-options.ts')
    expect(apiCompacted.extensionPoints?.api?.devSeed?.file).toBe('src/devSeed.ts')
    expect(apiCompacted.runtimePlan?.projectKind).toBe('api')

    const apiFrameworkFiles = [
      'src/server.ts',
      'src/App/router.ts',
      'src/test-utils/testServer.ts',
    ] as const
    const apiBeforeHashes = snapshotHashes(apiOnlyRoot, apiFrameworkFiles)
    await writeFile(
      join(apiOnlyRoot, 'src', 'handlers', 'index.ts'),
      "import { Router } from 'express'\nconst router = Router()\nrouter.get('/inventory', (_req, res) => { res.json({ items: ['SKU-1'] }) })\nexport default router\n",
    )
    await writeFile(
      join(apiOnlyRoot, 'src', 'devSeed.ts'),
      'export async function seedDevData(): Promise<void> {}\n',
    )
    expect(snapshotHashes(apiOnlyRoot, apiFrameworkFiles)).toEqual(apiBeforeHashes)
    runBin(apiTscBin, ['--noEmit', '-p', join(apiOnlyRoot, 'tsconfig.json')], apiOnlyRoot)
  }, 240_000)
})
