import { execFile } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import type * as FsPromises from 'node:fs/promises'
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'

import type { Readable } from 'svelte/store'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const fsRaceHook = vi.hoisted(() => ({
  beforeWxWrite: null as null | ((path: string) => Promise<void> | void),
  afterReadFile: null as null | ((path: string, content: string) => Promise<void> | void),
}))

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof FsPromises>()
  return {
    ...actual,
    readFile: (async (
      file: Parameters<typeof actual.readFile>[0],
      options?: Parameters<typeof actual.readFile>[1],
    ) => {
      const content = await actual.readFile(file, options as never)
      if (fsRaceHook.afterReadFile && typeof file === 'string' && typeof content === 'string') {
        await fsRaceHook.afterReadFile(file, content)
      }
      return content
    }) as typeof actual.readFile,
    writeFile: async (
      file: Parameters<typeof actual.writeFile>[0],
      data: Parameters<typeof actual.writeFile>[1],
      options?: Parameters<typeof actual.writeFile>[2],
    ) => {
      if (
        fsRaceHook.beforeWxWrite &&
        typeof file === 'string' &&
        typeof options === 'object' &&
        options !== null &&
        'flag' in options &&
        options.flag === 'wx'
      ) {
        await fsRaceHook.beforeWxWrite(file)
      }
      return actual.writeFile(file, data, options)
    },
  }
})

import { unwrapList, unwrapSingle } from '@molecule/app-http'
import {
  configureQueryClient,
  createQueryResource,
  getQueryClient,
  resetQueryClient,
  setProvider as setQueryProvider,
} from '@molecule/app-query'
import { provider as memoryQueryProvider } from '@molecule/app-query-memory'

import {
  buildSharedResourceRuntime,
  planAppResourceModule,
  planAppResourceModules,
  reconcileProjectResourceClients,
  resourceCollection,
  resourceRecordName,
  writeAppResourceModule,
} from '../app-resource-modules.js'
import { CAPABILITY_MAP_PATH, readDeclaredPackages } from '../capability-map.js'
import { GENERATED_ROUTER_MARKER } from '../injector.js'
import { getRawRegistry } from '../registry.js'
import { removeResourceClientLint } from '../resource-client-lint.js'
import { scanResponseRecord } from '../response-record.js'
import { createAppProject, ensureAgentsMd } from '../scaffold.js'
import type { RegistryEntry } from '../schema.js'

const registry = getRawRegistry()
const QUERY = '@molecule/app-query-react'
const HTTP = '@molecule/app-http'
const ARTICLE = '@molecule/api-resource-article'
const PROJECT = '@molecule/api-resource-project'
const COMMENT = '@molecule/api-resource-comment'
const MOLECULE = join(import.meta.dirname, '..', '..', '..', '..', 'molecule', 'packages', 'app')
const SINCE = registry.packages[QUERY].decisionGuide!.resourceModules!.since

function resolveAppDecl(pkgName: string, moleculeSubpath: string): string {
  const localDist = join(MOLECULE, moleculeSubpath)
  if (existsSync(localDist)) return localDist
  const resolved = ts.resolveModuleName(
    pkgName,
    import.meta.filename,
    { module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext },
    ts.sys,
  ).resolvedModule?.resolvedFileName
  return resolved ?? localDist
}

function reactCompilePaths(): Record<string, string[]> {
  return {
    [HTTP]: [resolveAppDecl(HTTP, 'core/http/dist/index.d.ts')],
    [QUERY]: [resolveAppDecl(QUERY, 'features/query-react/dist/index.d.ts')],
    '@molecule/app-query': [resolveAppDecl('@molecule/app-query', 'core/query/dist/index.d.ts')],
    '@molecule/app-auth': [resolveAppDecl('@molecule/app-auth', 'core/auth/dist/index.d.ts')],
    react: [resolveAppDecl('react', '../../node_modules/@types/react/index.d.ts')],
  }
}

const dtsSourceCache = new Map<string, ts.SourceFile | undefined>()

function createCachedProgram(
  rootNames: readonly string[],
  options: ts.CompilerOptions,
): ts.Program {
  const host = ts.createCompilerHost(options)
  const origGetSourceFile = host.getSourceFile.bind(host)
  host.getSourceFile = (fileName, languageVersion, onError, shouldCreateNewSourceFile) => {
    if (fileName.endsWith('.d.ts') && (!root || !fileName.startsWith(root))) {
      const ver =
        typeof languageVersion === 'number' ? languageVersion : languageVersion.languageVersion
      const key = `${fileName}:${ver}`
      if (dtsSourceCache.has(key)) return dtsSourceCache.get(key)
      const sf = origGetSourceFile(fileName, languageVersion, onError, shouldCreateNewSourceFile)
      dtsSourceCache.set(key, sf)
      return sf
    }
    return origGetSourceFile(fileName, languageVersion, onError, shouldCreateNewSourceFile)
  }
  return ts.createProgram(rootNames, options, host)
}
let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'app-resource-modules-'))
})
afterEach(async () => {
  fsRaceHook.beforeWxWrite = null
  fsRaceHook.afterReadFile = null
  await rm(root, { recursive: true, force: true })
})

/** A project as `mlcl create` leaves it before its last step: two workspaces and a router. */
async function project(api: string[], app: string[], queryVersion = SINCE): Promise<void> {
  const manifest = (names: string[]): string =>
    JSON.stringify({
      dependencies: Object.fromEntries(
        names.map((name) => [name, name === QUERY ? queryVersion : '1.0.0']),
      ),
    })
  await mkdir(join(root, 'api/src/App'), { recursive: true })
  await mkdir(join(root, 'app/src'), { recursive: true })
  await writeFile(join(root, 'api/package.json'), manifest(api))
  await writeFile(join(root, 'app/package.json'), manifest(app))
  await writeFile(join(root, 'app/src/App.tsx'), 'export const App = () => <main>Desk</main>\n')
  // The generated router's own header, one mount line per resource package (`injector.ts`).
  await writeFile(
    join(root, 'api/src/App/router.ts'),
    [
      GENERATED_ROUTER_MARKER,
      '//',
      '// Mounted here — server.ts mounts this router at /api:',
      ...api
        .filter((name) => registry.packages[name]?.type === 'resource')
        .map((name) => `//   ${name} (${name.split('-').at(-1)}): GET /somewhere`),
      '//',
      'export const router = {}',
      '',
    ].join('\n'),
  )
}
const read = (path: string): Promise<string> => readFile(join(root, path), 'utf8')
const generate = async (resource: string): ReturnType<typeof writeAppResourceModule> =>
  writeAppResourceModule(root, registry, await readDeclaredPackages(root), resource)

