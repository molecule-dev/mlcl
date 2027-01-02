// @vitest-environment node
/**
 * Deterministic frozen doc question-set evaluation for Wave 26 P1.1.
 *
 * Covers observed API questions across 8 real Molecule package shapes:
 *   1. `@molecule/api-resource-article` (root + `./express`)
 *   2. `@molecule/api-resource-comment` (root + `./express`)
 *   3. `@molecule/app-query-react`
 *   4. `@molecule/app-routing-react-router`
 *   5. `@molecule/app-ui`
 *   6. `@molecule/app-margin-notes-html`
 *   7. `@molecule/api-ai-summarization-llm`
 *   8. `@molecule/api-static-site`
 * plus 4 unrelated packages (`@molecule/api-database`, `@molecule/app-i18n`,
 * `@molecule/api-cache`, `@molecule/app-ui-react`).
 *
 * Asserts >= 95% of frozen questions are answered accurately against real installed
 * TypeScript declarations and README sections in <= 2 calls under the 7,800-char
 * serialized MCP JSON ceiling with zero em-dashes and zero mid-structure slicing.
 *
 * @module
 */

import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { DOC_MAX_CHARS_HARD_CAP } from '../package-contract.js'
import { clearPackageContractCache } from '../package-contract-resolver.js'

const MCP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'mcp')
const SDK_ESM = join(MCP_DIR, 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'esm')
const DEPS_MARKER = join(MCP_DIR, 'node_modules', '@modelcontextprotocol', 'sdk', 'package.json')

interface ToolResult {
  isError?: boolean
  content?: Array<{ type: string; text?: string }>
}

const textOf = (result: ToolResult): string =>
  (result.content ?? [])
    .map((block) => block.text ?? '')
    .join('\n')
    .trim()

