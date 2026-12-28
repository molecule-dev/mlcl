/**
 * App resource modules generated from the contract the app serves (`contract-resource-modules.ts`).
 *
 * X1 P317: all 8 projects shipped modules typed from the resource PACKAGES' own responses, and no
 * run imported one — the request pinned a different API (a supplied OpenAPI file), so each run
 * wrote its own data file for it. The first fixture is that supplied contract, unedited.
 */
import { existsSync, readFileSync } from 'node:fs'
import type * as FsPromises from 'node:fs/promises'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'

import { createElement, type ReactNode } from 'react'
import * as jsxRuntime from 'react/jsx-runtime'
import { renderToStaticMarkup } from 'react-dom/server'
import { compile as compileSvelte } from 'svelte/compiler'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const contractFsHook = vi.hoisted(() => ({
  afterReadFile: null as null | ((path: string) => Promise<void> | void),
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
      if (contractFsHook.afterReadFile && typeof file === 'string') {
        await contractFsHook.afterReadFile(file)
      }
      return content
    }) as typeof actual.readFile,
  }
})

import {
  createQueryResource,
  getQueryClient,
  type QueryOptions,
  resetQueryClient,
  setProvider,
} from '@molecule/app-query'
import { createProvider } from '@molecule/app-query-memory'
import { QueryContent } from '@molecule/app-query-react'
import { type ListRouteOptions, resolveListRoute } from '@molecule/app-routing'

import { planAppResourceModules, writeAppResourceModule } from '../app-resource-modules.js'
import {
  parseContract,
  planContractResourceModules,
  writeContractResourceModules,
} from '../contract-resource-modules.js'
import { formatGeneratedSource } from '../format.js'
import { getRawRegistry } from '../registry.js'
import { importOrderProblems } from './import-order-lint.js'

const registry = getRawRegistry()
const QUERY = '@molecule/app-query-react'
const HTTP = '@molecule/app-http'
const factory = registry.packages[QUERY].decisionGuide!.resourceModules!
const MOLECULE = join(import.meta.dirname, '..', '..', '..', '..', 'molecule', 'packages', 'app')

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
const fixture = (name: string): Promise<string> =>
  readFile(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')
const plan = async (name: string): Promise<ReturnType<typeof planContractResourceModules>> =>
  planContractResourceModules(
    parseContract(await fixture(name)),
    factory,
    QUERY,
    'app',
    'specs/openapi.yml',
  )

function listExample(source: string): string | undefined {
  return [...source.split('*/', 1)[0].matchAll(/\* ```tsx\n([\s\S]*?)\n \* ```/g)]
    .map((match) => match[1].replace(/^ +\* ?/gm, ''))
    .find((block) => block.includes('query={list}'))
}

/** The packages a P317 project declared: its API's resource packages and the app's query cache. */
const P317_DECLARED = [
  ...['article', 'comment', 'device', 'follow', 'reaction', 'tag', 'user'].map((name) => ({
    name: `@molecule/api-resource-${name}`,
    workspace: 'api',
  })),
  { name: QUERY, workspace: 'app' },
  { name: HTTP, workspace: 'app' },
]

let root: string
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'contract-modules-'))
  await mkdir(join(root, 'app/src'), { recursive: true })
  await mkdir(join(root, 'api'), { recursive: true })
  await mkdir(join(root, 'specs'), { recursive: true })
  const manifest = (names: string[]): string =>
    JSON.stringify({
      dependencies: Object.fromEntries(
        names.map((name) => [name, name === QUERY ? factory.since : '1.0.0']),
      ),
    })
  await writeFile(join(root, 'app/package.json'), manifest([QUERY, HTTP, '@molecule/app-query']))
  await writeFile(
    join(root, 'api/package.json'),
    manifest(P317_DECLARED.filter((item) => item.workspace === 'api').map((item) => item.name)),
  )
})
afterEach(() => rm(root, { recursive: true, force: true }))
const read = (path: string): Promise<string> => readFile(join(root, path), 'utf8')

