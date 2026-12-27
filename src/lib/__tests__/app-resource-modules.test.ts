import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import type { Readable } from 'svelte/store'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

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
  planAppResourceModule,
  planAppResourceModules,
  resourceCollection,
  resourceRecordName,
  writeAppResourceModule,
} from '../app-resource-modules.js'
import { CAPABILITY_MAP_PATH, readDeclaredPackages } from '../capability-map.js'
import { GENERATED_ROUTER_MARKER } from '../injector.js'
import { getRawRegistry } from '../registry.js'
import { scanResponseRecord } from '../response-record.js'
import { ensureAgentsMd } from '../scaffold.js'
import type { RegistryEntry } from '../schema.js'

const registry = getRawRegistry()
const QUERY = '@molecule/app-query-react'
const HTTP = '@molecule/app-http'
const ARTICLE = '@molecule/api-resource-article'
const PROJECT = '@molecule/api-resource-project'
const COMMENT = '@molecule/api-resource-comment'
const MOLECULE = join(import.meta.dirname, '..', '..', '..', '..', 'molecule', 'packages', 'app')
const SINCE = registry.packages[QUERY].decisionGuide!.resourceModules!.since
let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'app-resource-modules-'))
})
afterEach(async () => {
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
    expect(articles).toContain('export function useArticleTags<T = unknown>(')
    expect(articles).toContain("'/articles/tags'")
    expect(articles).toContain('`setArticleFavorite`')
    expect(articles).toContain('call this setter from a queued commit')

    // A non-benchmark resource: projects are addressed by id and updated with PATCH.
    await generate(PROJECT)
    const projects = await read('app/src/resources/projects.ts')
    expect(projects).toContain('const projects = scopeResource((_viewer) =>')
    expect(projects).toContain('createQueryResource<Project>({')
    expect(projects).toContain("updateMethod: 'patch',")
    expect(projects).not.toContain("  id: '")

    // Comments are a nested collection with flat item routes (/comments/:commentId).
    const commentRes = await generate(COMMENT)
    expect(commentRes.reason).toBeUndefined()
    expect(existsSync(join(root, 'app/src/resources/comments.ts'))).toBe(true)
    const comments = await read('app/src/resources/comments.ts')
    expect(comments).toContain('export function useComments(')
    expect(comments).toContain('export function useComment(')
    expect(comments).toContain('export function useCommentCount<T = unknown>(')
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
  })

  it('never rewrites a module the app already has, and is stable on a second run', async () => {
    await project([ARTICLE, PROJECT], [QUERY, HTTP])
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    const mine = "export const articles = 'this app serves articles its own way'\n"
    await writeFile(join(root, 'app/src/resources/articles.ts'), mine)
    expect((await generate(ARTICLE)).kept).toEqual(['app/src/resources/articles.ts'])
    await generate(PROJECT)
    expect(await read('app/src/resources/articles.ts')).toBe(mine)
    expect(existsSync(join(root, 'app/src/resources/projects.ts'))).toBe(true)
    expect(await read('api/src/App/router.ts')).not.toContain('resources/articles.ts')

    await writeFile(join(root, 'app/src/resources/projects.ts'), '// customised\n')
    const router = await read('api/src/App/router.ts')
    await generate(PROJECT)
    expect(await read('app/src/resources/projects.ts')).toBe('// customised\n')
    expect(await read('app/src/resources/articles.ts')).toBe(mine)
    expect(await read('api/src/App/router.ts')).toBe(router)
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
    expect(files.length).toBe(modules.length + withAuth.length)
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

  it('allows preserveSlug on updateArticle for @molecule/api-resource-article', () => {
    const articlesMod = modules.find((m) => m.resource === '@molecule/api-resource-article')
    expect(articlesMod?.source).toContain('Partial<Article> & { preserveSlug?: boolean }')
  })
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
    expect(withoutFollows.source).toContain('export function useArticleTags<T = unknown>(')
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
    expect(withFollows.source).toContain('export function useArticleFeed<T = unknown>(')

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
})