describe('on-demand app clients for declared API resources', () => {
  it('scaffolds client commands without writing unused runtime source', async () => {
    await project([ARTICLE, PROJECT, COMMENT, '@molecule/api-resource-api-key'], [QUERY, HTTP])
    await ensureAgentsMd(root)
    expect(existsSync(join(root, 'app/src/resources'))).toBe(false)
    const guide = await read(CAPABILITY_MAP_PATH)
    expect(guide).toContain(`npx mlcl resources --package ${ARTICLE}`)
    expect(guide).toContain(`npx mlcl resources --package ${PROJECT}`)
    expect(guide).toContain(`npx mlcl resources --package ${COMMENT}`)
    expect(guide).not.toContain('npx mlcl resources --package @molecule/api-resource-api-key')
  })

  it('writes a typed client only for the selected API collection', async () => {
    await project([ARTICLE, '@molecule/api-resource-reaction', PROJECT, COMMENT], [QUERY, HTTP])
    await generate(ARTICLE)
    expect(existsSync(join(root, 'app/src/resources/projects.ts'))).toBe(false)
    const articles = await read('app/src/resources/articles.ts')
    expect(articles).toContain(
      "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
    )
    expect(articles).toContain(
      "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
    )
    // The record the API returns, not the stored row: the row's tagList is a JSON string and
    // has neither of the two fields the service adds.
    expect(articles).toContain('export interface Article {')
    expect(articles).toContain('  slug: string')
    expect(articles).toContain('  tagList: string[]')
    expect(articles).toContain('  favoritesCount: number')
    expect(articles).toContain('  favorited: boolean')
    expect(articles).not.toContain('tagList: string\n')
    expect(articles).toContain("  id: 'slug',")
    expect(articles).toContain("path: '/articles',")
    expect(articles).toContain(
      'export function useArticleTags(params: QueryParams = {}): Query<TagCount[]>',
    )
    expect(articles).toContain('export interface TagCount {')
    expect(articles).toContain("'/articles/tags'")
    expect(articles).toContain('`setArticleFavorite`')
    expect(articles).toContain('call this setter from a queued commit')

    // A non-benchmark resource: projects are addressed by id and updated with PATCH.
    await generate(PROJECT)
    const projects = await read('app/src/resources/projects.ts')
    expect(projects).toContain('const projects = scopeResource((viewer) =>')
    expect(projects).toContain('http: () => resourceHttp(viewer, getClient),')
    expect(projects).toContain(
      'createQueryResource<Project, CreateProjectInput, UpdateProjectInput>({',
    )
    expect(projects).toContain("updateMethod: 'patch',")
    expect(projects).not.toContain("  id: '")

    // Comments are a nested collection with flat item routes (/comments/:commentId).
    const commentRes = await generate(COMMENT)
    expect(commentRes.reason).toBeUndefined()
    expect(existsSync(join(root, 'app/src/resources/comments.ts'))).toBe(true)
    const comments = await read('app/src/resources/comments.ts')
    expect(comments).toContain('export function useComments(')
    expect(comments).toContain('export function useComment(')
    expect(comments).toContain(
      'export function useCommentCount(\n  resourceType: IdParam,\n  resourceId: IdParam,\n  params: QueryParams = {},\n): Query<{ count: number }>',
    )
    expect(comments).toContain('export async function createComment(')
    expect(comments).toContain('export async function updateComment(')
    expect(comments).toContain('export async function deleteComment(')

    // Reactions have no item route (collection-level POST/DELETE only), so no resource module.
    expect((await generate('@molecule/api-resource-reaction')).reason).toContain(
      'no app resource client available',
    )
    expect(existsSync(join(root, 'app/src/resources/reactions.ts'))).toBe(false)
  })

  it('omits optional feature toggle writers when the feature package is not installed', async () => {
    await project([ARTICLE], [QUERY, HTTP])
    await generate(ARTICLE)
    const articles = await read('app/src/resources/articles.ts')
    expect(articles).not.toContain('setArticleFavorite')
    expect(articles).not.toContain('/favorite')
  })

  it('imports shared contract types from app/src/types/api.d.ts instead of duplicating the interface', async () => {
    await project([ARTICLE], [QUERY, HTTP])
    await mkdir(join(root, 'api/src/types'), { recursive: true })
    await mkdir(join(root, 'app/src/types'), { recursive: true })
    await writeFile(
      join(root, 'api/src/types/contracts.ts'),
      [
        "export type { Article } from '@molecule/api-resource-article'",
        'export interface PaginatedResponse<T> { data: T[]; total: number; limit: number; offset: number }',
        '',
      ].join('\n'),
    )
    await writeFile(
      join(root, 'app/src/types/api.d.ts'),
      "export type * from '../../../api/src/types/contracts.js'\n",
    )
    await generate(ARTICLE)
    const articles = await read('app/src/resources/articles.ts')
    expect(articles).toContain("import type { Article, PaginatedResponse } from '../types/api.js'")
    expect(articles).toContain('export type { Article }')
    expect(articles).not.toContain('export interface Article {')
    expect(articles).toContain('PaginatedResponse<Article>')
    expect(articles).toContain('export interface CreateArticleInput {')
    expect(articles).toContain('  title: string')
    expect(articles).toContain('  body: string')
    expect(articles).not.toContain('export type CreateArticleInput = Partial<Article>')
    expect(articles).toContain("  preserveSlug?: boolean | 'published'")
    expect(articles).not.toContain('metadata?:')
    expect(articles).not.toContain('Parameters<ReturnType<')
    expect(existsSync(join(root, 'app/src/resources/_runtime.ts'))).toBe(true)
    // Shared runtime keeps per-resource files dramatically smaller than the legacy 9.6 KB / 12.4 KB modules.
    expect(articles.length).toBeLessThan(4_000)
  })

  it('reuses shared Create/Update input DTOs from contracts.ts and shrinks articles + comments by >50%', async () => {
    await project([ARTICLE, COMMENT], [QUERY, HTTP, '@molecule/app-auth'])
    await mkdir(join(root, 'api/src/types'), { recursive: true })
    await mkdir(join(root, 'app/src/types'), { recursive: true })
    await writeFile(
      join(root, 'api/src/types/contracts.ts'),
      [
        'export interface Article { id: string; slug: string; title: string; body: string }',
        'export interface CreateArticleInput { title: string; body: string; tagList?: string[] }',
        'export interface UpdateArticleInput { title?: string; body?: string; preserveSlug?: boolean }',
        'export interface Comment { id: string; body: string; resourceType: string; resourceId: string }',
        'export interface CreateCommentInput { body: string; parentId?: string; authorName?: string }',
        'export interface UpdateCommentInput { body: string }',
        'export interface PaginatedResponse<T> { data: T[]; total: number; limit: number; offset: number }',
        '',
      ].join('\n'),
    )
    await writeFile(
      join(root, 'app/src/types/api.d.ts'),
      "export type * from '../../../api/src/types/contracts.js'\n",
    )
    await generate(ARTICLE)
    await generate(COMMENT)
    const articles = await read('app/src/resources/articles.ts')
    const comments = await read('app/src/resources/comments.ts')
    const runtime = await read('app/src/resources/_runtime.ts')
    expect(articles).toContain('export type { Article, CreateArticleInput, UpdateArticleInput }')
    expect(articles).toContain('input: CreateArticleInput')
    expect(articles).toContain('input: UpdateArticleInput')
    expect(articles).not.toContain('Parameters<ReturnType<')
    expect(comments).toContain('export type { Comment, CreateCommentInput, UpdateCommentInput }')
    expect(comments).toContain('input: CreateCommentInput')
    expect(comments).toContain('input: UpdateCommentInput')
    expect(comments).not.toContain('Parameters<ReturnType<')
    // Legacy generated articles.ts (9.6 KB) + comments.ts (12.4 KB) was ~22 KB total.
    expect(articles.length).toBeLessThan(3_500)
    expect(comments.length).toBeLessThan(4_200)
    expect(articles.length + comments.length + runtime.length).toBeLessThan(12_000)
  })

  it('never rewrites a module the app already has, skips creating unused _runtime.ts for user-owned clients, and is stable on a second run', async () => {
    await project([ARTICLE, PROJECT], [QUERY, HTTP])
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    const mine = "export const articles = 'this app serves articles its own way'\n"
    await writeFile(join(root, 'app/src/resources/articles.ts'), mine)
    expect((await generate(ARTICLE)).kept).toEqual(['app/src/resources/articles.ts'])
    // Do not create an orphan _runtime.ts when the planned client already belongs to the user.
    expect(existsSync(join(root, 'app/src/resources/_runtime.ts'))).toBe(false)
    await generate(PROJECT)
    expect(await read('app/src/resources/articles.ts')).toBe(mine)
    expect(existsSync(join(root, 'app/src/resources/projects.ts'))).toBe(true)
    expect(existsSync(join(root, 'app/src/resources/_runtime.ts'))).toBe(true)
    expect(await read('api/src/App/router.ts')).not.toContain('resources/articles.ts')

    await writeFile(join(root, 'app/src/resources/projects.ts'), '// customised\n')
    const router = await read('api/src/App/router.ts')
    await generate(PROJECT)
    expect(await read('app/src/resources/projects.ts')).toBe('// customised\n')
    expect(await read('app/src/resources/articles.ts')).toBe(mine)
    expect(await read('api/src/App/router.ts')).toBe(router)
  })

  it('upgrades an unmodified public _runtime.ts and sibling clients cleanly when auth is added incrementally', async () => {
    const eslintTemplate = readFileSync(
      join(import.meta.dirname, '../../../templates/shared/eslint.config.js.tpl'),
      'utf8',
    )
    await project([ARTICLE, COMMENT], [QUERY, HTTP])
    await writeFile(join(root, 'app/eslint.config.js'), eslintTemplate)

    // 1. Start public: generate articles.ts + public _runtime.ts (public pass-through resourceHttp, no auth bond).
    const pubRes = await generate(ARTICLE)
    expect(pubRes.reason).toBeUndefined()
    const pubRuntime = await read('app/src/resources/_runtime.ts')
    const pubArticles = await read('app/src/resources/articles.ts')
    expect(pubRuntime).not.toContain('getAuthClient')
    expect(pubRuntime).toContain('function resourceHttp')
    expect(pubArticles).toContain('resourceHttp(viewer, getClient)')
    expect(await read('app/eslint.config.js')).toContain('"authMode": "public"')

    // 2. Add @molecule/app-auth and generate comments.ts: upgrades _runtime.ts in place, guarding
    //    both articles.ts (already wired through resourceHttp) and newly written comments.ts.
    await writeFile(
      join(root, 'app/package.json'),
      JSON.stringify({
        dependencies: {
          [QUERY]: SINCE,
          [HTTP]: '1.0.0',
          '@molecule/app-auth': '1.0.0',
        },
      }),
    )
    const authRes = await generate(COMMENT)
    expect(authRes.reason).toBeUndefined()
    expect(authRes.written.map((m) => m.path)).toEqual(['app/src/resources/comments.ts'])
    const authRuntime = await read('app/src/resources/_runtime.ts')
    const authArticles = await read('app/src/resources/articles.ts')
    const authComments = await read('app/src/resources/comments.ts')
    expect(authRuntime).toContain('getAuthClient')
    expect(authRuntime).toContain('The session changed.')
    expect(authArticles).toContain('resourceHttp(viewer, getClient)')
    expect(authComments).toContain('resourceHttp(viewer, getClient)')
    const eslintCfg = await read('app/eslint.config.js')
    expect(eslintCfg).toContain('"authMode": "authenticated"')
    expect(eslintCfg).not.toContain('"authMode": "public"')
  })

  it('preserves any hand-edited _runtime.ts untouched and backs newly generated clients with _runtime.managed.ts for guaranteed type safety and auth viewer isolation across all 5 frameworks', async () => {
    const eslintTemplate = readFileSync(
      join(import.meta.dirname, '../../../templates/shared/eslint.config.js.tpl'),
      'utf8',
    )
    await project([ARTICLE, COMMENT], [QUERY, HTTP])
    await writeFile(join(root, 'app/eslint.config.js'), eslintTemplate)
    await generate(ARTICLE)

    const runtimePath = join(root, 'app/src/resources/_runtime.ts')
    const managedRuntimePath = join(root, 'app/src/resources/_runtime.managed.ts')
    const commentsPath = join(root, 'app/src/resources/comments.ts')
    const reactFactory = registry.packages[QUERY].decisionGuide!.resourceModules!
    const authRuntimeBase = buildSharedResourceRuntime(reactFactory, true)

    await writeFile(
      join(root, 'app/package.json'),
      JSON.stringify({
        dependencies: {
          [QUERY]: SINCE,
          [HTTP]: '1.0.0',
          '@molecule/app-auth': '1.0.0',
        },
      }),
    )

    // Create a 61-sibling barrel plus every adversarial hand-edited `_runtime.ts` shape
    // (missing `resourceHttp`, `Promise<unknown>`, 3-arg `resourceHttp`, `${user && user.admin ? user.id : null}`,
    // `const user = raw?.profile`, non-generic `readPage`, and barrel-indirected incompatible types).
    // By construction, EVERY hand-edited `_runtime.ts` is preserved byte-for-byte untouched while
    // newly generated clients import `_runtime.managed.ts` with 0 TS errors and strict per-user isolation!
    const barrelDir = join(root, 'app/src/resources/barrel')
    await mkdir(barrelDir, { recursive: true })
    const barrelExports: string[] = []
    for (let i = 0; i < 61; i++) {
      await writeFile(join(barrelDir, `m${i}.ts`), `export const m${i} = ${i}\n`)
      barrelExports.push(`export * from './m${i}.js'`)
    }
    await writeFile(
      join(barrelDir, 'bad.ts'),
      [
        "import type { ResourceHttp } from '@molecule/app-query'",
        'export type Result = Awaited<Promise<unknown>>',
        'export type Transport = (v: string, getHttp: () => ResourceHttp, extra: string) => ResourceHttp',
        '',
      ].join('\n'),
    )
    barrelExports.push("export * from './bad.js'")
    await writeFile(join(barrelDir, 'index.ts'), `${barrelExports.join('\n')}\n`)

    const adversarialCustomRuntimes: Array<[string, string]> = [
      [
        'missing resourceHttp',
        `${await read('app/src/resources/_runtime.ts')}\n// user custom runtime edit\nexport const customFlag = true\n`,
      ],
      [
        'template-literal null admin fallback',
        authRuntimeBase.replace(
          /function getResourceViewer[\s\S]*?\n\}\n/,
          'function getResourceViewer(): string | null {\n  const user = getAuthClient<{ id: string; admin?: boolean }>().getState().user\n  return `${user && user.admin ? user.id : null}`\n}\n',
        ),
      ],
      [
        'profile aliased to user',
        authRuntimeBase.replace(
          /function getResourceViewer[\s\S]*?\n\}\n/,
          "function getResourceViewer(): string | null {\n  const raw = getAuthClient<{ id: string; profile?: { id: string } }>().getState().user\n  const user = raw?.profile\n  return user?.id ?? 'public'\n}\n",
        ),
      ],
      [
        'Promise<unknown> resourceHttp',
        authRuntimeBase.replace(
          /function resourceHttp[\s\S]*?\n\}\n/,
          'export async function resourceHttp(): Promise<unknown> {\n  return {}\n}\n',
        ),
      ],
      [
        '3 required args resourceHttp',
        authRuntimeBase.replace(
          /function resourceHttp[\s\S]*?\n\}\n/,
          'function resourceHttp(_v: string, getHttp: () => ResourceHttp, _extra: string): ResourceHttp {\n  return getHttp()\n}\n',
        ),
      ],
      [
        '61-sibling barrel incompatible Result',
        "import type { Result } from './barrel/index.js'\n" +
          authRuntimeBase.replace(
            /function resourceHttp[\s\S]*?\n\}\n/,
            'function resourceHttp(_v: string, getHttp: () => ResourceHttp): Result {\n  return getHttp()\n}\n',
          ),
      ],
      [
        'non-generic readPage',
        authRuntimeBase.replace(
          /function readPage<T>[\s\S]*?\n\}\n/,
          'function readPage(r: { data: unknown }, unwrap: (r: { data: unknown }) => unknown[]): PageResult<unknown> {\n  return { data: unwrap(r), total: 0, limit: 0, offset: 0 }\n}\n',
        ),
      ],
    ]

    for (const [label, customSource] of adversarialCustomRuntimes) {
      await rm(commentsPath, { force: true })
      await rm(managedRuntimePath, { force: true })
      await writeFile(runtimePath, customSource)

      const res = await generate(COMMENT)
      expect(
        res.written.map((m) => m.path),
        label,
      ).toContain('app/src/resources/comments.ts')
      // Informational managed-runtime notice MUST live in `warnings`/`diagnostics`, NEVER in
      // failure-only `reason` (which causes `mlcl resources` to print `nothing generated` and exit 1).
      expect(res.reason, label).toBeUndefined()
      expect(res.warnings?.[0], label).toContain('app/src/resources/_runtime.ts')
      expect(res.warnings?.[0], label).toContain('resourceHttp')
      expect(res.warnings?.[0], label).toContain('_runtime.managed.ts')
      expect(res.diagnostics, label).toEqual(res.warnings)
      expect(await read('app/src/resources/_runtime.ts'), label).toBe(customSource)
      expect(existsSync(managedRuntimePath), label).toBe(true)
      expect(await read('app/src/resources/comments.ts'), label).toContain('./_runtime.managed.js')
      expect(await read('app/src/resources/comments.ts'), label).not.toContain("'./_runtime.js'")
    }

    // Deleting `_runtime.managed.ts` and rerunning generation MUST recreate it even though
    // `comments.ts` itself is unchanged (preventing TS2307 / TS7006).
    await rm(managedRuntimePath)
    expect(existsSync(managedRuntimePath)).toBe(false)
    const recreatedManaged = await generate(COMMENT)
    expect(recreatedManaged.reason).toBeUndefined()
    expect(existsSync(managedRuntimePath)).toBe(true)

    // Real TypeScript compilation of `_runtime.managed.ts` + generated `comments.ts` produces 0 diagnostics.
    const httpDecl = resolveAppDecl(HTTP, 'core/http/dist/index.d.ts')
    const queryDecl = resolveAppDecl(QUERY, 'features/query-react/dist/index.d.ts')
    const coreQueryDecl = resolveAppDecl('@molecule/app-query', 'core/query/dist/index.d.ts')
    const authDecl = resolveAppDecl('@molecule/app-auth', 'core/auth/dist/index.d.ts')
    const reactDecl = resolveAppDecl('react', '../../node_modules/@types/react/index.d.ts')
    if ([httpDecl, queryDecl, coreQueryDecl, authDecl, reactDecl].every((p) => existsSync(p))) {
      const program = ts.createProgram([managedRuntimePath, commentsPath], {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext,
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        paths: {
          [HTTP]: [httpDecl],
          [QUERY]: [queryDecl],
          '@molecule/app-query': [coreQueryDecl],
          '@molecule/app-auth': [authDecl],
          react: [reactDecl],
        },
      })
      const diags = ts
        .getPreEmitDiagnostics(program)
        .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
      expect(diags).toEqual([])
    }

    // Execute `_runtime.managed.ts` with distinct authenticated users INCLUDING numeric `7` vs
    // string `'7'` (without `getSessionRevision`) to prove cache keys never collide.
    const managedRuntimeSource = await read('app/src/resources/_runtime.managed.ts')
    let activeUser: { id: string | number } = { id: 'alice' }
    const authClient = {
      getState: () => ({ status: 'authenticated', user: activeUser }),
      subscribe: () => () => {},
    }
    const authStub = {
      hasClient: () => true,
      getClient: () => authClient,
    }
    const reactStub = {
      useSyncExternalStore: (_sub: unknown, getSnap: () => string | null) => getSnap(),
    }
    const runtimeJs = ts.transpileModule(managedRuntimeSource, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText
    const runtimeExports: Record<string, unknown> = {}
    new Function('exports', 'require', runtimeJs)(runtimeExports, (spec: string) => {
      if (spec === '@molecule/app-auth') return authStub
      if (spec === 'react') return reactStub
      throw new Error(`unexpected require: ${spec}`)
    })
    const useViewer = runtimeExports.useResourceViewer as () => string | null
    const getWriter = runtimeExports.getWriteViewer as () => string
    const aliceViewer = useViewer()
    const aliceWrite = getWriter()
    activeUser = { id: 'bob' }
    const bobViewer = useViewer()
    const bobWrite = getWriter()
    expect(aliceViewer).toBeTruthy()
    expect(bobViewer).toBeTruthy()
    expect(aliceViewer).not.toBe('public')
    expect(bobViewer).not.toBe('public')
    expect(aliceViewer).not.toBe(bobViewer)
    expect(aliceWrite).toBe(aliceViewer)
    expect(bobWrite).toBe(bobViewer)

    // Numeric ID `7` vs string ID `'7'` MUST produce distinct viewer keys when session revision is absent.
    activeUser = { id: 7 }
    const num7Viewer = useViewer()
    const num7Write = getWriter()
    activeUser = { id: '7' }
    const str7Viewer = useViewer()
    const str7Write = getWriter()
    expect(num7Viewer).not.toBe(str7Viewer)
    expect(num7Write).not.toBe(str7Write)

    // Removing the last managed-runtime client cleans up `_runtime.managed.ts` while preserving
    // the user's hand-edited `_runtime.ts` untouched.
    const lastCustomRuntime = await read('app/src/resources/_runtime.ts')
    const removed = await removeResourceClientLint(root, 'app', [ARTICLE, COMMENT])
    expect(removed.deletedFiles.some((f) => f.endsWith('_runtime.managed.ts'))).toBe(true)
    expect(removed.deletedFiles.some((f) => f.endsWith('/_runtime.ts'))).toBe(false)
    expect(await read('app/src/resources/_runtime.ts')).toBe(lastCustomRuntime)

    // Also verify deleting primary `_runtime.ts` beside an unchanged generated client recreates it!
    await rm(runtimePath)
    await generate(ARTICLE)
    expect(existsSync(runtimePath)).toBe(true)
    await rm(runtimePath)
    const recreatedPrimary = await generate(ARTICLE)
    expect(recreatedPrimary.reason).toBeUndefined()
    expect(existsSync(runtimePath)).toBe(true)

    // Verify all 5 frameworks (`react`, `vue`, `solid`, `svelte`, `angular`) preserve hand-edited
    // `_runtime.ts` and ACTUALLY compile generated `_runtime.managed.ts` + client with 0 TS diagnostics.
    const frameworkConfigs: Array<[string, string, Record<string, string[]>]> = [
      ['@molecule/app-query-react', queryDecl, { react: [reactDecl] }],
      [
        '@molecule/app-query-vue',
        join(MOLECULE, 'features/query-vue/dist/index.d.ts'),
        { vue: [join(MOLECULE, '..', '..', 'node_modules/vue/dist/vue.d.ts')] },
      ],
      [
        '@molecule/app-query-solid',
        join(MOLECULE, 'features/query-solid/dist/index.d.ts'),
        { 'solid-js': [join(MOLECULE, '..', '..', 'node_modules/solid-js/types/index.d.ts')] },
      ],
      [
        '@molecule/app-query-svelte',
        join(MOLECULE, 'features/query-svelte/dist/index.d.ts'),
        {
          'svelte/store': [join(MOLECULE, '..', '..', 'node_modules/svelte/types/index.d.ts')],
        },
      ],
      [
        '@molecule/app-query-angular',
        join(MOLECULE, 'features/query-angular/dist/index.d.ts'),
        {
          '@angular/core': [
            join(MOLECULE, '..', '..', 'node_modules/@angular/core/types/core.d.ts'),
          ],
        },
      ],
    ]
    const compiledFrameworks: string[] = []
    for (const [fwQueryPkg, fwQueryDecl, extraPaths] of frameworkConfigs) {
      const fwDir = await mkdtemp(join(tmpdir(), 'mlcl-fw-managed-'))
      try {
        await mkdir(join(fwDir, 'api'), { recursive: true })
        await mkdir(join(fwDir, 'app/src/resources'), { recursive: true })
        await writeFile(
          join(fwDir, 'api/package.json'),
          JSON.stringify({ dependencies: { [ARTICLE]: '1.0.0', [COMMENT]: '1.0.0' } }),
        )
        await writeFile(
          join(fwDir, 'app/package.json'),
          JSON.stringify({
            dependencies: {
              [fwQueryPkg]: SINCE,
              [HTTP]: '1.0.0',
              '@molecule/app-auth': '1.0.0',
            },
          }),
        )
        const brokenCustom =
          "export const useResourceViewer = () => `${true ? 'a' : null}`\nexport async function resourceHttp(): Promise<unknown> { return {} }\n"
        await writeFile(join(fwDir, 'app/src/resources/_runtime.ts'), brokenCustom)
        const fwRes = await writeAppResourceModule(
          fwDir,
          registry,
          await readDeclaredPackages(fwDir),
          COMMENT,
        )
        expect(
          fwRes.written.map((m) => m.path),
          fwQueryPkg,
        ).toEqual(['app/src/resources/comments.ts'])
        expect(fwRes.reason, fwQueryPkg).toBeUndefined()
        expect(fwRes.warnings?.[0], fwQueryPkg).toContain('_runtime.managed.ts')
        expect(await readFile(join(fwDir, 'app/src/resources/_runtime.ts'), 'utf8')).toBe(
          brokenCustom,
        )
        expect(
          await readFile(join(fwDir, 'app/src/resources/comments.ts'), 'utf8'),
          fwQueryPkg,
        ).toContain('./_runtime.managed.js')

        const allDecls = [
          httpDecl,
          fwQueryDecl,
          coreQueryDecl,
          authDecl,
          ...Object.values(extraPaths).flat(),
        ]
        if (allDecls.every((p) => existsSync(p))) {
          const fwProgram = ts.createProgram(
            [
              join(fwDir, 'app/src/resources/_runtime.managed.ts'),
              join(fwDir, 'app/src/resources/comments.ts'),
            ],
            {
              target: ts.ScriptTarget.ES2022,
              module: ts.ModuleKind.NodeNext,
              moduleResolution: ts.ModuleResolutionKind.NodeNext,
              strict: true,
              noEmit: true,
              skipLibCheck: true,
              paths: {
                [HTTP]: [httpDecl],
                [fwQueryPkg]: [fwQueryDecl],
                '@molecule/app-query': [coreQueryDecl],
                '@molecule/app-auth': [authDecl],
                ...extraPaths,
              },
            },
          )
          const fwDiags = ts
            .getPreEmitDiagnostics(fwProgram)
            .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
          expect(fwDiags, fwQueryPkg).toEqual([])
          compiledFrameworks.push(fwQueryPkg)
        }
      } finally {
        await rm(fwDir, { recursive: true, force: true })
      }
    }
    if (existsSync(join(MOLECULE, 'features/query-vue/dist/index.d.ts'))) {
      expect(compiledFrameworks).toEqual([
        '@molecule/app-query-react',
        '@molecule/app-query-vue',
        '@molecule/app-query-solid',
        '@molecule/app-query-svelte',
        '@molecule/app-query-angular',
      ])
    } else {
      expect(compiledFrameworks).toEqual(['@molecule/app-query-react'])
    }

    // If the user ALSO hand-edits `_runtime.managed.ts` itself, preserve BOTH customized files
    // untouched and allocate the next uncustomized managed runtime slot (`_runtime.managed.2.ts`).
    await writeFile(runtimePath, '// custom primary\n')
    await writeFile(managedRuntimePath, '// custom managed\n')
    await rm(commentsPath, { force: true })
    const allocatedSlot2 = await generate(COMMENT)
    expect(allocatedSlot2.reason).toBeUndefined()
    expect(allocatedSlot2.written.map((m) => m.path).sort()).toEqual([
      'app/src/resources/articles.ts',
      'app/src/resources/comments.ts',
    ])
    expect(allocatedSlot2.warnings?.[0]).toContain('_runtime.ts')
    expect(allocatedSlot2.warnings?.[0]).toContain('_runtime.managed.ts')
    expect(allocatedSlot2.warnings?.[0]).toContain('_runtime.managed.2.ts')
    expect(await read('app/src/resources/_runtime.ts')).toBe('// custom primary\n')
    expect(await read('app/src/resources/_runtime.managed.ts')).toBe('// custom managed\n')
    expect(existsSync(join(root, 'app/src/resources/_runtime.managed.2.ts'))).toBe(true)
    expect(await read('app/src/resources/comments.ts')).toContain("from './_runtime.managed.2.js'")
    expect(await read('app/src/resources/articles.ts')).toContain("from './_runtime.managed.2.js'")
  })

  it('reconciles existing public resource clients and _runtime.ts when auth is added alone via reconcileProjectResourceClients', async () => {
    const eslintTemplate = readFileSync(
      join(import.meta.dirname, '../../../templates/shared/eslint.config.js.tpl'),
      'utf8',
    )
    await project([ARTICLE], [QUERY, HTTP])
    await writeFile(join(root, 'app/eslint.config.js'), eslintTemplate)
    await generate(ARTICLE)
    expect(await read('app/src/resources/_runtime.ts')).not.toContain('getAuthClient')
    expect(await read('app/src/resources/articles.ts')).toContain('resourceHttp(viewer, getClient)')

    // Add @molecule/app-auth WITHOUT adding any new resource package.
    await writeFile(
      join(root, 'app/package.json'),
      JSON.stringify({
        dependencies: {
          [QUERY]: SINCE,
          [HTTP]: '1.0.0',
          '@molecule/app-auth': '1.0.0',
        },
      }),
    )
    const reconciled = await reconcileProjectResourceClients(root, registry)
    expect(reconciled.runtimeUpgraded).toBe(true)
    expect(reconciled.diagnostics).toEqual([])
    expect(await read('app/src/resources/_runtime.ts')).toContain('getAuthClient')
    expect(await read('app/src/resources/_runtime.ts')).toContain('The session changed.')
    expect(await read('app/src/resources/articles.ts')).toContain('resourceHttp(viewer, getClient)')
    expect(await read('app/eslint.config.js')).toContain('"authMode": "authenticated"')

    // Re-running is idempotent.
    const second = await reconcileProjectResourceClients(root, registry)
    expect(second.runtimeUpgraded).toBe(false)
    expect(second.upgraded).toEqual([])
    expect(second.diagnostics).toEqual([])
  })

  it('reconciles existing public sibling clients even when public _runtime.ts was deleted before adding auth, and rejects stale cross-viewer requests', async () => {
    const eslintTemplate = readFileSync(
      join(import.meta.dirname, '../../../templates/shared/eslint.config.js.tpl'),
      'utf8',
    )
    await project([ARTICLE], [QUERY, HTTP])
    await writeFile(join(root, 'app/eslint.config.js'), eslintTemplate)
    await generate(ARTICLE)
    expect(await read('app/src/resources/_runtime.ts')).not.toContain('getAuthClient')

    // Delete public `_runtime.ts` BEFORE adding `@molecule/app-auth` and a second resource.
    await rm(join(root, 'app/src/resources/_runtime.ts'))
    await project([ARTICLE, COMMENT], [QUERY, HTTP, '@molecule/app-auth'])
    const added = await generate(COMMENT)
    expect(added.reason).toBeUndefined()
    expect(added.written.map((m) => m.path)).toEqual(['app/src/resources/comments.ts'])
    const runtimeSrc = await read('app/src/resources/_runtime.ts')
    const articlesSrc = await read('app/src/resources/articles.ts')
    expect(runtimeSrc).toContain('getAuthClient')
    expect(runtimeSrc).toContain('The session changed.')
    expect(articlesSrc).toContain('resourceHttp(viewer, getClient)')

    // Execute the recreated authenticated `_runtime.ts` `resourceHttp` guard to prove a request
    // started for viewer A cannot fetch viewer B's data after the active viewer switches.
    const transpiled = ts.transpileModule(runtimeSrc, {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
      },
    }).outputText
    let activeUser: { id: string } = { id: 'alice' }
    const authClient = {
      getState: () => ({ status: 'authenticated', user: activeUser }),
      subscribe: () => () => {},
    }
    const cjsExports: Record<string, unknown> = {}
    new Function('exports', 'require', transpiled)(cjsExports, (spec: string) => {
      if (spec === '@molecule/app-auth') {
        return {
          hasClient: () => true,
          getClient: () => authClient,
        }
      }
      if (spec === 'react') {
        return {
          useSyncExternalStore: (_sub: unknown, getSnap: () => string | null) => getSnap(),
        }
      }
      return {}
    })
    const runtimeExports = cjsExports as {
      resourceHttp: (
        viewer: string,
        getClient: () => { get: (path: string) => Promise<{ owner: string }> },
      ) => { get: (path: string) => Promise<{ owner: string }> }
      getWriteViewer: () => string
    }

    const aliceViewer = runtimeExports.getWriteViewer()
    expect(aliceViewer).toBe('1:account:string:alice')
    let fetchedCalls = 0
    const mockGetClient = (): { get: () => Promise<{ owner: string }> } => ({
      get: async () => {
        fetchedCalls++
        return { owner: activeUser.id }
      },
    })
    const aliceHttp = runtimeExports.resourceHttp(aliceViewer, mockGetClient)
    expect(await aliceHttp.get('/articles')).toEqual({ owner: 'alice' })
    expect(fetchedCalls).toBe(1)

    // Switch active viewer to Bob; Alice's stale client MUST reject without calling the transport.
    activeUser = { id: 'bob' }
    await expect(aliceHttp.get('/articles')).rejects.toThrow()
    expect(fetchedCalls).toBe(1)

    // Also verify `reconcileProjectResourceClients` when auth is added alone after deleting `_runtime.ts`.
    await project([ARTICLE], [QUERY, HTTP])
    await writeFile(join(root, 'app/eslint.config.js'), eslintTemplate)
    await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
    await generate(ARTICLE)
    await rm(join(root, 'app/src/resources/_runtime.ts'))
    await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
    const reconciled = await reconcileProjectResourceClients(root, registry)
    expect(reconciled.runtimeUpgraded).toBe(true)
    expect(await read('app/src/resources/_runtime.ts')).toContain('getAuthClient')
    expect(await read('app/src/resources/articles.ts')).toContain('resourceHttp(viewer, getClient)')
  })

  describe('public-to-auth client migration and race guards', () => {
    const assertStaleViewerQueryRejects = async (
      runtimeRelPath: string,
      clientRelPath: string,
    ): Promise<void> => {
      const runtimeSource = await read(runtimeRelPath)
      const clientSource = await read(clientRelPath)
      const runtimeJs = ts.transpileModule(runtimeSource, {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
      }).outputText
      const clientJs = ts.transpileModule(clientSource, {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
      }).outputText
      let activeUser: { id: string } = { id: 'viewer-a' }
      let transportCalls = 0
      const authClient = {
        getState: () => ({ status: 'authenticated', user: activeUser }),
        subscribe: () => () => {},
      }
      const rtExports: Record<string, unknown> = {}
      new Function('exports', 'require', runtimeJs)(rtExports, (spec: string) => {
        if (spec === '@molecule/app-auth')
          return { hasClient: () => true, getClient: () => authClient }
        if (spec === 'react') {
          return {
            useSyncExternalStore: (_sub: unknown, getSnap: () => string | null) => getSnap(),
          }
        }
        return {}
      })
      const artExports: Record<string, unknown> = {}
      new Function('exports', 'require', clientJs)(artExports, (spec: string) => {
        if (/^\.\/_runtime(?:\.managed(?:\.\d+)?)?\.js$/.test(spec)) return rtExports
        if (spec === HTTP) {
          return {
            getClient: () => ({
              get: async () => {
                transportCalls++
                return { data: [{ id: activeUser.id }] }
              },
            }),
            unwrapList: (r: { data: unknown[] }) => r.data,
            unwrapSingle: (r: { data: unknown }) => r.data,
          }
        }
        if (spec === QUERY) {
          return {
            createQueryResource: (cfg: {
              http: () => { get: (p: string) => Promise<unknown> }
            }) => ({
              list: () => ({ queryKey: ['articles'], queryFn: () => cfg.http().get('/articles') }),
              listPage: () => ({ queryKey: ['articles-page'], queryFn: async () => ({}) }),
              detail: () => ({ queryKey: ['article'], queryFn: async () => ({}) }),
            }),
            useQuery: (opts: { queryFn: () => Promise<unknown> } | null) => opts,
          }
        }
        return {}
      })
      const useArticles = artExports.useArticles as () => { queryFn: () => Promise<unknown> }
      const viewerAQuery = useArticles()
      expect(await viewerAQuery.queryFn()).toEqual({ data: [{ id: 'viewer-a' }] })
      expect(transportCalls).toBe(1)

      activeUser = { id: 'viewer-b' }
      await expect(viewerAQuery.queryFn()).rejects.toThrow()
      expect(transportCalls).toBe(1)
    }

    const compileArticleWithRuntime = (runtimeRelPath: string, label: string): void => {
      const paths = reactCompilePaths()
      if (
        !Object.values(paths)
          .flat()
          .every((p) => existsSync(p))
      )
        return
      const prog = createCachedProgram(
        [join(root, runtimeRelPath), join(root, 'app/src/resources/articles.ts')],
        {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.NodeNext,
          moduleResolution: ts.ModuleResolutionKind.NodeNext,
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          paths,
        },
      )
      const diags = ts
        .getPreEmitDiagnostics(prog)
        .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
      expect(diags, label).toEqual([])
    }

    const committedHeadArticlesClient = [
      '/**',
      ' * Article records on the app shared query cache.',
      ' *',
      ' * Generated by mlcl for @molecule/api-resource-article. This module is the supported client for its routes.',
      ' */',
      "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
      "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
      '',
      'export interface Article { id: string; slug: string; title: string }',
      '',
      'function getResourceViewer(): string | null {',
      "  return 'public'",
      '}',
      'function useResourceViewer(): string | null {',
      '  return getResourceViewer()',
      '}',
      'function getWriteViewer(): string {',
      '  const viewer = getResourceViewer()',
      "  if (viewer === null) throw new Error('The session is not ready.')",
      '  return viewer',
      '}',
      'function scopeResource<T, Args extends string[]>(',
      '  create: (viewer: string, ...args: Args) => T,',
      '): (viewer: string, ...args: Args) => T {',
      '  let current: string | null = null',
      '  const resources = new Map<string, T>()',
      '  return (viewer, ...args) => {',
      '    if (viewer !== current) { current = viewer; resources.clear() }',
      '    const key = JSON.stringify(args)',
      '    const cached = resources.get(key)',
      '    if (cached !== undefined) return cached',
      '    const resource = create(viewer, ...args)',
      '    resources.set(key, resource)',
      '    return resource',
      '  }',
      '}',
      '',
      'const articles = scopeResource((_viewer) =>',
      '  createQueryResource<Article>({',
      "    name: 'articles',",
      "    path: '/articles',",
      "    id: 'slug',",
      '    http: getClient,',
      '    readList: (response) => unwrapList<Article>(response),',
      '    readOne: (response) => unwrapSingle<Article>(response),',
      '  }),',
      ')',
      '',
      'export function useArticles(params: Record<string, unknown> | null = {}) {',
      '  const viewer = useResourceViewer()',
      '  return useQuery(viewer === null || params === null ? null : articles(viewer).list(viewer, params))',
      '}',
      '',
      'export async function deleteArticle(id: string | number): Promise<void> {',
      '  const viewer = getWriteViewer()',
      '  return articles(viewer).remove(viewer, String(id))',
      '}',
      '',
    ].join('\n')

    it('guards public clients across shared contract drift, >5 optional feature changes, and committed-HEAD inline public clients on all 3 reconciliation paths', async () => {
      // (a) Shared contract changes BEFORE `@molecule/app-auth` is added (no ESLint registration):
      //     all 3 reconciliation paths (reconcileProjectResourceClients, writeAppResourceModule(COMMENT),
      //     writeAppResourceModule(ARTICLE)) MUST leave viewer A's stale query rejected.
      for (const mode of ['reconcile', 'sibling', 'target'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project([ARTICLE], [QUERY, HTTP])
        await mkdir(join(root, 'app/src/types'), { recursive: true })
        await writeFile(
          join(root, 'app/src/types/api.d.ts'),
          'export interface Article { id: string; slug: string; title: string }\n',
        )
        await generate(ARTICLE)
        expect(await read('app/src/resources/articles.ts')).toContain("from '../types/api.js'")

        // Mutate the shared contract BEFORE adding `@molecule/app-auth` (so `articles.ts` on disk
        // no longer matches fresh `planAppResourceModules` output).
        await writeFile(
          join(root, 'app/src/types/api.d.ts'),
          [
            'export interface Article { id: string; slug: string; title: string }',
            'export interface CreateArticleInput { title: string; body: string }',
            'export interface PaginatedResponse<T> { data: T[]; total: number; limit: number; offset: number }',
            '',
          ].join('\n'),
        )

        if (mode === 'reconcile') {
          await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
          const res = await reconcileProjectResourceClients(root, registry)
          expect(res.runtimeUpgraded).toBe(true)
        } else if (mode === 'sibling') {
          await project([ARTICLE, COMMENT], [QUERY, HTTP, '@molecule/app-auth'])
          await generate(COMMENT)
        } else {
          await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
          await generate(ARTICLE)
        }
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.ts',
          'app/src/resources/articles.ts',
        )
      }

      // (b) Optional features (>5 distinct optional features changing before auth is added) WITHOUT
      //     ESLint registration: runtime upgrade still guards the client automatically.
      await rm(join(root, 'app'), { recursive: true, force: true })
      await rm(join(root, 'api'), { recursive: true, force: true })
      await project([ARTICLE], [QUERY, HTTP])
      const baseArticleEntry = registry.packages[ARTICLE]!
      const sixFeatureRegistry: Registry = {
        ...registry,
        packages: {
          ...registry.packages,
          [ARTICLE]: {
            ...baseArticleEntry,
            routes: [
              ...(baseArticleEntry.routes ?? []),
              ...['feat1', 'feat2', 'feat3', 'feat4', 'feat5', 'feat6'].flatMap((f) => [
                {
                  method: 'post',
                  path: `/articles/:slug/${f}`,
                  handler: f,
                  middlewares: [],
                  optional: f,
                },
                {
                  method: 'delete',
                  path: `/articles/:slug/${f}`,
                  handler: `un${f}`,
                  middlewares: [],
                  optional: f,
                },
              ]),
            ],
          },
          ...Object.fromEntries(
            ['feat1', 'feat2', 'feat3', 'feat4', 'feat5', 'feat6'].map((f) => [
              `@molecule/api-opt-${f}`,
              { ...registry.packages['@molecule/api-resource-reaction']!, optionalFeature: f },
            ]),
          ),
        },
      }
      const pubDeclared = await readDeclaredPackages(root)
      await writeAppResourceModule(root, sixFeatureRegistry, pubDeclared, ARTICLE)
      await project(
        [
          ARTICLE,
          '@molecule/api-opt-feat1',
          '@molecule/api-opt-feat2',
          '@molecule/api-opt-feat3',
          '@molecule/api-opt-feat4',
          '@molecule/api-opt-feat5',
          '@molecule/api-opt-feat6',
        ],
        [QUERY, HTTP, '@molecule/app-auth'],
      )
      const sixRes = await reconcileProjectResourceClients(root, sixFeatureRegistry)
      expect(sixRes.runtimeUpgraded).toBe(true)
      await assertStaleViewerQueryRejects(
        'app/src/resources/_runtime.ts',
        'app/src/resources/articles.ts',
      )

      // (c) Verbatim committed-HEAD inline public client (no `_runtime.ts`, `function getResourceViewer()`
      //     declaration returning `'public'`, unguarded `http: getClient`) across ALL 3 reconciliation
      //     paths WITHOUT ESLint registration MUST be upgraded cleanly to shared `_runtime.ts` +
      //     `resourceHttp(viewer, getClient)` and reject stale viewer queries!
      for (const mode of ['reconcile', 'sibling', 'target'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
          QUERY,
          HTTP,
          '@molecule/app-auth',
        ])
        await mkdir(join(root, 'app/src/resources'), { recursive: true })
        await writeFile(join(root, 'app/src/resources/articles.ts'), committedHeadArticlesClient)
        expect(existsSync(join(root, 'app/src/resources/_runtime.ts'))).toBe(false)

        if (mode === 'reconcile') {
          const res = await reconcileProjectResourceClients(root, registry)
          expect(res.runtimeUpgraded).toBe(true)
          expect(res.upgraded.map((m) => m.path)).toEqual(['app/src/resources/articles.ts'])
        } else if (mode === 'sibling') {
          const res = await generate(COMMENT)
          expect(res.written.map((m) => m.path).sort()).toEqual([
            'app/src/resources/articles.ts',
            'app/src/resources/comments.ts',
          ])
        } else {
          const res = await generate(ARTICLE)
          expect(res.written.map((m) => m.path)).toEqual(['app/src/resources/articles.ts'])
        }
        const upgradedHead = await read('app/src/resources/articles.ts')
        expect(upgradedHead).toContain("from './_runtime.js'")
        expect(upgradedHead).toContain('resourceHttp(_viewer, getClient)')
        expect(upgradedHead).not.toContain("return 'public'")
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.ts',
          'app/src/resources/articles.ts',
        )
      }

      // (d) HIGH 2: Repeated reconciliation MUST NEVER record a surgically-migrated custom client's
      //     digest as generated or delete custom user exports on pass 2 (all 3 paths)!
      const eslintTemplate = readFileSync(
        join(import.meta.dirname, '../../../templates/shared/eslint.config.js.tpl'),
        'utf8',
      )
      const customExportSnippet = 'export const customArticleHelper = (): number => 42\n'
      const committedHeadWithCustomExport = `${committedHeadArticlesClient}\n${customExportSnippet}`
      for (const mode of ['reconcile', 'sibling', 'target'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
          QUERY,
          HTTP,
          '@molecule/app-auth',
        ])
        await writeFile(join(root, 'app/eslint.config.js'), eslintTemplate)
        await mkdir(join(root, 'app/src/resources'), { recursive: true })
        await writeFile(join(root, 'app/src/resources/articles.ts'), committedHeadWithCustomExport)

        // Pass 1: surgically upgrades runtime wiring while preserving `customArticleHelper`.
        if (mode === 'reconcile') {
          await reconcileProjectResourceClients(root, registry)
        } else if (mode === 'sibling') {
          await generate(COMMENT)
        } else {
          await generate(ARTICLE)
        }
        expect(await read('app/src/resources/articles.ts')).toContain('customArticleHelper')

        // Pass 2 (even after adding reactions so fresh canonical `authSource` differs!):
        // `customArticleHelper` MUST STILL survive and viewer isolation MUST STILL hold!
        await project(
          mode === 'sibling'
            ? [ARTICLE, COMMENT, '@molecule/api-resource-reaction']
            : [ARTICLE, '@molecule/api-resource-reaction'],
          [QUERY, HTTP, '@molecule/app-auth'],
        )
        if (mode === 'reconcile') {
          await reconcileProjectResourceClients(root, registry)
        } else if (mode === 'sibling') {
          await generate(COMMENT)
        } else {
          await generate(ARTICLE)
        }
        const afterSecondPass = await read('app/src/resources/articles.ts')
        expect(afterSecondPass, mode).toContain('customArticleHelper')
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.ts',
          'app/src/resources/articles.ts',
        )
      }

      // (e) HIGH 3(a): A user-owned generation target (`comments.ts`) MUST STILL reconcile generated
      //     and legacy siblings (`articles.ts`) when auth is active!
      await rm(join(root, 'app'), { recursive: true, force: true })
      await rm(join(root, 'api'), { recursive: true, force: true })
      await project([ARTICLE, COMMENT], [QUERY, HTTP])
      await generate(ARTICLE)
      const userComments = "export const useComments = () => ['mine']\n"
      await writeFile(join(root, 'app/src/resources/comments.ts'), userComments)
      await project([ARTICLE, COMMENT], [QUERY, HTTP, '@molecule/app-auth'])
      const userTargetRes = await generate(COMMENT)
      expect(userTargetRes.kept).toEqual(['app/src/resources/comments.ts'])
      expect(await read('app/src/resources/comments.ts')).toBe(userComments)
      expect(await read('app/src/resources/_runtime.ts')).toContain('getAuthClient')
      await assertStaleViewerQueryRejects(
        'app/src/resources/_runtime.ts',
        'app/src/resources/articles.ts',
      )

      // (f) HIGH 3(b): When BOTH primary `_runtime.ts` AND public `_runtime.managed.ts` were
      //     customized by the user, auth reconciliation MUST NOT leave the customized public
      //     `_runtime.managed.ts` active: preserve both untouched, allocate `_runtime.managed.2.ts`,
      //     repoint `articles.ts`, and reject stale viewer A queries!
      await rm(join(root, 'app'), { recursive: true, force: true })
      await rm(join(root, 'api'), { recursive: true, force: true })
      await project([ARTICLE], [QUERY, HTTP])
      await mkdir(join(root, 'app/src/resources'), { recursive: true })
      const customPrimary = '// user customized primary runtime\n'
      await writeFile(join(root, 'app/src/resources/_runtime.ts'), customPrimary)
      await generate(ARTICLE)
      const publicManaged = await read('app/src/resources/_runtime.managed.ts')
      const customPublicManaged = `${publicManaged}\nexport const customManagedNote = 'public-custom'\n`
      await writeFile(join(root, 'app/src/resources/_runtime.managed.ts'), customPublicManaged)

      await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
      const bothCustomReconciled = await reconcileProjectResourceClients(root, registry)
      expect(bothCustomReconciled.runtimeUpgraded).toBe(true)
      expect(bothCustomReconciled.upgraded.map((m) => m.path)).toEqual([
        'app/src/resources/articles.ts',
      ])
      expect(await read('app/src/resources/_runtime.ts')).toBe(customPrimary)
      expect(await read('app/src/resources/_runtime.managed.ts')).toBe(customPublicManaged)
      expect(await read('app/src/resources/articles.ts')).toContain(
        "from './_runtime.managed.2.js'",
      )
      await assertStaleViewerQueryRejects(
        'app/src/resources/_runtime.managed.2.ts',
        'app/src/resources/articles.ts',
      )

      // (g) Round-13 HIGH 1: Aliasing `getClient` to `getHttpClient` across all 3 paths (2 passes)
      //     MUST wrap `getHttpClient` with `resourceHttp(viewer, getHttpClient)` and isolate viewers!
      const aliasedHttpClient = committedHeadArticlesClient
        .replace(
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { getClient as getHttpClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
        )
        .replace('http: getClient,', 'http: getHttpClient,')
      for (const mode of ['reconcile', 'sibling', 'target'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
          QUERY,
          HTTP,
          '@molecule/app-auth',
        ])
        await mkdir(join(root, 'app/src/resources'), { recursive: true })
        await writeFile(join(root, 'app/src/resources/articles.ts'), aliasedHttpClient)
        for (let pass = 0; pass < 2; pass++) {
          if (mode === 'reconcile') await reconcileProjectResourceClients(root, registry)
          else if (mode === 'sibling') await generate(COMMENT)
          else await generate(ARTICLE)
        }
        const migrated = await read('app/src/resources/articles.ts')
        expect(migrated, mode).toContain('resourceHttp(_viewer, getHttpClient)')
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.ts',
          'app/src/resources/articles.ts',
        )
      }

      // (h) Round-13 HIGH 2: Separate runtime `import type` alongside value import MUST repoint
      //     BOTH imports cleanly without leaving the public value import or creating duplicates!
      for (const mode of ['reconcile', 'sibling', 'target'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project([ARTICLE], [QUERY, HTTP])
        await generate(ARTICLE)
        const pubRuntimeContent = await read('app/src/resources/_runtime.ts')
        await writeFile(
          join(root, 'app/src/resources/_runtime.ts'),
          `${pubRuntimeContent}\nexport const userCustomized = true\n`,
        )
        const articlesWithTypeImport = `${await read('app/src/resources/articles.ts')}\nimport type { PageResult } from './_runtime.js'\nexport type ArticlePageResult = PageResult<Article>\n`
        await writeFile(join(root, 'app/src/resources/articles.ts'), articlesWithTypeImport)

        await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
          QUERY,
          HTTP,
          '@molecule/app-auth',
        ])
        if (mode === 'reconcile') await reconcileProjectResourceClients(root, registry)
        else if (mode === 'sibling') await generate(COMMENT)
        else await generate(ARTICLE)

        const updatedClient = await read('app/src/resources/articles.ts')
        expect(updatedClient, mode).not.toContain("from './_runtime.js'")
        expect(updatedClient, mode).toContain(
          "import type { PageResult } from './_runtime.managed.js'",
        )
        expect(updatedClient, mode).toContain('ArticlePageResult')
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.managed.ts',
          'app/src/resources/articles.ts',
        )
      }

      // (i) Round-13 HIGH 3: Migration MUST preserve customized exported `useResourceViewer` AND
      //     import `getResourceViewer` when custom exports reference `getResourceViewer()` (0 TS2304)!
      const customizedViewerHeadClient = committedHeadArticlesClient
        .replace(
          'function useResourceViewer(): string | null {\n  return getResourceViewer()\n}',
          [
            'export const viewerTelemetry: string[] = []',
            'export function useResourceViewer(): string | null {',
            "  viewerTelemetry.push('read')",
            '  return getResourceViewer()',
            '}',
          ].join('\n'),
        )
        .concat(
          '\nexport function currentViewerSnapshot(): string | null {\n  return getResourceViewer()\n}\n',
        )
      for (const mode of ['reconcile', 'sibling', 'target'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
          QUERY,
          HTTP,
          '@molecule/app-auth',
        ])
        await mkdir(join(root, 'app/src/resources'), { recursive: true })
        await writeFile(join(root, 'app/src/resources/articles.ts'), customizedViewerHeadClient)

        if (mode === 'reconcile') await reconcileProjectResourceClients(root, registry)
        else if (mode === 'sibling') await generate(COMMENT)
        else await generate(ARTICLE)

        const migratedCustom = await read('app/src/resources/articles.ts')
        expect(migratedCustom, mode).toContain("viewerTelemetry.push('read')")
        expect(migratedCustom, mode).toContain('export function useResourceViewer()')
        expect(migratedCustom, mode).toContain('currentViewerSnapshot')
        expect(migratedCustom, mode).toMatch(
          /import\s*\{[^}]*\bgetResourceViewer\b[^}]*\}\s*from\s*'\.\/_runtime\.js'/,
        )
        expect(migratedCustom, mode).not.toMatch(
          /import\s*\{[^}]*\buseResourceViewer\b[^}]*\}\s*from\s*'\.\/_runtime\.js'/,
        )
        const paths = reactCompilePaths()
        if (
          Object.values(paths)
            .flat()
            .every((p) => existsSync(p))
        ) {
          const prog = createCachedProgram(
            [
              join(root, 'app/src/resources/_runtime.ts'),
              join(root, 'app/src/resources/articles.ts'),
            ],
            {
              target: ts.ScriptTarget.ES2022,
              module: ts.ModuleKind.NodeNext,
              moduleResolution: ts.ModuleResolutionKind.NodeNext,
              strict: true,
              noEmit: true,
              skipLibCheck: true,
              paths,
            },
          )
          const diags = ts
            .getPreEmitDiagnostics(prog)
            .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
          expect(diags, mode).toEqual([])
        }
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.ts',
          'app/src/resources/articles.ts',
        )
      }

      // (j) Round-13 MEDIUM 1: Slot allocation MUST NOT stop at slot 100 or assume slot 101 is free!
      await rm(join(root, 'app'), { recursive: true, force: true })
      await rm(join(root, 'api'), { recursive: true, force: true })
      await project([ARTICLE], [QUERY, HTTP])
      await generate(ARTICLE)
      const pubRt = await read('app/src/resources/_runtime.ts')
      await writeFile(
        join(root, 'app/src/resources/_runtime.ts'),
        `${pubRt}\nexport const c0 = 0\n`,
      )
      await writeFile(
        join(root, 'app/src/resources/_runtime.managed.ts'),
        `${pubRt}\nexport const c1 = 1\n`,
      )
      for (let slot = 2; slot <= 101; slot++) {
        await writeFile(
          join(root, `app/src/resources/_runtime.managed.${slot}.ts`),
          `${pubRt}\nexport const c${slot} = ${slot}\n`,
        )
      }
      await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
      const slot102Res = await reconcileProjectResourceClients(root, registry)
      expect(slot102Res.runtimeUpgraded).toBe(true)
      expect(existsSync(join(root, 'app/src/resources/_runtime.managed.102.ts'))).toBe(true)
      expect(await read('app/src/resources/_runtime.managed.101.ts')).toContain(
        'export const c101 = 101',
      )
      expect(await read('app/src/resources/articles.ts')).toContain(
        "from './_runtime.managed.102.js'",
      )
      await assertStaleViewerQueryRejects(
        'app/src/resources/_runtime.managed.102.ts',
        'app/src/resources/articles.ts',
      )
    }, 90_000)

    it('migrates aliased/shorthand/exported/customized helpers and symlink/EEXIST races cleanly', async () => {
      // (k) Round-14 HIGH 1: `import { getClient as http }` with `{ http }` shorthand AND
      //     `import { getClient as resourceHttp }` across all 3 paths (2 passes) MUST migrate
      //     without duplicate bindings, compile cleanly, and reject stale viewer A queries!
      const shorthandHttpClient = committedHeadArticlesClient
        .replace(
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { getClient as http, unwrapList, unwrapSingle } from '@molecule/app-http'",
        )
        .replace('http: getClient,', 'http,')
      const collidingResourceHttpClient = committedHeadArticlesClient
        .replace(
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { getClient as resourceHttp, unwrapList, unwrapSingle } from '@molecule/app-http'",
        )
        .replace('http: getClient,', 'http: resourceHttp,')
      for (const [variant, fixture] of [
        ['shorthand-http', shorthandHttpClient],
        ['colliding-resourceHttp', collidingResourceHttpClient],
      ] as const) {
        for (const mode of ['reconcile', 'sibling', 'target'] as const) {
          await rm(join(root, 'app'), { recursive: true, force: true })
          await rm(join(root, 'api'), { recursive: true, force: true })
          await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
            QUERY,
            HTTP,
            '@molecule/app-auth',
          ])
          await mkdir(join(root, 'app/src/resources'), { recursive: true })
          await writeFile(join(root, 'app/src/resources/articles.ts'), fixture)
          for (let pass = 0; pass < 2; pass++) {
            if (mode === 'reconcile') await reconcileProjectResourceClients(root, registry)
            else if (mode === 'sibling') await generate(COMMENT)
            else await generate(ARTICLE)
          }
          const migrated = await read('app/src/resources/articles.ts')
          if (variant === 'shorthand-http') {
            expect(migrated, `${variant}/${mode}`).toContain(
              'http: () => resourceHttp(_viewer, http)',
            )
          } else {
            expect(migrated, `${variant}/${mode}`).toContain('resourceHttp as __mlclResourceHttp')
            expect(migrated, `${variant}/${mode}`).toContain(
              '__mlclResourceHttp(_viewer, resourceHttp)',
            )
          }
          compileArticleWithRuntime('app/src/resources/_runtime.ts', `${variant}/${mode}`)
          await assertStaleViewerQueryRejects(
            'app/src/resources/_runtime.ts',
            'app/src/resources/articles.ts',
          )
        }
      }

      // (l) Round-14 HIGH 2: Exported inline public `export function getResourceViewer()` MUST
      //     NOT skip auth migration (all 3 paths, 2 passes): re-exports authenticated
      //     `getResourceViewer`, compiles cleanly, and rejects stale viewer A queries!
      const exportedPublicViewerClient = committedHeadArticlesClient.replace(
        'function getResourceViewer(): string | null {',
        'export function getResourceViewer(): string | null {',
      )
      for (const mode of ['reconcile', 'sibling', 'target'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
          QUERY,
          HTTP,
          '@molecule/app-auth',
        ])
        await mkdir(join(root, 'app/src/resources'), { recursive: true })
        await writeFile(join(root, 'app/src/resources/articles.ts'), exportedPublicViewerClient)
        for (let pass = 0; pass < 2; pass++) {
          if (mode === 'reconcile') await reconcileProjectResourceClients(root, registry)
          else if (mode === 'sibling') await generate(COMMENT)
          else await generate(ARTICLE)
        }
        const migrated = await read('app/src/resources/articles.ts')
        expect(migrated, mode).toContain('export { getResourceViewer }')
        expect(migrated, mode).not.toContain("return 'public'")
        compileArticleWithRuntime('app/src/resources/_runtime.ts', `exported-viewer/${mode}`)
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.ts',
          'app/src/resources/articles.ts',
        )
      }

      // (m) Round-14 HIGH 3: Customized `getWriteViewer` restrictions and customized `scopeResource`
      //     cache keys MUST be preserved verbatim across 2 passes on all 3 paths while still
      //     guarding `http` with `resourceHttp`!
      const customWriteAndScopeClient = committedHeadArticlesClient
        .replace(
          "  if (viewer === null) throw new Error('The session is not ready.')",
          "  if (viewer === null || viewer === 'public') throw new Error('Auth required.')",
        )
        .replace('const key = JSON.stringify(args)', 'const key = `tenant:${JSON.stringify(args)}`')
      for (const mode of ['reconcile', 'sibling', 'target'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
          QUERY,
          HTTP,
          '@molecule/app-auth',
        ])
        await mkdir(join(root, 'app/src/resources'), { recursive: true })
        await writeFile(join(root, 'app/src/resources/articles.ts'), customWriteAndScopeClient)
        for (let pass = 0; pass < 2; pass++) {
          if (mode === 'reconcile') await reconcileProjectResourceClients(root, registry)
          else if (mode === 'sibling') await generate(COMMENT)
          else await generate(ARTICLE)
        }
        const migrated = await read('app/src/resources/articles.ts')
        expect(migrated, mode).toContain(
          "if (viewer === null || viewer === 'public') throw new Error('Auth required.')",
        )
        expect(migrated, mode).toContain('const key = `tenant:${JSON.stringify(args)}`')
        expect(migrated, mode).toContain('resourceHttp(_viewer, getClient)')
        compileArticleWithRuntime('app/src/resources/_runtime.ts', `custom-helpers/${mode}`)
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.ts',
          'app/src/resources/articles.ts',
        )
      }

      // (n) Round-14 MEDIUM 1: Separate `import type { resourceHttp } from './_runtime.js'` MUST
      //     NOT cause TS2300 duplicate bindings on any of the 3 paths!
      for (const mode of ['reconcile', 'sibling', 'target'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
          QUERY,
          HTTP,
          '@molecule/app-auth',
        ])
        await mkdir(join(root, 'app/src/resources'), { recursive: true })
        const withTypeResourceHttp = committedHeadArticlesClient.replace(
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          [
            "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
            "import type { resourceHttp } from './_runtime.js'",
            'export type RuntimeHttpHelper = typeof resourceHttp',
          ].join('\n'),
        )
        await writeFile(join(root, 'app/src/resources/articles.ts'), withTypeResourceHttp)
        if (mode === 'reconcile') await reconcileProjectResourceClients(root, registry)
        else if (mode === 'sibling') await generate(COMMENT)
        else await generate(ARTICLE)
        const migrated = await read('app/src/resources/articles.ts')
        expect(migrated, mode).toContain('resourceHttp as __mlclResourceHttp')
        compileArticleWithRuntime('app/src/resources/_runtime.ts', `type-resourceHttp/${mode}`)
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.ts',
          'app/src/resources/articles.ts',
        )
      }

      // (o) Round-14 MEDIUM 2: Existing `_viewer` references inside the `scopeResource((_viewer) => ...)`
      //     callback MUST NOT break with TS2552 (keep `_viewer`, never rename to `viewer`)!
      const referencingUnderscoreViewer = committedHeadArticlesClient
        .replace(
          'const articles = scopeResource((_viewer) =>\n  createQueryResource<Article>({',
          'const articles = scopeResource((_viewer) => {\n  const traceViewer = _viewer\n  void traceViewer\n  return createQueryResource<Article>({',
        )
        .replace(
          '    readOne: (response) => unwrapSingle<Article>(response),\n  }),\n)',
          '    readOne: (response) => unwrapSingle<Article>(response),\n  })\n})',
        )
      await rm(join(root, 'app'), { recursive: true, force: true })
      await rm(join(root, 'api'), { recursive: true, force: true })
      await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
      await mkdir(join(root, 'app/src/resources'), { recursive: true })
      await writeFile(join(root, 'app/src/resources/articles.ts'), referencingUnderscoreViewer)
      await reconcileProjectResourceClients(root, registry)
      const preservedParam = await read('app/src/resources/articles.ts')
      expect(preservedParam).toContain('const traceViewer = _viewer')
      expect(preservedParam).toContain('resourceHttp(_viewer, getClient)')
      compileArticleWithRuntime('app/src/resources/_runtime.ts', 'preserve-underscore-viewer')
      await assertStaleViewerQueryRejects(
        'app/src/resources/_runtime.ts',
        'app/src/resources/articles.ts',
      )

      // (p) Round-14 MEDIUM 3: Both a dangling runtime symlink AND a live runtime symlink MUST
      //     terminate cleanly (no ENOENT/EEXIST retry loop), leave the symlink & target untouched,
      //     allocate `_runtime.managed.ts`, and reject stale viewer A queries!
      await rm(join(root, 'app'), { recursive: true, force: true })
      await rm(join(root, 'api'), { recursive: true, force: true })
      await project([ARTICLE], [QUERY, HTTP])
      await generate(ARTICLE)
      const savedPubRuntime = await read('app/src/resources/_runtime.ts')
      await rm(join(root, 'app/src/resources/_runtime.ts'))
      await symlink('./missing-target.ts', join(root, 'app/src/resources/_runtime.ts'))
      await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
      const danglingRes = await reconcileProjectResourceClients(root, registry)
      expect(danglingRes.runtimeUpgraded).toBe(true)
      expect(await read('app/src/resources/articles.ts')).toContain("from './_runtime.managed.js'")
      await assertStaleViewerQueryRejects(
        'app/src/resources/_runtime.managed.ts',
        'app/src/resources/articles.ts',
      )

      // Live symlink pointing at a file containing stock public runtime MUST NOT overwrite target!
      const externalRuntimeTarget = join(root, 'external-public-runtime.ts')
      await writeFile(externalRuntimeTarget, savedPubRuntime)
      await rm(join(root, 'app/src/resources/_runtime.ts'))
      await rm(join(root, 'app/src/resources/_runtime.managed.ts'))
      await symlink(externalRuntimeTarget, join(root, 'app/src/resources/_runtime.ts'))
      await writeFile(
        join(root, 'app/src/resources/articles.ts'),
        (await read('app/src/resources/articles.ts')).replace(
          './_runtime.managed.js',
          './_runtime.js',
        ),
      )
      const liveSymlinkRes = await reconcileProjectResourceClients(root, registry)
      expect(liveSymlinkRes.runtimeUpgraded).toBe(true)
      expect(await readFile(externalRuntimeTarget, 'utf8')).toBe(savedPubRuntime)
      expect(await read('app/src/resources/articles.ts')).toContain("from './_runtime.managed.js'")
      await assertStaleViewerQueryRejects(
        'app/src/resources/_runtime.managed.ts',
        'app/src/resources/articles.ts',
      )

      // (q) Round-14 HIGH 4: Real OS `EEXIST` race when writing `_runtime.ts` (concurrent writer
      //     occupies `_runtime.ts` with a custom public runtime immediately before `writeFile`
      //     with `{ flag: 'wx' }`) MUST allocate `_runtime.managed.ts` AND bind clients to
      //     `./_runtime.managed.js` on the FIRST pass across all 3 paths!
      for (const mode of ['reconcile', 'sibling', 'target'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project([ARTICLE], [QUERY, HTTP])
        await generate(ARTICLE)
        const racedPublicRuntime = `${await read('app/src/resources/_runtime.ts')}\nexport const racedPublic = true\n`
        await rm(join(root, 'app/src/resources/_runtime.ts'))
        await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
          QUERY,
          HTTP,
          '@molecule/app-auth',
        ])
        const primaryRuntimeFile = join(root, 'app/src/resources/_runtime.ts')
        let raceFired = false
        fsRaceHook.beforeWxWrite = async (filePath) => {
          if (!raceFired && filePath === primaryRuntimeFile) {
            raceFired = true
            await writeFile(primaryRuntimeFile, racedPublicRuntime, 'utf8')
          }
        }
        try {
          if (mode === 'reconcile') await reconcileProjectResourceClients(root, registry)
          else if (mode === 'sibling') await generate(COMMENT)
          else await generate(ARTICLE)
        } finally {
          fsRaceHook.beforeWxWrite = null
        }
        expect(raceFired, mode).toBe(true)
        expect(await read('app/src/resources/_runtime.ts'), mode).toBe(racedPublicRuntime)
        expect(existsSync(join(root, 'app/src/resources/_runtime.managed.ts')), mode).toBe(true)
        expect(await read('app/src/resources/articles.ts'), mode).toContain(
          "from './_runtime.managed.js'",
        )
        if (mode === 'sibling') {
          expect(await read('app/src/resources/comments.ts'), mode).toContain(
            "from './_runtime.managed.js'",
          )
        }
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.managed.ts',
          'app/src/resources/articles.ts',
        )
      }
    }, 90_000)

    it('guards typed/computed/method http forms, aliased runtimes, and concurrent planning writes', async () => {
      // (r) Round-15 HIGH 1: `http: getClient satisfies typeof getClient`, type assertions, and
      //     computed `['http']` keys MUST be guarded across all 3 paths (2 passes)!
      for (const [variant, fixture] of [
        [
          'satisfies',
          committedHeadArticlesClient.replace(
            'http: getClient,',
            'http: getClient satisfies typeof getClient,',
          ),
        ],
        [
          'as-assertion',
          committedHeadArticlesClient.replace(
            'http: getClient,',
            'http: getClient as typeof getClient,',
          ),
        ],
        [
          'computed-key',
          committedHeadArticlesClient.replace('http: getClient,', "['http']: getClient,"),
        ],
      ] as const) {
        for (const mode of ['reconcile', 'sibling', 'target'] as const) {
          await rm(join(root, 'app'), { recursive: true, force: true })
          await rm(join(root, 'api'), { recursive: true, force: true })
          await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
            QUERY,
            HTTP,
            '@molecule/app-auth',
          ])
          await mkdir(join(root, 'app/src/resources'), { recursive: true })
          await writeFile(join(root, 'app/src/resources/articles.ts'), fixture)
          for (let pass = 0; pass < 2; pass++) {
            if (mode === 'reconcile') await reconcileProjectResourceClients(root, registry)
            else if (mode === 'sibling') await generate(COMMENT)
            else await generate(ARTICLE)
          }
          const migrated = await read('app/src/resources/articles.ts')
          expect(migrated, `${variant}/${mode}`).toContain('resourceHttp(_viewer, getClient)')
          compileArticleWithRuntime('app/src/resources/_runtime.ts', `${variant}/${mode}`)
          await assertStaleViewerQueryRejects(
            'app/src/resources/_runtime.ts',
            'app/src/resources/articles.ts',
          )
        }
      }

      // (s) Round-15 HIGH 2: Concurrent creation of a previously absent client importing the
      //     public `./_runtime.js` DURING runtime allocation (`EEXIST` fallback to `_runtime.managed.ts`)
      //     MUST still point that client at `./_runtime.managed.js` on pass 1!
      for (const mode of ['target', 'reconcile'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project([ARTICLE, COMMENT], [QUERY, HTTP])
        await generate(ARTICLE)
        const publicArticleClient = await read('app/src/resources/articles.ts')
        const racedPublicRuntime = `${await read('app/src/resources/_runtime.ts')}\nexport const racedPublic = true\n`
        await rm(join(root, 'app/src/resources/_runtime.ts'))
        if (mode === 'target') {
          await rm(join(root, 'app/src/resources/articles.ts'))
        } else {
          // Reconcile path: `comments.ts` exists initially, `articles.ts` is absent until created
          // concurrently during `_runtime.ts` allocation!
          await generate(COMMENT)
          await rm(join(root, 'app/src/resources/_runtime.ts'))
          await rm(join(root, 'app/src/resources/articles.ts'))
        }
        await project([ARTICLE, COMMENT], [QUERY, HTTP, '@molecule/app-auth'])
        const primaryRuntimeFile = join(root, 'app/src/resources/_runtime.ts')
        const articlesFile = join(root, 'app/src/resources/articles.ts')
        let raceFired = false
        fsRaceHook.beforeWxWrite = async (filePath) => {
          if (!raceFired && filePath === primaryRuntimeFile) {
            raceFired = true
            await writeFile(primaryRuntimeFile, racedPublicRuntime, 'utf8')
            await writeFile(articlesFile, publicArticleClient, 'utf8')
          }
        }
        try {
          if (mode === 'target') await generate(ARTICLE)
          else await reconcileProjectResourceClients(root, registry)
        } finally {
          fsRaceHook.beforeWxWrite = null
        }
        expect(raceFired, mode).toBe(true)
        expect(await read('app/src/resources/articles.ts'), mode).toContain(
          "from './_runtime.managed.js'",
        )
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.managed.ts',
          'app/src/resources/articles.ts',
        )
      }

      // (t) Round-15 HIGH 3: A custom export added to an existing client DURING runtime allocation
      //     (`EEXIST` fallback to `_runtime.managed.ts`) MUST NOT be discarded by a stale snapshot
      //     on either target or reconciliation paths!
      for (const mode of ['target', 'reconcile'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project([ARTICLE], [QUERY, HTTP])
        await generate(ARTICLE)
        const originalArticleClient = await read('app/src/resources/articles.ts')
        const racedPublicRuntime = `${await read('app/src/resources/_runtime.ts')}\nexport const racedPublic = true\n`
        await rm(join(root, 'app/src/resources/_runtime.ts'))
        await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
        const primaryRuntimeFile = join(root, 'app/src/resources/_runtime.ts')
        const articlesFile = join(root, 'app/src/resources/articles.ts')
        let raceFired = false
        fsRaceHook.beforeWxWrite = async (filePath) => {
          if (!raceFired && filePath === primaryRuntimeFile) {
            raceFired = true
            await writeFile(primaryRuntimeFile, racedPublicRuntime, 'utf8')
            await writeFile(
              articlesFile,
              `${originalArticleClient}\nexport const addedDuringAlloc = 99\n`,
              'utf8',
            )
          }
        }
        try {
          if (mode === 'target') await generate(ARTICLE)
          else await reconcileProjectResourceClients(root, registry)
        } finally {
          fsRaceHook.beforeWxWrite = null
        }
        expect(raceFired, mode).toBe(true)
        const updated = await read('app/src/resources/articles.ts')
        expect(updated, mode).toContain('addedDuringAlloc')
        expect(updated, mode).toContain("from './_runtime.managed.js'")
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.managed.ts',
          'app/src/resources/articles.ts',
        )
      }

      // (u) Round-15 MEDIUM 1: Inline public viewer combined with an existing runtime value import
      //     (such as `readPage`) MUST STILL replace inline public viewer stubs so authenticated
      //     reads succeed instead of immediately failing with `The session changed.`!
      const inlineWithReadPage = committedHeadArticlesClient
        .replace(
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          [
            "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
            "import { readPage } from './_runtime.js'",
          ].join('\n'),
        )
        .concat('\nexport const keepReadPage = readPage\n')
      for (const mode of ['reconcile', 'sibling', 'target'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
          QUERY,
          HTTP,
          '@molecule/app-auth',
        ])
        await mkdir(join(root, 'app/src/resources'), { recursive: true })
        await writeFile(join(root, 'app/src/resources/articles.ts'), inlineWithReadPage)
        for (let pass = 0; pass < 2; pass++) {
          if (mode === 'reconcile') await reconcileProjectResourceClients(root, registry)
          else if (mode === 'sibling') await generate(COMMENT)
          else await generate(ARTICLE)
        }
        const migrated = await read('app/src/resources/articles.ts')
        expect(migrated, mode).not.toContain("return 'public'")
        expect(migrated, mode).toContain('keepReadPage')
        expect(migrated, mode).toMatch(
          /import\s*\{[^}]*\breadPage\b[^}]*\bresourceHttp\b[^}]*\buseResourceViewer\b[^}]*\}\s*from\s*'\.\/_runtime\.js'/,
        )
        compileArticleWithRuntime('app/src/resources/_runtime.ts', `inline-readPage/${mode}`)
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.ts',
          'app/src/resources/articles.ts',
        )
      }

      // (v) Round-15 MEDIUM 2: `export default function getResourceViewer()` MUST remain a default
      //     export (`export default getResourceViewer`) so default imports compile with 0 TS2613!
      const defaultExportViewerClient = committedHeadArticlesClient.replace(
        'function getResourceViewer(): string | null {',
        'export default function getResourceViewer(): string | null {',
      )
      for (const mode of ['reconcile', 'sibling', 'target'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
          QUERY,
          HTTP,
          '@molecule/app-auth',
        ])
        await mkdir(join(root, 'app/src/resources'), { recursive: true })
        await writeFile(join(root, 'app/src/resources/articles.ts'), defaultExportViewerClient)
        for (let pass = 0; pass < 2; pass++) {
          if (mode === 'reconcile') await reconcileProjectResourceClients(root, registry)
          else if (mode === 'sibling') await generate(COMMENT)
          else await generate(ARTICLE)
        }
        const migrated = await read('app/src/resources/articles.ts')
        expect(migrated, mode).toContain('export default getResourceViewer')
        expect(migrated, mode).not.toContain('export { getResourceViewer }')
        const defaultPaths = reactCompilePaths()
        if (
          Object.values(defaultPaths)
            .flat()
            .every((p) => existsSync(p))
        ) {
          const consumerFile = join(root, 'app/src/resources/default-consumer.ts')
          await writeFile(
            consumerFile,
            "import getViewer from './articles.js'\nexport const v: string | null = getViewer()\n",
          )
          const prog = createCachedProgram(
            [
              join(root, 'app/src/resources/_runtime.ts'),
              join(root, 'app/src/resources/articles.ts'),
              consumerFile,
            ],
            {
              target: ts.ScriptTarget.ES2022,
              module: ts.ModuleKind.NodeNext,
              moduleResolution: ts.ModuleResolutionKind.NodeNext,
              strict: true,
              noEmit: true,
              skipLibCheck: true,
              paths: defaultPaths,
            },
          )
          const diags = ts
            .getPreEmitDiagnostics(prog)
            .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
          expect(diags, `default-export-viewer/${mode}`).toEqual([])
        }
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.ts',
          'app/src/resources/articles.ts',
        )
      }

      // (w) Round-16 HIGH 1: `http: (net as typeof net).getClient`, `http() { return getClient() }`,
      //     and `scopeResource!(...)` MUST be guarded across all 3 paths (2 passes)!
      const namespaceAsClient = committedHeadArticlesClient
        .replace(
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import * as net from '@molecule/app-http'\nconst { unwrapList, unwrapSingle } = net",
        )
        .replace('http: getClient,', 'http: (net as typeof net).getClient,')
      const methodDeclHttpClient = committedHeadArticlesClient.replace(
        'http: getClient,',
        'http() {\n      return getClient()\n    },',
      )
      const nonNullScopeClient = committedHeadArticlesClient.replace(
        'const articles = scopeResource((_viewer) =>',
        'const articles = scopeResource!((_viewer) =>',
      )
      for (const [variant, fixture] of [
        ['namespace-as', namespaceAsClient],
        ['http-method', methodDeclHttpClient],
        ['scope-non-null', nonNullScopeClient],
      ] as const) {
        for (const mode of ['reconcile', 'sibling', 'target'] as const) {
          await rm(join(root, 'app'), { recursive: true, force: true })
          await rm(join(root, 'api'), { recursive: true, force: true })
          await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
            QUERY,
            HTTP,
            '@molecule/app-auth',
          ])
          await mkdir(join(root, 'app/src/resources'), { recursive: true })
          await writeFile(join(root, 'app/src/resources/articles.ts'), fixture)
          for (let pass = 0; pass < 2; pass++) {
            if (mode === 'reconcile') await reconcileProjectResourceClients(root, registry)
            else if (mode === 'sibling') await generate(COMMENT)
            else await generate(ARTICLE)
          }
          compileArticleWithRuntime('app/src/resources/_runtime.ts', `${variant}/${mode}`)
          await assertStaleViewerQueryRejects(
            'app/src/resources/_runtime.ts',
            'app/src/resources/articles.ts',
          )
        }
      }

      // (x) Round-16 MEDIUM 1: Existing aliased runtime imports (`getResourceViewer as viewerFn`)
      //     MUST NOT suppress adding the unaliased `getResourceViewer` binding required when stock
      //     inline helpers (including `export default function getResourceViewer()`) are replaced!
      const aliasedRuntimeWithDefaultViewer = committedHeadArticlesClient
        .replace(
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          [
            "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
            "import { getResourceViewer as viewerFn, useResourceViewer as hookAlias } from './_runtime.js'",
          ].join('\n'),
        )
        .replace(
          'function getResourceViewer(): string | null {',
          'export default function getResourceViewer(): string | null {',
        )
        .concat('\nexport const aliasedRefs = () => [viewerFn(), hookAlias()]\n')
      for (const mode of ['reconcile', 'sibling', 'target'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
          QUERY,
          HTTP,
          '@molecule/app-auth',
        ])
        await mkdir(join(root, 'app/src/resources'), { recursive: true })
        await writeFile(
          join(root, 'app/src/resources/articles.ts'),
          aliasedRuntimeWithDefaultViewer,
        )
        for (let pass = 0; pass < 2; pass++) {
          if (mode === 'reconcile') await reconcileProjectResourceClients(root, registry)
          else if (mode === 'sibling') await generate(COMMENT)
          else await generate(ARTICLE)
        }
        const migrated = await read('app/src/resources/articles.ts')
        expect(migrated, mode).toContain('export default getResourceViewer')
        expect(migrated, mode).toContain('getResourceViewer as viewerFn')
        expect(migrated, mode).toContain('useResourceViewer as hookAlias')
        compileArticleWithRuntime('app/src/resources/_runtime.ts', `aliased-runtime/${mode}`)
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.ts',
          'app/src/resources/articles.ts',
        )
      }

      // (y) Round-16 HIGH 2: Concurrent custom exports added AFTER the planning read (during async
      //     contract/template planning) MUST survive across target, sibling, and reconciliation paths!
      for (const mode of ['target', 'sibling', 'reconcile'] as const) {
        await rm(join(root, 'app'), { recursive: true, force: true })
        await rm(join(root, 'api'), { recursive: true, force: true })
        await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [QUERY, HTTP])
        await generate(ARTICLE)
        const pubRuntime = await read('app/src/resources/_runtime.ts')
        await writeFile(
          join(root, 'app/src/resources/_runtime.ts'),
          `${pubRuntime}\nexport const customPrimary = true\n`,
        )
        await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
          QUERY,
          HTTP,
          '@molecule/app-auth',
        ])
        const articlesFile = join(root, 'app/src/resources/articles.ts')
        let readCount = 0
        let injectedDuringPlan = false
        // In `target` and `reconcile`, read #1 is pre-allocation inspection and read #2 is the
        // post-allocation planning read; in `sibling`, read #1 is the sibling planning read itself.
        const triggerReadNumber = mode === 'sibling' ? 1 : 2
        fsRaceHook.afterReadFile = async (filePath, content) => {
          if (filePath !== articlesFile || injectedDuringPlan) return
          readCount++
          if (readCount === triggerReadNumber && !content.includes('addedDuringPlanning')) {
            injectedDuringPlan = true
            await writeFile(
              articlesFile,
              `${content}\nexport const addedDuringPlanning = 123\n`,
              'utf8',
            )
          }
        }
        try {
          if (mode === 'target') await generate(ARTICLE)
          else if (mode === 'sibling') await generate(COMMENT)
          else await reconcileProjectResourceClients(root, registry)
        } finally {
          fsRaceHook.afterReadFile = null
        }
        expect(injectedDuringPlan, mode).toBe(true)
        const updated = await read('app/src/resources/articles.ts')
        expect(updated, mode).toContain('addedDuringPlanning')
        expect(updated, mode).toContain("from './_runtime.managed.js'")
        compileArticleWithRuntime('app/src/resources/_runtime.managed.ts', `plan-race/${mode}`)
        await assertStaleViewerQueryRejects(
          'app/src/resources/_runtime.managed.ts',
          'app/src/resources/articles.ts',
        )
      }
    }, 90_000)
  })

  it('records the exact written digest in eslint.config.js so concurrent edits during ESLint registration survive pass 2 across all 3 paths', async () => {
    const eslintTemplate = readFileSync(
      join(import.meta.dirname, '../../../templates/shared/eslint.config.js.tpl'),
      'utf8',
    )
    for (const mode of ['target', 'sibling', 'reconcile'] as const) {
      await rm(join(root, 'app'), { recursive: true, force: true })
      await rm(join(root, 'api'), { recursive: true, force: true })
      await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [QUERY, HTTP])
      await writeFile(join(root, 'app/eslint.config.js'), eslintTemplate)
      if (mode !== 'target') {
        await generate(ARTICLE)
        // Customize primary runtime so pass 1 actually writes an upgraded `articles.ts` onto
        // `_runtime.managed.ts` and registers its generated digest in `eslint.config.js`.
        const pubRuntime = await read('app/src/resources/_runtime.ts')
        await writeFile(
          join(root, 'app/src/resources/_runtime.ts'),
          `${pubRuntime}\nexport const customPrimary = true\n`,
        )
      }
      await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
        QUERY,
        HTTP,
        '@molecule/app-auth',
      ])

      const eslintConfigFile = join(root, 'app/eslint.config.js')
      const articlesFile = join(root, 'app/src/resources/articles.ts')
      let injected = false
      fsRaceHook.afterReadFile = async (filePath) => {
        if (injected || filePath !== eslintConfigFile || !existsSync(articlesFile)) return
        const cur = readFileSync(articlesFile, 'utf8')
        if (!cur.includes('concurrent')) {
          injected = true
          await writeFile(articlesFile, `${cur}\nexport const concurrent = 42\n`, 'utf8')
        }
      }
      try {
        if (mode === 'target') await generate(ARTICLE)
        else if (mode === 'sibling') await generate(COMMENT)
        else await reconcileProjectResourceClients(root, registry)
      } finally {
        fsRaceHook.afterReadFile = null
      }
      expect(injected, mode).toBe(true)
      expect(await read('app/src/resources/articles.ts'), mode).toContain(
        'export const concurrent = 42',
      )

      // Pass 2 (with an added optional feature so canonical auth source changes): `concurrent`
      // MUST NOT be treated as part of the generated digest and MUST survive pass 2!
      await project(
        mode === 'sibling'
          ? [ARTICLE, COMMENT, '@molecule/api-resource-reaction']
          : [ARTICLE, '@molecule/api-resource-reaction'],
        [QUERY, HTTP, '@molecule/app-auth'],
      )
      if (mode === 'target') await generate(ARTICLE)
      else if (mode === 'sibling') await generate(COMMENT)
      else await reconcileProjectResourceClients(root, registry)

      expect(await read('app/src/resources/articles.ts'), `${mode} pass 2`).toContain(
        'export const concurrent = 42',
      )
    }
  })

  it('guards namespace-qualified runtime calls, nested scopeResource calls, and destructured viewer parameters across migration paths', async () => {
    const compileWithRuntime = (
      runtimeRelPath: string,
      label: string,
      noUnusedLocals = false,
    ): void => {
      const paths = reactCompilePaths()
      if (
        !Object.values(paths)
          .flat()
          .every((p) => existsSync(p))
      )
        return
      const prog = createCachedProgram(
        [join(root, runtimeRelPath), join(root, 'app/src/resources/articles.ts')],
        {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.NodeNext,
          moduleResolution: ts.ModuleResolutionKind.NodeNext,
          strict: true,
          noUnusedLocals,
          noEmit: true,
          skipLibCheck: true,
          paths,
        },
      )
      const diags = ts
        .getPreEmitDiagnostics(prog)
        .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
      expect(diags, label).toEqual([])
    }

    const assertViewerIsolation = async (
      runtimeRelPath: string,
      clientRelPath: string,
      invokeList: (exports: Record<string, (...args: unknown[]) => unknown>) => {
        fetch: () => Promise<unknown>
      },
    ): Promise<void> => {
      const runtimeEmitted = ts.transpileModule(await read(runtimeRelPath), {
        compilerOptions: { module: ts.ModuleKind.CommonJS },
      }).outputText
      const clientEmitted = ts.transpileModule(await read(clientRelPath), {
        compilerOptions: { module: ts.ModuleKind.CommonJS },
      }).outputText
      let activeUser: { id: string } = { id: 'viewer-a' }
      const listeners = new Set<() => void>()
      const authClient = {
        getState: () => ({ status: 'authenticated', user: activeUser }),
        subscribe: (fn: () => void) => {
          listeners.add(fn)
          return () => listeners.delete(fn)
        },
      }
      let transportCalls = 0
      const httpClient = {
        get: async () => {
          transportCalls++
          return { data: [{ id: '1', slug: 'secret', title: `Secret for ${activeUser.id}` }] }
        },
        post: async () => ({ data: null }),
        put: async () => ({ data: null }),
        patch: async () => ({ data: null }),
        delete: async () => ({ data: null }),
      }
      const loadedRuntimeBySpec = new Map<string, Record<string, unknown>>()
      const loadSiblingRuntime = (spec: string): Record<string, unknown> => {
        const cached = loadedRuntimeBySpec.get(spec)
        if (cached) return cached
        const targetRel = spec.replace(/^\.\//, 'app/src/resources/').replace(/\.js$/, '.ts')
        const rawSrc = readFileSync(join(root, targetRel), 'utf8')
        const emitted = ts.transpileModule(rawSrc, {
          compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
        }).outputText
        const modExports: Record<string, unknown> = {}
        new Function('require', 'exports', emitted)((dep: string) => {
          if (dep === '@molecule/app-auth') {
            return { hasClient: () => true, getClient: () => authClient }
          }
          if (dep === 'react') {
            return { useSyncExternalStore: (_s: unknown, get: () => unknown) => get() }
          }
          throw new Error(`Unexpected runtime require: ${dep}`)
        }, modExports)
        loadedRuntimeBySpec.set(spec, modExports)
        return modExports
      }
      const primaryRuntimeSpec = `./${runtimeRelPath.split('/').at(-1)!.replace(/\.ts$/, '.js')}`
      const runtimeExports: Record<string, unknown> = {}
      new Function('require', 'exports', runtimeEmitted)((spec: string) => {
        if (spec === '@molecule/app-auth') {
          return { hasClient: () => true, getClient: () => authClient }
        }
        if (spec === 'react') {
          return { useSyncExternalStore: (_s: unknown, get: () => unknown) => get() }
        }
        throw new Error(`Unexpected runtime require: ${spec}`)
      }, runtimeExports)
      loadedRuntimeBySpec.set(primaryRuntimeSpec, runtimeExports)
      const clientExports: Record<string, (...args: unknown[]) => unknown> = {}
      new Function('require', 'exports', clientEmitted)((spec: string) => {
        if (spec.startsWith('./_runtime')) return loadSiblingRuntime(spec)
        if (spec === QUERY) return { createQueryResource, useQuery: (q: unknown) => q }
        if (spec === HTTP) return { getClient: () => httpClient, unwrapList, unwrapSingle }
        throw new Error(`Unexpected client require: ${spec}`)
      }, clientExports)

      const staleA = invokeList(clientExports)
      activeUser = { id: 'viewer-b' }
      for (const fn of listeners) fn()
      await expect(staleA.fetch()).rejects.toThrow('The session changed.')
      expect(transportCalls).toBe(0)
    }

    // 1. Round-17 HIGH 2: Namespace-qualified `import * as rt from './_runtime.js'` with
    //    `rt.scopeResource(v => ({ http: getClient }))` across all 3 paths (2 passes)!
    const namespaceRuntimeClient = [
      '/* Generated by mlcl for @molecule/api-resource-article */',
      "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
      "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
      "import * as rt from './_runtime.js'",
      '',
      'export interface Article { id: string; slug: string; title: string }',
      '',
      'const articles = rt.scopeResource((v) =>',
      '  createQueryResource<Article>({',
      "    name: 'articles',",
      "    path: '/articles',",
      "    id: 'slug',",
      '    http: getClient,',
      '    readList: (response) => unwrapList<Article>(response),',
      '    readOne: (response) => unwrapSingle<Article>(response),',
      '  }),',
      ')',
      '',
      'export function useArticles(params: Record<string, unknown> | null = {}) {',
      '  const viewer = rt.useResourceViewer()',
      '  return useQuery(viewer === null || params === null ? null : articles(viewer).list(viewer, params))',
      '}',
      '',
    ].join('\n')
    for (const mode of ['reconcile', 'sibling', 'target'] as const) {
      await rm(join(root, 'app'), { recursive: true, force: true })
      await rm(join(root, 'api'), { recursive: true, force: true })
      await project(mode === 'sibling' ? [ARTICLE, COMMENT] : [ARTICLE], [
        QUERY,
        HTTP,
        '@molecule/app-auth',
      ])
      await mkdir(join(root, 'app/src/resources'), { recursive: true })
      await writeFile(join(root, 'app/src/resources/articles.ts'), namespaceRuntimeClient)
      for (let pass = 0; pass < 2; pass++) {
        if (mode === 'reconcile') await reconcileProjectResourceClients(root, registry)
        else if (mode === 'sibling') await generate(COMMENT)
        else await generate(ARTICLE)
      }
      const migrated = await read('app/src/resources/articles.ts')
      expect(migrated, mode).toContain('rt.resourceHttp(v, getClient)')
      compileWithRuntime('app/src/resources/_runtime.ts', `namespace-runtime/${mode}`)
      await assertViewerIsolation(
        'app/src/resources/_runtime.ts',
        'app/src/resources/articles.ts',
        (exp) => exp.useArticles() as { fetch: () => Promise<unknown> },
      )
    }

    // 2. Round-17 MEDIUM 1: Nested `scopeResource(v => scopeResource(w => ...))` MUST NOT emit
    //    overlapping edits or fail formatting, and MUST isolate viewers!
    const nestedScopeClient = [
      '/* Generated by mlcl for @molecule/api-resource-article */',
      "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
      "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
      "import { scopeResource, useResourceViewer } from './_runtime.js'",
      '',
      'export interface Article { id: string; slug: string; title: string }',
      '',
      'const nestedArticles = scopeResource((_v) =>',
      '  scopeResource((w) =>',
      '    createQueryResource<Article>({',
      "      name: 'articles',",
      "      path: '/articles',",
      "      id: 'slug',",
      '      http: getClient,',
      '      readList: (response) => unwrapList<Article>(response),',
      '      readOne: (response) => unwrapSingle<Article>(response),',
      '    }),',
      '  ),',
      ')',
      '',
      'export function useArticles(params: Record<string, unknown> | null = {}) {',
      '  const viewer = useResourceViewer()',
      '  return useQuery(viewer === null || params === null ? null : nestedArticles(viewer)(viewer).list(viewer, params))',
      '}',
      '',
    ].join('\n')
    await rm(join(root, 'app'), { recursive: true, force: true })
    await rm(join(root, 'api'), { recursive: true, force: true })
    await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    await writeFile(join(root, 'app/src/resources/articles.ts'), nestedScopeClient)
    await reconcileProjectResourceClients(root, registry)
    const migratedNested = await read('app/src/resources/articles.ts')
    expect(migratedNested).toContain('() => resourceHttp(w, getClient)')
    expect(migratedNested).not.toContain(')ourceHttp')
    expect(migratedNested.match(/resourceHttp\(/g)).toHaveLength(1)
    compileWithRuntime('app/src/resources/_runtime.ts', 'nested-scopeResource')
    await assertViewerIsolation(
      'app/src/resources/_runtime.ts',
      'app/src/resources/articles.ts',
      (exp) => exp.useArticles() as { fetch: () => Promise<unknown> },
    )

    // 3. Round-17 MEDIUM 2: Destructured viewer parameter `scopeResource(({ length }) => ...)`
    //    (concise arrow expression AND block body) MUST bind the destructured pattern cleanly,
    //    compile with 0 diagnostics, preserve `length`, and isolate viewers!
    const destructuredConciseClient = [
      '/* Generated by mlcl for @molecule/api-resource-article */',
      "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
      "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
      "import { scopeResource, useResourceViewer } from './_runtime.js'",
      '',
      'export interface Article { id: string; slug: string; title: string }',
      '',
      'const articles = scopeResource(({ length }) => ({',
      '  viewerLen: length,',
      '  resource: createQueryResource<Article>({',
      "    name: 'articles',",
      "    path: '/articles',",
      "    id: 'slug',",
      '    http: getClient,',
      '    readList: (response) => unwrapList<Article>(response),',
      '    readOne: (response) => unwrapSingle<Article>(response),',
      '  }),',
      '}))',
      '',
      'export function useArticles(params: Record<string, unknown> | null = {}) {',
      '  const viewer = useResourceViewer()',
      '  return useQuery(viewer === null || params === null ? null : articles(viewer).resource.list(viewer, params))',
      '}',
      '',
      'export function getViewerLength(): number {',
      '  const viewer = useResourceViewer()',
      '  return viewer === null ? 0 : articles(viewer).viewerLen',
      '}',
      '',
    ].join('\n')
    await rm(join(root, 'app'), { recursive: true, force: true })
    await rm(join(root, 'api'), { recursive: true, force: true })
    await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    await writeFile(join(root, 'app/src/resources/articles.ts'), destructuredConciseClient)
    await reconcileProjectResourceClients(root, registry)
    const migratedDestructured = await read('app/src/resources/articles.ts')
    expect(migratedDestructured).toContain('let { length } = __mlclViewer')
    expect(migratedDestructured).toContain('resourceHttp(__mlclViewer, getClient)')
    compileWithRuntime('app/src/resources/_runtime.ts', 'destructured-viewer-param')
    await assertViewerIsolation(
      'app/src/resources/_runtime.ts',
      'app/src/resources/articles.ts',
      (exp) => {
        expect(exp.getViewerLength()).toBeGreaterThan(0)
        return exp.useArticles() as { fetch: () => Promise<unknown> }
      },
    )

    // 4. Round-18 HIGH 2: Nested `scopeResource` inside an `http: () => ...` callback MUST NOT
    //    produce overlapping edits (`resourceHttp(w, getClient)p(v, getClient)`), must format and
    //    compile cleanly, and must isolate viewers!
    const nestedHttpCallbackClient = [
      '/* Generated by mlcl for @molecule/api-resource-article */',
      "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
      "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
      "import { scopeResource, useResourceViewer } from './_runtime.js'",
      '',
      'export interface Article { id: string; slug: string; title: string }',
      '',
      'const articles = scopeResource((v) =>',
      '  createQueryResource<Article>({',
      "    name: 'articles',",
      "    path: '/articles',",
      "    id: 'slug',",
      '    http: () => scopeResource((w) => ({ http: () => getClient() }))(v).http(),',
      '    readList: (response) => unwrapList<Article>(response),',
      '    readOne: (response) => unwrapSingle<Article>(response),',
      '  }),',
      ')',
      '',
      'export function useArticles(params: Record<string, unknown> | null = {}) {',
      '  const viewer = useResourceViewer()',
      '  return useQuery(viewer === null || params === null ? null : articles(viewer).list(viewer, params))',
      '}',
      '',
    ].join('\n')
    await rm(join(root, 'app'), { recursive: true, force: true })
    await rm(join(root, 'api'), { recursive: true, force: true })
    await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    await writeFile(join(root, 'app/src/resources/articles.ts'), nestedHttpCallbackClient)
    await reconcileProjectResourceClients(root, registry)
    const migratedNestedHttp = await read('app/src/resources/articles.ts')
    expect(migratedNestedHttp).toContain('resourceHttp(w, getClient)')
    expect(migratedNestedHttp.match(/resourceHttp\(/g)).toHaveLength(1)
    compileWithRuntime('app/src/resources/_runtime.ts', 'nested-http-callback')
    await assertViewerIsolation(
      'app/src/resources/_runtime.ts',
      'app/src/resources/articles.ts',
      (exp) => exp.useArticles() as { fetch: () => Promise<unknown> },
    )

    // 5. Round-18 MEDIUM 1: Callback parameter shadowing the runtime namespace identifier
    //    (`import * as rt from './_runtime.js'; rt.scopeResource((rt) => ...)`) MUST import a
    //    named `resourceHttp` binding instead of emitting `rt.resourceHttp(rt, ...)` (0 TS2339)!
    const shadowedNamespaceClient = namespaceRuntimeClient.replace(
      'const articles = rt.scopeResource((v) =>',
      'const articles = rt.scopeResource((rt) =>',
    )
    await rm(join(root, 'app'), { recursive: true, force: true })
    await rm(join(root, 'api'), { recursive: true, force: true })
    await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    await writeFile(join(root, 'app/src/resources/articles.ts'), shadowedNamespaceClient)
    for (let pass = 0; pass < 2; pass++) {
      await reconcileProjectResourceClients(root, registry)
    }
    const migratedShadowed = await read('app/src/resources/articles.ts')
    expect(migratedShadowed).not.toContain('rt.resourceHttp')
    expect(migratedShadowed).toContain('resourceHttp(rt, getClient)')
    compileWithRuntime('app/src/resources/_runtime.ts', 'shadowed-namespace-param')
    await assertViewerIsolation(
      'app/src/resources/_runtime.ts',
      'app/src/resources/articles.ts',
      (exp) => exp.useArticles() as { fetch: () => Promise<unknown> },
    )

    // 6. Round-18 MEDIUM 2: Mutating a destructured viewer parameter (`length++`) MUST compile
    //    with 0 TS2588 (uses `let`, not `const`) and preserve runtime behavior!
    const mutableDestructuredClient = destructuredConciseClient
      .replace(
        'const articles = scopeResource(({ length }) => ({',
        'const articles = scopeResource(({ length }) => {\n  length++\n  return {',
      )
      .replace(
        '    readOne: (response) => unwrapSingle<Article>(response),\n  }),\n}))',
        '    readOne: (response) => unwrapSingle<Article>(response),\n  }),\n  }\n})',
      )
    await rm(join(root, 'app'), { recursive: true, force: true })
    await rm(join(root, 'api'), { recursive: true, force: true })
    await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    await writeFile(join(root, 'app/src/resources/articles.ts'), mutableDestructuredClient)
    await reconcileProjectResourceClients(root, registry)
    const migratedMutable = await read('app/src/resources/articles.ts')
    expect(migratedMutable).toContain('let { length } = __mlclViewer')
    expect(migratedMutable).toContain('length++')
    compileWithRuntime('app/src/resources/_runtime.ts', 'mutable-destructured-param')
    await assertViewerIsolation(
      'app/src/resources/_runtime.ts',
      'app/src/resources/articles.ts',
      (exp) => {
        expect(exp.getViewerLength()).toBeGreaterThan(1)
        return exp.useArticles() as { fetch: () => Promise<unknown> }
      },
    )

    // 7. Round-19 MEDIUM 1: Nested `const rt = 5` inside `http: () => { ... return getClient() }`
    //    shadows the runtime namespace `rt` at the insertion site -> MUST import a named
    //    `resourceHttp` helper instead of emitting `rt.resourceHttp` (0 TS2339)!
    const nestedShadowedNamespaceClient = namespaceRuntimeClient.replace(
      '    http: getClient,',
      '    http: () => {\n      const rt = 5\n      void rt\n      return getClient()\n    },',
    )
    await rm(join(root, 'app'), { recursive: true, force: true })
    await rm(join(root, 'api'), { recursive: true, force: true })
    await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    await writeFile(join(root, 'app/src/resources/articles.ts'), nestedShadowedNamespaceClient)
    for (let pass = 0; pass < 2; pass++) {
      await reconcileProjectResourceClients(root, registry)
    }
    const migratedNestedShadowed = await read('app/src/resources/articles.ts')
    expect(migratedNestedShadowed).not.toContain('rt.resourceHttp')
    expect(migratedNestedShadowed).toContain('return resourceHttp(v, getClient)')
    compileWithRuntime('app/src/resources/_runtime.ts', 'nested-shadowed-namespace')
    await assertViewerIsolation(
      'app/src/resources/_runtime.ts',
      'app/src/resources/articles.ts',
      (exp) => exp.useArticles() as { fetch: () => Promise<unknown> },
    )

    // 8. Round-20 HIGH 3: Shadowed existing named `resourceHttp` import (`const resourceHttp = 5`
    //    inside `http: () => { ... return getClient() }`) MUST import `resourceHttp as __mlclResourceHttp`
    //    and call `__mlclResourceHttp(v, getClient)` (0 TS2349!) across 2 passes!
    const shadowedNamedResourceHttpClient = [
      '/** Generated by mlcl for @molecule/api-resource-article. */',
      "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
      "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
      "import { resourceHttp, scopeResource, useResourceViewer } from './_runtime.js'",
      '',
      'export interface Article {',
      '  slug: string',
      '}',
      'export const keepImportedHttp = resourceHttp',
      'const articles = scopeResource((v) =>',
      '  createQueryResource<Article>({',
      "    name: 'articles',",
      "    path: '/articles',",
      "    id: 'slug',",
      '    http: () => {',
      '      const resourceHttp = 5',
      '      void resourceHttp',
      '      return getClient()',
      '    },',
      '    readList: (response) => unwrapList<Article>(response),',
      '    readOne: (response) => unwrapSingle<Article>(response),',
      '  }),',
      ')',
      'export function useArticles() {',
      '  const viewer = useResourceViewer()',
      '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
      '}',
      '',
    ].join('\n')
    await rm(join(root, 'app'), { recursive: true, force: true })
    await rm(join(root, 'api'), { recursive: true, force: true })
    await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    await writeFile(join(root, 'app/src/resources/articles.ts'), shadowedNamedResourceHttpClient)
    for (let pass = 0; pass < 2; pass++) {
      await reconcileProjectResourceClients(root, registry)
    }
    const migratedShadowedNamed = await read('app/src/resources/articles.ts')
    expect(migratedShadowedNamed).toContain('resourceHttp as __mlclResourceHttp')
    expect(migratedShadowedNamed).toContain('return __mlclResourceHttp(v, getClient)')
    compileWithRuntime('app/src/resources/_runtime.ts', 'shadowed-named-resource-http')
    await assertViewerIsolation(
      'app/src/resources/_runtime.ts',
      'app/src/resources/articles.ts',
      (exp) => exp.useArticles() as { fetch: () => Promise<unknown> },
    )

    // 9. Round-21 HIGH 4A: Shadowed viewer parameter (`const v = 5` inside `http: () => ...`)
    //    MUST capture the outer viewer parameter into `const __mlclViewer = v` and call
    //    `resourceHttp(__mlclViewer, getClient)` (0 TS2345) across 2 passes!
    const shadowedViewerParamClient = shadowedNamedResourceHttpClient.replace(
      '      const resourceHttp = 5\n      void resourceHttp\n      return getClient()',
      '      const v = 5\n      void v\n      return getClient()',
    )
    await rm(join(root, 'app'), { recursive: true, force: true })
    await rm(join(root, 'api'), { recursive: true, force: true })
    await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    await writeFile(join(root, 'app/src/resources/articles.ts'), shadowedViewerParamClient)
    for (let pass = 0; pass < 2; pass++) {
      await reconcileProjectResourceClients(root, registry)
    }
    const migratedShadowedViewer = await read('app/src/resources/articles.ts')
    expect(migratedShadowedViewer).toContain('const __mlclViewer = v')
    expect(migratedShadowedViewer).toContain('return resourceHttp(__mlclViewer, getClient)')
    compileWithRuntime('app/src/resources/_runtime.ts', 'shadowed-viewer-param')
    await assertViewerIsolation(
      'app/src/resources/_runtime.ts',
      'app/src/resources/articles.ts',
      (exp) => exp.useArticles() as { fetch: () => Promise<unknown> },
    )

    // 10. Round-21 HIGH 4B: Hoisted `var resourceHttp = 5` inside a nested `if (true) { ... }`
    //     block MUST be detected by `isNameShadowedAt` and fall back to `resourceHttp as __mlclResourceHttp`
    //     (0 TS2349) across 2 passes!
    const hoistedVarShadowClient = shadowedNamedResourceHttpClient.replace(
      '      const resourceHttp = 5\n      void resourceHttp\n      return getClient()',
      '      if (Math.random() >= 0) {\n        var resourceHttp = 5\n        void resourceHttp\n      }\n      return getClient()',
    )
    await rm(join(root, 'app'), { recursive: true, force: true })
    await rm(join(root, 'api'), { recursive: true, force: true })
    await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    await writeFile(join(root, 'app/src/resources/articles.ts'), hoistedVarShadowClient)
    for (let pass = 0; pass < 2; pass++) {
      await reconcileProjectResourceClients(root, registry)
    }
    const migratedHoistedVar = await read('app/src/resources/articles.ts')
    expect(migratedHoistedVar).toContain('resourceHttp as __mlclResourceHttp')
    expect(migratedHoistedVar).toContain('return __mlclResourceHttp(v, getClient)')
    compileWithRuntime('app/src/resources/_runtime.ts', 'hoisted-var-shadow-resource-http')
    await assertViewerIsolation(
      'app/src/resources/_runtime.ts',
      'app/src/resources/articles.ts',
      (exp) => exp.useArticles() as { fetch: () => Promise<unknown> },
    )

    // 11. Round-22 MEDIUM 2: Switch-wide lexical shadowing (`const resourceHttp = 5` in a sibling
    //     `case` branch while `default:` calls `getClient()`) MUST be detected by `isNameShadowedAt`
    //     and fall back to `resourceHttp as __mlclResourceHttp` (avoiding TDZ ReferenceError)!
    const switchSiblingShadowClient = shadowedNamedResourceHttpClient.replace(
      '      const resourceHttp = 5\n      void resourceHttp\n      return getClient()',
      '      switch (Math.floor(Math.random())) {\n        case 1:\n          const resourceHttp = 5\n          void resourceHttp\n          break\n        default:\n          return getClient()\n      }\n      return getClient()',
    )
    await rm(join(root, 'app'), { recursive: true, force: true })
    await rm(join(root, 'api'), { recursive: true, force: true })
    await project([ARTICLE], [QUERY, HTTP, '@molecule/app-auth'])
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    await writeFile(join(root, 'app/src/resources/articles.ts'), switchSiblingShadowClient)
    for (let pass = 0; pass < 2; pass++) {
      await reconcileProjectResourceClients(root, registry)
    }
    const migratedSwitchShadow = await read('app/src/resources/articles.ts')
    expect(migratedSwitchShadow).toContain('resourceHttp as __mlclResourceHttp')
    expect(migratedSwitchShadow).toContain('return __mlclResourceHttp(v, getClient)')
    compileWithRuntime('app/src/resources/_runtime.ts', 'switch-sibling-shadow-resource-http')
    await assertViewerIsolation(
      'app/src/resources/_runtime.ts',
      'app/src/resources/articles.ts',
      (exp) => exp.useArticles() as { fetch: () => Promise<unknown> },
    )

    // 12. Round-22 HIGH 3: Customized `_runtime.ts` exporting custom `myHelper` alongside
    //     `scopeResource`: auth migration MUST move ONLY managed runtime exports to
    //     `./_runtime.managed.js` while keeping `import { myHelper } from './_runtime.js'`
    //     intact across 2 passes (0 TS diagnostics + full viewer isolation)!
    await rm(join(root, 'app'), { recursive: true, force: true })
    await rm(join(root, 'api'), { recursive: true, force: true })
    await project([ARTICLE], [QUERY, HTTP])
    await generate(ARTICLE)
    const basePublicRuntime = await read('app/src/resources/_runtime.ts')
    const customRuntimeWithHelper = `${basePublicRuntime}\nexport function myHelper(): number {\n  return 42\n}\n`
    await writeFile(join(root, 'app/src/resources/_runtime.ts'), customRuntimeWithHelper)
    const clientWithCustomRuntimeHelper = [
      '/** Generated by mlcl for @molecule/api-resource-article. */',
      "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
      "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
      "import { myHelper, scopeResource, useResourceViewer } from './_runtime.js'",
      '',
      'export interface Article {',
      '  slug: string',
      '}',
      'export const helperAnswer = myHelper()',
      'const articles = scopeResource((_v) =>',
      '  createQueryResource<Article>({',
      "    name: 'articles',",
      "    path: '/articles',",
      "    id: 'slug',",
      '    http: getClient,',
      '    readList: (response) => unwrapList<Article>(response),',
      '    readOne: (response) => unwrapSingle<Article>(response),',
      '  }),',
      ')',
      'export function useArticles() {',
      '  const viewer = useResourceViewer()',
      '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
      '}',
      '',
    ].join('\n')
    await writeFile(join(root, 'app/src/resources/articles.ts'), clientWithCustomRuntimeHelper)
    await writeFile(
      join(root, 'app/package.json'),
      JSON.stringify({
        dependencies: {
          [QUERY]: SINCE,
          [HTTP]: '1.0.0',
          '@molecule/app-auth': '1.0.0',
        },
      }),
    )
    for (let pass = 0; pass < 2; pass++) {
      await reconcileProjectResourceClients(root, registry)
    }
    const migratedCustomHelper = await read('app/src/resources/articles.ts')
    expect(migratedCustomHelper).toContain("import { myHelper } from './_runtime.js'")
    expect(migratedCustomHelper).toContain("from './_runtime.managed.js'")
    expect(migratedCustomHelper).not.toMatch(/myHelper[^}]*from '\.\/_runtime\.managed\.js'/)
    compileWithRuntime('app/src/resources/_runtime.managed.ts', 'custom-runtime-helper-partition')
    await assertViewerIsolation(
      'app/src/resources/_runtime.managed.ts',
      'app/src/resources/articles.ts',
      (exp) => {
        expect(exp.helperAnswer).toBe(42)
        return exp.useArticles() as { fetch: () => Promise<unknown> }
      },
    )

    // Round-23 HIGH 2A: Default binding alongside named managed bindings
    // (`import myHelper, { scopeResource, useResourceViewer } from './_runtime.js'`) MUST preserve
    // the default binding on `./_runtime.js` while moving managed exports to `./_runtime.managed.js`
    // across 2 passes (0 TS diagnostics + viewer isolation + `myHelper()` works)!
    await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    const customDefaultRuntime = `${basePublicRuntime}\nexport default function myHelper(): number { return 77 }\n`
    await writeFile(join(root, 'app/src/resources/_runtime.ts'), customDefaultRuntime)
    const clientWithDefaultRuntimeImport = [
      '/**',
      ' * Generated by mlcl for @molecule/api-resource-article.',
      ' */',
      "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
      "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
      '',
      "import myHelper, { scopeResource, useResourceViewer } from './_runtime.js'",
      '',
      'export interface Article {',
      '  slug: string',
      '}',
      'export const defaultAnswer = myHelper()',
      'const articles = scopeResource((_v) =>',
      '  createQueryResource<Article>({',
      "    name: 'articles',",
      "    path: '/articles',",
      "    id: 'slug',",
      '    http: getClient,',
      '    readList: (response) => unwrapList<Article>(response),',
      '    readOne: (response) => unwrapSingle<Article>(response),',
      '  }),',
      ')',
      'export function useArticles() {',
      '  const viewer = useResourceViewer()',
      '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
      '}',
      '',
    ].join('\n')
    await writeFile(join(root, 'app/src/resources/articles.ts'), clientWithDefaultRuntimeImport)
    for (let pass = 0; pass < 2; pass++) {
      await reconcileProjectResourceClients(root, registry)
    }
    const migratedDefault = await read('app/src/resources/articles.ts')
    expect(migratedDefault).toContain("import myHelper from './_runtime.js'")
    expect(migratedDefault).toContain("from './_runtime.managed.js'")
    compileWithRuntime('app/src/resources/_runtime.managed.ts', 'custom-runtime-default-partition')
    await assertViewerIsolation(
      'app/src/resources/_runtime.managed.ts',
      'app/src/resources/articles.ts',
      (exp) => {
        expect(exp.defaultAnswer).toBe(77)
        return exp.useArticles() as { fetch: () => Promise<unknown> }
      },
    )

    // Round-23 HIGH 2B: Mixed namespace import (`import * as rt from './_runtime.js'` calling BOTH
    // custom `rt.myHelper()` AND managed `rt.scopeResource` / `rt.useResourceViewer`) MUST keep
    // `import * as rt from './_runtime.js'` untouched for custom accesses while splitting managed
    // accesses onto a fresh managed namespace import across 2 passes (0 TS diagnostics + isolation)!
    await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    await writeFile(join(root, 'app/src/resources/_runtime.ts'), customRuntimeWithHelper)
    const clientWithMixedNamespaceImport = [
      '/**',
      ' * Generated by mlcl for @molecule/api-resource-article.',
      ' */',
      "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
      "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
      '',
      "import * as rt from './_runtime.js'",
      '',
      'export interface Article {',
      '  slug: string',
      '}',
      'export const nsHelperAnswer = rt.myHelper()',
      'const articles = rt.scopeResource((_v) =>',
      '  createQueryResource<Article>({',
      "    name: 'articles',",
      "    path: '/articles',",
      "    id: 'slug',",
      '    http: getClient,',
      '    readList: (response) => unwrapList<Article>(response),',
      '    readOne: (response) => unwrapSingle<Article>(response),',
      '  }),',
      ')',
      'export function useArticles() {',
      '  const viewer = rt.useResourceViewer()',
      '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
      '}',
      '',
    ].join('\n')
    await writeFile(join(root, 'app/src/resources/articles.ts'), clientWithMixedNamespaceImport)
    for (let pass = 0; pass < 2; pass++) {
      await reconcileProjectResourceClients(root, registry)
    }
    const migratedMixedNs = await read('app/src/resources/articles.ts')
    expect(migratedMixedNs).toContain("import * as rt from './_runtime.js'")
    expect(migratedMixedNs).toContain('rt.myHelper()')
    expect(migratedMixedNs).toContain("import * as __mlclRuntime from './_runtime.managed.js'")
    expect(migratedMixedNs).toContain('__mlclRuntime.scopeResource(')
    expect(migratedMixedNs).toContain('__mlclRuntime.useResourceViewer()')
    expect(migratedMixedNs).toContain('__mlclRuntime.resourceHttp(')
    compileWithRuntime('app/src/resources/_runtime.managed.ts', 'custom-runtime-mixed-namespace')
    await assertViewerIsolation(
      'app/src/resources/_runtime.managed.ts',
      'app/src/resources/articles.ts',
      (exp) => {
        expect(exp.nsHelperAnswer).toBe(42)
        return exp.useArticles() as { fetch: () => Promise<unknown> }
      },
    )

    // Round-24 HIGH 1: Mixed namespace import (`import * as rt from './_runtime.js'`) with
    // destructured managed bindings (`const { useResourceViewer } = rt` AND mixed destructuring
    // `const { myHelper, getWriteViewer } = rt`) MUST rebind managed properties from `__mlclRuntime`
    // while keeping custom properties on `rt` across 2 passes (0 TS diagnostics + viewer isolation)!
    await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    await writeFile(join(root, 'app/src/resources/_runtime.ts'), customRuntimeWithHelper)
    const clientWithDestructuredNamespace = [
      '/**',
      ' * Generated by mlcl for @molecule/api-resource-article.',
      ' */',
      "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
      "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
      '',
      "import * as rt from './_runtime.js'",
      '',
      'export interface Article {',
      '  slug: string',
      '}',
      'const { useResourceViewer } = rt',
      'const { myHelper, getWriteViewer } = rt',
      'export const destructuredHelperAnswer = myHelper()',
      'export const writeViewerFn = getWriteViewer',
      'const articles = rt.scopeResource((_v) =>',
      '  createQueryResource<Article>({',
      "    name: 'articles',",
      "    path: '/articles',",
      "    id: 'slug',",
      '    http: getClient,',
      '    readList: (response) => unwrapList<Article>(response),',
      '    readOne: (response) => unwrapSingle<Article>(response),',
      '  }),',
      ')',
      'export function useArticles() {',
      '  const viewer = useResourceViewer()',
      '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
      '}',
      '',
    ].join('\n')
    await writeFile(join(root, 'app/src/resources/articles.ts'), clientWithDestructuredNamespace)
    for (let pass = 0; pass < 2; pass++) {
      await reconcileProjectResourceClients(root, registry)
    }
    const migratedDestructuredNs = await read('app/src/resources/articles.ts')
    expect(migratedDestructuredNs).toContain("import * as rt from './_runtime.js'")
    expect(migratedDestructuredNs).toContain(
      "import * as __mlclRuntime from './_runtime.managed.js'",
    )
    expect(migratedDestructuredNs).toContain('const { useResourceViewer } = __mlclRuntime')
    expect(migratedDestructuredNs).toContain('const { myHelper } = rt')
    expect(migratedDestructuredNs).toContain('const { getWriteViewer } = __mlclRuntime')
    compileWithRuntime(
      'app/src/resources/_runtime.managed.ts',
      'custom-runtime-destructured-namespace',
    )
    await assertViewerIsolation(
      'app/src/resources/_runtime.managed.ts',
      'app/src/resources/articles.ts',
      (exp) => {
        expect(exp.destructuredHelperAnswer).toBe(42)
        return exp.useArticles() as { fetch: () => Promise<unknown> }
      },
    )

    // Round-25 HIGH 1 & HIGH 2: Exported destructuring (`export const { useResourceViewer, myHelper } = rt`),
    // exported multi-declarator (`export const a = 1, { useResourceViewer, myHelper } = rt, b = 2`),
    // and rest destructuring (`const { useResourceViewer, ...rest } = rt` & `export const { useResourceViewer, ...rest } = rt`)
    // MUST preserve `export` on every binding, exclude moved managed keys from `...rest`, compile
    // with 0 TS diagnostics (strict), survive 2 passes idempotently, and preserve viewer isolation!
    for (const [label, declLines, assertRuntimeExports] of [
      [
        'exported-single-destruct',
        [
          'export const { useResourceViewer, myHelper } = rt',
          'export const exportedHelperVal = myHelper()',
        ],
        (exp: Record<string, unknown>) => {
          expect(typeof exp.useResourceViewer).toBe('function')
          expect(typeof exp.myHelper).toBe('function')
          expect(exp.exportedHelperVal).toBe(42)
        },
      ],
      [
        'exported-multi-declarator',
        [
          'export const a = 1, { useResourceViewer, myHelper } = rt, b = 2',
          'export const exportedHelperVal = myHelper()',
        ],
        (exp: Record<string, unknown>) => {
          expect(exp.a).toBe(1)
          expect(exp.b).toBe(2)
          expect(typeof exp.useResourceViewer).toBe('function')
          expect(typeof exp.myHelper).toBe('function')
          expect(exp.exportedHelperVal).toBe(42)
        },
      ],
      [
        'rest-destruct',
        [
          'const { useResourceViewer, ...rest } = rt',
          'export const restKeys = Object.keys(rest)',
          'export const restHasViewer = "useResourceViewer" in rest',
          'export const exportedHelperVal = rest.myHelper()',
        ],
        (exp: Record<string, unknown>) => {
          expect(exp.restHasViewer).toBe(false)
          expect(exp.exportedHelperVal).toBe(42)
        },
      ],
      [
        'exported-rest-multi-declarator',
        [
          'export const a = 1, { useResourceViewer, ...rest } = rt, b = 2',
          'export const restHasViewer = "useResourceViewer" in rest',
          'export const exportedHelperVal = rest.myHelper()',
        ],
        (exp: Record<string, unknown>) => {
          expect(exp.a).toBe(1)
          expect(exp.b).toBe(2)
          expect(typeof exp.useResourceViewer).toBe('function')
          expect(typeof exp.rest).toBe('object')
          expect(exp.restHasViewer).toBe(false)
          expect(exp.exportedHelperVal).toBe(42)
        },
      ],
    ] as const) {
      await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
      await mkdir(join(root, 'app/src/resources'), { recursive: true })
      await writeFile(join(root, 'app/src/resources/_runtime.ts'), customRuntimeWithHelper)
      const clientSrc = [
        '/**',
        ' * Generated by mlcl for @molecule/api-resource-article.',
        ' */',
        "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
        "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
        '',
        "import * as rt from './_runtime.js'",
        '',
        'export interface Article {',
        '  slug: string',
        '}',
        ...declLines,
        'const articles = rt.scopeResource((_v) =>',
        '  createQueryResource<Article>({',
        "    name: 'articles',",
        "    path: '/articles',",
        "    id: 'slug',",
        '    http: getClient,',
        '    readList: (response) => unwrapList<Article>(response),',
        '    readOne: (response) => unwrapSingle<Article>(response),',
        '  }),',
        ')',
        'export function useArticles() {',
        '  const viewer = useResourceViewer()',
        '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
        '}',
        '',
      ].join('\n')
      await writeFile(join(root, 'app/src/resources/articles.ts'), clientSrc)
      await reconcileProjectResourceClients(root, registry)
      const pass1 = await read('app/src/resources/articles.ts')
      const pass2Res = await reconcileProjectResourceClients(root, registry)
      expect(pass2Res.upgraded, `${label} pass 2 idempotent`).toEqual([])
      expect(await read('app/src/resources/articles.ts'), `${label} pass 2 unchanged`).toBe(pass1)
      compileWithRuntime('app/src/resources/_runtime.managed.ts', `r25-${label}`)
      await assertViewerIsolation(
        'app/src/resources/_runtime.managed.ts',
        'app/src/resources/articles.ts',
        (exp) => {
          assertRuntimeExports(exp)
          return exp.useArticles() as { fetch: () => Promise<unknown> }
        },
      )
    }

    // Round-25-R2 HIGH 1 (rest-alias `const { myHelper, ...runtime } = rt` -> `runtime.scopeResource`),
    // HIGH 2 (function-local `const { resourceHttp: makeHttp } = rt` NOT leaking to top-level `scopeResource`),
    // and MEDIUM 1 (single-line `const { useResourceViewer, myHelper } = rt; export const view = ...` preserving `;`):
    for (const [label, bodyLines, assertRuntime] of [
      [
        'rest-alias-runtime-migration',
        [
          'const { myHelper, ...runtime } = rt',
          'export const helperAnswer = myHelper()',
          'const articles = runtime.scopeResource((_v) =>',
          '  createQueryResource<Article>({',
          "    name: 'articles',",
          "    path: '/articles',",
          "    id: 'slug',",
          '    http: getClient,',
          '    readList: (response) => unwrapList<Article>(response),',
          '    readOne: (response) => unwrapSingle<Article>(response),',
          '  }),',
          ')',
          'export function useArticles() {',
          '  const viewer = runtime.useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
        ],
        (exp: Record<string, unknown>) => {
          expect(exp.helperAnswer).toBe(42)
        },
      ],
      [
        'function-local-resource-http-no-leak',
        [
          'export const helperAnswer = rt.myHelper()',
          'export function localMakeHttp() {',
          '  const { resourceHttp: makeHttp } = rt',
          '  return makeHttp',
          '}',
          'const { scopeResource: scoped, useResourceViewer } = rt',
          'const articles = scoped((_v) =>',
          '  createQueryResource<Article>({',
          "    name: 'articles',",
          "    path: '/articles',",
          "    id: 'slug',",
          '    http: getClient,',
          '    readList: (response) => unwrapList<Article>(response),',
          '    readOne: (response) => unwrapSingle<Article>(response),',
          '  }),',
          ')',
          'export function useArticles() {',
          '  const viewer = useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
        ],
        (exp: Record<string, unknown>) => {
          expect(exp.helperAnswer).toBe(42)
          expect(typeof (exp.localMakeHttp as () => unknown)()).toBe('function')
        },
      ],
      [
        'same-line-semicolon-after-split',
        [
          'const { useResourceViewer, myHelper } = rt; export const view = useResourceViewer; export const helperAnswer = myHelper()',
          'const articles = rt.scopeResource((_v) =>',
          '  createQueryResource<Article>({',
          "    name: 'articles',",
          "    path: '/articles',",
          "    id: 'slug',",
          '    http: getClient,',
          '    readList: (response) => unwrapList<Article>(response),',
          '    readOne: (response) => unwrapSingle<Article>(response),',
          '  }),',
          ')',
          'export function useArticles() {',
          '  const viewer = useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
        ],
        (exp: Record<string, unknown>) => {
          expect(exp.helperAnswer).toBe(42)
          expect(typeof exp.view).toBe('function')
        },
      ],
    ] as const) {
      await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
      await mkdir(join(root, 'app/src/resources'), { recursive: true })
      await writeFile(join(root, 'app/src/resources/_runtime.ts'), customRuntimeWithHelper)
      const clientSrc = [
        '/**',
        ' * Generated by mlcl for @molecule/api-resource-article.',
        ' */',
        "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
        "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
        '',
        "import * as rt from './_runtime.js'",
        '',
        'export interface Article {',
        '  slug: string',
        '}',
        ...bodyLines,
        '',
      ].join('\n')
      await writeFile(join(root, 'app/src/resources/articles.ts'), clientSrc)
      const pass1Res = await reconcileProjectResourceClients(root, registry)
      expect(
        pass1Res.upgraded.map((m) => m.path),
        `${label} pass 1 upgraded`,
      ).toEqual(['app/src/resources/articles.ts'])
      const pass1 = await read('app/src/resources/articles.ts')
      const pass2Res = await reconcileProjectResourceClients(root, registry)
      expect(pass2Res.upgraded, `${label} pass 2 idempotent`).toEqual([])
      expect(await read('app/src/resources/articles.ts'), `${label} pass 2 unchanged`).toBe(pass1)
      compileWithRuntime('app/src/resources/_runtime.managed.ts', `r25-r2-${label}`, true)
      await assertViewerIsolation(
        'app/src/resources/_runtime.managed.ts',
        'app/src/resources/articles.ts',
        (exp) => {
          assertRuntime(exp)
          return exp.useArticles() as { fetch: () => Promise<unknown> }
        },
      )
    }

    // Round-26 HIGH 2 (shadowed runtime alias `function extra(scoped)` NOT rewritten),
    // HIGH 3 (multi-declarator split + sibling `scopeResource` migrates cleanly in 1 pass, 0 unused locals),
    // and HIGH 5a (single-line `import ...; const ...` separates inserted imports cleanly):
    for (const [label, clientSrc, assertRuntime] of [
      [
        'shadowed-runtime-alias',
        [
          '/**',
          ' * Generated by mlcl for @molecule/api-resource-article.',
          ' */',
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          '',
          "import * as rt from './_runtime.js'",
          '',
          'export interface Article {',
          '  slug: string',
          '}',
          'export const helperAnswer = rt.myHelper()',
          'const { scopeResource: scoped, useResourceViewer } = rt',
          'export function extra(scoped: (cb: () => { http: typeof getClient }) => unknown) {',
          '  return scoped(() => ({ http: getClient }))',
          '}',
          'const articles = scoped((_v) =>',
          '  createQueryResource<Article>({',
          "    name: 'articles',",
          "    path: '/articles',",
          "    id: 'slug',",
          '    http: getClient,',
          '    readList: (response) => unwrapList<Article>(response),',
          '    readOne: (response) => unwrapSingle<Article>(response),',
          '  }),',
          ')',
          'export function useArticles() {',
          '  const viewer = useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
          '',
        ].join('\n'),
        (exp: Record<string, unknown>) => {
          expect(exp.helperAnswer).toBe(42)
          const extraFn = exp.extra as (cb: (fn: () => { http: unknown }) => unknown) => unknown
          let sawZeroArgs = false
          extraFn((fn) => {
            sawZeroArgs = fn.length === 0
            return fn()
          })
          expect(sawZeroArgs).toBe(true)
        },
      ],
      [
        'multi-declarator-split-sibling-scope',
        [
          '/**',
          ' * Generated by mlcl for @molecule/api-resource-article.',
          ' */',
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          '',
          "import * as rt from './_runtime.js'",
          '',
          'export interface Article {',
          '  slug: string',
          '}',
          'export const { scopeResource, myHelper } = rt, view = scopeResource(() => createQueryResource<Article>({',
          "  name: 'articles',",
          "  path: '/articles',",
          "  id: 'slug',",
          '  http: getClient,',
          '  readList: (response) => unwrapList<Article>(response),',
          '  readOne: (response) => unwrapSingle<Article>(response),',
          '}))',
          'export const helperAnswer = myHelper()',
          'export function useArticles() {',
          '  const viewer = rt.useResourceViewer()',
          '  return useQuery(viewer === null ? null : view(viewer).list(viewer, {}))',
          '}',
          '',
        ].join('\n'),
        (exp: Record<string, unknown>) => {
          expect(exp.helperAnswer).toBe(42)
          expect(typeof exp.scopeResource).toBe('function')
          expect(typeof exp.view).toBe('function')
        },
      ],
      [
        'single-line-import-split',
        [
          '/* Generated by mlcl for @molecule/api-resource-article. */',
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'; import { createQueryResource, useQuery } from '@molecule/app-query-react'; import * as rt from './_runtime.js'; const { useResourceViewer, myHelper } = rt; export interface Article { slug: string } export const helperAnswer = myHelper(); const articles = rt.scopeResource((_v) => createQueryResource<Article>({ name: 'articles', path: '/articles', id: 'slug', http: getClient, readList: (response) => unwrapList<Article>(response), readOne: (response) => unwrapSingle<Article>(response) })); export function useArticles() { const viewer = useResourceViewer(); return useQuery(viewer === null ? null : articles(viewer).list(viewer, {})) }",
        ].join('\n'),
        (exp: Record<string, unknown>) => {
          expect(exp.helperAnswer).toBe(42)
        },
      ],
      // Round-27 HIGH 2 (property-access alias `const scoped = rt.scopeResource`),
      // HIGH 3 (shadowed shorthand `{ http }` inside `function extra(http: string)`),
      // HIGH 4 (nested destructuring inside multi-declarator split in 1 pass),
      // HIGH 5 (split order preserving binding dependency `const { scopeResource, myHelper = scopeResource } = rt`),
      // MEDIUM 1 (cascading unused rest aliases `...runtime` -> `...r` under `noUnusedLocals: true`):
      [
        'property-access-scope-alias',
        [
          '/**',
          ' * Generated by mlcl for @molecule/api-resource-article.',
          ' */',
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          '',
          "import * as rt from './_runtime.js'",
          '',
          'export interface Article {',
          '  slug: string',
          '}',
          'export const helperAnswer = rt.myHelper()',
          'const scoped = rt.scopeResource',
          'const articles = scoped(() =>',
          '  createQueryResource<Article>({',
          "    name: 'articles',",
          "    path: '/articles',",
          "    id: 'slug',",
          '    http: getClient,',
          '    readList: (response) => unwrapList<Article>(response),',
          '    readOne: (response) => unwrapSingle<Article>(response),',
          '  }),',
          ')',
          'export function useArticles() {',
          '  const viewer = rt.useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
          '',
        ].join('\n'),
        (exp: Record<string, unknown>) => {
          expect(exp.helperAnswer).toBe(42)
        },
      ],
      [
        'shadowed-shorthand-http',
        [
          '/**',
          ' * Generated by mlcl for @molecule/api-resource-article.',
          ' */',
          "import { getClient as http, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          '',
          "import * as rt from './_runtime.js'",
          '',
          'export interface Article {',
          '  slug: string',
          '}',
          'export const helperAnswer = rt.myHelper()',
          'export function extra(http: string) {',
          '  return rt.scopeResource(() => ({ http }))',
          '}',
          'const articles = rt.scopeResource(() =>',
          '  createQueryResource<Article>({',
          "    name: 'articles',",
          "    path: '/articles',",
          "    id: 'slug',",
          '    http,',
          '    readList: (response) => unwrapList<Article>(response),',
          '    readOne: (response) => unwrapSingle<Article>(response),',
          '  }),',
          ')',
          'export function useArticles() {',
          '  const viewer = rt.useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
          '',
        ].join('\n'),
        (exp: Record<string, unknown>) => {
          expect(exp.helperAnswer).toBe(42)
          const extraFn = exp.extra as (s: string) => (v: string) => { http: string }
          expect(extraFn('keep-me')('viewer-a')).toEqual({ http: 'keep-me' })
        },
      ],
      [
        'nested-destructuring-in-multi-declarator',
        [
          '/**',
          ' * Generated by mlcl for @molecule/api-resource-article.',
          ' */',
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          '',
          "import * as rt from './_runtime.js'",
          '',
          'export interface Article {',
          '  slug: string',
          '}',
          'export const { scopeResource, myHelper } = rt, view = scopeResource(() => {',
          '  const { useResourceViewer, myHelper: h } = rt',
          '  return {',
          '    h,',
          '    useResourceViewer,',
          '    resource: createQueryResource<Article>({',
          "      name: 'articles',",
          "      path: '/articles',",
          "      id: 'slug',",
          '      http: getClient,',
          '      readList: (response) => unwrapList<Article>(response),',
          '      readOne: (response) => unwrapSingle<Article>(response),',
          '    }),',
          '  }',
          '})',
          'export const helperAnswer = myHelper()',
          'export function useArticles() {',
          '  const viewer = rt.useResourceViewer()',
          '  return useQuery(viewer === null ? null : view(viewer).resource.list(viewer, {}))',
          '}',
          '',
        ].join('\n'),
        (exp: Record<string, unknown>) => {
          expect(exp.helperAnswer).toBe(42)
          expect(typeof exp.scopeResource).toBe('function')
          const built = (
            exp.view as (v: string) => { h: () => number; useResourceViewer: () => unknown }
          )('viewer-a')
          expect(built.h()).toBe(42)
          expect(typeof built.useResourceViewer).toBe('function')
        },
      ],
      [
        'split-order-binding-dependency',
        [
          '/**',
          ' * Generated by mlcl for @molecule/api-resource-article.',
          ' */',
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          '',
          "import * as rt from './_runtime.js'",
          '',
          'export interface Article {',
          '  slug: string',
          '}',
          'const { scopeResource, myHelper = scopeResource as unknown as typeof rt.myHelper } = rt',
          'export const helperAnswer = myHelper()',
          'const articles = scopeResource(() =>',
          '  createQueryResource<Article>({',
          "    name: 'articles',",
          "    path: '/articles',",
          "    id: 'slug',",
          '    http: getClient,',
          '    readList: (response) => unwrapList<Article>(response),',
          '    readOne: (response) => unwrapSingle<Article>(response),',
          '  }),',
          ')',
          'export function useArticles() {',
          '  const viewer = rt.useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
          '',
        ].join('\n'),
        (exp: Record<string, unknown>) => {
          expect(exp.helperAnswer).toBe(42)
        },
      ],
      [
        'cascading-unused-rest-aliases',
        [
          '/**',
          ' * Generated by mlcl for @molecule/api-resource-article.',
          ' */',
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          '',
          "import * as rt from './_runtime.js'",
          '',
          'export interface Article {',
          '  slug: string',
          '}',
          'const { myHelper, ...runtime } = rt',
          'const { ...r } = runtime',
          'export const helperAnswer = myHelper()',
          'const articles = r.scopeResource(() =>',
          '  createQueryResource<Article>({',
          "    name: 'articles',",
          "    path: '/articles',",
          "    id: 'slug',",
          '    http: getClient,',
          '    readList: (response) => unwrapList<Article>(response),',
          '    readOne: (response) => unwrapSingle<Article>(response),',
          '  }),',
          ')',
          'export function useArticles() {',
          '  const viewer = r.useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
          '',
        ].join('\n'),
        (exp: Record<string, unknown>) => {
          expect(exp.helperAnswer).toBe(42)
        },
      ],
      // Round-28 HIGH 3: Local HTTP client alias `const http = getClient` followed by
      // `scopeResource(() => ({ http }))` MUST wrap `{ http }` cleanly with 0 unused locals!
      [
        'local-http-client-alias-shorthand',
        [
          '/**',
          ' * Generated by mlcl for @molecule/api-resource-article.',
          ' */',
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          '',
          "import { scopeResource, useResourceViewer } from './_runtime.js'",
          '',
          'export interface Article {',
          '  slug: string',
          '}',
          'const http = getClient',
          'const articles = scopeResource(() =>',
          '  createQueryResource<Article>({',
          "    name: 'articles',",
          "    path: '/articles',",
          "    id: 'slug',",
          '    http,',
          '    readList: (response) => unwrapList<Article>(response),',
          '    readOne: (response) => unwrapSingle<Article>(response),',
          '  }),',
          ')',
          'export function useArticles() {',
          '  const viewer = useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
          '',
        ].join('\n'),
        (_exp: Record<string, unknown>) => {
          // Viewer isolation runs below.
        },
      ],
      // Round-29 HIGH 4: Function-local `var http = getClient` MUST NOT self-shadow inside
      // `isNameShadowedAt`; `{ http }` wraps cleanly and passes live viewer isolation!
      [
        'function-local-var-http-alias',
        [
          '/**',
          ' * Generated by mlcl for @molecule/api-resource-article.',
          ' */',
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          '',
          "import { scopeResource, useResourceViewer } from './_runtime.js'",
          '',
          'export interface Article {',
          '  slug: string',
          '}',
          'function buildArticles() {',
          '  var http = getClient',
          '  return scopeResource(() =>',
          '    createQueryResource<Article>({',
          "      name: 'articles',",
          "      path: '/articles',",
          "      id: 'slug',",
          '      http,',
          '      readList: (response) => unwrapList<Article>(response),',
          '      readOne: (response) => unwrapSingle<Article>(response),',
          '    }),',
          '  )',
          '}',
          'const articles = buildArticles()',
          'export function useArticles() {',
          '  const viewer = useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
          '',
        ].join('\n'),
        (_exp: Record<string, unknown>) => {
          // Viewer isolation runs below.
        },
      ],
      // Round-30 HIGH 1: Zero-arg arrow / function HTTP factory wrappers (`const http = () => getClient()`,
      // `const http = function () { return getClient() }`, `function http() { return getClient() }`)
      // MUST wrap `{ http }` / `http: () => http()` cleanly and preserve viewer isolation!
      [
        'arrow-http-factory-alias-shorthand',
        [
          '/**',
          ' * Generated by mlcl for @molecule/api-resource-article.',
          ' */',
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          '',
          "import { scopeResource, useResourceViewer } from './_runtime.js'",
          '',
          'export interface Article {',
          '  slug: string',
          '}',
          'const http = () => getClient()',
          'const articles = scopeResource(() =>',
          '  createQueryResource<Article>({',
          "    name: 'articles',",
          "    path: '/articles',",
          "    id: 'slug',",
          '    http,',
          '    readList: (response) => unwrapList<Article>(response),',
          '    readOne: (response) => unwrapSingle<Article>(response),',
          '  }),',
          ')',
          'export function useArticles() {',
          '  const viewer = useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
          '',
        ].join('\n'),
        (_exp: Record<string, unknown>) => {
          // Viewer isolation runs below.
        },
      ],
      [
        'function-expr-http-factory-alias',
        [
          '/**',
          ' * Generated by mlcl for @molecule/api-resource-article.',
          ' */',
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          '',
          "import { scopeResource, useResourceViewer } from './_runtime.js'",
          '',
          'export interface Article {',
          '  slug: string',
          '}',
          'const http = function () {',
          '  return getClient()',
          '}',
          'const articles = scopeResource(() =>',
          '  createQueryResource<Article>({',
          "    name: 'articles',",
          "    path: '/articles',",
          "    id: 'slug',",
          '    http,',
          '    readList: (response) => unwrapList<Article>(response),',
          '    readOne: (response) => unwrapSingle<Article>(response),',
          '  }),',
          ')',
          'export function useArticles() {',
          '  const viewer = useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
          '',
        ].join('\n'),
        (_exp: Record<string, unknown>) => {
          // Viewer isolation runs below.
        },
      ],
      [
        'function-decl-http-factory-alias',
        [
          '/**',
          ' * Generated by mlcl for @molecule/api-resource-article.',
          ' */',
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          '',
          "import { scopeResource, useResourceViewer } from './_runtime.js'",
          '',
          'export interface Article {',
          '  slug: string',
          '}',
          'function http() {',
          '  return getClient()',
          '}',
          'const articles = scopeResource(() =>',
          '  createQueryResource<Article>({',
          "    name: 'articles',",
          "    path: '/articles',",
          "    id: 'slug',",
          '    http: () => http(),',
          '    readList: (response) => unwrapList<Article>(response),',
          '    readOne: (response) => unwrapSingle<Article>(response),',
          '  }),',
          ')',
          'export function useArticles() {',
          '  const viewer = useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
          '',
        ].join('\n'),
        (_exp: Record<string, unknown>) => {
          // Viewer isolation runs below.
        },
      ],
      // Round-31 HIGH 1: Spread transport `const transport = { http }` inside
      // `createQueryResource({ ...transport, ... })` MUST wrap `transport.http` with
      // `resourceHttp` cleanly (0 stale transport calls, 0 TS diagnostics)!
      [
        'spread-transport-object-http',
        [
          '/**',
          ' * Generated by mlcl for @molecule/api-resource-article.',
          ' */',
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          '',
          "import { scopeResource, useResourceViewer } from './_runtime.js'",
          '',
          'export interface Article {',
          '  slug: string',
          '}',
          'const http = getClient',
          'const transport = { http }',
          'const articles = scopeResource(() =>',
          '  createQueryResource<Article>({',
          '    ...transport,',
          "    name: 'articles',",
          "    path: '/articles',",
          "    id: 'slug',",
          '    readList: (response) => unwrapList<Article>(response),',
          '    readOne: (response) => unwrapSingle<Article>(response),',
          '  }),',
          ')',
          'export function useArticles() {',
          '  const viewer = useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
          '',
        ].join('\n'),
        (_exp: Record<string, unknown>) => {
          // Viewer isolation runs below.
        },
      ],
      [
        'spread-transport-arrow-factory-http',
        [
          '/**',
          ' * Generated by mlcl for @molecule/api-resource-article.',
          ' */',
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          '',
          "import { scopeResource, useResourceViewer } from './_runtime.js'",
          '',
          'export interface Article {',
          '  slug: string',
          '}',
          'const transport = { http: () => getClient() }',
          'const articles = scopeResource(() =>',
          '  createQueryResource<Article>({',
          '    ...transport,',
          "    name: 'articles',",
          "    path: '/articles',",
          "    id: 'slug',",
          '    readList: (response) => unwrapList<Article>(response),',
          '    readOne: (response) => unwrapSingle<Article>(response),',
          '  }),',
          ')',
          'export function useArticles() {',
          '  const viewer = useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
          '',
        ].join('\n'),
        (_exp: Record<string, unknown>) => {
          // Viewer isolation runs below.
        },
      ],
      // Round-31 HIGH 2: Rest viewer parameter `scopeResource((...args) => ...)` MUST pass
      // `args[0]` (the positional viewer string), NEVER `args` (tuple/array, TS2345)!
      [
        'rest-viewer-param-args',
        [
          '/**',
          ' * Generated by mlcl for @molecule/api-resource-article.',
          ' */',
          "import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'",
          "import { createQueryResource, useQuery } from '@molecule/app-query-react'",
          '',
          "import { scopeResource, useResourceViewer } from './_runtime.js'",
          '',
          'export interface Article {',
          '  slug: string',
          '}',
          'const http = getClient',
          'const articles = scopeResource((...args) =>',
          '  createQueryResource<Article>({',
          "    name: 'articles',",
          "    path: '/articles',",
          "    id: 'slug',",
          '    http,',
          '    readList: (response) => (args.length >= 0 ? unwrapList<Article>(response) : []),',
          '    readOne: (response) => unwrapSingle<Article>(response),',
          '  }),',
          ')',
          'export function useArticles() {',
          '  const viewer = useResourceViewer()',
          '  return useQuery(viewer === null ? null : articles(viewer).list(viewer, {}))',
          '}',
          '',
        ].join('\n'),
        (_exp: Record<string, unknown>) => {
          // Viewer isolation runs below.
        },
      ],
    ] as const) {
      await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
      await mkdir(join(root, 'app/src/resources'), { recursive: true })
      await writeFile(join(root, 'app/src/resources/_runtime.ts'), customRuntimeWithHelper)
      await writeFile(join(root, 'app/src/resources/articles.ts'), clientSrc)
      const pass1Res = await reconcileProjectResourceClients(root, registry)
      expect(
        pass1Res.upgraded.map((m) => m.path),
        `${label} pass 1 upgraded`,
      ).toEqual(['app/src/resources/articles.ts'])
      const pass1 = await read('app/src/resources/articles.ts')
      const pass2Res = await reconcileProjectResourceClients(root, registry)
      expect(pass2Res.upgraded, `${label} pass 2 idempotent`).toEqual([])
      expect(await read('app/src/resources/articles.ts'), `${label} pass 2 unchanged`).toBe(pass1)
      compileWithRuntime('app/src/resources/_runtime.managed.ts', `r26-${label}`, true)
      await assertViewerIsolation(
        'app/src/resources/_runtime.managed.ts',
        'app/src/resources/articles.ts',
        (exp) => {
          assertRuntime(exp)
          return exp.useArticles() as { fetch: () => Promise<unknown> }
        },
      )
    }

    // Round-28 HIGH 3 (part 2): A client importing `useResourceViewer` without any `getClient`
    // call site MUST NOT receive an unused `resourceHttp` import (0 TS6133 under `noUnusedLocals`)!
    await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    await writeFile(join(root, 'app/src/resources/_runtime.ts'), customRuntimeWithHelper)
    await writeFile(
      join(root, 'app/src/resources/articles.ts'),
      [
        '/**',
        ' * Generated by mlcl for @molecule/api-resource-article.',
        ' */',
        "import { useResourceViewer } from './_runtime.js'",
        '',
        'export function readViewer() {',
        '  return useResourceViewer()',
        '}',
        '',
      ].join('\n'),
    )
    const noHttpRes = await reconcileProjectResourceClients(root, registry)
    expect(noHttpRes.upgraded.map((m) => m.path)).toEqual(['app/src/resources/articles.ts'])
    const noHttpOut = await read('app/src/resources/articles.ts')
    expect(noHttpOut).not.toContain('resourceHttp')
    compileWithRuntime('app/src/resources/_runtime.managed.ts', 'r28-no-unused-resource-http', true)
  }, 90_000)

  it('preserves all declared fields (such as author and publishedAt) on explicit Create*Input request DTOs', async () => {
    const bookEntry = {
      type: 'resource',
      routes: [
        { method: 'get', path: '/books', handler: 'list', middlewares: [] },
        { method: 'post', path: '/books', handler: 'create', middlewares: [] },
        { method: 'get', path: '/books/:id', handler: 'read', middlewares: [] },
        { method: 'put', path: '/books/:id', handler: 'update', middlewares: [] },
      ],
      declarations: {
        'dist/types.d.ts': [
          'export interface Book {',
          '  id: string',
          '  title: string',
          '  author: string',
          '  publishedAt: string',
          '  createdAt: string',
          '}',
          'export interface CreateBookInput {',
          '  title: string',
          '  author: string',
          '  publishedAt: string',
          '}',
          'export interface UpdateBookInput {',
          '  title?: string',
          '  author?: string',
          '  publishedAt?: string',
          '}',
        ].join('\n'),
      },
      responseRecord: {
        name: 'Book',
        fields: [
          { name: 'id', type: 'string', optional: false },
          { name: 'title', type: 'string', optional: false },
          { name: 'author', type: 'string', optional: false },
          { name: 'publishedAt', type: 'string', optional: false },
          { name: 'createdAt', type: 'string', optional: false },
        ],
      },
    } as unknown as RegistryEntry
    const reactFactory = registry.packages[QUERY].decisionGuide!.resourceModules!
    const mod = planAppResourceModule(
      '@molecule/api-resource-book',
      bookEntry,
      reactFactory,
      QUERY,
      'app',
    )!
    const createBlock = /export interface CreateBookInput \{[\s\S]*?\}/.exec(mod.source)?.[0]
    expect(createBlock).toBeDefined()
    expect(createBlock).toContain('  title: string')
    expect(createBlock).toContain('  author: string')
    expect(createBlock).toContain('  publishedAt: string')
    const updateBlock = /export interface UpdateBookInput \{[\s\S]*?\}/.exec(mod.source)?.[0]
    expect(updateBlock).toBeDefined()
    expect(updateBlock).toContain('  author?: string')
    expect(updateBlock).toContain('  publishedAt?: string')

    // Round-20 MEDIUM 2: Quoted property names (`'author-name'`, `'publishedAt'`, nested `'iso-code'`)
    // MUST survive in explicit request DTO interfaces and type aliases!
    const quotedBookEntry = {
      ...bookEntry,
      declarations: {
        'dist/types.d.ts': [
          'export interface Book {',
          '  id: string',
          '  title: string',
          "  'author-name': string",
          "  'publishedAt': string",
          '}',
          'export interface CreateBookInput {',
          '  title: string',
          "  'author-name': string",
          "  'publishedAt': string",
          "  locale?: { 'iso-code': string }",
          '}',
          'export type UpdateBookInput = {',
          '  title?: string',
          "  'author-name'?: string",
          "  'publishedAt'?: string",
          '}',
        ].join('\n'),
      },
    } as unknown as RegistryEntry
    const quotedMod = planAppResourceModule(
      '@molecule/api-resource-book',
      quotedBookEntry,
      reactFactory,
      QUERY,
      'app',
    )!
    const quotedCreate = /export interface CreateBookInput \{[\s\S]*?\}/.exec(quotedMod.source)?.[0]
    expect(quotedCreate).toBeDefined()
    expect(quotedCreate).toContain('  title: string')
    expect(quotedCreate).toContain('"author-name": string')
    expect(quotedCreate).toContain('  publishedAt: string')
    expect(quotedCreate).toContain('"iso-code": string')
    const quotedUpdate = /export interface UpdateBookInput \{[\s\S]*?\}/.exec(quotedMod.source)?.[0]
    expect(quotedUpdate).toBeDefined()
    expect(quotedUpdate).toContain('"author-name"?: string')
    expect(quotedUpdate).toContain('  publishedAt?: string')

    // Round-21 MEDIUM 1: Explicit inherited request DTOs (`CreateBookInput extends Authored`)
    // MUST merge base interface members (including quoted `'author-name'`) and preserve ALL
    // required fields instead of falling back to `Partial<Omit<Book, ...>>`!
    const inheritedBookEntry = {
      ...bookEntry,
      declarations: {
        'dist/types.d.ts': [
          'export interface Authored {',
          "  'author-name': string",
          '}',
          'export interface Book extends Authored {',
          '  id: string',
          '  title: string',
          '  publishedAt: string',
          '}',
          'export interface CreateBookInput extends Authored {',
          '  title: string',
          '  publishedAt: string',
          '}',
          'export interface UpdateBookInput extends Partial<Authored> {',
          '  title?: string',
          '}',
        ].join('\n'),
      },
    } as unknown as RegistryEntry
    const inheritedMod = planAppResourceModule(
      '@molecule/api-resource-book',
      inheritedBookEntry,
      reactFactory,
      QUERY,
      'app',
    )!
    const inheritedCreate = /export interface CreateBookInput \{[\s\S]*?\}/.exec(
      inheritedMod.source,
    )?.[0]
    expect(inheritedCreate).toBeDefined()
    expect(inheritedCreate).toContain('"author-name": string')
    expect(inheritedCreate).toContain('  title: string')
    expect(inheritedCreate).toContain('  publishedAt: string')
    const inheritedUpdate = /export interface UpdateBookInput \{[\s\S]*?\}/.exec(
      inheritedMod.source,
    )?.[0]
    expect(inheritedUpdate).toBeDefined()
    expect(inheritedUpdate).toContain('"author-name"?: string')
    expect(inheritedUpdate).toContain('  title?: string')

    // Round-22 MEDIUM 1: Inherited utility-type aliases (`type Authored = Pick<Book, 'author'>;
    // interface CreateBookInput extends Authored { title: string }`) MUST resolve `Pick`/`Omit`/
    // `Partial`/`Required` inside base type aliases instead of falling back to `Partial<Omit<...>>`!
    const utilityAliasBookEntry = {
      ...bookEntry,
      declarations: {
        'dist/types.d.ts': [
          'export interface Book {',
          '  id: string',
          '  title: string',
          '  author: string',
          '  publishedAt?: string',
          '}',
          "export type Authored = Pick<Book, 'author'>",
          "export type Dated = Required<Pick<Book, 'publishedAt'>>",
          'export interface CreateBookInput extends Authored, Dated {',
          '  title: string',
          '}',
        ].join('\n'),
      },
    } as unknown as RegistryEntry
    const utilityAliasMod = planAppResourceModule(
      '@molecule/api-resource-book',
      utilityAliasBookEntry,
      reactFactory,
      QUERY,
      'app',
    )!
    const utilityAliasCreate = /export interface CreateBookInput \{[\s\S]*?\}/.exec(
      utilityAliasMod.source,
    )?.[0]
    expect(utilityAliasCreate).toBeDefined()
    expect(utilityAliasCreate).toContain('  author: string')
    expect(utilityAliasCreate).toContain('  publishedAt: string')
    expect(utilityAliasCreate).toContain('  title: string')

    // Round-27 MEDIUM 3: Explicit `export type CreateBookInput = Omit<Book, 'id' | 'createdAt'>`
    // MUST preserve required `author` and `publishedAt` fields (never stripping them via entity
    // fallback blocklists)!
    const omitAliasBookEntry = {
      ...bookEntry,
      declarations: {
        'dist/types.d.ts': [
          'export interface Book {',
          '  id: string',
          '  title: string',
          '  author: string',
          '  publishedAt: string',
          '  createdAt: string',
          '}',
          "export type CreateBookInput = Omit<Book, 'id' | 'createdAt'>",
          'export type UpdateBookInput = Partial<CreateBookInput>',
        ].join('\n'),
      },
    } as unknown as RegistryEntry
    const omitAliasMod = planAppResourceModule(
      '@molecule/api-resource-book',
      omitAliasBookEntry,
      reactFactory,
      QUERY,
      'app',
    )!
    expect(omitAliasMod.source).toContain(
      "export type CreateBookInput = Omit<Book, 'createdAt' | 'id'>",
    )
    expect(omitAliasMod.source).not.toMatch(/CreateBookInput = Omit<Book,[^>\n]*'author'/)
    expect(omitAliasMod.source).not.toMatch(/CreateBookInput = Omit<Book,[^>\n]*'publishedAt'/)
    expect(omitAliasMod.source).toContain('export type UpdateBookInput = Partial<CreateBookInput>')

    // Round-28 HIGH 1: Real `@molecule/api-resource-address` declares service-layer
    // `type CreateAddressInput = Omit<Address, 'id' | 'createdAt' | 'updatedAt'>`, while HTTP
    // validation (`createAddressSchema`) injects `userId` from session and treats SQL-nullable /
    // SQL-defaulted columns (`label`, `line2`, `region`, `phone`, `isDefaultShipping`,
    // `isDefaultBilling`) as OPTIONAL non-null fields. Verify a valid 5-field address compiles
    // cleanly with 0 TS2345 diagnostics, while `userId` and `label: null` are rejected by tsc!
    const addressEntry = registry.packages['@molecule/api-resource-address']
    expect(addressEntry).toBeDefined()
    const addressMod = planAppResourceModule(
      '@molecule/api-resource-address',
      addressEntry!,
      reactFactory,
      QUERY,
      'app',
    )!
    expect(addressMod.source).toContain('export type CreateAddressInput =')
    expect(addressMod.source).not.toMatch(/CreateAddressInput\s*=[^\n]*\buserId\b/)
    const addrRuntime = buildSharedResourceRuntime(reactFactory, true)
    const validFiveFieldConsumer = [
      "import { createAddress, type CreateAddressInput, updateAddress, type UpdateAddressInput } from './addresses.js'",
      'export const validCreate: CreateAddressInput = {',
      "  recipientName: 'Ada Lovelace',",
      "  line1: '123 Main St',",
      "  city: 'London',",
      "  postalCode: 'SW1A 1AA',",
      "  countryIso: 'GB',",
      '}',
      'export const validCreateWithOptional: CreateAddressInput = {',
      '  ...validCreate,',
      "  label: 'Home',",
      '  isDefaultShipping: true,',
      '}',
      "export const validUpdate: UpdateAddressInput = { label: 'Work' }",
      'export const runValid = () => [createAddress(validCreate), createAddress(validCreateWithOptional), updateAddress("addr-1", validUpdate)]',
      '',
    ].join('\n')
    const invalidAddressConsumer = [
      "import type { CreateAddressInput, UpdateAddressInput } from './addresses.js'",
      'export const badUserId: CreateAddressInput = {',
      "  userId: 'u1',",
      "  recipientName: 'Ada',",
      "  line1: '123 Main St',",
      "  city: 'London',",
      "  postalCode: 'SW1A 1AA',",
      "  countryIso: 'GB',",
      '}',
      'export const badNullLabel: CreateAddressInput = {',
      "  recipientName: 'Ada',",
      "  line1: '123 Main St',",
      "  city: 'London',",
      "  postalCode: 'SW1A 1AA',",
      "  countryIso: 'GB',",
      '  label: null,',
      '}',
      'export const badNullUpdate: UpdateAddressInput = { label: null }',
      '',
    ].join('\n')
    const addrReactPaths = reactCompilePaths()
    if (
      Object.values(addrReactPaths)
        .flat()
        .every((p) => existsSync(p))
    ) {
      const addrDir = join(root, 'addr-check')
      await mkdir(addrDir, { recursive: true })
      await writeFile(join(addrDir, '_runtime.ts'), addrRuntime)
      await writeFile(join(addrDir, 'addresses.ts'), addressMod.source)
      await writeFile(join(addrDir, 'valid.ts'), validFiveFieldConsumer)
      await writeFile(join(addrDir, 'invalid.ts'), invalidAddressConsumer)
      const addrProg = ts.createProgram(
        [
          join(addrDir, '_runtime.ts'),
          join(addrDir, 'addresses.ts'),
          join(addrDir, 'valid.ts'),
          join(addrDir, 'invalid.ts'),
        ],
        {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.NodeNext,
          moduleResolution: ts.ModuleResolutionKind.NodeNext,
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          paths: addrReactPaths,
        },
      )
      const addrModuleDiags = ts
        .getPreEmitDiagnostics(addrProg, addrProg.getSourceFile(join(addrDir, 'addresses.ts')))
        .map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`)
      expect(addrModuleDiags, 'generated addresses.ts compiles cleanly').toEqual([])
      const validDiags = ts
        .getPreEmitDiagnostics(addrProg, addrProg.getSourceFile(join(addrDir, 'valid.ts')))
        .map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`)
      expect(validDiags, 'valid 5-field CreateAddressInput + UpdateAddressInput').toEqual([])
      const invalidCodes = ts
        .getPreEmitDiagnostics(addrProg, addrProg.getSourceFile(join(addrDir, 'invalid.ts')))
        .map((d) => d.code)
      expect(invalidCodes).toContain(2353)
      expect(invalidCodes.filter((c) => c === 2322).length).toBeGreaterThanOrEqual(2)
      const addrValidationPath = join(MOLECULE, '..', 'api/resources/address/dist/validation.js')
      if (existsSync(addrValidationPath)) {
        const { createAddressSchema } = (await import(addrValidationPath)) as {
          createAddressSchema: { safeParse: (v: unknown) => { success: boolean } }
        }
        const fiveFieldPayload = {
          recipientName: 'Ada Lovelace',
          line1: '123 Main St',
          city: 'London',
          postalCode: 'SW1A 1AA',
          countryIso: 'GB',
        }
        expect(createAddressSchema.safeParse(fiveFieldPayload).success).toBe(true)
        expect(createAddressSchema.safeParse({ ...fiveFieldPayload, label: null }).success).toBe(
          false,
        )
      }

      // Round-29 HIGH 3 & Round-30 HIGH 4: When `api/src/types/contracts.ts` re-exports
      // service-layer `CreateAddressInput` and `UpdateAddressInput` from
      // `@molecule/api-resource-address` (directly, via split `import type` + `export type`, or
      // via namespace type alias), generated `app/src/resources/addresses.ts` MUST still emit the
      // HTTP-projected DTOs (omitting `userId` and keeping SQL-nullable/defaulted fields optional
      // & non-null) while reusing `Address` from `../types/api.js`!
      for (const [variant, contractsSource] of [
        [
          'direct-reexport',
          "export type { Address, CreateAddressInput, UpdateAddressInput } from '@molecule/api-resource-address'\n",
        ],
        [
          'split-import-export',
          [
            "import type { Address, CreateAddressInput, UpdateAddressInput } from '@molecule/api-resource-address'",
            'export type { Address, CreateAddressInput, UpdateAddressInput }',
            '',
          ].join('\n'),
        ],
        [
          'namespace-alias',
          [
            "import type * as addr from '@molecule/api-resource-address'",
            'export type Address = addr.Address',
            'export type CreateAddressInput = addr.CreateAddressInput',
            'export type UpdateAddressInput = addr.UpdateAddressInput',
            '',
          ].join('\n'),
        ],
      ] as const) {
        const sharedAddrRoot = join(root, `shared-addr-contracts-${variant}`)
        await mkdir(join(sharedAddrRoot, 'api/src/types'), { recursive: true })
        await mkdir(join(sharedAddrRoot, 'app/src/types'), { recursive: true })
        await writeFile(
          join(sharedAddrRoot, 'api/package.json'),
          JSON.stringify({ dependencies: { '@molecule/api-resource-address': '1.0.0' } }),
        )
        await writeFile(
          join(sharedAddrRoot, 'app/package.json'),
          JSON.stringify({
            dependencies: { [QUERY]: SINCE, [HTTP]: '1.0.0', '@molecule/app-auth': '1.0.0' },
          }),
        )
        await writeFile(join(sharedAddrRoot, 'api/src/types/contracts.ts'), contractsSource)
        await writeFile(
          join(sharedAddrRoot, 'app/src/types/api.d.ts'),
          "export type * from '../../../api/src/types/contracts.js'\n",
        )
        const sharedAddrWritten = await writeAppResourceModule(
          sharedAddrRoot,
          registry,
          [
            { name: '@molecule/api-resource-address', version: '1.0.0', workspace: 'api' },
            { name: QUERY, version: SINCE, workspace: 'app' },
            { name: HTTP, version: '1.0.0', workspace: 'app' },
            { name: '@molecule/app-auth', version: '1.0.0', workspace: 'app' },
          ],
          '@molecule/api-resource-address',
        )
        expect(
          sharedAddrWritten.written.map((m) => m.path),
          variant,
        ).toEqual(['app/src/resources/addresses.ts'])
        const sharedAddrSrc = await readFile(
          join(sharedAddrRoot, 'app/src/resources/addresses.ts'),
          'utf8',
        )
        expect(sharedAddrSrc, variant).toContain("import type { Address } from '../types/api.js'")
        expect(sharedAddrSrc, variant).toContain('export type { Address }')
        expect(sharedAddrSrc, variant).not.toContain('CreateAddressInput } from')
        expect(sharedAddrSrc, variant).toContain('export type CreateAddressInput =')
        expect(sharedAddrSrc, variant).not.toMatch(/CreateAddressInput\s*=[^\n]*\buserId\b/)
        await writeFile(
          join(sharedAddrRoot, 'app/src/resources/valid-shared.ts'),
          validFiveFieldConsumer,
        )
        await writeFile(
          join(sharedAddrRoot, 'app/src/resources/invalid-shared.ts'),
          invalidAddressConsumer,
        )
        const addrApiDecl = resolveAppDecl(
          '@molecule/api-resource-address',
          '../api/resources/address/dist/index.d.ts',
        )
        if (!existsSync(addrApiDecl)) continue
        const sharedAddrProg = ts.createProgram(
          [
            join(sharedAddrRoot, 'app/src/resources/_runtime.ts'),
            join(sharedAddrRoot, 'app/src/resources/addresses.ts'),
            join(sharedAddrRoot, 'app/src/resources/valid-shared.ts'),
            join(sharedAddrRoot, 'app/src/resources/invalid-shared.ts'),
          ],
          {
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.NodeNext,
            moduleResolution: ts.ModuleResolutionKind.NodeNext,
            strict: true,
            noEmit: true,
            skipLibCheck: true,
            paths: {
              '@molecule/api-resource-address': [addrApiDecl],
              ...addrReactPaths,
            },
          },
        )
        expect(
          ts
            .getPreEmitDiagnostics(
              sharedAddrProg,
              sharedAddrProg.getSourceFile(
                join(sharedAddrRoot, 'app/src/resources/valid-shared.ts'),
              ),
            )
            .map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`),
          `valid 5-field CreateAddressInput with shared contracts.ts (${variant})`,
        ).toEqual([])
        const sharedInvalidCodes = ts
          .getPreEmitDiagnostics(
            sharedAddrProg,
            sharedAddrProg.getSourceFile(
              join(sharedAddrRoot, 'app/src/resources/invalid-shared.ts'),
            ),
          )
          .map((d) => d.code)
        expect(sharedInvalidCodes, variant).toContain(2353)
        expect(sharedInvalidCodes.filter((c) => c === 2322).length, variant).toBeGreaterThanOrEqual(
          2,
        )
      }
    }
  })

  it('reports actionable diagnostics in reconcileProjectResourceClients when customized _runtime.ts lacks resourceHttp, and skips user-owned projects without _runtime.ts', async () => {
    const eslintTemplate = readFileSync(
      join(import.meta.dirname, '../../../templates/shared/eslint.config.js.tpl'),
      'utf8',
    )
    await project([ARTICLE], [QUERY, HTTP])
    await writeFile(join(root, 'app/eslint.config.js'), eslintTemplate)
    await generate(ARTICLE)
    const runtimePath = join(root, 'app/src/resources/_runtime.ts')
    const customRuntime = `${await read('app/src/resources/_runtime.ts')}\nexport const customTag = 'mine'\n`
    await writeFile(runtimePath, customRuntime)

    await writeFile(
      join(root, 'app/package.json'),
      JSON.stringify({
        dependencies: {
          [QUERY]: SINCE,
          [HTTP]: '1.0.0',
          '@molecule/app-auth': '1.0.0',
        },
      }),
    )
    const reconciledCustom = await reconcileProjectResourceClients(root, registry)
    expect(reconciledCustom.runtimeUpgraded).toBe(true)
    expect(reconciledCustom.upgraded.map((m) => m.path)).toEqual(['app/src/resources/articles.ts'])
    expect(reconciledCustom.diagnostics).toHaveLength(1)
    expect(reconciledCustom.diagnostics[0]).toContain('app/src/resources/_runtime.ts')
    expect(reconciledCustom.diagnostics[0]).toContain('resourceHttp')
    expect(reconciledCustom.diagnostics[0]).toContain('_runtime.managed.ts')
    expect(await read('app/src/resources/_runtime.ts')).toBe(customRuntime)
    expect(await read('app/src/resources/articles.ts')).toContain('./_runtime.managed.js')
    expect(existsSync(join(root, 'app/src/resources/_runtime.managed.ts'))).toBe(true)

    // Re-running is idempotent.
    const reconciledAgain = await reconcileProjectResourceClients(root, registry)
    expect(reconciledAgain.runtimeUpgraded).toBe(false)
    expect(reconciledAgain.upgraded).toEqual([])
    expect(reconciledAgain.diagnostics).toEqual([])

    // User-owned client with no _runtime.ts / _runtime.managed.ts stays untouched and creates neither.
    await rm(runtimePath)
    await rm(join(root, 'app/src/resources/_runtime.managed.ts'))
    const mine = 'export const useArticles = () => []\n'
    await writeFile(join(root, 'app/src/resources/articles.ts'), mine)
    const userOwned = await reconcileProjectResourceClients(root, registry)
    expect(userOwned.runtimeUpgraded).toBe(false)
    expect(userOwned.upgraded).toEqual([])
    expect(userOwned.diagnostics).toEqual([])
    expect(existsSync(runtimePath)).toBe(false)
    expect(existsSync(join(root, 'app/src/resources/_runtime.managed.ts'))).toBe(false)
    expect(await read('app/src/resources/articles.ts')).toBe(mine)
  })

  it('strips unconstrained metadata from shared package-reexported CreateArticleInput/UpdateArticleInput unless the router configures metadataSchema', async () => {
    await project([ARTICLE], [QUERY, HTTP])
    await mkdir(join(root, 'api/src/types'), { recursive: true })
    await mkdir(join(root, 'app/src/types'), { recursive: true })
    await writeFile(
      join(root, 'api/src/types/contracts.ts'),
      [
        "export type { Article, CreateArticleInput, UpdateArticleInput } from '@molecule/api-resource-article'",
        'export interface PaginatedResponse<T> { data: T[]; total: number; limit: number; offset: number }',
        '',
      ].join('\n'),
    )
    await writeFile(
      join(root, 'app/src/types/api.d.ts'),
      "export type * from '../../../api/src/types/contracts.js'\n",
    )
    await generate(ARTICLE)
    const articles = await read('app/src/resources/articles.ts')
    expect(articles).toContain(
      "export type CreateArticleInput = Omit<SharedCreateArticleInput, 'metadata'>",
    )
    expect(articles).toContain(
      "export type UpdateArticleInput = Omit<SharedUpdateArticleInput, 'metadata'>",
    )

    // Round-23 MEDIUM 1: AST-based `metadataSchema` detection handles shorthand
    // `createArticleRouter({ metadataSchema })` (keeping writable `metadata`) and ignores
    // comments containing `metadataSchema: schema` (still omitting `metadata`).
    await mkdir(join(root, 'api/src/handlers'), { recursive: true })
    await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
    await writeFile(
      join(root, 'api/src/handlers/articles.ts'),
      [
        "import { createArticleRouter } from '@molecule/api-resource-article/express'",
        "import { z } from 'zod'",
        'const metadataSchema = z.object({ note: z.string() })',
        'export default createArticleRouter({ metadataSchema })',
        '',
      ].join('\n'),
    )
    await generate(ARTICLE)
    const articlesWithShorthand = await read('app/src/resources/articles.ts')
    expect(articlesWithShorthand).not.toContain("Omit<SharedCreateArticleInput, 'metadata'>")
    expect(articlesWithShorthand).not.toContain("Omit<SharedUpdateArticleInput, 'metadata'>")

    await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
    await writeFile(
      join(root, 'api/src/handlers/articles.ts'),
      [
        "import { createArticleRouter } from '@molecule/api-resource-article/express'",
        '// Configure metadataSchema: schema to allow custom metadata fields.',
        'export default createArticleRouter({})',
        '',
      ].join('\n'),
    )
    await generate(ARTICLE)
    const articlesWithCommentOnly = await read('app/src/resources/articles.ts')
    expect(articlesWithCommentOnly).toContain(
      "export type CreateArticleInput = Omit<SharedCreateArticleInput, 'metadata'>",
    )
    expect(articlesWithCommentOnly).toContain(
      "export type UpdateArticleInput = Omit<SharedUpdateArticleInput, 'metadata'>",
    )

    // Round-24 MEDIUM 2: Function-local options (`function mount() { const opts = { metadataSchema: schema }; return createArticleRouter(opts) }`)
    // MUST resolve lexically (and respect local shadowing when inner `opts = {}` shadows outer).
    await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
    await writeFile(
      join(root, 'api/src/handlers/articles.ts'),
      [
        "import { createArticleRouter } from '@molecule/api-resource-article/express'",
        "import { z } from 'zod'",
        'const schema = z.object({ note: z.string() })',
        'export function mount() {',
        '  const opts = { metadataSchema: schema }',
        '  return createArticleRouter(opts)',
        '}',
        '',
      ].join('\n'),
    )
    await generate(ARTICLE)
    const articlesWithFunctionLocalOpts = await read('app/src/resources/articles.ts')
    expect(articlesWithFunctionLocalOpts).not.toContain(
      "Omit<SharedCreateArticleInput, 'metadata'>",
    )
    expect(articlesWithFunctionLocalOpts).not.toContain(
      "Omit<SharedUpdateArticleInput, 'metadata'>",
    )

    await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
    await writeFile(
      join(root, 'api/src/handlers/articles.ts'),
      [
        "import { createArticleRouter } from '@molecule/api-resource-article/express'",
        "import { z } from 'zod'",
        'const opts = { metadataSchema: z.object({ note: z.string() }) }',
        'export function mount() {',
        '  const opts = {}',
        '  return createArticleRouter(opts)',
        '}',
        'void opts',
        '',
      ].join('\n'),
    )
    await generate(ARTICLE)
    const articlesWithShadowedLocalOpts = await read('app/src/resources/articles.ts')
    expect(articlesWithShadowedLocalOpts).toContain(
      "export type CreateArticleInput = Omit<SharedCreateArticleInput, 'metadata'>",
    )

    // Round-25 MEDIUM 2: Destructured local `const { opts } = { opts: {} }` MUST shadow outer
    // `const opts = { metadataSchema: schema }` and omit writable `metadata`!
    await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
    await writeFile(
      join(root, 'api/src/handlers/articles.ts'),
      [
        "import { createArticleRouter } from '@molecule/api-resource-article/express'",
        "import { z } from 'zod'",
        'const opts = { metadataSchema: z.object({ note: z.string() }) }',
        'export function mount() {',
        '  const { opts } = { opts: {} }',
        '  return createArticleRouter(opts)',
        '}',
        'void opts',
        '',
      ].join('\n'),
    )
    await generate(ARTICLE)
    const articlesWithDestructuredShadowOpts = await read('app/src/resources/articles.ts')
    expect(articlesWithDestructuredShadowOpts).toContain(
      "export type CreateArticleInput = Omit<SharedCreateArticleInput, 'metadata'>",
    )

    // Round-26 MEDIUM 2: Destructured `const config = { metadataSchema: undefined };
    // const { metadataSchema } = config; createArticleRouter({ metadataSchema })` MUST report
    // metadata disabled (`Omit<SharedCreateArticleInput, 'metadata'>`), and null must NOT trigger
    // a destructuring default, whereas an explicit default on undefined enables metadata!
    for (const [label, handlerBody, expectOmitted] of [
      [
        'destructured-undefined',
        [
          "import { createArticleRouter } from '@molecule/api-resource-article/express'",
          'const config = { metadataSchema: undefined }',
          'const { metadataSchema } = config',
          'export default createArticleRouter({ metadataSchema })',
          '',
        ].join('\n'),
        true,
      ],
      [
        'destructured-null-with-default',
        [
          "import { createArticleRouter } from '@molecule/api-resource-article/express'",
          "import { z } from 'zod'",
          'const config = { metadataSchema: null }',
          'const { metadataSchema = z.object({ note: z.string() }) } = config',
          'export default createArticleRouter({ metadataSchema })',
          '',
        ].join('\n'),
        true,
      ],
      [
        'destructured-undefined-with-default',
        [
          "import { createArticleRouter } from '@molecule/api-resource-article/express'",
          "import { z } from 'zod'",
          'const config = { metadataSchema: undefined }',
          'const { metadataSchema = z.object({ note: z.string() }) } = config',
          'export default createArticleRouter({ metadataSchema })',
          '',
        ].join('\n'),
        false,
      ],
      // Round-27 MEDIUM 2: Spreading a known object literal that does NOT define `metadataSchema`
      // after `metadataSchema: schema` MUST preserve `metadataSchema` as enabled!
      [
        'destructured-trailing-spread-without-metadata',
        [
          "import { createArticleRouter } from '@molecule/api-resource-article/express'",
          "import { z } from 'zod'",
          'const schema = z.object({ note: z.string() })',
          'const config = { metadataSchema: schema, ...{ enableFavoritesFilter: true } }',
          'const { metadataSchema } = config',
          'export default createArticleRouter({ metadataSchema })',
          '',
        ].join('\n'),
        false,
      ],
      [
        'destructured-trailing-spread-overwriting-undefined',
        [
          "import { createArticleRouter } from '@molecule/api-resource-article/express'",
          "import { z } from 'zod'",
          'const schema = z.object({ note: z.string() })',
          'const config = { metadataSchema: schema, ...{ metadataSchema: undefined } }',
          'const { metadataSchema } = config',
          'export default createArticleRouter({ metadataSchema })',
          '',
        ].join('\n'),
        true,
      ],
    ] as const) {
      await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
      await writeFile(join(root, 'api/src/handlers/articles.ts'), handlerBody)
      await generate(ARTICLE)
      const generated = await read('app/src/resources/articles.ts')
      if (expectOmitted) {
        expect(generated, label).toContain(
          "export type CreateArticleInput = Omit<SharedCreateArticleInput, 'metadata'>",
        )
      } else {
        expect(generated, label).not.toContain("Omit<SharedCreateArticleInput, 'metadata'>")
      }
    }
  })

  it.each([
    ['1.1.6', false],
    ['^1.1.99', false],
    [SINCE, true],
    ['2.0.0', true],
    ['workspace:*', true],
  ])('follows the declared factory version %s (written: %s)', async (version, expected) => {
    await project([ARTICLE], [QUERY, HTTP], version)
    await generate(ARTICLE)
    expect(existsSync(join(root, 'app/src/resources/articles.ts'))).toBe(expected)
  })

  it.each([
    ['the app has no HTTP package beside the factory', [ARTICLE], [QUERY]],
    ['the app does not declare the factory package', [ARTICLE], [HTTP]],
    ['the project declares no resource', ['@molecule/api-logger'], [QUERY, HTTP]],
    [
      'no declared resource exposes a collection with item routes',
      ['@molecule/api-resource-reaction'],
      [QUERY, HTTP],
    ],
  ])('writes no resource module when %s', async (_name, api, app) => {
    await project(api, app)
    const router = await read('api/src/App/router.ts')
    await ensureAgentsMd(root)
    expect(existsSync(join(root, 'app/src/resources'))).toBe(false)
    // Package recipes may prepend a guide to an otherwise unchanged router.
    expect((await read('api/src/App/router.ts')).endsWith(router)).toBe(true)
  })
})

/** A package's types module: the stored row and the record its service returns differ. */
const INVOICE_TYPES = `
export type InvoiceStatus = 'open' | 'paid'
export interface InvoiceRow {
  id: string
  number: string
  totalCents: number
  tags: string
  status: string
  paidAt: string | null
}
export interface Invoice {
  id: string
  number: string
  /** In the account's currency. */
  total: number
  tags: string[]
  status: InvoiceStatus
  paidAt?: string | null
}
export interface Customer<T> extends Base {
  id: T
}
`

describe('the record a package declares', () => {
  it('reads the returned record, inlines a local union and ignores the row', () => {
    expect(scanResponseRecord(INVOICE_TYPES, ['Invoice'])).toEqual({
      name: 'Invoice',
      fields: [
        { name: 'id', type: 'string', optional: false },
        { name: 'number', type: 'string', optional: false },
        { name: 'total', type: 'number', optional: false },
        { name: 'tags', type: 'string[]', optional: false },
        { name: 'status', type: "'open' | 'paid'", optional: false },
        { name: 'paidAt', type: 'string | null', optional: true },
      ],
    })
  })

  it('types what it cannot see as unknown and declines an interface it cannot read whole', () => {
    const source = `import type { Money } from './money.js'
export interface Line { sku: string; price: Money; next?: Line }
export interface Quote { lines: Line[]; when: Date; meta: Record<string, Money>; pick: Pick<Line, 'sku'> }
${INVOICE_TYPES}`
    expect(scanResponseRecord(source, ['Quote'])?.fields).toEqual([
      { name: 'lines', type: '{ sku: string; price: unknown; next?: unknown }[]', optional: false },
      { name: 'when', type: 'string', optional: false },
      { name: 'meta', type: 'Record<string, unknown>', optional: false },
      { name: 'pick', type: 'unknown', optional: false },
    ])
    expect(scanResponseRecord(source, ['Customer'])).toBeNull()
    expect(scanResponseRecord(source, ['Missing'])).toBeNull()
  })

  // The registry copy is what a production scaffold reads; the package source is the truth.
  const types = (short: string): string =>
    join(MOLECULE, '..', 'api', 'resources', short, 'src', 'types.ts')
  it.runIf(existsSync(types('article')))(
    'matches the package source for every resource the registry holds a record for',
    async () => {
      const held = Object.entries(registry.packages).filter(([, entry]) => entry.responseRecord)
      expect(held.length).toBeGreaterThan(10)
      for (const [name, entry] of held) {
        const source = await readFile(
          join(MOLECULE, '..', '..', entry.path, 'src', 'types.ts'),
          'utf8',
        )
        expect([
          name,
          scanResponseRecord(source, [resourceRecordName(entry.routes ?? [])!]),
        ]).toEqual([name, entry.responseRecord])
      }
      // The article row and the article response differ exactly where the generator used to be wrong.
      const article = registry.packages[ARTICLE].responseRecord!
      expect(article.fields.find((field) => field.name === 'tagList')?.type).toBe('string[]')
      expect(article.fields.map((field) => field.name)).toEqual(
        expect.arrayContaining(['favoritesCount', 'favorited']),
      )
    },
  )
})

describe('an invoices resource described by registry metadata alone', () => {
  const invoices = {
    type: 'resource',
    routes: [
      { method: 'get', path: '/invoices', handler: 'list', middlewares: [] },
      { method: 'post', path: '/invoices', handler: 'create', middlewares: [] },
      { method: 'get', path: '/invoices/:id', handler: 'read', middlewares: [] },
      { method: 'patch', path: '/invoices/:id', handler: 'update', middlewares: [] },
      { method: 'post', path: '/invoices/:id/flag', handler: 'flag', middlewares: [] },
      { method: 'delete', path: '/invoices/:id/flag', handler: 'unflag', middlewares: [] },
      { method: 'post', path: '/invoices/:id/send', handler: 'send', middlewares: [] },
    ],
    setupSql: {
      'src/__setup__/invoices.sql': `CREATE TABLE IF NOT EXISTS "invoices" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "number" VARCHAR(40) NOT NULL UNIQUE,
  "totalCents" INTEGER NOT NULL DEFAULT 0,
  "flagged" BOOLEAN NOT NULL DEFAULT false,
  "paidAt" TIMESTAMPTZ,
  -- Free-form data from the billing provider.
  "metadata" JSONB,
  UNIQUE ("number", "paidAt")
);
CREATE INDEX IF NOT EXISTS "idx_invoices_paid" ON "invoices" ("paidAt");`,
    },
    responseRecord: scanResponseRecord(INVOICE_TYPES, ['Invoice']),
  } as unknown as RegistryEntry
  const factory = registry.packages[QUERY].decisionGuide!.resourceModules!

  it('reads the collection, its writes and its one true toggle from the routes', () => {
    expect(resourceCollection(invoices.routes!)).toEqual({
      base: '/invoices',
      itemBase: '/invoices',
      parents: [],
      param: 'id',
      detail: true,
      create: true,
      update: 'patch',
      remove: false,
      // `send` has no DELETE counterpart: an action, not a flag.
      toggles: ['flag'],
      subresources: [],
    })
  })

  it('renders the module for a single-package project at its root', () => {
    const module = planAppResourceModule(
      '@molecule/api-resource-invoice',
      invoices,
      factory,
      QUERY,
      '',
    )
    expect(module?.path).toBe('src/resources/invoices.ts')
    expect(module?.operations).toEqual([
      'list',
      'detail',
      'create',
      'update',
      "toggle(id, 'flag', on)",
    ])
    // A row and a response that differ: the stored row keeps totals in cents and tags as JSON
    // text; the declared record is what the app gets.
    expect(module?.source).toContain(
      "export interface Invoice {\n  id: string\n  number: string\n  total: number\n  tags: string[]\n  status: 'open' | 'paid'\n  paidAt?: string | null\n}",
    )
    expect(module?.source).not.toContain('totalCents')
    expect(module?.source).toContain("updateMethod: 'patch',")
  })

  it.each([
    ['no declared record', undefined],
    [
      'a declared record under another name',
      { name: 'InvoiceRow', fields: [{ name: 'id', type: 'string', optional: false }] },
    ],
  ])('falls back to an open record, never the row, with %s', (_name, responseRecord) => {
    const module = planAppResourceModule(
      '@molecule/api-resource-invoice',
      { ...invoices, responseRecord } as RegistryEntry,
      factory,
      QUERY,
      'app',
    )
    expect(module?.source).toContain(
      'export interface Invoice {\n  id: string\n  [field: string]: unknown\n}',
    )
  })

  it('names no writes in the header of a read-only collection', () => {
    const readOnly = {
      ...invoices,
      routes: invoices.routes!.filter((route) => route.method === 'get'),
    } as RegistryEntry
    const module = planAppResourceModule(
      '@molecule/api-resource-invoice',
      readOnly,
      factory,
      QUERY,
      'app',
    )
    expect(module?.operations).toEqual(['list', 'detail'])
    expect(module?.source).not.toContain('Write with')
    expect(module?.source).not.toContain('each write shows')
    expect(module?.source).toContain('Reads and writes share the public cache.')
    expect(module?.source).not.toContain('export async function createInvoice')
    expect(module?.source).not.toContain('export async function updateInvoice')
    expect(module?.source).toContain('export function useInvoices')
    expect(module?.source).toContain('export function useInvoice')
  })

  it('offers named reads and only declared writes on the same resource instance', () => {
    const source = planAppResourceModule(
      '@molecule/api-resource-invoice',
      invoices,
      factory,
      QUERY,
      'app',
    )!.source
    const emitted = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText
    const calls: unknown[][] = []
    const resource = {
      list: (...args: unknown[]) => {
        calls.push(['list', ...args])
        return 'rows'
      },
      detail: (...args: unknown[]) => {
        if (args[1] === null) return null
        calls.push(['detail', ...args])
        return 'record'
      },
      create: (...args: unknown[]) => {
        calls.push(['create', ...args])
        return Promise.resolve('saved')
      },
      update: (...args: unknown[]) => {
        calls.push(['update', ...args])
        return Promise.resolve('saved')
      },
      toggle: (...args: unknown[]) => {
        calls.push(['toggle', ...args])
        return Promise.resolve('saved')
      },
    }
    const exports: Record<string, (...args: unknown[]) => unknown> = {}
    new Function('require', 'exports', emitted)(
      (name: string) =>
        name === QUERY
          ? { createQueryResource: () => resource, useQuery: (query: unknown) => query }
          : {},
      exports,
    )
    expect(exports.useInvoice, 'a page can import its detail hook directly').toBeTypeOf('function')
    expect(exports.useInvoices({ status: 'paid' })).toBe('rows')
    expect(exports.useInvoice(12)).toBe('record')
    expect(exports.useInvoice(null)).toBeNull()
    expect(exports.useInvoices(null)).toBeNull()
    const input = { number: 'INV-12' }
    exports.createInvoice(input)
    exports.updateInvoice(12, input)
    exports.setInvoiceFlag(12, true)
    expect(calls).toEqual([
      ['list', 'public', { status: 'paid' }],
      ['detail', 'public', '12'],
      ['create', 'public', input],
      ['update', 'public', '12', input],
      ['toggle', 'public', '12', 'flag', true],
    ])
    expect(exports.deleteInvoice).toBeUndefined()
    expect(exports.setInvoiceSend).toBeUndefined()
  })

  it('keeps custom factory metadata without an observer usable', () => {
    const { queryHook: _queryHook, ...withoutObserver } = factory
    const source = planAppResourceModule(
      '@molecule/api-resource-invoice',
      invoices,
      withoutObserver,
      QUERY,
      'app',
    )!.source
    expect(source).not.toContain('export function useInvoice')
    expect(source).toContain('export async function createInvoice')
  })

  it.each(['vue', 'solid', 'svelte', 'angular'])(
    'keeps the current id reactive in a %s named hook with a public cache',
    async (framework) => {
      const queryPackage = `@molecule/app-query-${framework}`
      const metadata = registry.packages[queryPackage].decisionGuide!.resourceModules!
      const source = planAppResourceModule(
        '@molecule/api-resource-invoice',
        invoices,
        metadata,
        queryPackage,
        'app',
      )!.source
      const emitted = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS },
      }).outputText
      const stores = await import('svelte/store')
      const exports: Record<string, (...args: unknown[]) => unknown> = {}
      new Function('require', 'exports', emitted)(
        (name: string) =>
          name === queryPackage
            ? {
                createQueryResource: () => ({
                  detail: (viewer: string, id: string) => [viewer, id],
                }),
                useQuery: (options: unknown) => options,
              }
            : name === 'svelte/store'
              ? stores
              : { computed: (read: () => unknown) => read },
        exports,
      )
      expect(exports.useInvoice, 'the named reactive detail hook is exported').toBeTypeOf(
        'function',
      )
      let id: string | null = null
      const idStore = stores.writable(id)
      const query = exports.useInvoice(framework === 'svelte' ? idStore : () => id)
      const read = (): unknown =>
        framework === 'svelte' ? stores.get(query as Readable<unknown>) : (query as () => unknown)()
      expect(read()).toEqual(['public', null])
      id = 'one'
      idStore.set(id)
      expect(read()).toEqual(['public', 'one'])
      id = 'two'
      idStore.set(id)
      expect(read()).toEqual(['public', 'two'])
    },
  )
})