describe('the contract a P317 project was handed', () => {
  it('yields one module per collection the contract has, with the operations it declares', async () => {
    const { modules, skipped } = await plan('p317-supplied-openapi.yml.txt')
    expect(modules.map((module) => [module.path, module.exportName, module.typeName])).toEqual([
      ['app/src/resources/articles.ts', 'articles', 'Article'],
      ['app/src/resources/comments.ts', 'comments', 'Comment'],
      ['app/src/resources/profiles.ts', 'profiles', 'Profile'],
      ['app/src/resources/tags.ts', 'tags', 'Tag'],
    ])
    expect(modules[0].operations).toEqual([
      'list (GET /articles)',
      'detail (GET /articles/{slug})',
      'create (POST /articles)',
      'update (PUT /articles/{slug})',
      'remove (DELETE /articles/{slug})',
      'toggle favorite (POST/DELETE /articles/{slug}/favorite)',
      'list (GET /articles/feed)',
    ])
    expect(modules[2].operations).toEqual([
      'detail (GET /profiles/{username})',
      'toggle follow (POST/DELETE /profiles/{username}/follow)',
    ])
    // Sign-in and the current account are single records, not collections: said, not guessed at.
    expect(skipped.map((skip) => skip.path).sort()).toEqual(['/user', '/users', '/users/login'])
  })

  it('opens the contract’s envelopes and types the record from its responses', async () => {
    const { modules } = await plan('p317-supplied-openapi.yml.txt')
    const articles = modules[0].source
    expect(articles).toContain("path: '/articles'")
    expect(articles).toMatch(/id: ['"]slug['"]/)
    expect(articles).toContain(
      'readList: (response) => (response.data as { articles: Article[] }).articles',
    )
    expect(articles).toContain(
      'readOne: (response) => (response.data as { article: Article | null }).article',
    )
    // The list's rows carry no `body`, the detail does: optional on the one shared record.
    expect(articles).toMatch(/export interface Article \{[^}]*body\?: string/)
    expect(articles).toMatch(/export interface Article \{[^}]*tagList: string\[\]/)
    expect(articles).toContain('author: Profile')
    // The request bodies as the contract wraps them.
    expect(articles).toContain('export type ArticleCreate = { article: NewArticle }')
    expect(articles).toContain('createQueryResource<Article, ArticleCreate, ArticleUpdate>')
    // The list answer carries a count beside the rows: its own typed query, for a pager.
    expect(articles).toContain('export function articlesPage(')
    expect(articles).toMatch(/export interface ArticlesPage \{[^]*articlesCount: number/)
    expect(articles).toContain("'/articles/feed'")
  })

  it('makes a nested collection a function of its parent, one resource per parent', async () => {
    const comments = (await plan('p317-supplied-openapi.yml.txt')).modules[1].source
    expect(comments).toContain('const comments = scopeResource((_viewer, slug: string)')
    expect(comments).toContain('path: `/articles/${encodeURIComponent(slug)}/comments`')
    expect(comments).toContain('(response.data as { comments: Comment[] }).comments')
    expect(comments).toMatch(/export interface Comment \{[^}]*id: number/)
  })

  it('is what the package-derived generator could not write', () => {
    // The package-derived generator, on the same project: modules for the PACKAGES' own routes,
    // typed and enveloped as the packages answer. No profiles (the contract's has no list), a
    // device module the contract never mentions, comments on `/:resourceType/:resourceId/comments`
    // rather than `/articles/{slug}/comments`, and no `{ articles, articlesCount }`.
    const old = planAppResourceModules(registry, P317_DECLARED)
    expect(old.map((module) => module.path)).toEqual([
      'app/src/resources/articles.ts',
      'app/src/resources/comments.ts',
      'app/src/resources/devices.ts',
      'app/src/resources/tags.ts',
    ])
    expect(old[0].source).not.toContain('articlesCount')
    expect(old[0].source).not.toContain('{ articles: Article[] }')
    expect(old[0].source).not.toContain('author: Profile')
    expect(old[1].source).not.toContain('/articles/${encodeURIComponent(slug)}/comments')
  })
})

describe('an inventory API with its own contract', () => {
  it('keeps named reads distinct from URL controllers when a collection has a /list path', async () => {
    const contract = parseContract(await fixture('p317-supplied-openapi.yml.txt')) as {
      paths: Record<string, unknown>
    }
    contract.paths['/articles/list'] = structuredClone(contract.paths['/articles/feed'])
    const { modules } = planContractResourceModules(
      contract,
      factory,
      QUERY,
      'app',
      'api.json',
      factory.listRoute,
    )
    const source = modules.find((module) => module.exportName === 'articles')!.source
    const ast = ts.createSourceFile('articles.ts', source, ts.ScriptTarget.ES2022, true)
    const names = ast.statements.flatMap((node) =>
      ts.isFunctionDeclaration(node) && node.name ? [node.name.text] : [],
    )
    expect(names).toContain('useArticlesListQuery')
    expect(names).toContain('useArticlesList')
    expect(new Set(names).size).toBe(names.length)
  })

  it('the generated URL-list example loads all inventory with no category and refines the same query', async () => {
    const contract = JSON.parse(await fixture('inventory-openapi.json.txt'))
    contract.paths['/items'].get.parameters = [
      { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 } },
      { name: 'offset', in: 'query', schema: { type: 'integer' } },
      { name: 'category', in: 'query', schema: { type: 'string' } },
    ]
    const { modules } = planContractResourceModules(
      contract,
      factory,
      QUERY,
      'app',
      'specs/openapi.json',
      factory.listRoute,
    )
    const source = modules[0].source
    const example = source.split('*/', 1)[0].match(/\* (const list = useItemsList\(\))/)?.[1]
    expect(example, 'the generated module shows the URL list in a page').toBeDefined()
    const protectedExample = source.match(/`(useItemsList\(\{\}, \{ selections, auth \}\))`/)?.[1]
    expect(
      protectedExample,
      'the generated module shows how to protect a URL selection',
    ).toBeDefined()
    const { outputText } = ts.transpileModule(
      `${source}
      export function examplePage() { ${example}; return list }
      export function protectedPage(selections, auth) { return ${protectedExample} }`,
      { compilerOptions: { module: ts.ModuleKind.CommonJS } },
    )
    let search = ''
    const requests: object[] = []
    const rows = [
      { sku: 'bolt', category: 'metal' },
      { sku: 'basket', category: 'paper' },
    ]
    const files = {
      [factory.listRoute!.package]: {
        useListRoute: (options: ListRouteOptions) =>
          resolveListRoute(
            { location: { pathname: '/warehouse', search, hash: '' } },
            options,
            () => undefined,
          ),
      },
      [QUERY]: {
        createQueryResource,
        useQuery: (options: QueryOptions<typeof rows> | null) => ({ options }),
      },
      [HTTP]: {
        getClient: () => ({
          get: async (_path: string, config: { params: { category?: string } }) => {
            requests.push(config.params)
            return {
              data: rows.filter(
                (item) => !config.params.category || item.category === config.params.category,
              ),
            }
          },
        }),
      },
    }
    const exports = {} as {
      examplePage: () => { options: QueryOptions<typeof rows> }
      useItems: (params: null) => { options: null }
      protectedPage: (
        selections: ListRouteOptions['selections'],
        auth: ListRouteOptions['auth'],
      ) => { route: { redirectTo?: string }; options: QueryOptions<typeof rows> | null }
    }
    new Function('require', 'exports', outputText)(
      (name: keyof typeof files) => files[name],
      exports,
    )
    setProvider(createProvider())
    try {
      expect(await getQueryClient().fetch(exports.examplePage().options)).toEqual(rows)
      search = '?category=metal&page=2'
      expect(await getQueryClient().fetch(exports.examplePage().options)).toEqual(rows.slice(0, 1))
      expect(requests).toEqual([
        { limit: 12, offset: 0 },
        { category: 'metal', limit: 12, offset: 12 },
      ])
      expect(exports.useItems(null).options).toBeNull()

      const selections = {
        all: { path: '/warehouse' },
        assigned: { path: '/warehouse', query: { view: 'assigned' }, requiresAuth: true },
      }
      const signedOut = { status: 'unauthenticated', redirectTo: '/sign-in' } as const
      search = '?view=assigned'
      expect(exports.protectedPage(selections, signedOut)).toMatchObject({
        route: { redirectTo: '/sign-in' },
        options: null,
      })
      expect(
        exports.protectedPage(selections, { ...signedOut, status: 'authenticated' }).options,
      ).not.toBeNull()
      search = ''
      expect(exports.protectedPage(selections, signedOut).options).not.toBeNull()
    } finally {
      resetQueryClient()
    }
  })

  it.each(['array', 'page'] as const)(
    'the generated list page renders one selected empty element for a loaded %s',
    async (shape) => {
      const contract = JSON.parse(await fixture('inventory-openapi.json.txt'))
      const items = contract.paths['/items'].get
      items.parameters = [
        { name: 'limit', in: 'query', schema: { type: 'integer' } },
        { name: 'offset', in: 'query', schema: { type: 'integer' } },
      ]
      if (shape === 'page') {
        const response = items.responses['200'].content['application/json']
        response.schema = {
          type: 'object',
          properties: {
            'stock items': response.schema,
            total: { type: 'integer' },
          },
          required: ['total'],
        }
      }
      const inventory = (view: boolean): string =>
        planContractResourceModules(
          contract,
          factory,
          QUERY,
          'app',
          'openapi.json',
          factory.listRoute,
          {
            view,
            toggle: false,
          },
        ).modules[0].source
      const example = listExample(inventory(true))
      expect(example, 'the resource supplies a copyable list rendering example').toBeDefined()
      expect(listExample(inventory(false))).toBeUndefined()

      type Row = { sku: string }
      type Result = Row[] | { 'stock items'?: Row[]; total: number }
      const result = (rows: Row[]): Result =>
        shape === 'array' ? rows : { 'stock items': rows, total: rows.length }
      let query: { data?: Result; status: 'idle' | 'success'; isPreviousData?: boolean } = {
        status: 'idle',
      }
      const { outputText } = ts.transpileModule(example!, {
        fileName: 'inventory.tsx',
        compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
      })
      const modules = {
        'react/jsx-runtime': jsxRuntime,
        [QUERY]: { QueryContent },
        './items.js': { useItemsList: () => query },
      }
      const exports = {} as {
        ItemsResults: (props: {
          emptyState: ReactNode
          renderResults: (data: Result) => ReactNode
        }) => ReactNode
      }
      const renderResults = (data: Result): ReactNode => {
        const rows = Array.isArray(data) ? data : (data['stock items'] ?? [])
        return createElement(
          'ul',
          null,
          rows.map(({ sku }) => createElement('li', { key: sku }, sku)),
        )
      }
      new Function('require', 'exports', outputText)(
        (name: keyof typeof modules) => modules[name],
        exports,
      )
      const render = (): string =>
        renderToStaticMarkup(
          createElement(
            'main',
            null,
            createElement('nav', null, createElement('a', { href: '/inventory/new' }, 'New item')),
            createElement(exports.ItemsResults, {
              emptyState: createElement(
                'section',
                { className: 'warehouse-empty' },
                createElement('a', { href: '/inventory/new' }, 'Add the first item'),
              ),
              renderResults,
            }),
          ),
        )
      expect(render()).not.toContain('Add the first item')
      query = { status: 'idle', data: result([]), isPreviousData: true }
      expect(render()).not.toContain('Add the first item')
      query = { status: 'success', data: result([{ sku: 'bolt' }]) }
      expect(render()).toContain('<li>bolt</li>')
      expect(render()).not.toContain('warehouse-empty')
      query = { status: 'success', data: shape === 'array' ? [] : { total: 0 } }
      expect(render()).toContain(
        '<section class="warehouse-empty"><a href="/inventory/new">Add the first item</a></section>',
      )
      expect(render().match(/warehouse-empty/g)).toHaveLength(1)
      expect(render()).not.toContain('<ul>')
    },
  )

  it('named reads and writes preserve response shapes, bodies and shared cache refresh', async () => {
    const source = (await plan('inventory-openapi.json.txt')).modules[0].source
    const emitted = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText
    const rows = [{ sku: 'bolt/a', name: 'Bolt', quantity: 1, status: 'in-stock' }]
    const requests: unknown[][] = []
    const http = {
      get: async (path: string) => {
        requests.push(['get', path])
        return { data: path === '/items' ? [...rows] : rows[0] }
      },
      post: async (path: string, input: (typeof rows)[number]) => {
        requests.push(['post', path, input])
        rows.push(input)
        return { data: input }
      },
      patch: async (path: string, input: { name: string }) => {
        requests.push(['patch', path, input])
        rows[0] = { ...rows[0], ...input }
        return { data: rows[0] }
      },
      delete: async (path: string) => {
        requests.push(['delete', path])
        rows.shift()
        return { data: null }
      },
    }
    const exports: Record<string, (...args: unknown[]) => unknown> = {}
    new Function('require', 'exports', emitted)(
      (name: string) =>
        name === QUERY
          ? { createQueryResource, useQuery: (options: unknown) => options }
          : { getClient: () => http },
      exports,
    )
    expect(exports.useItems, 'a page imports the list hook without writing a query key').toBeTypeOf(
      'function',
    )
    setProvider(createProvider())
    try {
      const query = exports.useItems() as QueryOptions<typeof rows>
      expect(await getQueryClient().fetch(query)).toEqual(rows)
      const newItem = { sku: 'nut', name: 'Nut', quantity: 2, status: 'reserved' }
      await exports.createItem(newItem)
      expect(getQueryClient().getState(query.key).data).toEqual(rows)
      await exports.updateItem('bolt/a', { name: 'Saved bolt' })
      const detail = exports.useItem('bolt/a') as QueryOptions<(typeof rows)[number]>
      expect(getQueryClient().getState(detail.key).data).toEqual(rows[0])
      await exports.deleteItem('bolt/a')
      expect(getQueryClient().getState(detail.key).data).toBeNull()
      expect(getQueryClient().getState(query.key).data).toEqual([newItem])
      expect(requests).toContainEqual(['post', '/items', newItem])
      expect(requests).toContainEqual(['patch', '/items/bolt%2Fa', { name: 'Saved bolt' }])
      expect(exports.useItems(null)).toBeNull()
      expect(exports.useItem(null)).toBeNull()
    } finally {
      resetQueryClient()
    }
  })

  it('uses a contract’s PUT/DELETE toggle without changing its ordinary POST create', async () => {
    const contract = JSON.parse(
      await readFile(join(import.meta.dirname, 'fixtures/inventory-openapi.json.txt'), 'utf8'),
    )
    const action = contract.paths['/items/{sku}/reserved']
    action.put = action.post
    delete action.post
    const { modules } = planContractResourceModules(contract, factory, QUERY, '', 'openapi.json')
    const module = modules.find(({ exportName }) => exportName === 'items')!
    expect(module.routes).toContainEqual({
      path: '/items/{sku}/reserved',
      methods: 'PUT/DELETE',
      exportName: 'useItemReserved',
    })

    const { outputText } = ts.transpileModule(module.source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    })
    const row = { sku: 'bolt/a', name: 'Bolt', status: 'reserved' }
    const requests: unknown[][] = []
    const request = (method: string) => async (path: string, body?: unknown) => {
      requests.push([method, path, body])
      return { data: row }
    }
    const client = {
      get: request('get'),
      post: request('post'),
      put: request('put'),
      patch: request('patch'),
      delete: request('delete'),
    }
    const exports: Record<string, (...args: unknown[]) => unknown> = {}
    new Function('require', 'exports', outputText)(
      (name: string) => (name === QUERY ? { createQueryResource } : { getClient: () => client }),
      exports,
    )
    setProvider(createProvider())
    try {
      await exports.createItem(row)
      await exports.setItemReserved(row.sku, true)
      await exports.setItemReserved(row.sku, false)
      expect(requests).toEqual([
        ['post', '/items', row],
        ['put', '/items/bolt%2Fa/reserved', undefined],
        ['delete', '/items/bolt%2Fa/reserved', undefined],
      ])
    } finally {
      resetQueryClient()
    }
  })

  it('the generated inventory view renders replaced labels on the same saved record', async () => {
    const source = (await plan('inventory-openapi.json.txt')).modules[0].source
    const example = source.split('*/', 1)[0].match(/\* ```tsx\n([\s\S]*?)\n \* ```/)?.[1]
    expect(
      example,
      'the generated detail view shows how to display the saved strings',
    ).toBeDefined()
    const jsx = example!.replace(/^ +\* ?/gm, '')
    const { outputText } = ts.transpileModule(
      `${source}\nimport * as React from 'react'\nexport function Example({ id }: { id: string }) { return (${jsx}) }`,
      {
        fileName: 'items.tsx',
        compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React },
      },
    )
    let item = { sku: 'bolt/a', name: 'Bolt', quantity: 1, labels: ['Hardware', 'Bulk'] }
    const http = {
      get: async () => ({ data: item }),
      patch: async () => {
        item = { ...item, labels: [] }
        return { data: item }
      },
    }
    type Item = typeof item
    const generated = {} as {
      updateItem: (id: string, input: Pick<Item, 'sku' | 'name'>) => Promise<Item>
      Example: (props: { id: string }) => ReactNode
    }
    let detail: QueryOptions<Item> | undefined
    const runtime = {
      react: { createElement },
      [QUERY]: {
        createQueryResource,
        QueryContent,
        useQuery: (options: QueryOptions<Item>) => {
          detail = options
          return getQueryClient().getState(options.key)
        },
      },
      [HTTP]: { getClient: () => http },
    }
    new Function('require', 'exports', outputText)(
      (name: keyof typeof runtime) => runtime[name],
      generated,
    )
    setProvider(createProvider())
    try {
      const render = (): string =>
        renderToStaticMarkup(createElement(generated.Example, { id: item.sku }))
      expect(render()).toBe('')
      expect(detail).toBeDefined()
      await getQueryClient().fetch(detail!)
      expect(render()).toBe('<ul><li>Hardware</li><li>Bulk</li></ul>')
      await generated.updateItem(item.sku, { sku: item.sku, name: item.name })
      expect(render()).toBe('<ul></ul>')
    } finally {
      resetQueryClient()
    }
  })

  it('named nested writes send the complete envelope and share the parent resource', async () => {
    const source = (await plan('p317-supplied-openapi.yml.txt')).modules[1].source
    const emitted = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText
    const requests: unknown[][] = []
    const result = { id: 12, body: 'hello' }
    const exports: Record<string, (...args: unknown[]) => unknown> = {}
    new Function('require', 'exports', emitted)(
      (name: string) =>
        name === QUERY
          ? { createQueryResource, useQuery: (options: unknown) => options }
          : {
              getClient: () => ({
                post: async (path: string, body: unknown) => {
                  requests.push([path, body])
                  return { data: { comment: result } }
                },
              }),
            },
      exports,
    )
    expect(exports.createComment, 'nested collection writes have named exports').toBeTypeOf(
      'function',
    )
    setProvider(createProvider())
    try {
      expect(await exports.createComment('parent/a', { comment: { body: 'hello' } })).toEqual(
        result,
      )
      expect(requests).toEqual([['/articles/parent%2Fa/comments', { comment: { body: 'hello' } }]])
      expect(exports.useComments(null)).toBeNull()
      expect(exports.useComment).toBeUndefined()
    } finally {
      resetQueryClient()
    }
  })

  it('reads a bare array, a PATCH update, a toggle and a list with a total', async () => {
    const { modules, skipped } = await plan('inventory-openapi.json.txt')
    expect(modules.map((module) => module.path)).toEqual([
      'app/src/resources/items.ts',
      'app/src/resources/stock-counts.ts',
    ])
    const items = modules[0].source
    expect(items).toContain('readList: (response) => response.data as Item[]')
    expect(items).toContain('readOne: (response) => response.data as Item | null')
    expect(items).toMatch(/id: ['"]sku['"]/)
    expect(items).toContain("updateMethod: 'patch'")
    expect(items).toContain(`status: "in-stock" | "reserved" | "discontinued"`)
    expect(items).toContain('location?: string | null')
    expect(modules[0].operations).toContain('toggle reserved (POST/DELETE /items/{sku}/reserved)')
    const counts = modules[1]
    expect(counts.exportName).toBe('stockCounts')
    expect(counts.source).toContain('export function stockCountsPage(')
    expect(counts.source).toContain('total: number')
    expect(skipped).toEqual([expect.objectContaining({ path: '/health' })])
  })
})

/**
 * Every framework's query package, with the declarations its generated modules compile against
 * and how a page reads the generated `useArticlesList` (React spreads the query into the result;
 * a binding whose hooks run once returns the query as its own reactive value).
 */
const FRAMEWORK_QUERIES = [
  {
    framework: 'react',
    query: QUERY,
    // Compile the current contract, without rewriting a linked installation's dist during a cohort.
    entry: join(MOLECULE, 'features/query-react/src/index.ts'),
    built: join(MOLECULE, 'features/query-react/dist/resource.d.ts'),
    router: join(MOLECULE, 'bonds/routing/react-router/dist/index.d.ts'),
    useList: `const list = useArticlesList()
  list.route.setPage(2)
  const total: number | undefined = list.data?.articlesCount`,
    useNamed: `useArticles().data?.articlesCount
  useArticle('slug').data?.title`,
  },
  ...[
    {
      framework: 'vue',
      useNamed: `useArticles().value.data?.articlesCount
  useArticle(() => 'slug').value.data?.title`,
      useList: `const { route, query } = useArticlesList()
  route.value.setPage(2)
  const total: number | undefined = query.value.data?.articlesCount`,
    },
    {
      framework: 'solid',
      useNamed: `useArticles().data?.articlesCount
  useArticle(() => 'slug').data?.title`,
      useList: `const { route, query } = useArticlesList()
  route.setPage(2)
  const total: number | undefined = query.data?.articlesCount`,
    },
    {
      framework: 'svelte',
      useNamed: `useArticles().subscribe((state) => state.data?.articlesCount)
  useArticle('slug').subscribe((state) => state.data?.title)`,
      useList: `const { route, query } = useArticlesList()
  route.setPage(2)
  let total: number | undefined
  query.subscribe((state) => {
    total = state.data?.articlesCount
  })`,
    },
    {
      framework: 'angular',
      useNamed: `useArticles().data?.articlesCount
  useArticle(() => 'slug').data?.title`,
      useList: `const { route, query } = useArticlesList()
  route.setPage(2)
  const total: number | undefined = query.data?.articlesCount`,
    },
  ].map(({ framework, useList, useNamed }) => ({
    framework,
    query: `@molecule/app-query-${framework}`,
    entry: join(MOLECULE, `features/query-${framework}/dist/index.d.ts`),
    built: join(MOLECULE, `features/query-${framework}/dist/list-query.d.ts`),
    router: join(MOLECULE, `frameworks/${framework}/dist/index.d.ts`),
    useList,
    useNamed,
  })),
]

/**
 * Where TypeScript finds a package's types from the query package that depends on it, as it does in
 * the app: the generated modules are compiled in a temp directory, which has no node_modules of its own.
 *
 * @param name - A bare specifier a generated module imports, e.g. `react` or `@angular/core`.
 * @param from - A file inside the query package.
 * @returns The declaration file it resolves to, or undefined when it does not resolve.
 */
function typesEntry(name: string, from: string): string | undefined {
  return ts.resolveModuleName(
    name,
    from,
    { module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext },
    ts.sys,
  ).resolvedModule?.resolvedFileName
}

describe.each(FRAMEWORK_QUERIES)('every $query module type-checks', (framework) => {
  const factory = registry.packages[framework.query].decisionGuide!.resourceModules!
  const listRoute = factory.listRoute!
  const declarations: Record<string, string> = {
    [HTTP]: join(MOLECULE, 'core/http/dist/index.d.ts'),
    '@molecule/app-auth': join(MOLECULE, 'core/auth/dist/index.d.ts'),
    [framework.query]: framework.entry,
    '@molecule/app-query': join(MOLECULE, 'core/query/dist/index.d.ts'),
    '@molecule/app-routing': join(MOLECULE, 'core/routing/dist/index.d.ts'),
    [listRoute.package]: framework.router,
    [factory.recordPage!.optimisticValue.package]: join(
      MOLECULE,
      `frameworks/${framework.framework}/dist/index.d.ts`,
    ),
  }
  const built =
    Object.values(declarations).every((file) => existsSync(file)) && existsSync(framework.built)

  it.runIf(built)('against the real package declarations, with a page that uses them', async () => {
    const dir = join(root, 'compile')
    await mkdir(dir, { recursive: true })
    const files: string[] = []
    for (const name of ['p317-supplied-openapi.yml.txt', 'inventory-openapi.json.txt'])
      for (const module of planContractResourceModules(
        parseContract(await fixture(name)),
        factory,
        framework.query,
        'app',
        'specs/openapi.yml',
        listRoute,
        { view: true, toggle: true, auth: name === 'p317-supplied-openapi.yml.txt' },
      ).modules) {
        const file = join(dir, basename(module.path))
        await writeFile(file, module.source)
        files.push(file)
        const example = listExample(module.source)
        if (example) {
          const file = join(dir, `${module.exportName}-results.tsx`)
          await writeFile(file, example)
          files.push(file)
        }
        if (module.view) {
          const result = compileSvelte(module.view.source, { filename: module.view.path })
          expect(result.warnings).toEqual([])
        }
      }
    // A consumer: the calls a page makes, typed end to end.
    const page = join(dir, 'page.ts')
    await writeFile(
      page,
      `import { articlesFeedPage, articlesPage, useArticlesList, useArticles, useArticle, createArticle, setArticleFavorite } from './articles.js'
import { useComments, createComment, deleteComment } from './comments.js'
import { type Item, createItem, updateItem, deleteItem, setItemReserved, useItemReserved } from './items.js'
import { setProfileFollow } from './profiles.js'
import { tagsList } from './tags.js'
export function useList(): number | undefined {
  ${framework.useList}
  ${framework.useNamed}
  return total
}
export function useReserve(record: Item): void {
  useItemReserved(record).set(true)
}
export async function use(slug: string): Promise<string[]> {
  const page = await articlesPage({ limit: 10 })?.fetch(new AbortController().signal)
  // @ts-expect-error This contract declares limit/offset, not page.
  articlesPage({ page: 2 })
  // @ts-expect-error The generated reader derives the session.
  useArticles('reader')
  // @ts-expect-error The generated write also derives the session.
  createComment(slug, 'reader', { comment: { body: 'hi' } })
  // @ts-expect-error This tags endpoint declares no query parameters.
  tagsList({ limit: 1 })
  const total: number | undefined = page?.articlesCount
  await articlesFeedPage({ limit: 10 })?.fetch(new AbortController().signal)
  // @ts-expect-error The complete request envelope is required.
  createArticle({ title: 't' })
  // @ts-expect-error Required fields from the non-benchmark contract are checked.
  createItem({ quantity: 1 })
  await updateItem('sku-1', { sku: 'sku-1', name: 'Bolt' })
  await deleteItem('sku-1')
  await setItemReserved('sku-1', true)
  await createComment(slug, { comment: { body: 'hi' } })
  await deleteComment(slug, 12)
  useComments(slug, null)
  const created = await createArticle({ article: { title: 't', description: 'd', body: 'b' } })
  const favorited = await setArticleFavorite(created.slug, true)
  const comment = await createComment(slug, { comment: { body: 'hi' } })
  const profile = await setProfileFollow(favorited.author.username, true)
  const item = await updateItem('sku-1', { sku: 'sku-1', name: 'Bolt' })
  const names: string[] = (await tagsList()?.fetch(new AbortController().signal)) ?? []
  return [String(total), String(comment.id), profile.username, item.status, ...names]
}
`,
    )
    files.push(page)
    // Every other package a module imports (the framework itself: react, vue, @angular/core)
    // resolves from the query package, as it does in the app.
    const paths = Object.fromEntries(
      Object.entries(declarations).map(([name, file]): [string, string[]] => [name, [file]]),
    )
    if (framework.framework === 'react') {
      const runtime = typesEntry('react/jsx-runtime', framework.entry)
      expect(runtime).toBeDefined()
      paths['react/jsx-runtime'] = [runtime!]
    }
    for (const file of files)
      for (const { fileName: name } of ts.preProcessFile(readFileSync(file, 'utf8'))
        .importedFiles) {
        const resolved =
          name.startsWith('.') || paths[name] ? undefined : typesEntry(name, framework.entry)
        if (resolved) paths[name] = [resolved]
      }
    const program = ts.createProgram(files, {
      jsx: ts.JsxEmit.ReactJSX,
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
  })

  it('writes its imports in the order the scaffold’s import-sort lint keeps', async () => {
    for (const name of ['p317-supplied-openapi.yml.txt', 'inventory-openapi.json.txt'])
      for (const module of planContractResourceModules(
        parseContract(await fixture(name)),
        factory,
        framework.query,
        'app',
        'specs/openapi.yml',
        listRoute,
      ).modules) {
        const formatted = await formatGeneratedSource(module.source, join(root, module.path))
        expect(importOrderProblems(formatted, module.path), module.path).toEqual([])
      }
  })

  it('declares the return type of every function it exports, as the scaffold’s lint asks', async () => {
    const untyped: string[] = []
    for (const name of ['p317-supplied-openapi.yml.txt', 'inventory-openapi.json.txt'])
      for (const module of planContractResourceModules(
        parseContract(await fixture(name)),
        factory,
        framework.query,
        'app',
        'specs/openapi.yml',
        listRoute,
      ).modules) {
        const file = ts.createSourceFile(module.path, module.source, ts.ScriptTarget.ES2022, true)
        file.forEachChild((node) => {
          if (ts.isFunctionDeclaration(node) && node.name && !node.type)
            untyped.push(`${module.path}: ${node.name.text}`)
        })
      }
    expect(untyped).toEqual([])
  })
})

describe('writing the modules into a project', () => {
  const generate = (
    contract = 'specs/openapi.yml',
  ): ReturnType<typeof writeContractResourceModules> =>
    writeContractResourceModules(root, contract, registry, P317_DECLARED)

  it('does not generate methods missing from the declared factory version', async () => {
    await writeFile(join(root, 'specs/openapi.yml'), await fixture('p317-supplied-openapi.yml.txt'))
    await writeFile(
      join(root, 'app/package.json'),
      JSON.stringify({ dependencies: { [QUERY]: '1.2.0', [HTTP]: '1.0.0' } }),
    )
    const result = await generate()
    expect(result.written).toEqual([])
    expect(result.reason).toContain('version')
  })

  it('uses only the record-page APIs supported by the app manifest', async () => {
    const binding = factory.recordPage!
    const react = binding.optimisticValue.package
    const declared = [...P317_DECLARED, { name: react, workspace: 'app' }]
    const pin = (queryVersion: string, reactVersion?: string): Promise<void> =>
      writeFile(
        join(root, 'app/package.json'),
        JSON.stringify({
          dependencies: {
            [QUERY]: queryVersion,
            [HTTP]: '1.0.0',
            ...(reactVersion ? { [react]: reactVersion } : {}),
          },
        }),
      )
    const source = async (): Promise<string> =>
      (await writeContractResourceModules(root, 'specs/openapi.json', registry, declared))
        .written[0].source
    await writeFile(join(root, 'specs/openapi.json'), await fixture('inventory-openapi.json.txt'))
    await pin(factory.since)
    const old = await source()
    expect(old).toContain('export async function setItemReserved')
    expect(old).not.toMatch(/useItemReserved|ItemView/)
    await pin(binding.viewSince, '3.2.0')
    const views = await source()
    expect(views).toContain('export function ItemView')
    expect(views).not.toContain('useItemReserved')
    await pin(binding.viewSince, binding.optimisticValue.since)
    const current = await source()
    const header = current.split('*/', 1)[0]
    expect(header).toContain('ItemView')
    expect(header).toContain('useItemReserved(record)')
    expect(header).not.toContain('setItemReserved')
  })

  it('preserves an edited Svelte record view and removes an untouched one with its collection', async () => {
    const name = '@molecule/app-query-svelte'
    const factory = registry.packages[name].decisionGuide!.resourceModules!
    const contract = 'specs/openapi.json'
    const inventory = JSON.parse(await fixture('inventory-openapi.json.txt')) as {
      paths: Record<string, unknown>
    }
    inventory.paths['/supplies/{sku}'] = inventory.paths['/items/{sku}']
    await writeFile(join(root, contract), JSON.stringify(inventory))
    await writeFile(
      join(root, 'app/package.json'),
      JSON.stringify({
        dependencies: { [name]: factory.recordPage!.viewSince, [HTTP]: '1.0.0' },
      }),
    )
    const declared = [name, HTTP].map((name) => ({ name, workspace: 'app' }))
    const generate = (): ReturnType<typeof writeContractResourceModules> =>
      writeContractResourceModules(root, contract, registry, declared)
    const first = await generate()
    expect(first.written[0].view?.path).toBe('app/src/resources/items-view.svelte')
    const viewPath = first.written[0].view!.path
    const view = await read(viewPath)
    expect(view).toContain('<QueryContent')
    expect((await generate()).written).toEqual([])
    await writeFile(join(root, viewPath), `${view}\n<!-- customized -->\n`)
    expect((await generate()).kept).toContain(viewPath)
    expect(await read(viewPath)).toContain('customized')
    delete inventory.paths['/supplies/{sku}']
    await writeFile(join(root, contract), JSON.stringify(inventory))
    expect((await generate()).removed).toEqual([
      'app/src/resources/supplies.ts',
      'app/src/resources/supplies-view.svelte',
    ])
    expect(existsSync(join(root, 'app/src/resources/supplies-view.svelte'))).toBe(false)
    expect(existsSync(join(root, viewPath))).toBe(true)
  })

  it('wires the URL list hook only when the matching router is declared', async () => {
    await writeFile(join(root, 'specs/openapi.yml'), await fixture('p317-supplied-openapi.yml.txt'))
    const without = await generate()
    expect(without.written[0].source).not.toContain('export function useArticlesList')
    const withRouter = await writeContractResourceModules(root, 'specs/openapi.yml', registry, [
      ...P317_DECLARED,
      { name: factory.listRoute!.package, workspace: 'app' },
    ])
    expect(withRouter.written[0].source).toContain('export function useArticlesList')
    expect(withRouter.written[0].source).toContain('limit: route.pageSize, offset: route.offset')
  })

  it('gives a Vue app the list hook once its query package has the list query', async () => {
    const VUE_QUERY = '@molecule/app-query-vue'
    const vueListRoute = registry.packages[VUE_QUERY].decisionGuide!.resourceModules!.listRoute!
    const declared = [
      ...P317_DECLARED.filter((item) => item.name !== QUERY),
      { name: VUE_QUERY, workspace: 'app' },
      { name: vueListRoute.package, workspace: 'app' },
    ]
    await writeFile(join(root, 'specs/openapi.yml'), await fixture('p317-supplied-openapi.yml.txt'))
    const pin = (version: string): Promise<void> =>
      writeFile(
        join(root, 'app/package.json'),
        JSON.stringify({
          dependencies: { [VUE_QUERY]: version, [HTTP]: '1.0.0', [vueListRoute.package]: '3.6.0' },
        }),
      )
    // A version before the list query: the modules, without a hook that would not compile.
    await pin('1.1.0')
    const before = await writeContractResourceModules(root, 'specs/openapi.yml', registry, declared)
    expect(before.written[0].source).toContain("from '@molecule/app-query-vue'")
    expect(before.written[0].source).not.toContain('export function useArticlesList')
    await pin(vueListRoute.since!)
    const after = await writeContractResourceModules(root, 'specs/openapi.yml', registry, declared)
    const articles = after.written[0].source
    expect(articles).toContain('export function useArticlesList')
    // Each argument is a reactive source, read by the package's list query.
    expect(articles).not.toContain('viewer: ListQuerySource<string | null>')
    expect(articles).toMatch(/useListQuery\(\s*route,\s*\{ viewer, params \}/)
    expect(articles).toContain('limit: list.pageSize, offset: list.offset')
    expect(articles).toContain(
      "import { useListRoute, useOptimisticValue } from '@molecule/app-vue'",
    )
    expect(articles).toContain("import type { ListRouteOptions } from '@molecule/app-routing'")
  })

  it('writes each module formatted, and nothing a second time', async () => {
    await writeFile(join(root, 'specs/openapi.yml'), await fixture('p317-supplied-openapi.yml.txt'))
    const first = await generate()
    expect(first.written.map((module) => module.path)).toEqual([
      'app/src/resources/articles.ts',
      'app/src/resources/comments.ts',
      'app/src/resources/profiles.ts',
      'app/src/resources/tags.ts',
    ])
    const articles = await read('app/src/resources/articles.ts')
    expect(articles).toBe(
      await formatGeneratedSource(articles, join(root, 'app/src/resources/articles.ts')),
    )
    expect(articles).toContain('as specs/openapi.yml declares them')
    expect((await generate()).written).toEqual([])
  })

  it('replaces the scaffold’s package-derived module while it is untouched', async () => {
    const [scaffolded] = planAppResourceModules(registry, P317_DECLARED)
    const target = join(root, scaffolded.path)
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    await writeFile(target, await formatGeneratedSource(scaffolded.source, target))
    await writeFile(join(root, 'specs/openapi.yml'), await fixture('p317-supplied-openapi.yml.txt'))
    const result = await generate()
    expect(result.kept).toEqual([])
    expect(await read('app/src/resources/articles.ts')).toContain('{ articles: Article[] }')
  })

  it('replaces an untouched shared-_runtime.ts package-derived React client on --contract while preserving edited ones', async () => {
    await writeFile(
      join(root, 'app/package.json'),
      JSON.stringify({
        dependencies: {
          [QUERY]: factory.since,
          [HTTP]: '1.0.0',
          '@molecule/app-auth': '1.0.0',
        },
      }),
    )
    const writtenApp = await writeAppResourceModule(
      root,
      registry,
      P317_DECLARED,
      '@molecule/api-resource-article',
    )
    expect(writtenApp.written.map((m) => m.path)).toEqual(['app/src/resources/articles.ts'])
    expect(await read('app/src/resources/articles.ts')).toContain("from './_runtime.js'")

    // Untouched shared-_runtime.ts client MUST be replaced cleanly with the contract module.
    await writeFile(join(root, 'specs/openapi.yml'), await fixture('p317-supplied-openapi.yml.txt'))
    const result = await generate()
    expect(result.kept).toEqual([])
    expect(result.written.map((m) => m.path)).toContain('app/src/resources/articles.ts')
    expect(await read('app/src/resources/articles.ts')).toContain('articlesCount')

    // Re-generate a fresh shared-_runtime.ts client, add a user edit, and verify --contract keeps it!
    await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
    await writeAppResourceModule(root, registry, P317_DECLARED, '@molecule/api-resource-article')
    const edited = `${await read('app/src/resources/articles.ts')}\nexport const myUserEdit = 1\n`
    await writeFile(join(root, 'app/src/resources/articles.ts'), edited)
    const keptResult = await generate()
    expect(keptResult.kept).toContain('app/src/resources/articles.ts')
    expect(await read('app/src/resources/articles.ts')).toContain('export const myUserEdit = 1')
  })

  it('replaces an untouched legacy committed-HEAD inline React article client on --contract while keeping edited ones', async () => {
    const legacyHeadClient = `/**
 * Article records on the app's shared query cache.
 *
 * Generated by mlcl for @molecule/api-resource-article. This module is the supported client for its routes.
 * If the app serves a separate API contract, generate from it with \`npx mlcl resources --contract <path>\`.
 *
 * Pages import \`useArticles(params)\`, \`useArticlesPage(params)\`, \`useArticle(slug)\`, \`useArticleFeed(params)\`, and \`useArticleTags(params)\` from this file.
 * Read data, status and error from the query and retry with refetch().
 * Named writes: \`createArticle\`, \`updateArticle\`, \`deleteArticle\`, \`setArticleFavorite\`.
 * Writes publish the saved detail and refresh recently read lists for this resource and session.
 *
 * Reads and writes share the public cache.
 *
 * Routes: POST /articles, GET /articles, GET /articles/feed, GET /articles/tags, GET /articles/:slug, PUT /articles/:slug, DELETE /articles/:slug, POST /articles/:slug/favorite, DELETE /articles/:slug/favorite
 */
import { getClient, unwrapList, unwrapSingle } from '@molecule/app-http'
import { createQueryResource, useQuery } from '@molecule/app-query-react'

/** A Article as @molecule/api-resource-article returns it. Change it if your API answers differently. */
export interface Article {
  id: string
  slug: string
  title: string
  description: string
  body: string
  tagList: string[]
  authorId: string
  author?: {
    id: string
    username: string | null
    name: string | null
    bio: string | null
    avatar: string | null
  } | null
  status: 'draft' | 'published'
  publishedAt: string | null
  metadata?: Record<string, unknown>
  createdAt: string
  updatedAt: string
  favoritesCount: number
  favorited: boolean
}

function getResourceViewer(): string | null {
  return 'public'
}

function useResourceViewer(): string | null {
  return getResourceViewer()
}

function getWriteViewer(): string {
  const viewer = getResourceViewer()
  if (viewer === null) throw new Error('The session is not ready.')
  return viewer
}

function scopeResource<T, Args extends string[]>(
  create: (viewer: string, ...args: Args) => T,
): (viewer: string, ...args: Args) => T {
  let current: string | null = null
  const resources = new Map<string, T>()
  return (viewer, ...args) => {
    if (viewer !== current) {
      current = viewer
      resources.clear()
    }
    const key = JSON.stringify(args)
    const cached = resources.get(key)
    if (cached !== undefined) return cached
    const resource = create(viewer, ...args)
    resources.set(key, resource)
    return resource
  }
}

const articles = scopeResource((_viewer) =>
  createQueryResource<Article>({
    name: 'articles',
    path: '/articles',
    id: 'slug',
    http: getClient,
    readList: (response) => unwrapList<Article>(response),
    readOne: (response) => unwrapSingle<Article>(response),
  }),
)

/** Observe this read; null inputs pause it. Writes below publish the saved record and refresh lists. */
export function useArticles(
  params: Record<string, unknown> | null = {},
): ReturnType<typeof useQuery<Article[]>> {
  const viewer = useResourceViewer()
  return useQuery(
    (() => {
      const viewerValue = viewer
      const paramsValue = params
      return viewerValue === null || paramsValue === null
        ? null
        : articles(viewerValue).list(viewerValue, paramsValue)
    })(),
  )
}

/** Observe this read; null inputs pause it. Writes below publish the saved record and refresh lists. */
export function useArticlesPage(
  params: Record<string, unknown> | null = {},
): ReturnType<typeof useQuery<{ data: Article[]; total: number; limit: number; offset: number }>> {
  const viewer = useResourceViewer()
  return useQuery(
    (() => {
      const viewerValue = viewer
      const paramsValue = params
      return viewerValue === null || paramsValue === null
        ? null
        : articles(viewerValue).listPage(
            viewerValue,
            paramsValue,
            (response) => {
              const body = response.data as
                | Partial<{ data: Article[]; total: number; limit: number; offset: number }>
                | Article[]
              const rows = Array.isArray(body)
                ? body
                : Array.isArray(body?.data)
                  ? body.data
                  : unwrapList<Article>(response)
              return {
                data: rows,
                total:
                  !Array.isArray(body) && typeof body?.total === 'number'
                    ? body.total
                    : rows.length,
                limit:
                  !Array.isArray(body) && typeof body?.limit === 'number'
                    ? body.limit
                    : rows.length,
                offset: !Array.isArray(body) && typeof body?.offset === 'number' ? body.offset : 0,
              }
            },
            undefined,
            (page, id) => {
              const rows = page.data.filter((row) => String(row.slug) !== id)
              return {
                ...page,
                data: rows,
                total: Math.max(0, page.total - (page.data.length - rows.length)),
              }
            },
          )
    })(),
  )
}

/** Observe this read; null inputs pause it. Writes below publish the saved record and refresh lists. */
export function useArticle(
  id: string | number | null | undefined,
): ReturnType<typeof useQuery<Article | null>> {
  const viewer = useResourceViewer()
  return useQuery(
    (() => {
      const viewerValue = viewer
      const idValue = id
      return viewerValue === null
        ? null
        : articles(viewerValue).detail(viewerValue, idValue == null ? null : String(idValue))
    })(),
  )
}

/** Observe this read; null inputs pause it. Writes below publish the saved record and refresh lists. */
export function useArticleFeed<T = unknown>(
  params: Record<string, unknown> | null = {},
): ReturnType<typeof useQuery<T>> {
  const viewer = useResourceViewer()
  return useQuery(
    (() => {
      const viewerValue = viewer
      const paramsValue = params
      return viewerValue === null || paramsValue === null
        ? null
        : articles(viewerValue).listPage<T>(
            viewerValue,
            paramsValue,
            (response) => response.data as T,
            '/articles/feed',
          )
    })(),
  )
}

/** Observe this read; null inputs pause it. Writes below publish the saved record and refresh lists. */
export function useArticleTags<T = unknown>(
  params: Record<string, unknown> | null = {},
): ReturnType<typeof useQuery<T>> {
  const viewer = useResourceViewer()
  return useQuery(
    (() => {
      const viewerValue = viewer
      const paramsValue = params
      return viewerValue === null || paramsValue === null
        ? null
        : articles(viewerValue).listPage<T>(
            viewerValue,
            paramsValue,
            (response) => response.data as T,
            '/articles/tags',
          )
    })(),
  )
}

/** Call articles.create; the request body is sent unchanged and tracked reads refresh. */
export async function createArticle(
  input: Parameters<ReturnType<typeof articles>['create']>[1],
): Promise<Article> {
  const viewer = getWriteViewer()
  return articles(viewer).create(viewer, input)
}

/** Call articles.update; the request body is sent unchanged and tracked reads refresh. */
export async function updateArticle(
  id: string | number,
  input: Partial<Article> & { preserveSlug?: boolean },
): Promise<Article> {
  const viewer = getWriteViewer()
  return articles(viewer).update(viewer, String(id), input)
}

/** Call articles.remove; the request body is sent unchanged and tracked reads refresh. */
export async function deleteArticle(id: string | number): Promise<void> {
  const viewer = getWriteViewer()
  return articles(viewer).remove(viewer, String(id))
}

/** Save the desired toggle value and publish the saved record to the query cache. Use the generated toggle hook when available, or call this setter from a queued commit. Await it before navigating or reloading to read the saved change. */
export async function setArticleFavorite(id: string | number, on: boolean): Promise<Article> {
  const viewer = getWriteViewer()
  return articles(viewer).toggle(viewer, String(id), 'favorite', on)
}
`
    const target = join(root, 'app/src/resources/articles.ts')
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    const formattedLegacy = await formatGeneratedSource(legacyHeadClient, target)
    await writeFile(target, formattedLegacy)
    await writeFile(join(root, 'specs/openapi.yml'), await fixture('p317-supplied-openapi.yml.txt'))

    // Untouched legacy committed-HEAD inline client (no ESLint registration) MUST be replaced!
    const replaced = await generate()
    expect(replaced.kept).toEqual([])
    expect(replaced.written.map((m) => m.path)).toContain('app/src/resources/articles.ts')
    expect(await read('app/src/resources/articles.ts')).toContain('articlesCount')

    // Counterexample: a user-edited legacy committed-HEAD inline client MUST stay in `kept`!
    await rm(join(root, 'app/src/resources'), { recursive: true, force: true })
    await mkdir(join(root, 'app/src/resources'), { recursive: true })
    await writeFile(target, `${formattedLegacy}\nexport const customLegacyFlag = true\n`)
    const kept = await generate()
    expect(kept.kept).toContain('app/src/resources/articles.ts')
    expect(await read('app/src/resources/articles.ts')).toContain('customLegacyFlag')
  })

  it('follows the contract: rewrites what it wrote, removes what left, keeps what was edited', async () => {
    const contract = parseContract(await fixture('p317-supplied-openapi.yml.txt')) as {
      paths: Record<string, unknown>
    }
    await writeFile(join(root, 'specs/openapi.yml'), JSON.stringify(contract))
    await generate()
    // The app edits one module; the contract then drops tags and profiles, and renames a field.
    await writeFile(join(root, 'app/src/resources/profiles.ts'), '// edited by the app\n')
    delete contract.paths['/tags']
    delete contract.paths['/profiles/{username}']
    delete contract.paths['/profiles/{username}/follow']
    const next = JSON.stringify(contract).replaceAll('articlesCount', 'total')
    await writeFile(join(root, 'specs/openapi.yml'), next)
    const result = await generate()
    expect(result.written.map((module) => module.path)).toEqual(['app/src/resources/articles.ts'])
    expect(result.removed).toEqual(['app/src/resources/tags.ts'])
    expect(result.kept).toEqual(['app/src/resources/profiles.ts'])
    expect(existsSync(join(root, 'app/src/resources/tags.ts'))).toBe(false)
    expect(await read('app/src/resources/profiles.ts')).toBe('// edited by the app\n')
    expect(await read('app/src/resources/articles.ts')).toContain('total: number')
  })

  it('leaves an edited module alone even when the contract still has its collection', async () => {
    await writeFile(join(root, 'specs/openapi.yml'), await fixture('inventory-openapi.json.txt'))
    await generate()
    await writeFile(join(root, 'app/src/resources/items.ts'), '// mine now\n')
    const result = await generate()
    expect(result.kept).toEqual(['app/src/resources/items.ts'])
    expect(await read('app/src/resources/items.ts')).toBe('// mine now\n')
  })

  it('writes nothing for a project with no contract file, and says why', async () => {
    const result = await generate('specs/missing.yml')
    expect(result).toMatchObject({
      written: [],
      removed: [],
      reason: 'no contract file at specs/missing.yml',
    })
    expect(existsSync(join(root, 'app/src/resources'))).toBe(false)
  })

  it('writes nothing where no app workspace declares the query cache', async () => {
    await writeFile(join(root, 'specs/openapi.yml'), await fixture('inventory-openapi.json.txt'))
    const result = await writeContractResourceModules(root, 'specs/openapi.yml', registry, [
      { name: HTTP, workspace: 'app' },
    ])
    expect(result.reason).toContain('no app workspace declares a resource factory')
    expect(existsSync(join(root, 'app/src/resources'))).toBe(false)
  })

  it('records the exact in-memory generated digest during --contract ESLint registration even if a concurrent edit lands on disk', async () => {
    const eslintTemplate = readFileSync(
      join(import.meta.dirname, '../../../templates/shared/eslint.config.js.tpl'),
      'utf8',
    )
    await writeFile(join(root, 'app/eslint.config.js'), eslintTemplate)
    await writeFile(join(root, 'specs/openapi.yml'), await fixture('inventory-openapi.json.txt'))

    const eslintConfigFile = join(root, 'app/eslint.config.js')
    const itemsFile = join(root, 'app/src/resources/items.ts')
    let injected = false
    contractFsHook.afterReadFile = async (filePath) => {
      if (injected || filePath !== eslintConfigFile || !existsSync(itemsFile)) return
      const cur = readFileSync(itemsFile, 'utf8')
      if (!cur.includes('concurrentContractEdit')) {
        injected = true
        await writeFile(itemsFile, `${cur}\nexport const concurrentContractEdit = 7\n`, 'utf8')
      }
    }
    try {
      await generate()
    } finally {
      contractFsHook.afterReadFile = null
    }
    expect(injected).toBe(true)
    const editedOnDisk = await read('app/src/resources/items.ts')
    expect(editedOnDisk).toContain('concurrentContractEdit')

    // The recorded digest in `eslint.config.js` MUST match the exact generated content BEFORE
    // `concurrentContractEdit` (never the concurrently edited bytes), so pass 2 keeps the file!
    const { sha256Hex } = await import('../resource-client-lint.js')
    const eslintAfter = await read('app/eslint.config.js')
    expect(eslintAfter).not.toContain(sha256Hex(editedOnDisk))
    const pass2 = await generate()
    expect(pass2.kept).toContain('app/src/resources/items.ts')
    expect(await read('app/src/resources/items.ts')).toContain('concurrentContractEdit')
  })

  it('preserves a concurrent manual edit appended during async isUntouchedAppResourceClient ownership checks on --contract', async () => {
    await writeFile(
      join(root, 'app/package.json'),
      JSON.stringify({
        dependencies: {
          [QUERY]: factory.since,
          [HTTP]: '1.0.0',
        },
      }),
    )
    await writeAppResourceModule(root, registry, P317_DECLARED, '@molecule/api-resource-article')
    await writeFile(join(root, 'specs/openapi.yml'), await fixture('p317-supplied-openapi.yml.txt'))

    const articlesFile = join(root, 'app/src/resources/articles.ts')
    let injected = false
    contractFsHook.afterReadFile = async (filePath) => {
      if (injected || filePath !== articlesFile) return
      injected = true
      const cur = readFileSync(articlesFile, 'utf8')
      await writeFile(articlesFile, `${cur}\nexport const manualEdit = 7\n`, 'utf8')
    }
    try {
      const res = await generate()
      expect(injected).toBe(true)
      expect(res.kept).toContain('app/src/resources/articles.ts')
      expect(await read('app/src/resources/articles.ts')).toContain('export const manualEdit = 7')
    } finally {
      contractFsHook.afterReadFile = null
    }
  })

  it('aliases internal hook Query<T> helper when an OpenAPI contract declares a component schema named Query (0 TS diagnostics)', async () => {
    const querySchemaContract = {
      openapi: '3.0.3',
      info: { title: 'Reports', version: '1.0.0' },
      paths: {
        '/reports': {
          get: {
            responses: {
              '200': {
                description: 'ok',
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      properties: {
                        reports: {
                          type: 'array',
                          items: { $ref: '#/components/schemas/Report' },
                        },
                      },
                      required: ['reports'],
                    },
                  },
                },
              },
            },
          },
        },
        '/reports/{id}': {
          get: {
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: {
              '200': {
                description: 'ok',
                content: {
                  'application/json': {
                    schema: { $ref: '#/components/schemas/Report' },
                  },
                },
              },
            },
          },
        },
      },
      components: {
        schemas: {
          Query: {
            type: 'object',
            properties: {
              sql: { type: 'string' },
            },
            required: ['sql'],
          },
          Report: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              query: { $ref: '#/components/schemas/Query' },
            },
            required: ['id', 'query'],
          },
        },
      },
    }
    await writeFile(join(root, 'specs/openapi.yml'), JSON.stringify(querySchemaContract, null, 2))
    const res = await generate()
    expect(res.written.map((m) => m.path)).toEqual(['app/src/resources/reports.ts'])
    const reportsSrc = await read('app/src/resources/reports.ts')
    expect(reportsSrc).toContain('export interface Query')
    expect(reportsSrc).not.toMatch(/\btype Query</)

    // Compile the generated reports module with real TypeScript (`ts.createProgram`) against the
    // real `@molecule/app-http`, `@molecule/app-query`, and `@molecule/app-query-react` declarations!
    const reportsPath = join(root, 'app/src/resources/reports.ts')
    const realPaths: Record<string, string[]> = {
      [HTTP]: [resolveAppDecl(HTTP, 'core/http/dist/index.d.ts')],
      '@molecule/app-query': [resolveAppDecl('@molecule/app-query', 'core/query/dist/index.d.ts')],
      [QUERY]: [resolveAppDecl(QUERY, 'features/query-react/dist/index.d.ts')],
    }
    const reactEntry = realPaths[QUERY]![0]!
    const reactTypes =
      typesEntry('react', reactEntry) ??
      resolveAppDecl('react', '../../node_modules/@types/react/index.d.ts')
    if (existsSync(reactTypes)) realPaths.react = [reactTypes]
    const program = ts.createProgram([reportsPath], {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      paths: realPaths,
    })
    const diags = ts
      .getPreEmitDiagnostics(program, program.getSourceFile(reportsPath))
      .map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`)
    expect(diags).toEqual([])
  })

  it('aliases imported useQuery when an OpenAPI contract has GET /queries and GET /queries/{id} returning Query (0 TS2440 diagnostics)', async () => {
    const queriesContract = {
      openapi: '3.0.3',
      info: { title: 'Queries', version: '1.0.0' },
      paths: {
        '/queries': {
          get: {
            responses: {
              '200': {
                description: 'ok',
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      properties: {
                        queries: {
                          type: 'array',
                          items: { $ref: '#/components/schemas/Query' },
                        },
                      },
                      required: ['queries'],
                    },
                  },
                },
              },
            },
          },
        },
        '/queries/{id}': {
          get: {
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: {
              '200': {
                description: 'ok',
                content: {
                  'application/json': {
                    schema: { $ref: '#/components/schemas/Query' },
                  },
                },
              },
            },
          },
        },
      },
      components: {
        schemas: {
          Query: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              sql: { type: 'string' },
            },
            required: ['id', 'sql'],
          },
        },
      },
    }
    await writeFile(join(root, 'specs/openapi.yml'), JSON.stringify(queriesContract, null, 2))
    const res = await generate()
    expect(res.written.map((m) => m.path)).toEqual(['app/src/resources/queries.ts'])
    const queriesSrc = await read('app/src/resources/queries.ts')
    expect(queriesSrc).toContain('export interface Query')
    expect(queriesSrc).toContain('export function useQuery(')
    expect(queriesSrc).toContain('useQuery as useMoleculeQuery')
    expect(queriesSrc).not.toMatch(/\btype Query</)

    const queriesPath = join(root, 'app/src/resources/queries.ts')
    const realPaths: Record<string, string[]> = {
      [HTTP]: [resolveAppDecl(HTTP, 'core/http/dist/index.d.ts')],
      '@molecule/app-query': [resolveAppDecl('@molecule/app-query', 'core/query/dist/index.d.ts')],
      [QUERY]: [resolveAppDecl(QUERY, 'features/query-react/dist/index.d.ts')],
    }
    const reactTypes =
      typesEntry('react', realPaths[QUERY]![0]!) ??
      resolveAppDecl('react', '../../node_modules/@types/react/index.d.ts')
    if (existsSync(reactTypes)) realPaths.react = [reactTypes]
    const program = ts.createProgram([queriesPath], {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      paths: realPaths,
    })
    const diags = ts
      .getPreEmitDiagnostics(program, program.getSourceFile(queriesPath))
      .map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`)
    expect(diags).toEqual([])
  })

  it('aliases imported useQuery consistently across paginated React list hooks when GET /queries has limit and offset and GET /queries/{id} returns Query (0 TS2440/TS2635 diagnostics)', async () => {
    const paginatedQueriesContract = {
      openapi: '3.0.3',
      info: { title: 'Paginated Queries', version: '1.0.0' },
      paths: {
        '/queries': {
          get: {
            parameters: [
              {
                name: 'limit',
                in: 'query',
                required: false,
                schema: { type: 'integer', default: 20 },
              },
              {
                name: 'offset',
                in: 'query',
                required: false,
                schema: { type: 'integer', default: 0 },
              },
              { name: 'tag', in: 'query', required: false, schema: { type: 'string' } },
            ],
            responses: {
              '200': {
                description: 'ok',
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      properties: {
                        queries: {
                          type: 'array',
                          items: { $ref: '#/components/schemas/Query' },
                        },
                        total: { type: 'integer' },
                      },
                      required: ['queries', 'total'],
                    },
                  },
                },
              },
            },
          },
        },
        '/queries/{id}': {
          get: {
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: {
              '200': {
                description: 'ok',
                content: {
                  'application/json': {
                    schema: { $ref: '#/components/schemas/Query' },
                  },
                },
              },
            },
          },
        },
      },
      components: {
        schemas: {
          Query: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              sql: { type: 'string' },
            },
            required: ['id', 'sql'],
          },
        },
      },
    }
    await writeFile(
      join(root, 'specs/openapi.yml'),
      JSON.stringify(paginatedQueriesContract, null, 2),
    )
    const listRoutePkg = factory.listRoute!.package
    await writeFile(
      join(root, 'app/package.json'),
      JSON.stringify({
        dependencies: {
          [QUERY]: factory.since,
          [HTTP]: '1.0.0',
          '@molecule/app-query': '1.0.0',
          [listRoutePkg]: '3.6.0',
        },
      }),
    )
    const res = await writeContractResourceModules(root, 'specs/openapi.yml', registry, [
      ...P317_DECLARED,
      { name: listRoutePkg, workspace: 'app' },
    ])
    expect(res.written.map((m) => m.path)).toEqual(['app/src/resources/queries.ts'])
    const queriesSrc = await read('app/src/resources/queries.ts')
    expect(queriesSrc).toContain('export interface Query')
    expect(queriesSrc).toContain('export function useQueriesList')
    expect(queriesSrc).toContain('export function useQuery(')
    expect(queriesSrc).toContain('useQuery as useMoleculeQuery')
    expect(queriesSrc).not.toMatch(/import \{[^}]*\buseQuery\s*,[^}]*useQuery as useMoleculeQuery/)
    expect(queriesSrc).not.toMatch(/import \{[^}]*useQuery as useMoleculeQuery[^}]*,\s*useQuery\b/)
    expect(queriesSrc).toContain('const query = useMoleculeQuery(')

    const queriesPath = join(root, 'app/src/resources/queries.ts')
    const realPaths: Record<string, string[]> = {
      [HTTP]: [resolveAppDecl(HTTP, 'core/http/dist/index.d.ts')],
      '@molecule/app-query': [resolveAppDecl('@molecule/app-query', 'core/query/dist/index.d.ts')],
      '@molecule/app-routing': [
        resolveAppDecl('@molecule/app-routing', 'core/routing/dist/index.d.ts'),
      ],
      [QUERY]: [resolveAppDecl(QUERY, 'features/query-react/dist/index.d.ts')],
      [listRoutePkg]: [resolveAppDecl(listRoutePkg, 'bonds/routing/react-router/dist/index.d.ts')],
    }
    const reactTypes =
      typesEntry('react', realPaths[QUERY]![0]!) ??
      resolveAppDecl('react', '../../node_modules/@types/react/index.d.ts')
    if (existsSync(reactTypes)) realPaths.react = [reactTypes]
    const program = ts.createProgram([queriesPath], {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      paths: realPaths,
    })
    const diags = ts
      .getPreEmitDiagnostics(program, program.getSourceFile(queriesPath))
      .map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`)
    expect(diags).toEqual([])
  })
})
