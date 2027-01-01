// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import * as react from 'react'
import * as jsx from 'react/jsx-runtime'
import * as router from 'react-router'
import ts from 'typescript'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { getQueryClient, resetQueryClient, setProvider } from '@molecule/app-query'
import { provider } from '@molecule/app-query-memory'
import { QueryContent, useQuery } from '@molecule/app-query-react'
import { createEchoClassMap } from '@molecule/app-ui'

const t = (_key: string, _values: unknown, options: { defaultValue: string }): string =>
  options.defaultValue
const cm = createEchoClassMap()
let http: { get: ReturnType<typeof vi.fn>; put: ReturnType<typeof vi.fn> }

beforeEach(() => {
  setProvider(provider)
  resetQueryClient()
  http = { get: vi.fn(), put: vi.fn() }
})
afterEach(cleanup)

interface PostSummary {
  id: string
  title: string
  excerpt: string
}

interface PostDetailRecord {
  id: string
  title: string
  body: string
}

function PostList(): react.ReactElement {
  const query = useQuery<PostSummary[]>({
    key: [undefined, 'posts'],
    fetch: async () => (await http.get('/api/posts')).data as PostSummary[],
  })
  return react.createElement(
    react.Fragment,
    null,
    query.isFetching && query.data
      ? react.createElement('p', { role: 'status' }, 'Refreshing...')
      : null,
    react.createElement(QueryContent<PostSummary[]>, {
      query,
      pending: react.createElement('p', { role: 'status' }, 'Loading...'),
      children: (posts) =>
        react.createElement(
          'section',
          null,
          react.createElement(
            'ul',
            null,
            posts.map((post) =>
              react.createElement(
                'li',
                { key: post.id },
                react.createElement(router.Link, { to: `/posts/${post.id}` }, post.title),
                react.createElement('p', null, post.excerpt),
              ),
            ),
          ),
        ),
    }),
  )
}

function PostDetail(): react.ReactElement {
  const { id } = router.useParams<{ id: string }>()
  const query = useQuery<PostDetailRecord>({
    key: [undefined, 'post', id],
    fetch: async () => (await http.get(`/api/posts/${id}`)).data as PostDetailRecord,
  })
  return react.createElement(
    react.Fragment,
    null,
    query.isFetching && query.data
      ? react.createElement('p', { role: 'status' }, 'Refreshing...')
      : null,
    react.createElement(QueryContent<PostDetailRecord>, {
      query,
      pending: react.createElement('p', { role: 'status' }, 'Loading...'),
      children: (post) =>
        react.createElement(
          'article',
          null,
          react.createElement('h1', null, post.title),
          react.createElement('p', null, post.body),
          react.createElement(router.Link, { to: `/posts/${post.id}/edit` }, 'Edit post'),
        ),
    }),
  )
}

function compileTemplate(source: string, name: string): react.ComponentType {
  const result = ts.transpileModule(source, {
    fileName: 'consumer.tsx',
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  })
  const exports: Record<string, react.ComponentType> = {}
  const imports: Record<string, unknown> = {
    react,
    'react/jsx-runtime': jsx,
    'react-router': router,
    '@molecule/app-query-react': { QueryContent, useQuery },
    '@molecule/app-react': { useHttpClient: () => http, useTranslation: () => ({ t }) },
    '@molecule/app-http': {
      unwrapList: (response: { data: unknown }) => response.data,
      unwrapSingle: (response: { data: unknown }) => response.data,
    },
    '@molecule/app-ui': { getClassMap: () => cm },
    '@molecule/app-analytics': { track: vi.fn() },
    '../lib/unwrap.js': { unwrapSingle: (response: { data: unknown }) => response.data },
  }
  new Function('require', 'exports', result.outputText)((id: string) => {
    if (!(id in imports)) throw Error('Unexpected import ' + id)
    return imports[id]
  }, exports)
  return exports[name]!
}

function route(page: react.ComponentType): void {
  render(
    react.createElement(
      router.MemoryRouter,
      { initialEntries: ['/posts/one'] },
      react.createElement(
        router.Routes,
        {},
        react.createElement(router.Route, {
          path: '/posts/:id',
          element: react.createElement(page),
        }),
      ),
    ),
  )
}