function installPkg(root: string, pkgName: string, files: Record<string, string>): void {
  const pkgDir = join(root, 'node_modules', ...pkgName.split('/'))
  for (const [rel, content] of Object.entries(files)) {
    const full = join(pkgDir, rel)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
}

function buildFrozenWorkspace(): string {
  const root = mkdtempSync(join(tmpdir(), 'mlcl-doc-eval-'))

  // 1. @molecule/api-resource-article
  installPkg(root, '@molecule/api-resource-article', {
    'package.json': JSON.stringify({
      name: '@molecule/api-resource-article',
      version: '1.12.3',
      exports: {
        '.': { types: './dist/index.d.ts', import: './dist/index.js' },
        './express': { types: './dist/router.d.ts', import: './dist/router.js' },
      },
    }),
    'dist/index.d.ts': [
      'export interface Article { id: string; slug: string; title: string; description: string; body: string; tagList: string[]; authorId: string; status: "draft" | "published"; }',
      'export interface CreateArticleInput { title: string; description?: string; body: string; tagList?: string[]; status?: "draft" | "published"; }',
      'export interface UpdateArticleInput { title?: string; description?: string; body?: string; tagList?: string[]; preserveSlug?: boolean | "published"; }',
      'export interface TagCount { tag: string; count: number; }',
      'export declare function create(authorId: string, input: CreateArticleInput): Promise<Article>;',
      'export declare function update(slug: string, userId: string, input: UpdateArticleInput): Promise<Article>;',
      'export declare function tags(): Promise<TagCount[]>;',
    ].join('\n'),
    'dist/router.d.ts': [
      'export interface CreateArticleRouterOptions { enableFeed?: boolean; enableFavorites?: boolean; preserveSlug?: boolean | "published"; }',
      'export declare function createArticleRouter(options?: CreateArticleRouterOptions): unknown;',
    ].join('\n'),
    'README.md': [
      '# @molecule/api-resource-article',
      '',
      '## Behavioral Guarantees',
      '- `GET /articles/tags` returns bare `TagCount[]` without an envelope.',
      '- `preserveSlug: "published"` keeps existing slugs stable once published.',
      '',
      '## HTTP Routes',
      '- `GET /articles` lists published articles with `?tag=`, `?author=`, `?limit=`, `?offset=`.',
      '- `POST /articles` creates an article (201) for the authenticated user.',
    ].join('\n'),
  })

  // 2. @molecule/api-resource-comment
  installPkg(root, '@molecule/api-resource-comment', {
    'package.json': JSON.stringify({
      name: '@molecule/api-resource-comment',
      version: '1.8.3',
      exports: {
        '.': { types: './dist/index.d.ts', import: './dist/index.js' },
        './express': { types: './dist/router.d.ts', import: './dist/router.js' },
      },
    }),
    'dist/index.d.ts': [
      'export interface Comment { id: string; resourceType: string; resourceId: string; authorId: string; body: string; createdAt: string; }',
      'export interface ResourceIdResolver { (idOrSlug: string): Promise<string | null>; }',
      'export declare function registerResourceTypeAlias(alias: string, canonical: string): void;',
      'export declare function registerResourceIdResolver(resourceType: string, resolver: ResourceIdResolver): void;',
    ].join('\n'),
    'dist/router.d.ts': [
      'export interface CreateCommentRouterOptions { resourceType?: string; maxBodyLength?: number; }',
      'export declare function createCommentRouter(options?: CreateCommentRouterOptions): unknown;',
    ].join('\n'),
    'README.md':
      '# @molecule/api-resource-comment\n\n## Behavioral Guarantees\n- Only comment authors or admins may delete a comment (403 otherwise).\n',
  })

  // 3. @molecule/app-query-react
  installPkg(root, '@molecule/app-query-react', {
    'package.json': JSON.stringify({
      name: '@molecule/app-query-react',
      version: '2.4.0',
      exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
    }),
    'dist/index.d.ts': [
      "import type { ReactNode } from 'react';",
      'export interface UseQueryOptions<T> { enabled?: boolean; keepPreviousData?: boolean; principal?: string; initialData?: T; }',
      'export interface UseQueryResult<T> { data: T | undefined; error: Error | null; isLoading: boolean; isPreviousData: boolean; refetch: () => Promise<void>; }',
      'export interface QueryContentProps<T> { query: UseQueryResult<T>; empty?: ReactNode; children: (data: T) => ReactNode; }',
      'export declare function useQuery<T>(key: readonly unknown[], fetcher: () => Promise<T>, options?: UseQueryOptions<T>): UseQueryResult<T>;',
      'export declare function QueryContent<T>(props: QueryContentProps<T>): ReactNode;',
      'export declare function invalidateQueries(prefix: readonly unknown[]): void;',
    ].join('\n'),
    'README.md':
      '# @molecule/app-query-react\n\n## Behavioral Guarantees\n- Pass `principal` to isolate cached responses across sign-in/sign-out transitions.\n',
  })

  // 4. @molecule/app-routing-react-router
  installPkg(root, '@molecule/app-routing-react-router', {
    'package.json': JSON.stringify({
      name: '@molecule/app-routing-react-router',
      version: '3.2.0',
      exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
    }),
    'dist/index.d.ts': [
      "import type { ReactElement, ReactNode } from 'react';",
      'export type GuardResult = true | { redirect: string } | { deny: string };',
      'export interface BrowserRouterProps { basename?: string; children?: ReactNode; }',
      'export interface NavigateOptions { replace?: boolean; state?: unknown; }',
      'export declare function BrowserRouter(props: BrowserRouterProps): ReactElement;',
      'export declare function useNavigate(): (to: string | number, options?: NavigateOptions) => void;',
      'export declare function useRouteState(): { pathname: string; search: string; params: Record<string, string> };',
    ].join('\n'),
    'README.md':
      '# @molecule/app-routing-react-router\n\n## Quick Start\n```tsx\n<BrowserRouter basename="/app">{children}</BrowserRouter>\n```\n',
  })

  // 5. @molecule/app-ui
  installPkg(root, '@molecule/app-ui', {
    'package.json': JSON.stringify({
      name: '@molecule/app-ui',
      version: '4.10.0',
      exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
    }),
    'dist/index.d.ts': [
      'export interface UIClassMap { surface: string; button: string; searchFieldClear: string; card: string; badge: string; }',
      'export declare const MOL_ID_ATTR: "data-mol-id";',
      'export declare function getClassMap(): UIClassMap;',
      'export declare function molId(id: string): { "data-mol-id": string };',
      'export declare function molSelector(id: string): string;',
    ].join('\n'),
    'README.md':
      '# @molecule/app-ui\n\n## Behavioral Guarantees\n- Always style via `getClassMap()` tokens; never hardcode raw Tailwind palette colors.\n',
  })

  // 6. @molecule/app-margin-notes-html
  installPkg(root, '@molecule/app-margin-notes-html', {
    'package.json': JSON.stringify({
      name: '@molecule/app-margin-notes-html',
      version: '1.6.5',
      exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
    }),
    'dist/index.d.ts': [
      'export interface MarginNotesTargetAttrsOptions { noteIds: readonly string[]; marked?: boolean; markLabel?: string; }',
      'export interface MarginNotesBlock { id: string; html: string; noteIds?: string[]; marked?: boolean; targetsInHtml?: boolean; section?: string; }',
      'export interface RenderMarginNotesOptions { blocks: MarginNotesBlock[]; notes?: Array<{ id: string; kind: string; label: string; html: string }>; kinds: Array<{ id: string; label: string; defaultOn?: boolean; panel?: "follow" | "tap" }>; align?: "row" | "first-target"; collision?: "space-targets" | "stack"; }',
      'export interface RenderedMarginNotes { html: string; switchesHtml: string; hasNotes: boolean; }',
      'export declare function renderMarginNotes(options: RenderMarginNotesOptions): RenderedMarginNotes;',
      'export declare function marginNotesTargetAttrs(options: MarginNotesTargetAttrsOptions): string;',
      'export declare function marginNotesStyleTag(): string;',
      'export declare function marginNotesScriptTag(): string;',
      'export declare function escapeHtml(s: string): string;',
    ].join('\n'),
    'README.md': [
      '# @molecule/app-margin-notes-html',
      '',
      '## Injection Notes',
      '',
      '### Behavioral Guarantees',
      '- Emit `marginNotesStyleTag()` BEFORE site CSS; gate `marginNotesScriptTag()` on `layout.hasNotes`.',
      '- `align: "first-target"` aligns each visible note beside its first `[data-mn-target]` or `[data-mn-block]`.',
      '',
      '### Layout Geometry & Custom Properties',
      '| property | default | purpose |',
      '| --- | --- | --- |',
      '| `--mn-measure` | `36rem` | prose column width |',
      '| `--mn-gutter` | `18rem` | desktop notes column width |',
      '| `--mn-sticky-top` | `1rem` | sticky gutter offset |',
      '',
      '### Selectors for Tests',
      '- `[data-mn-root]`, `[data-mn-target]`, `[data-mn-notes]`, `[data-mn-bar]`, `[data-mn-panel]`',
    ].join('\n'),
  })

  // 7. @molecule/api-ai-summarization-llm
  installPkg(root, '@molecule/api-ai-summarization-llm', {
    'package.json': JSON.stringify({
      name: '@molecule/api-ai-summarization-llm',
      version: '1.7.0',
      exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
    }),
    'dist/index.d.ts': [
      'export interface StrictSummary { text: string; sentences: number; words: number; }',
      'export interface SummaryCache { get(key: string): Promise<StrictSummary | null>; set(key: string, value: StrictSummary): Promise<void>; }',
      'export interface SummarizeStrictOptions { maxSentences?: number; maxWords?: number; model?: string; }',
      'export declare function createFileSummaryCache(dir: string): SummaryCache;',
      'export declare function summarizeCachedStrict(text: string, cache: SummaryCache, options?: SummarizeStrictOptions): Promise<StrictSummary>;',
      'export declare function satisfiesSummaryCaps(summary: string, options?: SummarizeStrictOptions): boolean;',
    ].join('\n'),
    'README.md':
      '# @molecule/api-ai-summarization-llm\n\n## Behavioral Guarantees\n- Caches strict summaries deterministically by content hash + cap options.\n',
  })

  // 8. @molecule/api-static-site
  installPkg(root, '@molecule/api-static-site', {
    'package.json': JSON.stringify({
      name: '@molecule/api-static-site',
      version: '1.0.2',
      exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
    }),
    'dist/index.d.ts': [
      'export interface SiteHooks { enrichPosts?: (posts: unknown[]) => unknown[]; extraFiles?: () => Record<string, string>; validateDist?: (emitRoot: string) => void; }',
      'export interface BuildSiteOptions { rootDir: string; outDir?: string; basePath?: string; hooks?: SiteHooks; }',
      'export interface VerifyStagedOutputOptions { emitRoot: string; basePath?: string; checkSecrets?: boolean; }',
      'export declare function defineSiteHooks(hooks: SiteHooks): SiteHooks;',
      'export declare function buildSite(options: BuildSiteOptions): Promise<{ emitRoot: string; filesWritten: number }>;',
      'export declare function verifyStagedOutput(options: VerifyStagedOutputOptions): Promise<{ ok: boolean; errors: string[] }>;',
    ].join('\n'),
    'README.md':
      '# @molecule/api-static-site\n\n## Behavioral Guarantees\n- Stages output into a temporary directory and promotes atomically after `verifyStagedOutput()`.\n',
  })

  // 9. Unrelated: @molecule/api-database
  installPkg(root, '@molecule/api-database', {
    'package.json': JSON.stringify({
      name: '@molecule/api-database',
      version: '1.4.0',
      exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
    }),
    'dist/index.d.ts': [
      'export interface QueryResult<T = Record<string, unknown>> { rows: T[]; rowCount: number; }',
      'export declare function query<T = Record<string, unknown>>(sql: string, params?: readonly unknown[]): Promise<QueryResult<T>>;',
      'export declare function withTransaction<T>(fn: () => Promise<T>): Promise<T>;',
    ].join('\n'),
    'README.md':
      '# @molecule/api-database\n\n## Quick Start\n```ts\nconst res = await query("SELECT 1")\n```\n',
  })

  // 10. Unrelated: @molecule/app-i18n
  installPkg(root, '@molecule/app-i18n', {
    'package.json': JSON.stringify({
      name: '@molecule/app-i18n',
      version: '2.1.0',
      exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
    }),
    'dist/index.d.ts': [
      'export interface DateFormatOptions { locale?: string; dateStyle?: "short" | "medium" | "long"; }',
      'export declare function t(key: string, values?: Record<string, string | number>): string;',
      'export declare function formatDate(value: Date | string, options?: DateFormatOptions): string;',
    ].join('\n'),
    'README.md':
      '# @molecule/app-i18n\n\n## Quick Start\n```ts\nconst label = t("common.save")\n```\n',
  })

  // 11. Unrelated: @molecule/api-cache
  installPkg(root, '@molecule/api-cache', {
    'package.json': JSON.stringify({
      name: '@molecule/api-cache',
      version: '1.1.3',
      exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
    }),
    'dist/index.d.ts': [
      'export interface CacheOptions { ttlSeconds?: number; namespace?: string; }',
      'export declare function get<T>(key: string): Promise<T | null>;',
      'export declare function set<T>(key: string, value: T, options?: CacheOptions): Promise<void>;',
      'export declare function del(key: string): Promise<boolean>;',
    ].join('\n'),
    'README.md':
      '# @molecule/api-cache\n\n## Quick Start\n```ts\nawait set("k", { ok: true }, { ttlSeconds: 60 })\n```\n',
  })

  // 12. Unrelated: @molecule/app-ui-react
  installPkg(root, '@molecule/app-ui-react', {
    'package.json': JSON.stringify({
      name: '@molecule/app-ui-react',
      version: '4.20.0',
      exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
    }),
    'dist/index.d.ts': [
      "import type { ReactElement, ReactNode } from 'react';",
      'export interface ModalProps { open: boolean; title: string; onClose: () => void; children?: ReactNode; }',
      'export declare function Modal(props: ModalProps): ReactElement;',
    ].join('\n'),
    'README.md':
      '# @molecule/app-ui-react\n\n## Quick Start\n```tsx\n<Modal open title="Confirm" onClose={close} />\n```\n',
  })

  return root
}

interface FrozenQuestion {
  id: string
  calls: Array<Record<string, unknown>>
  mustContain: string[]
}

describe('Wave 26 P1.1: frozen doc question-set eval (>= 95% answered in <= 2 calls under 7,800 chars)', () => {
  let root = ''
  let callTool: (name: string, args: Record<string, unknown>) => Promise<ToolResult>
  let closeClient: (() => Promise<void>) | undefined

  beforeAll(async () => {
    if (!existsSync(DEPS_MARKER)) return
    process.env.DO_NOT_TRACK = '1'
    root = buildFrozenWorkspace()
    const { createStdioServer } = await import('../../../mcp/src/server.js')
    const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
    const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))
    // Each of the 24 eval questions is scored independently despite sharing one in-memory server.
    const server = createStdioServer({ mode: 'compact', trackDelivery: false })
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    await server.connect(serverTransport)
    const client = new Client({ name: 'doc-eval-test', version: '0.0.0' })
    await client.connect(clientTransport)
    callTool = (name, args) => client.callTool({ name, arguments: args }) as Promise<ToolResult>
    closeClient = () => client.close()
  })

  afterAll(async () => {
    clearPackageContractCache()
    if (closeClient) await closeClient()
    if (root) rmSync(root, { recursive: true, force: true })
    delete process.env.DO_NOT_TRACK
  })

  it('answers >= 95% of 24 frozen API questions (observed + unrelated packages) within <= 2 calls and <= 7,800 serialized chars', async (ctx) => {
    if (!existsSync(DEPS_MARKER)) {
      ctx.skip()
      return
    }

    const questions: FrozenQuestion[] = [
      // Observed packages (1-8)
      {
        id: 'article-create-update-contract',
        calls: [{ name: '@molecule/api-resource-article', symbols: ['create', 'update'] }],
        mustContain: ['CreateArticleInput', 'UpdateArticleInput', 'preserveSlug'],
      },
      {
        id: 'article-express-router-subpath',
        calls: [
          { name: '@molecule/api-resource-article/express', symbols: ['createArticleRouter'] },
        ],
        mustContain: ['createArticleRouter', 'CreateArticleRouterOptions', 'enableFavorites'],
      },
      {
        id: 'article-http-routes-section',
        calls: [{ name: '@molecule/api-resource-article', section: 'HTTP Routes' }],
        mustContain: ['GET /articles', 'POST /articles'],
      },
      {
        id: 'comment-alias-and-resolver',
        calls: [
          {
            name: '@molecule/api-resource-comment',
            symbols: ['registerResourceTypeAlias', 'registerResourceIdResolver'],
          },
        ],
        mustContain: ['registerResourceTypeAlias', 'ResourceIdResolver'],
      },
      {
        id: 'comment-express-subpath',
        calls: [{ name: '@molecule/api-resource-comment', subpath: './express' }],
        mustContain: ['createCommentRouter', 'maxBodyLength'],
      },
      {
        id: 'query-react-hook-return-and-options',
        calls: [{ name: '@molecule/app-query-react', symbols: ['useQuery'] }],
        mustContain: ['UseQueryResult', 'isPreviousData', 'refetch', 'UseQueryOptions'],
      },
      {
        id: 'query-react-component-props',
        calls: [{ name: '@molecule/app-query-react', symbols: ['QueryContent'] }],
        mustContain: ['QueryContent', 'QueryContentProps', 'empty'],
      },
      {
        id: 'routing-guard-and-browser-router',
        calls: [
          {
            name: '@molecule/app-routing-react-router',
            symbols: ['BrowserRouter', 'GuardResult'],
          },
        ],
        mustContain: ['BrowserRouter', 'basename?: string', 'redirect: string'],
      },
      {
        id: 'routing-use-route-state-hook',
        calls: [{ name: '@molecule/app-routing-react-router', symbols: ['useRouteState'] }],
        mustContain: ['useRouteState', 'pathname: string', 'params: Record<string, string>'],
      },
      {
        id: 'app-ui-classmap-member',
        calls: [
          { name: '@molecule/app-ui', symbols: ['UIClassMap'], members: ['searchFieldClear'] },
        ],
        mustContain: ['searchFieldClear: string'],
      },
      {
        id: 'app-ui-molid-helpers',
        calls: [{ name: '@molecule/app-ui', symbols: ['molId', 'molSelector'] }],
        mustContain: ['data-mol-id', 'molSelector(id: string): string'],
      },
      {
        id: 'margin-notes-render-and-targets',
        calls: [
          {
            name: '@molecule/app-margin-notes-html',
            symbols: ['renderMarginNotes', 'marginNotesTargetAttrs'],
          },
        ],
        mustContain: ['RenderMarginNotesOptions', 'first-target', 'MarginNotesTargetAttrsOptions'],
      },
      {
        id: 'margin-notes-styling-alias',
        calls: [{ name: '@molecule/app-margin-notes-html', section: 'Styling' }],
        mustContain: ['Layout Geometry & Custom Properties', '--mn-measure', '--mn-sticky-top'],
      },
      {
        id: 'margin-notes-selectors-section',
        calls: [{ name: '@molecule/app-margin-notes-html', section: 'Selectors for Tests' }],
        mustContain: ['[data-mn-root]', '[data-mn-target]', '[data-mn-panel]'],
      },
      {
        id: 'summarization-llm-cached-strict',
        calls: [
          {
            name: '@molecule/api-ai-summarization-llm',
            symbols: ['createFileSummaryCache', 'summarizeCachedStrict'],
          },
        ],
        mustContain: ['SummaryCache', 'SummarizeStrictOptions', 'StrictSummary'],
      },
      {
        id: 'static-site-hooks-and-verify',
        calls: [
          {
            name: '@molecule/api-static-site',
            symbols: ['defineSiteHooks', 'buildSite', 'verifyStagedOutput'],
          },
        ],
        mustContain: ['SiteHooks', 'validateDist', 'VerifyStagedOutputOptions'],
      },
      // X0 #51 shape: oversized max_chars + blank section in batch
      {
        id: 'x0-51-batch-normalization',
        calls: [
          {
            packages: [
              {
                name: '@molecule/app-margin-notes-html',
                symbols: ['renderMarginNotes'],
                section: '',
              },
              { name: '@molecule/api-static-site', symbols: ['buildSite'], section: '  ' },
            ],
            max_chars: 15_000,
          },
        ],
        mustContain: ['renderMarginNotes', 'buildSite', 'BuildSiteOptions'],
      },
      // Multi-package 4-pack batch
      {
        id: 'batch-4-observed-packages',
        calls: [
          {
            packages: [
              { name: '@molecule/api-resource-article', symbols: ['tags'] },
              { name: '@molecule/api-resource-comment', symbols: ['registerResourceTypeAlias'] },
              { name: '@molecule/app-query-react', symbols: ['invalidateQueries'] },
              { name: '@molecule/app-ui', symbols: ['getClassMap'] },
            ],
            max_chars: 7_800,
          },
        ],
        mustContain: ['TagCount', 'registerResourceTypeAlias', 'invalidateQueries', 'UIClassMap'],
      },
      // Multi-package 6-pack batch (mixed contracts + section)
      {
        id: 'batch-6-mixed-packages',
        calls: [
          {
            packages: [
              { name: '@molecule/api-resource-article', symbols: ['create'] },
              { name: '@molecule/api-resource-comment', symbols: ['registerResourceIdResolver'] },
              { name: '@molecule/app-margin-notes-html', section: 'Styling' },
              { name: '@molecule/api-ai-summarization-llm', symbols: ['satisfiesSummaryCaps'] },
              { name: '@molecule/api-static-site', symbols: ['defineSiteHooks'] },
              { name: '@molecule/app-routing-react-router', symbols: ['useNavigate'] },
            ],
            max_chars: 7_800,
          },
        ],
        mustContain: [
          'create(',
          'registerResourceIdResolver',
          '--mn-measure',
          'satisfiesSummaryCaps',
          'defineSiteHooks',
          'useNavigate',
        ],
      },
      // Multi-package 8-pack batch
      {
        id: 'batch-8-all-observed-packages',
        calls: [
          {
            packages: [
              { name: '@molecule/api-resource-article', symbols: ['tags'] },
              { name: '@molecule/api-resource-comment', symbols: ['registerResourceTypeAlias'] },
              { name: '@molecule/app-query-react', symbols: ['invalidateQueries'] },
              { name: '@molecule/app-routing-react-router', symbols: ['useNavigate'] },
              { name: '@molecule/app-ui', symbols: ['molSelector'] },
              { name: '@molecule/app-margin-notes-html', symbols: ['escapeHtml'] },
              { name: '@molecule/api-ai-summarization-llm', symbols: ['createFileSummaryCache'] },
              { name: '@molecule/api-static-site', symbols: ['verifyStagedOutput'] },
            ],
            max_chars: 7_800,
          },
        ],
        mustContain: [
          'tags(',
          'registerResourceTypeAlias',
          'invalidateQueries',
          'useNavigate',
          'molSelector',
          'escapeHtml',
          'createFileSummaryCache',
          'verifyStagedOutput',
        ],
      },
      // Unrelated packages (9-12)
      {
        id: 'unrelated-database-query-and-tx',
        calls: [{ name: '@molecule/api-database', symbols: ['query', 'withTransaction'] }],
        mustContain: ['QueryResult', 'withTransaction'],
      },
      {
        id: 'unrelated-i18n-date-options',
        calls: [{ name: '@molecule/app-i18n', symbols: ['formatDate'] }],
        mustContain: ['DateFormatOptions', 'dateStyle'],
      },
      {
        id: 'unrelated-cache-set-options',
        calls: [{ name: '@molecule/api-cache', symbols: ['set', 'del'] }],
        mustContain: ['CacheOptions', 'ttlSeconds', 'del(key: string): Promise<boolean>'],
      },
      {
        id: 'unrelated-ui-react-modal-component-props',
        calls: [{ name: '@molecule/app-ui-react', symbols: ['Modal'] }],
        mustContain: ['Modal', 'open: boolean', 'title: string', 'onClose:'],
      },
    ]

    let passedCount = 0
    const failures: string[] = []

    for (const q of questions) {
      expect(q.calls.length, `${q.id} exceeds 2-call budget`).toBeLessThanOrEqual(2)
      const combinedParts: string[] = []
      let questionOk = true
      for (const callArgs of q.calls) {
        const res = await callTool('read_package_doc', { ...callArgs, directory: root })
        const serializedLen = JSON.stringify(res).length
        expect(
          serializedLen,
          `${q.id} exceeded serialized ${DOC_MAX_CHARS_HARD_CAP}-char cap (${serializedLen})`,
        ).toBeLessThanOrEqual(DOC_MAX_CHARS_HARD_CAP)
        if (res.isError) {
          questionOk = false
          failures.push(`${q.id}: tool error: ${textOf(res)}`)
          break
        }
        const outText = textOf(res)
        expect(outText, `${q.id} emitted em-dash`).not.toContain('\u2014')
        expect(
          (outText.match(/^\s*```/gm)?.length ?? 0) % 2,
          `${q.id} sliced code fence mid-structure`,
        ).toBe(0)
        combinedParts.push(outText)
      }
      if (questionOk) {
        const combined = combinedParts.join('\n')
        const missing = q.mustContain.filter((needle) => !combined.includes(needle))
        if (missing.length === 0) {
          passedCount++
        } else {
          failures.push(`${q.id}: missing ${JSON.stringify(missing)}`)
        }
      }
    }

    const passRate = passedCount / questions.length
    expect(failures, `Frozen eval failures:\n${failures.join('\n')}`).toEqual([])
    expect(passRate).toBeGreaterThanOrEqual(0.95)
  })
})