describe('every module the registry can produce', () => {
  const declared = [
    { name: QUERY, workspace: 'app' },
    { name: HTTP, workspace: 'app' },
    ...Object.keys(registry.packages)
      .filter((name) => registry.packages[name].type === 'resource')
      .map((name) => ({ name, workspace: 'api' })),
  ]
  const modules = planAppResourceModules(registry, declared)

  it('has a distinct path and export per module', () => {
    expect(modules.length).toBeGreaterThan(10)
    expect(new Set(modules.map((module) => module.path)).size).toBe(modules.length)
    for (const module of modules)
      expect(module.source).toContain(`const ${module.exportName} = scopeResource(`)
  })

  // The sibling molecule checkout holds the built declarations of the factory. A standalone
  // mlcl clone resolves the published packages instead, which gain the factory at its release.
  const declarations = {
    [HTTP]: join(MOLECULE, 'core/http/dist/index.d.ts'),
    [QUERY]: join(MOLECULE, 'features/query-react/dist/index.d.ts'),
    '@molecule/app-query': join(MOLECULE, 'core/query/dist/index.d.ts'),
  }
  const built =
    Object.values(declarations).every((file) => existsSync(file)) &&
    existsSync(join(MOLECULE, 'features/query-react/dist/resource.d.ts'))

  it.runIf(built)('type-checks every module against the real package declarations', async () => {
    const withAuth = planAppResourceModules(registry, [
      ...declared,
      { name: '@molecule/app-auth', workspace: 'app' },
    ])
    const dir = join(root, 'compile')
    await mkdir(join(dir, 'public'), { recursive: true })
    await mkdir(join(dir, 'auth'), { recursive: true })
    await mkdir(join(dir, 'shared-auth'), { recursive: true })
    const files: string[] = []
    for (const module of modules) {
      const file = join(dir, 'public', `${module.exportName}.ts`)
      await writeFile(file, module.source)
      files.push(file)
    }
    for (const module of withAuth) {
      const file = join(dir, 'auth', `${module.exportName}.ts`)
      await writeFile(file, module.source)
      files.push(file)
    }
    const authFactory = registry.packages[QUERY].decisionGuide!.resourceModules!
    const sharedRuntimeFile = join(dir, 'shared-auth', '_runtime.ts')
    await writeFile(sharedRuntimeFile, buildSharedResourceRuntime(authFactory, true))
    files.push(sharedRuntimeFile)
    const sharedAuthModules = planAppResourceModules(
      registry,
      [...declared, { name: '@molecule/app-auth', workspace: 'app' }],
      undefined,
      './_runtime.js',
    )
    for (const module of sharedAuthModules) {
      const file = join(dir, 'shared-auth', `${module.exportName}.ts`)
      await writeFile(file, module.source)
      files.push(file)
    }
    const authDecl = join(MOLECULE, 'core/auth/dist/index.d.ts')
    const reactDecl = join(
      import.meta.dirname,
      '..',
      '..',
      '..',
      '..',
      'node_modules',
      '@types',
      'react',
      'index.d.ts',
    )
    const canCheckAuth = existsSync(authDecl) && existsSync(reactDecl)
    const paths = Object.fromEntries([
      ...Object.entries(declarations).map(([name, file]) => [name, [file]]),
      ...(canCheckAuth
        ? [
            ['@molecule/app-auth', [authDecl]],
            ['react', [reactDecl]],
          ]
        : []),
    ])
    const program = ts.createProgram(canCheckAuth ? files : files.slice(0, modules.length), {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      paths,
    })
    const problems = ts
      .getPreEmitDiagnostics(program)
      .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
    expect(problems).toEqual([])
    expect(files.length).toBe(modules.length + withAuth.length + sharedAuthModules.length + 1)
  })

  it('uses top-level import type when all specifiers from a module are type-only', () => {
    const withAuth = planAppResourceModules(registry, [
      ...declared,
      { name: '@molecule/app-auth', workspace: 'app' },
    ])
    for (const module of [...modules, ...withAuth]) {
      expect(module.source).not.toMatch(/import\s+\{\s*type\s+\w+\s*\}\s+from/)
    }
    expect(
      withAuth.some((m) =>
        m.source.includes("import type { ResourceHttp } from '@molecule/app-query'"),
      ),
    ).toBe(true)
  })

  it('derives concrete writable Create/Update DTOs that require mandatory fields and reject server-owned properties', () => {
    const articlesMod = modules.find((m) => m.resource === '@molecule/api-resource-article')!
    const createArticleBlock = /export interface CreateArticleInput \{[\s\S]*?\}/.exec(
      articlesMod.source,
    )?.[0]
    const updateArticleBlock = /export interface UpdateArticleInput \{[\s\S]*?\}/.exec(
      articlesMod.source,
    )?.[0]
    expect(createArticleBlock).toBeDefined()
    expect(createArticleBlock).toContain('  title: string')
    expect(createArticleBlock).toContain('  body: string')
    expect(createArticleBlock).not.toContain('metadata?:')
    expect(createArticleBlock).not.toContain('id:')
    expect(updateArticleBlock).toBeDefined()
    expect(updateArticleBlock).toContain("  preserveSlug?: boolean | 'published'")
    expect(updateArticleBlock).not.toContain('metadata?:')
    expect(articlesMod.source).not.toContain('Partial<Article>')

    const commentsMod = modules.find((m) => m.resource === '@molecule/api-resource-comment')!
    expect(commentsMod.source).toContain('export interface CreateCommentInput {')
    expect(commentsMod.source).toContain('  body: string')
    expect(commentsMod.source).toContain('export interface UpdateCommentInput {\n  body: string\n}')
    expect(commentsMod.source).not.toContain('Partial<Comment>')

    const projectsMod = modules.find((m) => m.resource === '@molecule/api-resource-project')!
    expect(projectsMod.source).toContain(
      "export type CreateProjectInput = Pick<Project, 'name' | 'projectType'> & Partial<Omit<Project,",
    )
    expect(projectsMod.source).toContain("'createdAt'")
    expect(projectsMod.source).toContain("'updatedAt'")
    expect(projectsMod.source).toContain("'userId'")
    expect(projectsMod.source).toContain("'slug'")

    const productsMod = modules.find((m) => m.resource === '@molecule/api-resource-product')!
    expect(productsMod.source).toContain(
      "export type CreateProductInput = Pick<Product, 'name' | 'price'> & Partial<Omit<Product,",
    )

    // Grade creation requires the graded student's `userId` in BOTH registry-only mode and when
    // `@molecule/api-resource-grade` declarations (`PostGradeInput`) are installed.
    const gradesMod = modules.find((m) => m.resource === '@molecule/api-resource-grade')!
    expect(gradesMod.source).toContain(
      "export type CreateGradeInput = Pick<Grade, 'enrollmentId' | 'assignmentId' | 'userId' | 'courseId' | 'scorePoints' | 'maxPoints'>",
    )
    const gradeTypesDtsPath = join(
      MOLECULE,
      '..',
      'api',
      'resources',
      'grade',
      'dist',
      'types.d.ts',
    )
    if (existsSync(gradeTypesDtsPath)) {
      const gradeFromDts = planAppResourceModules(
        registry,
        [
          { name: QUERY, workspace: 'app' },
          { name: HTTP, workspace: 'app' },
          { name: '@molecule/api-resource-grade', workspace: 'api' },
        ],
        undefined,
        undefined,
        new Map([
          [
            '@molecule/api-resource-grade',
            { extraDeclarationsSource: readFileSync(gradeTypesDtsPath, 'utf8') },
          ],
        ]),
      )[0]!
      expect(gradeFromDts.source).toContain('export interface CreateGradeInput {')
      expect(gradeFromDts.source).toContain('  userId: string')
      expect(gradeFromDts.source).toContain('  enrollmentId: string')
      expect(gradeFromDts.source).toContain('  assignmentId: string')
      expect(gradeFromDts.source).toContain('  courseId: string')
    }
  })

  const moleculeNodeModules = join(MOLECULE, '..', '..', 'node_modules')
  const allFrameworkQueryDecls = ['react', 'vue', 'svelte', 'solid', 'angular'].map((fw) => ({
    framework: fw,
    pkg: `@molecule/app-query-${fw}`,
    decl: join(MOLECULE, `features/query-${fw}/dist/index.d.ts`),
  }))
  const authDeclPath = join(MOLECULE, 'core/auth/dist/index.d.ts')
  const fullMatrixReady =
    built &&
    existsSync(authDeclPath) &&
    existsSync(moleculeNodeModules) &&
    allFrameworkQueryDecls.every((entry) => existsSync(entry.decl))

  it.runIf(fullMatrixReady)(
    'compiles generated _runtime.ts and resource clients across all 5 frameworks x 2 auth modes (10 combos) with 0 diagnostics, and enforces writable DTO checks',
    async () => {
      const matrixDir = join(root, 'ts-matrix')
      await mkdir(matrixDir, { recursive: true })
      await symlink(moleculeNodeModules, join(matrixDir, 'node_modules'))

      const PRODUCT = '@molecule/api-resource-product'
      const GRADE = '@molecule/api-resource-grade'
      const resourcePackages = [ARTICLE, COMMENT, PROJECT, PRODUCT, GRADE].map((name) => ({
        name,
        workspace: 'api',
      }))
      const projectTypesDtsPath = join(
        MOLECULE,
        '..',
        'api',
        'resources',
        'project',
        'dist',
        'types.d.ts',
      )
      const productTypesDtsPath = join(
        MOLECULE,
        '..',
        'api',
        'resources',
        'product',
        'dist',
        'types.d.ts',
      )
      const gradeTypesDtsPath = join(
        MOLECULE,
        '..',
        'api',
        'resources',
        'grade',
        'dist',
        'types.d.ts',
      )
      const extraOptionsByResource = new Map<string, { extraDeclarationsSource: string }>()
      if (existsSync(projectTypesDtsPath)) {
        extraOptionsByResource.set(PROJECT, {
          extraDeclarationsSource: readFileSync(projectTypesDtsPath, 'utf8'),
        })
      }
      if (existsSync(productTypesDtsPath)) {
        extraOptionsByResource.set(PRODUCT, {
          extraDeclarationsSource: readFileSync(productTypesDtsPath, 'utf8'),
        })
      }
      if (existsSync(gradeTypesDtsPath)) {
        extraOptionsByResource.set(GRADE, {
          extraDeclarationsSource: readFileSync(gradeTypesDtsPath, 'utf8'),
        })
      }
      let checkedCombinations = 0

      for (const { framework, pkg, decl } of allFrameworkQueryDecls) {
        const fwFactory = registry.packages[pkg].decisionGuide!.resourceModules!
        for (const auth of [false, true] as const) {
          const modeDir = join(matrixDir, `${framework}-${auth ? 'auth' : 'public'}`)
          await mkdir(modeDir, { recursive: true })
          const runtimeSource = buildSharedResourceRuntime(fwFactory, auth)
          if (framework === 'svelte') {
            expect(runtimeSource).toContain("from 'svelte/store'")
            expect(runtimeSource).toContain('Readable')
            expect(runtimeSource).toContain('readable')
          }
          const runtimeFile = join(modeDir, '_runtime.ts')
          await writeFile(runtimeFile, runtimeSource)

          const fwDeclared = [
            { name: pkg, workspace: 'app' },
            { name: HTTP, workspace: 'app' },
            ...(auth ? [{ name: '@molecule/app-auth', workspace: 'app' }] : []),
            ...resourcePackages,
          ]
          const fwModules = planAppResourceModules(
            registry,
            fwDeclared,
            undefined,
            './_runtime.js',
            extraOptionsByResource,
          )
          expect(fwModules.length).toBe(5)
          const files = [runtimeFile]
          for (const mod of fwModules) {
            const file = join(modeDir, `${mod.exportName}.ts`)
            await writeFile(file, mod.source)
            files.push(file)
          }

          const program = ts.createProgram(files, {
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.NodeNext,
            moduleResolution: ts.ModuleResolutionKind.NodeNext,
            strict: true,
            noEmit: true,
            skipLibCheck: true,
            paths: {
              [HTTP]: [declarations[HTTP]],
              '@molecule/app-query': [declarations['@molecule/app-query']],
              '@molecule/app-auth': [authDeclPath],
              [pkg]: [decl],
            },
          })
          const diagnostics = ts
            .getPreEmitDiagnostics(program)
            .map(
              (d) =>
                `${framework}/${auth ? 'authenticated' : 'public'}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`,
            )
          expect(diagnostics).toEqual([])
          checkedCombinations++
        }
      }
      expect(checkedCombinations).toBe(10)

      // Negative & positive compile-time checks for M4 writable Create*/Update* DTOs.
      const dtoDir = join(matrixDir, 'react-auth')
      const dtoCheckFile = join(dtoDir, 'dto-check.ts')
      await writeFile(
        dtoCheckFile,
        [
          "import { createArticle, updateArticle } from './articles.js'",
          "import { createComment, updateComment } from './comments.js'",
          "import { createGrade } from './grades.js'",
          "import { createProduct, updateProduct } from './products.js'",
          "import { createProject, updateProject } from './projects.js'",
          '',
          'export async function validCalls() {',
          "  await createArticle({ title: 'Hello', body: 'World', tagList: ['ts'], status: 'draft' })",
          "  await updateArticle('hello', { title: 'Updated', preserveSlug: 'published' })",
          "  await createComment('article', 'a-1', { body: 'Great post', authorName: 'Ada' })",
          "  await updateComment('article', 'a-1', 'c-1', { body: 'Edited' })",
          "  await createProject({ name: 'Demo', projectType: 'api' })",
          "  await updateProject('p-1', { name: 'Renamed' })",
          "  await createProduct({ name: 'Widget', price: 1999 })",
          "  await updateProduct('prod-1', { name: 'Widget v2' })",
          "  await createGrade({ enrollmentId: 'en-1', assignmentId: 'as-1', userId: 'student-1', courseId: 'co-1', scorePoints: 95, maxPoints: 100 })",
          '}',
          '',
          'export async function invalidCalls() {',
          '  // @ts-expect-error title and body are required',
          '  await createArticle({})',
          '  // @ts-expect-error server-owned id is disallowed',
          "  await createArticle({ title: 'T', body: 'B', id: 'spoof' })",
          '  // @ts-expect-error server-owned createdAt is disallowed',
          "  await createArticle({ title: 'T', body: 'B', createdAt: '2026-01-01' })",
          '  // @ts-expect-error server-owned authorId is disallowed',
          "  await createArticle({ title: 'T', body: 'B', authorId: 'u-1' })",
          '  // @ts-expect-error stripped metadata is disallowed by default HTTP contract',
          "  await createArticle({ title: 'T', body: 'B', metadata: { cover: 'x' } })",
          '  // @ts-expect-error body is required on CreateCommentInput',
          "  await createComment('article', 'a-1', {})",
          '  // @ts-expect-error body is required on UpdateCommentInput',
          "  await updateComment('article', 'a-1', 'c-1', {})",
          '  // @ts-expect-error projectType is required on CreateProjectInput',
          "  await createProject({ name: 'Demo' })",
          '  // @ts-expect-error server-owned id is omitted from CreateProjectInput',
          "  await createProject({ id: 'p-1', name: 'Demo', projectType: 'api' })",
          '  // @ts-expect-error name and price are required on CreateProductInput',
          '  await createProduct({})',
          '  // @ts-expect-error price is required on CreateProductInput',
          "  await createProduct({ name: 'Widget' })",
          '  // @ts-expect-error student userId is required on CreateGradeInput',
          "  await createGrade({ enrollmentId: 'en-1', assignmentId: 'as-1', courseId: 'co-1', scorePoints: 95, maxPoints: 100 })",
          '}',
          '',
        ].join('\n'),
      )
      const dtoProgram = ts.createProgram(
        [
          join(dtoDir, '_runtime.ts'),
          join(dtoDir, 'articles.ts'),
          join(dtoDir, 'comments.ts'),
          join(dtoDir, 'grades.ts'),
          join(dtoDir, 'projects.ts'),
          join(dtoDir, 'products.ts'),
          dtoCheckFile,
        ],
        {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.NodeNext,
          moduleResolution: ts.ModuleResolutionKind.NodeNext,
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          paths: {
            [HTTP]: [declarations[HTTP]],
            '@molecule/app-query': [declarations['@molecule/app-query']],
            '@molecule/app-auth': [authDeclPath],
            [QUERY]: [declarations[QUERY]],
          },
        },
      )
      const dtoDiagnostics = ts
        .getPreEmitDiagnostics(dtoProgram)
        .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
      expect(dtoDiagnostics).toEqual([])

      // Also verify registry-only generation (WITHOUT installed dist/types.d.ts) still requires
      // `projectType` on CreateProjectInput, `price` on CreateProductInput, student `userId` on
      // CreateGradeInput, `items` on CreateOrderInput, and does NOT require server-computed
      // `endTime` on CreateBookingInput at compile time.
      const BOOKING = '@molecule/api-resource-booking'
      const ORDER = '@molecule/api-resource-order'
      const regOnlyDir = join(matrixDir, 'registry-only-dto')
      await mkdir(regOnlyDir, { recursive: true })
      const reactFactory = registry.packages[QUERY].decisionGuide!.resourceModules!
      await writeFile(
        join(regOnlyDir, '_runtime.ts'),
        buildSharedResourceRuntime(reactFactory, true),
      )
      const regOnlyMods = planAppResourceModules(
        registry,
        [
          { name: QUERY, workspace: 'app' },
          { name: HTTP, workspace: 'app' },
          { name: '@molecule/app-auth', workspace: 'app' },
          { name: PROJECT, workspace: 'api' },
          { name: PRODUCT, workspace: 'api' },
          { name: GRADE, workspace: 'api' },
          { name: BOOKING, workspace: 'api' },
          { name: ORDER, workspace: 'api' },
        ],
        undefined,
        './_runtime.js',
      )
      for (const mod of regOnlyMods) {
        await writeFile(join(regOnlyDir, `${mod.exportName}.ts`), mod.source)
      }
      const regOnlyCheckFile = join(regOnlyDir, 'check.ts')
      await writeFile(
        regOnlyCheckFile,
        [
          "import { createBooking } from './bookings.js'",
          "import { createGrade } from './grades.js'",
          "import { createOrder } from './orders.js'",
          "import { createProduct } from './products.js'",
          "import { createProject } from './projects.js'",
          '',
          'export async function checks() {',
          "  await createProject({ name: 'Demo', projectType: 'api' })",
          "  await createProduct({ name: 'Widget', price: 1999 })",
          "  await createGrade({ enrollmentId: 'e', assignmentId: 'a', userId: 'u', courseId: 'c', scorePoints: 9, maxPoints: 10 })",
          "  await createBooking({ resourceType: 'room', resourceId: 'r-1', startTime: '2026-01-01T10:00:00Z', duration: 60 })",
          "  await createOrder({ items: [{ productId: 'p-1', name: 'Mug', price: 500, quantity: 1 }] })",
          '  // @ts-expect-error projectType is required in registry-only generation',
          "  await createProject({ name: 'Demo' })",
          '  // @ts-expect-error price is required in registry-only generation',
          "  await createProduct({ name: 'Widget' })",
          '  // @ts-expect-error student userId is required in registry-only generation',
          "  await createGrade({ enrollmentId: 'e', assignmentId: 'a', courseId: 'c', scorePoints: 9, maxPoints: 10 })",
          '  // @ts-expect-error server-computed endTime is omitted from CreateBookingInput',
          "  await createBooking({ resourceType: 'room', resourceId: 'r-1', startTime: '2026-01-01T10:00:00Z', endTime: '2026-01-01T11:00:00Z', duration: 60 })",
          '  // @ts-expect-error items is required on CreateOrderInput in registry-only generation',
          '  await createOrder({})',
          '}',
          '',
        ].join('\n'),
      )
      const regOnlyProgram = ts.createProgram(
        [
          join(regOnlyDir, '_runtime.ts'),
          join(regOnlyDir, 'bookings.ts'),
          join(regOnlyDir, 'grades.ts'),
          join(regOnlyDir, 'orders.ts'),
          join(regOnlyDir, 'products.ts'),
          join(regOnlyDir, 'projects.ts'),
          regOnlyCheckFile,
        ],
        {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.NodeNext,
          moduleResolution: ts.ModuleResolutionKind.NodeNext,
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          paths: {
            [HTTP]: [declarations[HTTP]],
            '@molecule/app-query': [declarations['@molecule/app-query']],
            '@molecule/app-auth': [authDeclPath],
            [QUERY]: [declarations[QUERY]],
          },
        },
      )
      const regOnlyDiags = ts
        .getPreEmitDiagnostics(regOnlyProgram)
        .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
      expect(regOnlyDiags).toEqual([])
    },
  )
})