it('QueryContent list view renders status outside item structure and releases real items', async () => {
  let resolve!: (value: unknown) => void
  http.get.mockReturnValue(
    new Promise((r) => {
      resolve = r
    }),
  )
  route(PostList)
  expect(screen.queryByRole('list')).toBeNull()
  expect(screen.getByRole('status').textContent).toContain('Loading')
  await act(async () => resolve({ data: [{ id: 'one', title: 'A book', excerpt: 'Ready' }] }))
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
  expect(screen.getByRole('link').getAttribute('href')).toBe('/posts/one')
})

it('QueryContent detail view hides its edit action until the record loads', async () => {
  let resolve!: (value: unknown) => void
  http.get.mockReturnValue(
    new Promise((r) => {
      resolve = r
    }),
  )
  route(PostDetail)
  expect(screen.queryByRole('link', { name: 'Edit post' })).toBeNull()
  await act(async () => resolve({ data: { id: 'one', title: 'A book', body: 'Ready' } }))
  expect(screen.getByRole('link', { name: 'Edit post' }).getAttribute('href')).toBe(
    '/posts/one/edit',
  )
})

// A status line inside the record's own container is read as the record: a check that finds the
// container and reads its paragraph gets "Refreshing..." (or "Loading...") instead of the record's text.
it('QueryContent detail view keeps its refresh status beside the record, not inside it', async () => {
  http.get.mockResolvedValueOnce({ data: { id: 'one', title: 'A book', body: 'Ready' } })
  route(PostDetail)
  await screen.findByRole('link', { name: 'Edit post' })
  const key = [undefined, 'post', 'one']
  let resolve!: (value: unknown) => void
  const refreshed = new Promise((r) => {
    resolve = r
  })
  // A background refresh of the same key, as a refetch after a mutation would start.
  await act(async () => {
    getQueryClient().invalidate(key)
    void getQueryClient().fetch({ key, fetch: () => refreshed })
  })
  const status = await screen.findByRole('status')
  expect(status.textContent).toContain('Refreshing')
  expect(status.closest('article')).toBeNull()
  expect(screen.getByRole('article').querySelector('p')?.textContent).toBe('Ready')
  await act(async () => resolve({ id: 'one', title: 'A book', body: 'Ready' }))
  expect(screen.queryByRole('status')).toBeNull()
})

it('QueryContent list view keeps its refresh status beside the list section, not inside it', async () => {
  http.get.mockResolvedValueOnce({ data: [{ id: 'one', title: 'A book', excerpt: 'Ready' }] })
  route(PostList)
  await screen.findByRole('listitem')
  const key = [undefined, 'posts']
  let resolve!: (value: unknown) => void
  const refreshed = new Promise((r) => {
    resolve = r
  })
  await act(async () => {
    getQueryClient().invalidate(key)
    void getQueryClient().fetch({ key, fetch: () => refreshed })
  })
  const status = await screen.findByRole('status')
  expect(status.textContent).toContain('Refreshing')
  expect(status.closest('section')).toBeNull()
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
  await act(async () => resolve([{ id: 'one', title: 'A book', excerpt: 'Ready' }]))
  expect(screen.queryByRole('status')).toBeNull()
})

it('counterexample: the accounting flagship already keeps Mark paid unavailable while its invoice loads', async () => {
  let resolve!: (value: unknown) => void
  http.get.mockReturnValue(
    new Promise((r) => {
      resolve = r
    }),
  )
  const Page = compileTemplate(
    readFileSync(
      join(
        import.meta.dirname,
        '../../../templates/apps/accounting-invoicing/app/src/pages/InvoiceDetail.tsx',
      ),
      'utf8',
    ),
    'InvoiceDetail',
  )
  const invoices = JSON.parse(
    readFileSync(
      join(
        import.meta.dirname,
        '../../../templates/apps/accounting-invoicing/api/fixtures/invoices.json',
      ),
      'utf8',
    ),
  )
  route(Page)
  expect(screen.queryByRole('button', { name: 'Mark paid' })).toBeNull()
  await act(async () => resolve({ data: invoices[0] }))
  http.put.mockResolvedValue({ data: { ...invoices[0], status: 'paid' } })
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Mark paid' })))
  expect(http.put).toHaveBeenCalledExactlyOnceWith(
    '/api/invoices/' + invoices[0].id,
    expect.objectContaining({ status: 'paid' }),
  )
  expect(screen.queryByRole('button', { name: 'Mark paid' })).toBeNull()
})