describe('nested collections and read-only subresources', () => {
  const factory = registry.packages[QUERY].decisionGuide!.resourceModules!

  function loadTranspiled(
    source: string,
    httpClient: {
      get: (path: string, options?: unknown) => Promise<{ data: unknown }>
      post: (path: string, body?: unknown) => Promise<{ data: unknown }>
      put: (path: string, body?: unknown) => Promise<{ data: unknown }>
      patch: (path: string, body?: unknown) => Promise<{ data: unknown }>
      delete: (path: string) => Promise<{ data: unknown }>
    },
  ): Record<string, (...args: unknown[]) => unknown> {
    const emitted = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText
    const exports: Record<string, (...args: unknown[]) => unknown> = {}
    new Function('require', 'exports', emitted)((spec: string) => {
      if (spec === QUERY) {
        return { createQueryResource, useQuery: (query: unknown) => query }
      }
      if (spec === HTTP) {
        return { getClient: () => httpClient, unwrapList, unwrapSingle }
      }
      throw new Error(`Unexpected require: ${spec}`)
    }, exports)
    return exports
  }

  beforeEach(() => {
    resetQueryClient()
    setQueryProvider(memoryQueryProvider)
    configureQueryClient({ gcMs: 0 })
  })

  afterEach(() => {
    resetQueryClient()
    configureQueryClient(undefined)
  })

  it('generates nested hooks, subresource count, and flat item routes with cache invalidation for @molecule/api-resource-comment', async () => {
    const mod = planAppResourceModule(COMMENT, registry.packages[COMMENT], factory, QUERY, 'app')
    expect(mod).not.toBeNull()
    expect(mod!.path).toBe('app/src/resources/comments.ts')
    expect(mod!.typeName).toBe('Comment')
    expect(mod!.operations).toEqual([
      'list',
      'detail',
      'subresource(count)',
      'create',
      'update',
      'remove',
    ])
    expect(mod!.routes).toEqual(
      expect.arrayContaining([
        { path: '/:resourceType/:resourceId/comments', methods: 'GET', exportName: 'useComments' },
        {
          path: '/:resourceType/:resourceId/comments',
          methods: 'GET',
          exportName: 'useCommentsPage',
        },
        {
          path: '/:resourceType/:resourceId/comments',
          methods: 'POST',
          exportName: 'createComment',
        },
        {
          path: '/:resourceType/:resourceId/comments/count',
          methods: 'GET',
          exportName: 'useCommentCount',
        },
        { path: '/comments/:commentId', methods: 'GET', exportName: 'useComment' },
        { path: '/comments/:commentId', methods: 'PUT', exportName: 'updateComment' },
        { path: '/comments/:commentId', methods: 'DELETE', exportName: 'deleteComment' },
      ]),
    )

    const requests: Array<{ method: string; path: string; body?: unknown }> = []
    let store: Array<{ id: string; body: string }> = [{ id: 'c-1', body: 'First' }]
    const exports = loadTranspiled(mod!.source, {
      get: async (path) => {
        requests.push({ method: 'GET', path })
        if (path.endsWith('/count')) return { data: { count: store.length } }
        if (path.startsWith('/comments/')) {
          const id = path.slice('/comments/'.length)
          return { data: store.find((c) => c.id === id) ?? null }
        }
        return { data: [...store] }
      },
      post: async (path, body) => {
        requests.push({ method: 'POST', path, body })
        const created = { id: 'c-2', ...(body as { body: string }) }
        store = [...store, created]
        return { data: created }
      },
      put: async (path, body) => {
        requests.push({ method: 'PUT', path, body })
        const id = path.slice('/comments/'.length)
        store = store.map((c) => (c.id === id ? { ...c, ...(body as { body: string }) } : c))
        return { data: store.find((c) => c.id === id) }
      },
      patch: async (path, body) => {
        requests.push({ method: 'PATCH', path, body })
        return { data: null }
      },
      delete: async (path) => {
        requests.push({ method: 'DELETE', path })
        const id = path.slice('/comments/'.length)
        store = store.filter((c) => c.id !== id)
        return { data: null }
      },
    })

    // Null or empty parent params pause reads cleanly without issuing requests.
    expect(exports.useComments('article', null)).toBeNull()
    expect(exports.useComments('article', '')).toBeNull()
    expect(exports.useCommentCount(null, 'art-1')).toBeNull()
    expect(requests).toEqual([])

    const client = getQueryClient()
    const listQuery = exports.useComments('article', 'art-1') as {
      key: unknown[]
      fetch: () => Promise<unknown>
    }
    const otherListQuery = exports.useComments('article', 'art-2') as { key: unknown[] }
    expect(listQuery.key).not.toEqual(otherListQuery.key)

    const countQuery = exports.useCommentCount('article', 'art-1') as {
      key: unknown[]
      fetch: () => Promise<unknown>
    }
    const detailQuery = exports.useComment('article', 'art-1', 'c-1') as {
      key: unknown[]
      fetch: () => Promise<unknown>
    }

    expect(await client.fetch(listQuery as never)).toEqual([{ id: 'c-1', body: 'First' }])
    expect(await client.fetch(countQuery as never)).toEqual({ count: 1 })
    expect(await client.fetch(detailQuery as never)).toEqual({ id: 'c-1', body: 'First' })

    // Create hits nested collection path and refreshes both list and count queries!
    await exports.createComment('article', 'art-1', { body: 'Second' })
    expect(client.getState(listQuery.key).data).toEqual([
      { id: 'c-1', body: 'First' },
      { id: 'c-2', body: 'Second' },
    ])
    expect(client.getState(countQuery.key).data).toEqual({ count: 2 })

    // Update hits shallow item path /comments/:commentId and updates detail cache!
    await exports.updateComment('article', 'art-1', 'c-1', { body: 'Edited' })
    expect(client.getState(detailQuery.key).data).toEqual({ id: 'c-1', body: 'Edited' })

    // Delete hits shallow item path /comments/:commentId and removes from cached list & refreshes count!
    await exports.deleteComment('article', 'art-1', 'c-1')
    expect(client.getState(listQuery.key).data).toEqual([{ id: 'c-2', body: 'Second' }])
    expect(client.getState(countQuery.key).data).toEqual({ count: 1 })
    expect(requests.map((r) => `${r.method} ${r.path}`)).toEqual(
      expect.arrayContaining([
        'GET /article/art-1/comments',
        'GET /article/art-1/comments/count',
        'GET /comments/c-1',
        'POST /article/art-1/comments',
        'PUT /comments/c-1',
        'DELETE /comments/c-1',
      ]),
    )
  })

  it('generates read-only collection subresource hooks for @molecule/api-resource-article (useArticleTags + optional useArticleFeed)', async () => {
    const withoutFollows = planAppResourceModule(
      ARTICLE,
      registry.packages[ARTICLE],
      factory,
      QUERY,
      'app',
      false,
      new Set(),
    )!
    expect(withoutFollows.operations).toContain('subresource(tags)')
    expect(withoutFollows.operations).not.toContain('subresource(feed)')
    expect(withoutFollows.source).toContain(
      'export function useArticleTags(params: QueryParams = {}): Query<TagCount[]>',
    )
    expect(withoutFollows.source).toContain('export interface TagCount {')
    expect(withoutFollows.source).not.toContain('useArticleFeed')
    expect(withoutFollows.routes).toContainEqual({
      path: '/articles/tags',
      methods: 'GET',
      exportName: 'useArticleTags',
    })

    const withFollows = planAppResourceModule(
      ARTICLE,
      registry.packages[ARTICLE],
      factory,
      QUERY,
      'app',
      false,
      new Set(['follows']),
    )!
    expect(withFollows.operations).toContain('subresource(feed)')
    expect(withFollows.source).toContain(
      'export function useArticleFeed(params: QueryParams = {}): Query<PaginatedArticles>',
    )
    expect(withFollows.source).toContain('export interface PaginatedArticles {')

    let tags = [{ tag: 'typescript', count: 1 }]
    const exports = loadTranspiled(withoutFollows.source, {
      get: async (path) => {
        if (path === '/articles/tags') return { data: [...tags] }
        return { data: [] }
      },
      post: async (_path, body) => {
        tags = [...tags, { tag: 'molecule', count: 1 }]
        return { data: { slug: 'new-post', ...(body as object) } }
      },
      put: async () => ({ data: null }),
      patch: async () => ({ data: null }),
      delete: async () => ({ data: null }),
    })

    const client = getQueryClient()
    const tagsQuery = exports.useArticleTags() as { key: unknown[] }
    expect(await client.fetch(tagsQuery as never)).toEqual([{ tag: 'typescript', count: 1 }])
    await exports.createArticle({ title: 'New', body: 'Body', tagList: ['molecule'] })
    expect(client.getState(tagsQuery.key).data).toEqual([
      { tag: 'typescript', count: 1 },
      { tag: 'molecule', count: 1 },
    ])
  })

  it('handles synthetic nested counterexamples (/:warehouseId/bins without detail and /:orgId/:projectId/notes with flat item routes)', async () => {
    const binsEntry = {
      type: 'resource',
      routes: [
        { method: 'get', path: '/:warehouseId/bins', handler: 'list', middlewares: [] },
        { method: 'post', path: '/:warehouseId/bins', handler: 'create', middlewares: [] },
        { method: 'delete', path: '/:warehouseId/bins/:binId', handler: 'remove', middlewares: [] },
        {
          method: 'get',
          path: '/:warehouseId/bins/capacity',
          handler: 'capacity',
          middlewares: [],
        },
      ],
    } as unknown as RegistryEntry
    const binsMod = planAppResourceModule(
      '@molecule/api-resource-bin',
      binsEntry,
      factory,
      QUERY,
      'app',
    )!
    expect(binsMod.path).toBe('app/src/resources/bins.ts')
    expect(binsMod.operations).toEqual(['list', 'subresource(capacity)', 'create', 'remove'])
    expect(binsMod.source).toContain('export function useBins(')
    expect(binsMod.source).toContain('export function useBinCapacity<T = unknown>(')
    expect(binsMod.source).toContain('export async function createBin(')
    expect(binsMod.source).toContain('export async function deleteBin(')
    expect(binsMod.source).not.toContain('export function useBin(')
    expect(binsMod.source).not.toContain('export async function updateBin(')

    const binRequests: string[] = []
    let binsStore = [{ id: 'b-1', label: 'A1' }]
    const binExports = loadTranspiled(binsMod.source, {
      get: async (path) => {
        binRequests.push(`GET ${path}`)
        if (path.endsWith('/capacity')) return { data: { used: binsStore.length, max: 10 } }
        return { data: [...binsStore] }
      },
      post: async (path, body) => {
        binRequests.push(`POST ${path}`)
        const created = { id: 'b-2', ...(body as { label: string }) }
        binsStore = [...binsStore, created]
        return { data: created }
      },
      put: async () => ({ data: null }),
      patch: async () => ({ data: null }),
      delete: async (path) => {
        binRequests.push(`DELETE ${path}`)
        const id = path.split('/').at(-1)!
        binsStore = binsStore.filter((b) => b.id !== id)
        return { data: null }
      },
    })
    const client = getQueryClient()
    const wh7List = binExports.useBins('wh-7') as { key: unknown[] }
    const wh7Cap = binExports.useBinCapacity('wh-7') as { key: unknown[] }
    expect(await client.fetch(wh7List as never)).toEqual([{ id: 'b-1', label: 'A1' }])
    expect(await client.fetch(wh7Cap as never)).toEqual({ used: 1, max: 10 })
    await binExports.createBin('wh-7', { label: 'A2' })
    expect(client.getState(wh7List.key).data).toEqual([
      { id: 'b-1', label: 'A1' },
      { id: 'b-2', label: 'A2' },
    ])
    await binExports.deleteBin('wh-7', 'b-1')
    expect(client.getState(wh7List.key).data).toEqual([{ id: 'b-2', label: 'A2' }])
    expect(client.getState(wh7Cap.key).data).toEqual({ used: 1, max: 10 })
    expect(binRequests).toEqual(
      expect.arrayContaining([
        'GET /wh-7/bins',
        'GET /wh-7/bins/capacity',
        'POST /wh-7/bins',
        'DELETE /wh-7/bins/b-1',
      ]),
    )

    // Second synthetic counterexample: 2 parent params + shallow /notes/:noteId + writable subresource ignored.
    const notesEntry = {
      type: 'resource',
      routes: [
        { method: 'get', path: '/:orgId/:projectId/notes', handler: 'list', middlewares: [] },
        { method: 'post', path: '/:orgId/:projectId/notes', handler: 'create', middlewares: [] },
        {
          method: 'get',
          path: '/:orgId/:projectId/notes/summary',
          handler: 'summary',
          middlewares: [],
        },
        {
          method: 'get',
          path: '/:orgId/:projectId/notes/settings',
          handler: 'getSettings',
          middlewares: [],
        },
        {
          method: 'put',
          path: '/:orgId/:projectId/notes/settings',
          handler: 'putSettings',
          middlewares: [],
        },
        { method: 'get', path: '/notes/:noteId', handler: 'read', middlewares: [] },
        { method: 'patch', path: '/notes/:noteId', handler: 'update', middlewares: [] },
        { method: 'delete', path: '/notes/:noteId', handler: 'remove', middlewares: [] },
      ],
    } as unknown as RegistryEntry
    const notesMod = planAppResourceModule(
      '@molecule/api-resource-note',
      notesEntry,
      factory,
      QUERY,
      'app',
    )!
    expect(notesMod.operations).toEqual([
      'list',
      'detail',
      'subresource(summary)',
      'create',
      'update',
      'remove',
    ])
    expect(notesMod.source).toContain("updateMethod: 'patch',")
    expect(notesMod.source).toContain('export function useNoteSummary<T = unknown>(')
    expect(notesMod.source).not.toContain('useNoteSettings')

    const noteRequests: string[] = []
    const noteExports = loadTranspiled(notesMod.source, {
      get: async (path) => {
        noteRequests.push(`GET ${path}`)
        if (path.endsWith('/summary')) return { data: { total: 1 } }
        if (path.startsWith('/notes/')) return { data: { id: 'n-1', text: 'Alpha' } }
        return { data: [{ id: 'n-1', text: 'Alpha' }] }
      },
      post: async (path) => {
        noteRequests.push(`POST ${path}`)
        return { data: { id: 'n-2', text: 'Beta' } }
      },
      put: async () => ({ data: null }),
      patch: async (path) => {
        noteRequests.push(`PATCH ${path}`)
        return { data: { id: 'n-1', text: 'Updated' } }
      },
      delete: async (path) => {
        noteRequests.push(`DELETE ${path}`)
        return { data: null }
      },
    })
    await client.fetch(noteExports.useNotes('org-1', 'proj-2') as never)
    await client.fetch(noteExports.useNoteSummary('org-1', 'proj-2') as never)
    await client.fetch(noteExports.useNote('org-1', 'proj-2', 'n-1') as never)
    await noteExports.createNote('org-1', 'proj-2', { text: 'Beta' })
    await noteExports.updateNote('org-1', 'proj-2', 'n-1', { text: 'Updated' })
    await noteExports.deleteNote('org-1', 'proj-2', 'n-1')
    expect(noteRequests).toEqual(
      expect.arrayContaining([
        'GET /org-1/proj-2/notes',
        'GET /org-1/proj-2/notes/summary',
        'GET /notes/n-1',
        'POST /org-1/proj-2/notes',
        'PATCH /notes/n-1',
        'DELETE /notes/n-1',
      ]),
    )
  })

  it('annotates shallowHttp helper with explicit : string return type and passes fresh-scaffold ESLint with zero warnings (P0.2)', async () => {
    const runtimeSource = buildSharedResourceRuntime(factory, true)
    expect(runtimeSource).toContain('const to = (p: string): string =>')
    expect(runtimeSource).not.toContain('const to = (p: string) =>')

    const execFileAsync = promisify(execFile)
    const req = createRequire(import.meta.url)
    const eslintPkgDir = dirname(req.resolve('eslint/package.json'))
    const workspaceNodeModules = dirname(eslintPkgDir)
    const eslintBin = join(workspaceNodeModules, '.bin', 'eslint')

    const container = await mkdtemp(join(tmpdir(), 'mlcl-runtime-eslint-'))
    try {
      const appDir = join(container, 'app')
      await createAppProject(appDir, 'equipment-tracker', 'react')
      const appPkgPath = join(appDir, 'package.json')
      const appPkg = JSON.parse(await readFile(appPkgPath, 'utf8')) as {
        dependencies: Record<string, string>
      }
      appPkg.dependencies[QUERY] = SINCE
      appPkg.dependencies[HTTP] = '1.0.0'
      appPkg.dependencies['@molecule/app-auth'] = '1.0.0'
      await writeFile(appPkgPath, `${JSON.stringify(appPkg, null, 2)}\n`)
      await mkdir(join(container, 'api', 'src', 'App'), { recursive: true })
      await writeFile(
        join(container, 'api', 'package.json'),
        JSON.stringify({
          dependencies: {
            '@molecule/api-resource-booking': '1.0.0',
            '@molecule/api-resource-comment': '1.0.0',
          },
        }),
      )
      await writeFile(
        join(container, 'api', 'src', 'App', 'router.ts'),
        [
          GENERATED_ROUTER_MARKER,
          '//',
          '// Mounted here:',
          '//   @molecule/api-resource-booking (booking): GET /bookings',
          '//   @molecule/api-resource-comment (comment): GET /:resourceType/:resourceId/comments',
          '//',
          'export const router = {}',
          '',
        ].join('\n'),
      )
      await symlink(workspaceNodeModules, join(container, 'node_modules'))

      const declared = await readDeclaredPackages(container)
      const bookingRes = await writeAppResourceModule(
        container,
        registry,
        declared,
        '@molecule/api-resource-booking',
      )
      const commentRes = await writeAppResourceModule(
        container,
        registry,
        declared,
        '@molecule/api-resource-comment',
      )
      expect(bookingRes.written.map((w) => w.path)).toContain('app/src/resources/bookings.ts')
      expect(commentRes.written.map((w) => w.path)).toContain('app/src/resources/comments.ts')
      expect(existsSync(join(appDir, 'src', 'resources', '_runtime.ts'))).toBe(true)

      let lintOut = ''
      try {
        const { stdout, stderr } = await execFileAsync(
          eslintBin,
          [
            'src/resources/_runtime.ts',
            'src/resources/bookings.ts',
            'src/resources/comments.ts',
            '--max-warnings',
            '0',
          ],
          { cwd: appDir, timeout: 45_000 },
        )
        lintOut = `${stdout}${stderr}`.trim()
      } catch (err) {
        const execErr = err as { stdout?: string; stderr?: string; message?: string }
        throw new Error(
          `ESLint failed on fresh scaffold resource modules:\n${execErr.stdout ?? ''}\n${execErr.stderr ?? ''}\n${execErr.message ?? ''}`,
          { cause: err },
        )
      }
      expect(lintOut).toBe('')
    } finally {
      await rm(container, { recursive: true, force: true })
    }
  }, 60_000)

  it('generates typed resource suboperation hooks that compile cleanly and reject wrong-shape mocks', async () => {
    const articleMod = planAppResourceModule(
      ARTICLE,
      registry.packages[ARTICLE],
      factory,
      QUERY,
      'app',
      false,
      new Set(['follows']),
    )!
    const commentMod = planAppResourceModule(
      COMMENT,
      registry.packages[COMMENT],
      factory,
      QUERY,
      'app',
    )!
    const reviewPkg = '@molecule/api-resource-review'
    const reviewMod = planAppResourceModule(
      reviewPkg,
      registry.packages[reviewPkg],
      factory,
      QUERY,
      'app',
    )!
    const versionPkg = '@molecule/api-resource-version-history'
    const versionMod = planAppResourceModule(
      versionPkg,
      registry.packages[versionPkg],
      factory,
      QUERY,
      'app',
    )!

    // Explicit route metadata `responseType` types custom suboperations without hardcoding package names.
    const customEntry = {
      type: 'resource',
      routes: [
        { method: 'get', path: '/:warehouseId/bins', handler: 'list', middlewares: [] },
        { method: 'get', path: '/:warehouseId/bins/:binId', handler: 'read', middlewares: [] },
        {
          method: 'get',
          path: '/:warehouseId/bins/capacity',
          handler: 'capacity',
          middlewares: [],
          responseType: '{ used: number; limit: number }',
        },
        {
          method: 'get',
          path: '/:warehouseId/bins/raw-stats',
          handler: 'rawStats',
          middlewares: [],
        },
      ],
    } as unknown as RegistryEntry
    const customMod = planAppResourceModule(
      '@molecule/api-resource-bin',
      customEntry,
      factory,
      QUERY,
      'app',
    )!

    expect(articleMod.source).toContain(
      'export function useArticleTags(params: QueryParams = {}): Query<TagCount[]>',
    )
    expect(articleMod.source).toContain(
      'export function useArticleFeed(params: QueryParams = {}): Query<PaginatedArticles>',
    )
    expect(commentMod.source).toContain('export function useCommentCount(')
    expect(commentMod.source).toContain('): Query<{ count: number }>')
    expect(reviewMod.source).toContain('export function useReviewRating(')
    expect(reviewMod.source).toContain('): Query<RatingStats>')
    expect(versionMod.source).toContain('export function useVersionCount(')
    expect(versionMod.source).toContain('): Query<{ total: number }>')
    expect(customMod.source).toContain('export function useBinCapacity(')
    expect(customMod.source).toContain('): Query<{ used: number; limit: number }>')
    expect(customMod.source).toContain('export function useBinRawStats<T = unknown>(')

    // Real TypeScript compiler check: valid usage compiles with 0 diagnostics, while mocking
    // `useArticleTags` as `{ data: [] }` (paginated envelope instead of bare `TagCount[]`) or
    // `useCommentCount` as `{ total: 1 }` MUST fail type-checking.
    const typecheckDir = await mkdtemp(join(tmpdir(), 'mlcl-subop-typecheck-'))
    try {
      await mkdir(join(typecheckDir, 'src'), { recursive: true })
      await writeFile(
        join(typecheckDir, 'src', 'stubs.d.ts'),
        [
          "declare module '@molecule/app-query' {",
          '  export interface ResourceHttp {',
          '    get: (p: string, o?: { params?: unknown }) => Promise<{ data: unknown }>',
          '    post: (p: string, b?: unknown) => Promise<{ data: unknown }>',
          '    put: (p: string, b?: unknown) => Promise<{ data: unknown }>',
          '    patch: (p: string, b?: unknown) => Promise<{ data: unknown }>',
          '    delete: (p: string) => Promise<{ data: unknown }>',
          '  }',
          '}',
          "declare module '@molecule/app-http' {",
          "  import type { ResourceHttp } from '@molecule/app-query'",
          '  export function getClient(): ResourceHttp',
          '  export function unwrapList<T>(r: { data: unknown }): T[]',
          '  export function unwrapSingle<T>(r: { data: unknown }): T',
          '}',
          "declare module '@molecule/app-query-react' {",
          "  import type { ResourceHttp } from '@molecule/app-query'",
          '  export interface QueryState<T> { data: T | undefined; isLoading: boolean; error: Error | null }',
          '  export function useQuery<T>(q: unknown): QueryState<T>',
          '  export function createQueryResource<T, C = Partial<T>, U = Partial<T>>(opts: {',
          '    name: string',
          '    path: string',
          '    id?: string',
          '    updateMethod?: string',
          '    http: () => ResourceHttp',
          '    readList: (r: { data: unknown }) => T[]',
          '    readOne: (r: { data: unknown }) => T',
          '  }): {',
          '    list: (viewer: string, params?: unknown) => unknown',
          '    listPage: <P>(viewer: string, params: unknown, read: (r: { data: unknown }) => P, path?: string, drop?: (p: P, id: string) => P) => unknown',
          '    detail: (viewer: string, id: string | null) => unknown',
          '    create: (viewer: string, input: C) => Promise<T>',
          '    update: (viewer: string, id: string, input: U) => Promise<T>',
          '    remove: (viewer: string, id: string) => Promise<void>',
          '    toggle: (viewer: string, id: string, action: string, on: boolean) => Promise<T>',
          '  }',
          '}',
          '',
        ].join('\n'),
      )
      await writeFile(join(typecheckDir, 'src', 'articles.ts'), articleMod.source)
      await writeFile(join(typecheckDir, 'src', 'comments.ts'), commentMod.source)
      await writeFile(join(typecheckDir, 'src', 'reviews.ts'), reviewMod.source)
      await writeFile(join(typecheckDir, 'src', 'versions.ts'), versionMod.source)
      await writeFile(join(typecheckDir, 'src', 'bins.ts'), customMod.source)

      await writeFile(
        join(typecheckDir, 'src', 'valid-consumer.ts'),
        [
          "import { type TagCount, useArticleFeed, useArticleTags } from './articles.js'",
          "import { useCommentCount } from './comments.js'",
          "import { useReviewRating } from './reviews.js'",
          "import { useVersionCount } from './versions.js'",
          "import { useBinCapacity, useBinRawStats } from './bins.js'",
          '',
          'const tags = useArticleTags()',
          'export const tagNames: string[] = (tags.data ?? []).map((t: TagCount) => t.tag)',
          'const feed = useArticleFeed()',
          'export const feedTotal: number = feed.data?.total ?? 0',
          'const commentCount = useCommentCount("article", "a-1")',
          'export const nComments: number = commentCount.data?.count ?? 0',
          'const rating = useReviewRating("article", "a-1")',
          'export const avgRating: number = rating.data?.average ?? 0',
          'const versions = useVersionCount("article", "a-1")',
          'export const nVersions: number = versions.data?.total ?? 0',
          'const cap = useBinCapacity("w-1")',
          'export const usedCap: number = cap.data?.used ?? 0',
          'const raw = useBinRawStats<{ ok: boolean }>("w-1")',
          'export const rawOk: boolean = raw.data?.ok ?? false',
          '',
        ].join('\n'),
      )

      const runTsc = (files: string[]): string[] => {
        const program = ts.createProgram(files, {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.NodeNext,
          moduleResolution: ts.ModuleResolutionKind.NodeNext,
          strict: true,
          noEmit: true,
          skipLibCheck: true,
        })
        return ts
          .getPreEmitDiagnostics(program)
          .map(
            (d) =>
              `${d.file?.fileName ?? ''}: TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`,
          )
      }

      const baseFiles = [
        join(typecheckDir, 'src', 'stubs.d.ts'),
        join(typecheckDir, 'src', 'articles.ts'),
        join(typecheckDir, 'src', 'comments.ts'),
        join(typecheckDir, 'src', 'reviews.ts'),
        join(typecheckDir, 'src', 'versions.ts'),
        join(typecheckDir, 'src', 'bins.ts'),
      ]

      expect(runTsc([...baseFiles, join(typecheckDir, 'src', 'valid-consumer.ts')])).toEqual([])

      // Wrong-shape mock (paginated `{ data: [] }` for bare `TagCount[]` endpoint, plus wrong count shape) MUST fail!
      const badMockFile = join(typecheckDir, 'src', 'bad-mock.ts')
      await writeFile(
        badMockFile,
        [
          "import { useArticleTags } from './articles.js'",
          "import { useCommentCount } from './comments.js'",
          '',
          'type TagsReturn = ReturnType<typeof useArticleTags>',
          'export const wrongPaginatedTagsMock: TagsReturn = { data: { data: [] }, isLoading: false, error: null }',
          'type CountReturn = ReturnType<typeof useCommentCount>',
          'export const wrongCountMock: CountReturn = { data: { total: 5 }, isLoading: false, error: null }',
          '',
        ].join('\n'),
      )
      const badDiags = runTsc([...baseFiles, badMockFile])
      expect(badDiags.length).toBeGreaterThanOrEqual(2)
      expect(
        badDiags.some(
          (d) => d.includes('bad-mock.ts') && /TS23(?:22|53)/.test(d) && d.includes('TagCount[]'),
        ),
      ).toBe(true)
      expect(
        badDiags.some(
          (d) =>
            d.includes('bad-mock.ts') &&
            /TS23(?:22|53)/.test(d) &&
            d.includes('{ count: number; }'),
        ),
      ).toBe(true)
    } finally {
      await rm(typecheckDir, { recursive: true, force: true })
    }
  })

  it('registers pagination hooks (use*Page) on collection GET routes so prefer-generated-client advertises pagination alternatives', async () => {
    const factory = registry.packages[QUERY]!.decisionGuide!.resourceModules!
    const articleMod = planAppResourceModule(
      ARTICLE,
      registry.packages[ARTICLE]!,
      factory,
      QUERY,
      'app',
    )
    expect(articleMod).not.toBeNull()
    expect(articleMod!.routes).toEqual(
      expect.arrayContaining([
        { path: '/articles', methods: 'GET', exportName: 'useArticles' },
        { path: '/articles', methods: 'GET', exportName: 'useArticlesPage' },
      ]),
    )
    const projectMod = planAppResourceModule(
      PROJECT,
      registry.packages[PROJECT]!,
      factory,
      QUERY,
      'app',
    )
    expect(projectMod).not.toBeNull()
    expect(projectMod!.routes).toEqual(
      expect.arrayContaining([
        { path: '/projects', methods: 'GET', exportName: 'useProjects' },
        { path: '/projects', methods: 'GET', exportName: 'useProjectsPage' },
      ]),
    )
  })
})
