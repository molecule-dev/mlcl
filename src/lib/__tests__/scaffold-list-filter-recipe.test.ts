import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { type ComponentType, createElement, type ReactNode } from 'react'
import * as jsxRuntime from 'react/jsx-runtime'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import ts from 'typescript'
import { expect, it } from 'vitest'

import { ListRouteNav } from '@molecule/app-routing-react-router'

import { addPackages, createAppProject } from '../scaffold.js'

it('generates an inventory filter recipe that links server-provided categories to their results', async () => {
  const root = await mkdtemp(join(tmpdir(), 'list-filter-recipe-'))
  try {
    await createAppProject(root, 'inventory', 'react')
    await addPackages(root, ['@molecule/app-routing-react-router'])
    const app = await readFile(join(root, 'src/App.tsx'), 'utf8')
    const example = app.match(/```tsx\n([\s\S]*?)```/)?.[1]
    expect(example).toBeTypeOf('string')
    const source = example!
      .split('\n')
      .map((line) => line.replace(/^\s*\* ?/, ''))
      .join('\n')
    const file = join(import.meta.dirname, 'inventory-filter-recipe.tsx')
    const options: ts.CompilerOptions = {
      strict: true,
      skipLibCheck: true,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.NodeNext,
      jsx: ts.JsxEmit.ReactJSX,
      types: [],
    }
    const host = ts.createCompilerHost(options)
    const getSourceFile = host.getSourceFile.bind(host)
    host.getSourceFile = (path, version, onError, fresh) =>
      path === file
        ? ts.createSourceFile(path, source, version, true)
        : getSourceFile(path, version, onError, fresh)
    const diagnostics = ts.getPreEmitDiagnostics(ts.createProgram([file], options, host))
    expect(
      diagnostics.map((item) => ts.flattenDiagnosticMessageText(item.messageText, '\n')),
    ).toEqual([])

    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { ...options, module: ts.ModuleKind.CommonJS },
    })
    const exports: {
      InventoryFilters?: ComponentType<{
        categories: string[]
        navigationLabel: string
        renderResults: (category: string | undefined, page: number) => ReactNode
      }>
    } = {}
    const imports = {
      'react/jsx-runtime': jsxRuntime,
      '@molecule/app-routing-react-router': { ListRouteNav },
    }
    new Function('require', 'exports', outputText)(
      (name: keyof typeof imports) => imports[name],
      exports,
    )
    expect(exports.InventoryFilters).toBeTypeOf('function')
    const render = (url: string): string =>
      renderToStaticMarkup(
        createElement(
          MemoryRouter,
          { initialEntries: [url] },
          createElement(
            Routes,
            null,
            createElement(Route, {
              path: '/inventory/:category?',
              element: createElement(exports.InventoryFilters!, {
                categories: ['cold storage', 'hardware'],
                navigationLabel: 'Inventory categories',
                renderResults: (category, page) =>
                  createElement(
                    'p',
                    null,
                    category ? `No ${category} on page ${page}` : 'All stock',
                  ),
              }),
            }),
          ),
        ),
      )
    const unfiltered = render('/inventory?page=3')
    expect(unfiltered).toMatch(/<a[^>]+href="\/inventory\/cold%20storage"[^>]*>cold storage<\/a>/)
    expect(unfiltered).toContain('<p>All stock</p>')
    const filtered = render('/inventory/cold%20storage?page=2')
    expect(filtered).toMatch(/<a[^>]+aria-current="page"[^>]*>cold storage<\/a>/)
    expect(filtered).toContain('href="/inventory/hardware"')
    expect(filtered).toContain('<p>No cold storage on page 2</p>')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

function compileAndLoad<T extends Record<string, unknown>>(
  source: string,
  imports: Record<string, unknown>,
): T {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  })
  const exportsObj = {} as T
  new Function('require', 'exports', outputText)((spec: string) => {
    if (spec in imports) return imports[spec]
    throw new Error(`Unexpected import: ${spec}`)
  }, exportsObj)
  return exportsObj
}

it('executes useListRoute multi-pager + empty-page recovery, Form noValidate validation, and waitForCondition', async () => {
  const { useListRoute } = await import('@molecule/app-routing-react-router')
  const { setIconSet } = await import('@molecule/app-icons')
  const { iconSet } = await import('@molecule/app-icons-molecule')
  const { getClassMap, setClassMap } = await import('@molecule/app-ui')
  const { classMap } = await import('@molecule/app-ui-tailwind')
  const { Alert, Button, Form, FormField, Input, Pagination } =
    await import('@molecule/app-ui-react')
  setIconSet(iconSet)
  setClassMap(classMap)

  // 1. Multi-pager (`page` + `commentsPage`) and empty Page 2+ recovery via useListRoute + Pagination.
  function PagedSection({
    items,
    total,
    pageParam,
    pageSize = 20,
    emptyText,
  }: {
    items: readonly { id: string; name: string }[]
    total: number
    pageParam: string
    pageSize?: number
    emptyText: string
  }): ReactNode {
    const cm = getClassMap()
    const list = useListRoute({ pageSize, pageParam })
    const totalPages = Math.max(1, Math.ceil(total / list.pageSize))
    return createElement(
      'div',
      { className: cm.flex({ direction: 'col', gap: 'md' }) },
      items.length > 0
        ? createElement(
            'ul',
            null,
            items.map((item) => createElement('li', { key: item.id }, item.name)),
          )
        : createElement('p', null, emptyText),
      totalPages > 1 || list.page > 1
        ? createElement(Pagination, {
            page: list.page,
            totalPages,
            onChange: list.setPage,
          })
        : null,
    )
  }

  // Render empty Page 2+ (items=[] on page=2, total=10, pageSize=20 -> totalPages=1) AND a second independent pager (`commentsPage=3`).
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ['/bookings?page=2&commentsPage=3'] },
      createElement(
        'div',
        null,
        createElement(PagedSection, {
          items: [],
          total: 10,
          pageSize: 20,
          pageParam: 'page',
          emptyText: 'No bookings on this page',
        }),
        createElement(PagedSection, {
          items: [{ id: 'c1', name: 'Note 1' }],
          total: 60,
          pageSize: 20,
          pageParam: 'commentsPage',
          emptyText: 'No notes',
        }),
      ),
    ),
  )
  // Empty Page 2 MUST still render its empty message AND its <nav> Pagination control for recovery!
  expect(html).toContain('No bookings on this page')
  expect(html).toContain('Note 1')
  expect((html.match(/<nav\b/g) ?? []).length).toBe(2)

  // 2. Form renders <form novalidate=""> with JS validation and no native required conflict.
  const formHtml = renderToStaticMarkup(
    createElement(
      Form,
      {
        noValidate: true,
        onFormSubmit: () => {},
      },
      createElement(Alert, { status: 'info' }, 'Ready'),
      createElement(
        FormField,
        { label: 'Booking title' },
        createElement(Input, { name: 'title', value: '', onChange: () => {} }),
      ),
      createElement(Button, { type: 'submit', variant: 'solid', color: 'primary' }, 'Save booking'),
    ),
  )
  expect(formHtml).toMatch(/<form[^>]*novalidate/i)
  expect(formHtml).toContain('Booking title')
  expect(formHtml).toContain('Save booking')

  // 3. renderApp.tsx.tpl renders cleanly for both auth and non-auth scaffolds via copyTemplateFiles,
  // exports waitForCondition and renderRoute (with automatic @molecule/app-query cache cleanup),
  // and navigation.test.tsx.tpl exercises renderRoute directly.
  const { copyTemplateFiles } = await import('../scaffold.js')
  const authTmp = await mkdtemp(join(tmpdir(), 'render-app-auth-'))
  const noAuthTmp = await mkdtemp(join(tmpdir(), 'render-app-noauth-'))
  let renderAppAuthSrc: string
  let navAuthSrc: string
  let navNoAuthSrc: string
  try {
    await copyTemplateFiles(authTmp, 'react', 'demo', {}, new Set(['auth']), ['en'])
    await copyTemplateFiles(noAuthTmp, 'react', 'demo', {}, new Set(), ['en'])
    renderAppAuthSrc = await readFile(join(authTmp, 'src/test-utils/renderApp.tsx'), 'utf8')
    const renderAppNoAuthSrc = await readFile(
      join(noAuthTmp, 'src/test-utils/renderApp.tsx'),
      'utf8',
    )
    expect(renderAppAuthSrc).not.toContain('\u2014')
    expect(renderAppNoAuthSrc).not.toContain('\u2014')
    expect(renderAppAuthSrc).toContain('export async function renderRoute(')
    expect(renderAppAuthSrc).toContain('export async function clearQueryCache(')
    expect(renderAppAuthSrc).toContain('<RouteAccess routes={routes} views={appPrivateViews}>')
    expect(renderAppAuthSrc).toContain('<MemoryRouter initialEntries={[initialPath]}>')
    expect(renderAppNoAuthSrc).not.toContain('RouteAccess')
    expect(renderAppNoAuthSrc).toContain(
      '<MemoryRouter initialEntries={[initialPath]} signInPath={false}>',
    )

    navAuthSrc = await readFile(join(authTmp, 'src/__tests__/navigation.test.tsx'), 'utf8')
    navNoAuthSrc = await readFile(join(noAuthTmp, 'src/__tests__/navigation.test.tsx'), 'utf8')
    expect(renderAppAuthSrc).toContain('export function mockFetch(')
    expect(renderAppAuthSrc).toContain('export function jsonResponse(')
    expect(renderAppAuthSrc).toContain('export function createTestSession(')
    expect(renderAppAuthSrc).toContain('resetLocalAuthSession')
    expect(navAuthSrc).toContain("from '../test-utils/renderApp.js'")
    expect(navAuthSrc).toContain('renderRoute')
    expect(navAuthSrc).toContain('findRoutePathByAccess')
    expect(navAuthSrc).toContain('fetch: navigationFetch')
    expect(navAuthSrc).not.toContain('\u2014')
    expect(navNoAuthSrc).toContain("renderRoute('/other', { fetch: navigationFetch })")
    expect(navNoAuthSrc).not.toContain('\u2014')
  } finally {
    await rm(authTmp, { recursive: true, force: true })
    await rm(noAuthTmp, { recursive: true, force: true })
  }

  let queryClears = 0
  let setSessionCalls = 0
  let setUserNullCalls = 0
  let setAccessTokenNullCalls = 0
  let logoutCalls = 0
  let renderedTree: { props?: { initialEntries?: string[] } } | null = null
  const { waitForCondition, renderRoute, mockFetch, jsonResponse, createTestSession } =
    compileAndLoad<{
      waitForCondition: <T>(
        condition: () => T | Promise<T>,
        options?: { timeoutMs?: number; intervalMs?: number; message?: string },
      ) => Promise<T>
      createTestSession: (overrides?: { id?: string; email?: string; accessToken?: string }) => {
        user: { id: string; email?: string; name?: string }
        accessToken: string
      }
      jsonResponse: (body: unknown, status?: number, headers?: Record<string, string>) => Response
      mockFetch: (routes?: unknown) => {
        readonly calls: ReadonlyArray<{ method: string; url: string }>
        restore: () => void
      }
      renderRoute: (
        initialPath?: string,
        options?: {
          session?: { user: { id: string }; accessToken: string } | null
          clearQueryCache?: boolean
          fetch?: unknown
        },
      ) => Promise<{ container: unknown; unmount: () => Promise<void> }>
    }>(renderAppAuthSrc, {
      react: { act: async (fn: () => Promise<void> | void) => fn() },
      'react/jsx-runtime': jsxRuntime,
      'react-dom/client': {
        createRoot: () => ({
          render: (el: { props?: { initialEntries?: string[] } }) => {
            renderedTree = el
          },
          unmount: () => {},
        }),
      },
      '@molecule/app-ui': { hasClassMap: () => true },
      '@molecule/app-query': {
        hasProvider: () => true,
        getQueryClient: () => ({
          clear: () => {
            queryClears += 1
          },
        }),
      },
      '@molecule/app-routing-react-router': {
        MemoryRouter: (props: { children?: ReactNode }) => props.children ?? null,
      },
      '../App.js': {
        App: () => null,
        AppRoot: (props: { children?: ReactNode }) => props.children ?? null,
        routes: [],
      },
      '../components/AppLayout.js': {
        AppLayout: (props: { children?: ReactNode }) => props.children ?? null,
      },
      '../components/AuthGuard.js': {
        RouteAccess: (props: { children?: ReactNode }) => props.children ?? null,
      },
      '../bonds/index.js': {
        setupProviders: async () => {},
        authClient: {
          setSession: () => {
            setSessionCalls += 1
          },
          setUser: (value: unknown) => {
            if (value === null) setUserNullCalls += 1
          },
          setAccessToken: (token: unknown) => {
            if (token === null) setAccessTokenNullCalls += 1
          },
          logout: async () => {
            logoutCalls += 1
          },
          getState: () => ({ initialized: true }),
          initialize: async () => {},
        },
      },
    })

  // Runtime check: mockFetch matches exact/wildcard routes, supports 204 jsonResponse,
  // and fails fast with a non-retryable error on unexpected requests.
  expect(jsonResponse(undefined, 204).status).toBe(204)
  const sessionFixture = createTestSession({ id: 'u1', accessToken: 'tok-1' })
  expect(sessionFixture).toMatchObject({ user: { id: 'u1' }, accessToken: 'tok-1' })
  const originalFetch = globalThis.fetch
  const fetchCtl = mockFetch({
    'GET /api/articles': { body: { data: [{ id: 'a1' }] } },
    'GET /api/*': () => jsonResponse({ ok: true }),
  })
  try {
    const res1 = await globalThis.fetch('/api/articles')
    expect(await res1.json()).toEqual({ data: [{ id: 'a1' }] })
    const res2 = await globalThis.fetch('/api/tags')
    expect(await res2.json()).toEqual({ ok: true })
    await expect(globalThis.fetch('/api/unexpected', { method: 'POST' })).rejects.toThrow(
      'Unexpected unmocked HTTP request: POST /api/unexpected',
    )
    expect(fetchCtl.calls).toHaveLength(3)
  } finally {
    fetchCtl.restore()
  }
  expect(globalThis.fetch).toBe(originalFetch)

  // Runtime check: renderRoute mounts MemoryRouter at initialPath, seeds session, clears query cache
  // before mount and on unmount, clears auth locally via setUser(null) without firing logout(),
  // installs fail-fast fetch guard when unstubbed, and restores fetch cleanly on unmount.
  const prevDoc = Reflect.get(globalThis, 'document')
  Reflect.set(globalThis, 'document', {
    createElement: () => ({ remove: () => {} }),
    body: { append: () => {} },
  })
  try {
    const mounted = await renderRoute('/articles/hello', {
      session: sessionFixture,
      fetch: { 'GET /api/articles': { body: { data: [] } } },
    })
    expect(queryClears).toBe(1)
    expect(setSessionCalls).toBe(1)
    expect(logoutCalls).toBe(0)
    expect(renderedTree?.props?.initialEntries).toEqual(['/articles/hello'])
    expect((await globalThis.fetch('/api/articles')).status).toBe(200)
    await expect(globalThis.fetch('/api/unmocked')).rejects.toThrow(
      'Unexpected unmocked HTTP request: GET /api/unmocked',
    )
    await mounted.unmount()
    expect(queryClears).toBe(2)
    expect(setUserNullCalls).toBe(1)
    expect(setAccessTokenNullCalls).toBe(1)
    expect(logoutCalls).toBe(0)
    expect(globalThis.fetch).toBe(originalFetch)

    // Anonymous mount also resets locally with zero logout() calls and installs automatic fail-fast guard.
    const anonMounted = await renderRoute('/', { session: null })
    expect(setUserNullCalls).toBe(2)
    expect(logoutCalls).toBe(0)
    await expect(globalThis.fetch('/api/live-leak')).rejects.toThrow(
      'Unexpected unmocked HTTP request: GET /api/live-leak',
    )
    await anonMounted.unmount()
    expect(globalThis.fetch).toBe(originalFetch)

    // Existing caller-installed fetch spy/stub is preserved untouched when options.fetch is omitted.
    const callerStub = async (): Promise<Response> => jsonResponse({ fromCaller: true })
    Reflect.set(globalThis, 'fetch', callerStub)
    try {
      const withCallerFetch = await renderRoute('/', { session: null })
      expect(await (await globalThis.fetch('/api/anything')).json()).toEqual({ fromCaller: true })
      await withCallerFetch.unmount()
      expect(globalThis.fetch).toBe(callerStub)
    } finally {
      Reflect.set(globalThis, 'fetch', originalFetch)
    }

    // Caller fetch stub installed BEFORE renderApp module import must never be mistaken for native fetch.
    const preImportStub = Object.assign(
      async (): Promise<Response> => jsonResponse({ preImport: true }),
      { mock: { calls: [] as unknown[] } },
    )
    Reflect.set(globalThis, 'fetch', preImportStub)
    try {
      const preImported = compileAndLoad<{
        renderRoute: (
          initialPath?: string,
          options?: { session?: null },
        ) => Promise<{ unmount: () => Promise<void> }>
      }>(renderAppAuthSrc, {
        react: { act: async (fn: () => Promise<void> | void) => fn() },
        'react/jsx-runtime': jsxRuntime,
        'react-dom/client': {
          createRoot: () => ({ render: () => {}, unmount: () => {} }),
        },
        '@molecule/app-ui': { hasClassMap: () => true },
        '@molecule/app-query': { hasProvider: () => false },
        '@molecule/app-routing-react-router': {
          MemoryRouter: (props: { children?: ReactNode }) => props.children ?? null,
        },
        '../App.js': {
          App: () => null,
          AppRoot: (props: { children?: ReactNode }) => props.children ?? null,
          routes: [],
        },
        '../components/AppLayout.js': {
          AppLayout: (props: { children?: ReactNode }) => props.children ?? null,
        },
        '../components/AuthGuard.js': {
          RouteAccess: (props: { children?: ReactNode }) => props.children ?? null,
        },
        '../bonds/index.js': {
          setupProviders: async () => {},
          authClient: {
            setSession: () => {},
            setUser: () => {},
            setAccessToken: () => {},
            getState: () => ({ initialized: true }),
            initialize: async () => {},
          },
        },
      })
      const mountedPre = await preImported.renderRoute('/', { session: null })
      expect(globalThis.fetch).toBe(preImportStub)
      expect(await (await globalThis.fetch('/api/pre-import')).json()).toEqual({ preImport: true })
      await mountedPre.unmount()
      expect(globalThis.fetch).toBe(preImportStub)
    } finally {
      Reflect.set(globalThis, 'fetch', originalFetch)
    }

    // Reusable Response objects passed to mockFetch / renderRoute({ fetch }) are cloned per call
    // so repeated requests never throw "Body has already been used".
    const sharedResponse = jsonResponse({ items: ['alpha', 'beta'] })
    const reusableMounted = await renderRoute('/', {
      session: null,
      fetch: { 'GET /api/items': sharedResponse },
    })
    try {
      const firstBody = await (await globalThis.fetch('/api/items')).json()
      const secondBody = await (await globalThis.fetch('/api/items')).json()
      expect(firstBody).toEqual({ items: ['alpha', 'beta'] })
      expect(secondBody).toEqual({ items: ['alpha', 'beta'] })
      expect(sharedResponse.bodyUsed).toBe(false)
    } finally {
      await reusableMounted.unmount()
    }

    // Starter navigation.test.tsx derives private/public routes from configured `routes`
    // and resolves endpoint-shaped GET responses, auth-path exclusions, and parameterized private routes.
    const navTests: Array<{ name: string; fn: () => Promise<void> }> = []
    let activeRoutes: Array<{ path?: string; access: 'public' | 'private'; children?: unknown[] }> =
      []
    const visitedPaths: string[] = []
    let currentNavPath = '/login'
    let navLogoutCalls = 0
    let capturedNavFetch:
      ((req: { method: string; url: string; init?: RequestInit }) => Response) | null = null
    compileAndLoad(navAuthSrc, {
      react: { act: async (fn: () => Promise<void> | void) => fn() },
      vitest: {
        it: (name: string, fn: () => Promise<void>) => {
          navTests.push({ name, fn })
        },
        expect,
      },
      '@molecule/app-routing': {
        getRouter: () => ({
          getLocation: () => ({ pathname: currentNavPath }),
        }),
      },
      '../App.js': {
        get routes() {
          return activeRoutes
        },
      },
      '../bonds/index.js': {
        authClient: {
          logout: async () => {
            navLogoutCalls += 1
            const matched = activeRoutes.find((r) => r.path === currentNavPath)
            if (!matched || matched.access === 'private') {
              currentNavPath = '/login'
            }
          },
        },
      },
      '../test-utils/renderApp.js': {
        createTestSession,
        jsonResponse,
        waitForCondition,
        renderRoute: async (
          path: string,
          opts?: { fetch?: (req: { method: string; url: string; init?: RequestInit }) => Response },
        ) => {
          visitedPaths.push(path)
          const matched = activeRoutes.find((r) => r.path === path)
          currentNavPath = matched && matched.access === 'public' ? path : '/login'
          if (opts?.fetch) {
            capturedNavFetch = opts.fetch
            const listRes = opts.fetch({ method: 'GET', url: '/api/articles' })
            expect(listRes.status).toBe(200)
            const unauthMe = opts.fetch({ method: 'GET', url: '/api/users/me' })
            expect(unauthMe.status).toBe(401)
            const authedMe = opts.fetch({
              method: 'GET',
              url: '/api/users/me',
              init: { headers: { Authorization: 'Bearer tok' } },
            })
            expect(authedMe.status).toBe(200)
          }
          const emptyList = [] as unknown[]
          const singleLink = [{}] as unknown[]
          return {
            container: {
              querySelector: (selector: string) =>
                selector === 'button[data-mol-id="log-out"]'
                  ? null
                  : {
                      querySelector: () => null,
                      querySelectorAll: () => emptyList,
                    },
              querySelectorAll: (selector: string) => {
                if (
                  currentNavPath !== '/login' &&
                  (selector === 'header a[href="/login"]' ||
                    selector === 'header a[href="/signup"]')
                ) {
                  return singleLink
                }
                return emptyList
              },
            },
            unmount: async () => {},
          }
        },
      },
    })
    expect(navTests).toHaveLength(3)
    // Starter default: `/` is private -> Test 1 visits `/`.
    activeRoutes = [
      { path: '/login', access: 'public' },
      { path: '/signup', access: 'public' },
      { access: 'private', children: [{ path: '/', access: 'private' }] },
    ]
    visitedPaths.length = 0
    await navTests[0]!.fn()
    expect(visitedPaths).toEqual(['/'])

    // Verify endpoint-shaped responses from navigationFetch (array for /tags, dual count+total
    // for /count endpoints so both useCommentCount and useVersionCount work, and canonical
    // paginated envelope for list endpoints).
    expect(capturedNavFetch).not.toBeNull()
    expect(await capturedNavFetch!({ method: 'GET', url: '/api/articles/tags' }).json()).toEqual([])
    expect(
      await capturedNavFetch!({ method: 'GET', url: '/api/notifications/unread-count' }).json(),
    ).toEqual({ count: 0, total: 0 })
    expect(
      await capturedNavFetch!({ method: 'GET', url: '/api/articles/1/comments/count' }).json(),
    ).toEqual({ count: 0, total: 0 })
    expect(
      await capturedNavFetch!({ method: 'GET', url: '/api/documents/1/versions/count' }).json(),
    ).toEqual({ count: 0, total: 0 })
    expect(await capturedNavFetch!({ method: 'GET', url: '/api/articles' }).json()).toEqual({
      data: [],
      total: 0,
      limit: 20,
      offset: 0,
    })

    // Also verify the no-auth variant returns `{ count: 0, total: 0 }` for count endpoints.
    let noAuthNavFetch:
      ((req: { method: string; url: string; init?: RequestInit }) => Response) | null = null
    const noAuthNavTests: Array<{ name: string; fn: () => Promise<void> }> = []
    compileAndLoad(navNoAuthSrc, {
      react: { act: async (fn: () => Promise<void> | void) => fn() },
      vitest: {
        it: (name: string, fn: () => Promise<void>) => {
          noAuthNavTests.push({ name, fn })
        },
        expect,
      },
      '../test-utils/renderApp.js': {
        jsonResponse,
        renderRoute: async (
          _path: string,
          opts?: { fetch?: (req: { method: string; url: string; init?: RequestInit }) => Response },
        ) => {
          if (opts?.fetch) noAuthNavFetch = opts.fetch
          let ariaCurrent: string | null = null
          const fakeLink = {
            getAttribute: (k: string) => (k === 'aria-current' ? ariaCurrent : '/'),
            click: () => {
              ariaCurrent = 'page'
            },
          }
          return {
            container: {
              querySelector: (sel: string) => (sel === 'h1' ? {} : fakeLink),
            },
            unmount: async () => {},
          }
        },
      },
    })
    expect(noAuthNavTests).toHaveLength(1)
    await noAuthNavTests[0]!.fn()
    expect(noAuthNavFetch).not.toBeNull()
    expect(
      await noAuthNavFetch!({ method: 'GET', url: '/api/articles/1/comments/count' }).json(),
    ).toEqual({ count: 0, total: 0 })
    expect(
      await noAuthNavFetch!({ method: 'GET', url: '/api/documents/1/versions/count' }).json(),
    ).toEqual({ count: 0, total: 0 })

    // Customized public-home app: `/` is public, `/studio` is private -> Test 1 visits `/studio`.
    activeRoutes = [
      { path: '/', access: 'public' },
      { path: '/login', access: 'public' },
      { path: '/signup', access: 'public' },
      { path: '/studio', access: 'private' },
    ]
    visitedPaths.length = 0
    await navTests[0]!.fn()
    expect(visitedPaths).toEqual(['/studio'])

    // Logout destination test visits both public `/` (stays guest) and private `/studio` (redirects to `/login`).
    visitedPaths.length = 0
    navLogoutCalls = 0
    await navTests[2]!.fn()
    expect(visitedPaths).toEqual(['/', '/studio'])
    expect(navLogoutCalls).toBe(2)

    // Parameterized-only private route resolves `:slug` -> `test-id` instead of starting on `/login`.
    activeRoutes = [
      { path: '/login', access: 'public' },
      { path: '/forgot-password', access: 'public' },
      { path: '/reset-password', access: 'public' },
      { path: '/articles/:slug/edit', access: 'private' },
    ]
    visitedPaths.length = 0
    await navTests[0]!.fn()
    expect(visitedPaths).toEqual(['/articles/test-id/edit'])

    // Wildcard-only private routes (`/*`, `*`, `/app/*`) resolve to `/private-check` / `/app/private-check`
    // so the signed-out redirect test NEVER starts vacuously on `/login`.
    activeRoutes = [
      { path: '/login', access: 'public' },
      { path: '/signup', access: 'public' },
      { path: '/*', access: 'private' },
    ]
    visitedPaths.length = 0
    await navTests[0]!.fn()
    expect(visitedPaths).toEqual(['/private-check'])

    activeRoutes = [
      { path: '/login', access: 'public' },
      { path: '*', access: 'private' },
    ]
    visitedPaths.length = 0
    await navTests[0]!.fn()
    expect(visitedPaths).toEqual(['/private-check'])

    activeRoutes = [
      { path: '/login', access: 'public' },
      { path: '/app/*', access: 'private' },
    ]
    visitedPaths.length = 0
    await navTests[0]!.fn()
    expect(visitedPaths).toEqual(['/app/private-check'])
  } finally {
    if (prevDoc === undefined) Reflect.deleteProperty(globalThis, 'document')
    else Reflect.set(globalThis, 'document', prevDoc)
  }

  let readyValue: string | null = null
  setTimeout(() => {
    readyValue = 'Loaded bookings'
  }, 15)
  const resolved = await waitForCondition(() => readyValue, { timeoutMs: 500, intervalMs: 5 })
  expect(resolved).toBe('Loaded bookings')

  // Assertion-style callback that throws until truthy also succeeds.
  let count = 0
  await waitForCondition(
    () => {
      count += 1
      if (count < 3) throw new Error('not ready yet')
      return true
    },
    { timeoutMs: 500, intervalMs: 5 },
  )
  expect(count).toBe(3)

  // Timeout surfaces the custom message cleanly AND includes actionable route/DOM/fetch diagnostics.
  await expect(
    waitForCondition(() => false, { timeoutMs: 30, intervalMs: 5, message: 'banner missing' }),
  ).rejects.toThrow(/Condition not met within 30ms: banner missing\nDiagnostics: route=/)
})

it('Wave 26: renderApp waitForCondition reports route/DOM/alert/loading/fetch diagnostics on timeout, isolates auth on anonymous-to-signed-in unmount, and cleans up leaked mounts via cleanupMountedApps', async () => {
  const { copyTemplateFiles } = await import('../scaffold.js')
  const tmp = await mkdtemp(join(tmpdir(), 'render-app-wave26-'))
  let renderAppSrc: string
  try {
    await copyTemplateFiles(tmp, 'react', 'demo', {}, new Set(['auth']), ['en'])
    renderAppSrc = await readFile(join(tmp, 'src/test-utils/renderApp.tsx'), 'utf8')
  } finally {
    await rm(tmp, { recursive: true, force: true })
  }

  let currentRoute = '/articles'
  let sessionUser: { id: string } | null = null
  let logoutCalls = 0
  let unmountCalls = 0
  const appendedContainers: Array<{ removed: boolean; textContent: string }> = []

  const { waitForCondition, renderRoute, cleanupMountedApps, mockFetch, jsonResponse } =
    compileAndLoad<{
      waitForCondition: <T>(
        condition: () => T | Promise<T>,
        options?: {
          timeoutMs?: number
          intervalMs?: number
          message?: string
          container?: ParentNode | null
        },
      ) => Promise<T>
      renderRoute: (
        initialPath?: string,
        options?: { session?: null; fetch?: unknown },
      ) => Promise<{ container: unknown; unmount: () => Promise<void> }>
      cleanupMountedApps: () => Promise<void>
      mockFetch: (routes?: unknown) => {
        readonly calls: ReadonlyArray<{ method: string; url: string }>
        readonly pending: ReadonlyArray<{ method: string; url: string }>
        restore: () => void
      }
      jsonResponse: (body: unknown, status?: number) => Response
    }>(renderAppSrc, {
      react: { act: async (fn: () => Promise<void> | void) => fn() },
      'react/jsx-runtime': jsxRuntime,
      'react-dom/client': {
        createRoot: () => ({
          render: () => {},
          unmount: () => {
            unmountCalls += 1
          },
        }),
      },
      '@molecule/app-ui': { hasClassMap: () => true },
      '@molecule/app-query': { hasProvider: () => false },
      '@molecule/app-routing': {
        hasProvider: () => true,
        getRouter: () => ({ getLocation: () => ({ pathname: currentRoute, search: '?page=2' }) }),
      },
      '@molecule/app-routing-react-router': {
        MemoryRouter: (props: { children?: ReactNode }) => props.children ?? null,
      },
      '../App.js': {
        App: () => null,
        AppRoot: (props: { children?: ReactNode }) => props.children ?? null,
        routes: [],
      },
      '../components/AppLayout.js': {
        AppLayout: (props: { children?: ReactNode }) => props.children ?? null,
      },
      '../components/AuthGuard.js': {
        RouteAccess: (props: { children?: ReactNode }) => props.children ?? null,
      },
      '../bonds/index.js': {
        setupProviders: async () => {},
        authClient: {
          setSession: (s: { user: { id: string } }) => {
            sessionUser = s.user
          },
          setUser: (u: { id: string } | null) => {
            sessionUser = u
          },
          setAccessToken: () => {},
          logout: async () => {
            logoutCalls += 1
          },
          getState: () => ({ initialized: true, user: sessionUser }),
          initialize: async () => {},
        },
      },
    })

  const prevDoc = Reflect.get(globalThis, 'document')
  const makeFakeContainer = (
    text: string,
    alerts: string[] = [],
    loading = 0,
  ): {
    removed: boolean
    textContent: string
    remove: () => void
    querySelectorAll: (selector: string) => Array<{ textContent?: string }>
  } => {
    const node = {
      removed: false,
      textContent: text,
      remove(): void {
        node.removed = true
      },
      querySelectorAll(selector: string): Array<{ textContent?: string }> {
        if (selector === '[role="alert"]') return alerts.map((a) => ({ textContent: a }))
        if (selector.includes('aria-busy')) return Array.from({ length: loading }, () => ({}))
        if (selector === 'h1, h2') return [{ textContent: 'Articles' }]
        return []
      },
    }
    appendedContainers.push(node)
    return node
  }
  let nextContainerText = 'Loading articles...'
  let nextAlerts: string[] = ['Network error']
  let nextLoading = 1
  Reflect.set(globalThis, 'document', {
    createElement: () => makeFakeContainer(nextContainerText, nextAlerts, nextLoading),
    body: { append: () => {} },
  })
  const originalFetch = globalThis.fetch
  try {
    // 1. Predicate timeout includes route, mount count, pending/recent fetches, alerts, loading, headings, and DOM text.
    let resolvePendingFetch!: () => void
    const mounted = await renderRoute('/articles', {
      session: null,
      fetch: {
        'GET /api/users/me': { status: 401, body: { error: 'Unauthorized' } },
        'GET /api/articles': () =>
          new Promise<Response>((resolve) => {
            resolvePendingFetch = () => resolve(jsonResponse({ data: [] }))
          }),
      },
    })
    await globalThis.fetch('/api/users/me')
    const inflight = globalThis.fetch('/api/articles')

    let predicateErr: Error | undefined
    try {
      await waitForCondition(() => false, {
        timeoutMs: 25,
        intervalMs: 5,
        message: 'article cards missing',
      })
    } catch (error) {
      predicateErr = error as Error
    }
    expect(predicateErr?.message).toContain('Condition not met within 25ms: article cards missing')
    expect(predicateErr?.message).toContain('route=/articles?page=2')
    expect(predicateErr?.message).toContain('mounts=1')
    expect(predicateErr?.message).toContain('pendingFetches=1 [GET /api/articles]')
    expect(predicateErr?.message).toContain('GET /api/users/me->401')
    expect(predicateErr?.message).toContain('alerts=["Network error"]')
    expect(predicateErr?.message).toContain('loading=1')
    expect(predicateErr?.message).toContain('headings=["Articles"]')
    expect(predicateErr?.message).toContain('dom="Loading articles..."')

    // 2. Throwing assertion timeout preserves original message + cause AND appends Diagnostics.
    let assertionErr: Error | undefined
    try {
      await waitForCondition(
        () => {
          throw new Error('expected 3 rows, received 0')
        },
        { timeoutMs: 25, intervalMs: 5 },
      )
    } catch (error) {
      assertionErr = error as Error
    }
    expect(assertionErr?.message).toContain('expected 3 rows, received 0')
    expect(assertionErr?.message).toContain('Diagnostics: route=/articles?page=2')
    expect(assertionErr?.cause).toBeInstanceOf(Error)

    // 3. Delayed resolution after route change settles cleanly without blanket timeout bumps.
    setTimeout(() => {
      currentRoute = '/articles/hello'
      resolvePendingFetch()
    }, 12)
    await inflight
    const landed = await waitForCondition(
      () => currentRoute === '/articles/hello' && currentRoute,
      {
        timeoutMs: 300,
        intervalMs: 5,
      },
    )
    expect(landed).toBe('/articles/hello')

    // 4. Mid-test login on an initially anonymous renderRoute is cleared locally on unmount (zero logout fetch!).
    sessionUser = { id: 'signed-in-during-test' }
    await mounted.unmount()
    expect(sessionUser).toBeNull()
    expect(logoutCalls).toBe(0)
    expect(globalThis.fetch).toBe(originalFetch)

    // 5. cleanupMountedApps unmounts leaked mounts in LIFO order and restores fetch cleanly.
    nextContainerText = 'Second view'
    nextAlerts = []
    nextLoading = 0
    await renderRoute('/one', { session: null })
    await renderRoute('/two', { session: null })
    const beforeCleanupUnmounts = unmountCalls
    await cleanupMountedApps()
    expect(unmountCalls).toBe(beforeCleanupUnmounts + 2)
    expect(appendedContainers.every((c) => c.removed)).toBe(true)
    expect(globalThis.fetch).toBe(originalFetch)

    // 6. mockFetch exposes pending array accurately.
    let finish!: () => void
    const ctl = mockFetch({
      'GET /api/slow': () =>
        new Promise<Response>((resolve) => {
          finish = () => resolve(jsonResponse({ ok: true }))
        }),
    })
    try {
      const reqPromise = globalThis.fetch('/api/slow')
      expect(ctl.pending).toHaveLength(1)
      expect(ctl.pending[0]?.url).toBe('/api/slow')
      finish()
      await reqPromise
      expect(ctl.pending).toHaveLength(0)
    } finally {
      ctl.restore()
    }
  } finally {
    await cleanupMountedApps().catch(() => undefined)
    if (prevDoc === undefined) Reflect.deleteProperty(globalThis, 'document')
    else Reflect.set(globalThis, 'document', prevDoc)
    Reflect.set(globalThis, 'fetch', originalFetch)
  }
})

it('W37-11: mockFetch exposes parsedUrl/pathname/searchParams alongside raw url and waitForCondition surfaces thrown handler errors immediately without breaking error-banner tests', async () => {
  const { copyTemplateFiles } = await import('../scaffold.js')
  const tmp = await mkdtemp(join(tmpdir(), 'render-app-w37-11-'))
  let renderAppSrc: string
  try {
    await copyTemplateFiles(tmp, 'react', 'demo', {}, new Set(['auth']), ['en'])
    renderAppSrc = await readFile(join(tmp, 'src/test-utils/renderApp.tsx'), 'utf8')
  } finally {
    await rm(tmp, { recursive: true, force: true })
  }

  expect(renderAppSrc).not.toContain('\u2014')
  expect(renderAppSrc).toContain('function parseMockFetchUrl(')
  expect(renderAppSrc).toContain('export interface MockFetchHandlerError')
  expect(renderAppSrc).toContain('allowFetchHandlerErrors?: boolean')

  type LoadedRequest = {
    method: string
    url: string
    parsedUrl: URL
    pathname: string
    searchParams: URLSearchParams
    init?: RequestInit
  }
  type LoadedHandlerError = {
    readonly method: string
    readonly url: string
    readonly error: unknown
  }

  const { mockFetch, waitForCondition, jsonResponse } = compileAndLoad<{
    mockFetch: (routes?: unknown) => {
      readonly calls: ReadonlyArray<LoadedRequest>
      readonly pending: ReadonlyArray<LoadedRequest>
      readonly errors: ReadonlyArray<LoadedHandlerError>
      restore: () => void
    }
    waitForCondition: <T>(
      condition: () => T | Promise<T>,
      options?: {
        timeoutMs?: number
        intervalMs?: number
        message?: string
        allowFetchHandlerErrors?: boolean
      },
    ) => Promise<T>
    jsonResponse: (body: unknown, status?: number) => Response
  }>(renderAppSrc, {
    react: { act: async (fn: () => Promise<void> | void) => fn() },
    'react/jsx-runtime': jsxRuntime,
    'react-dom/client': {
      createRoot: () => ({ render: () => {}, unmount: () => {} }),
    },
    '@molecule/app-ui': { hasClassMap: () => true },
    '@molecule/app-query': { hasProvider: () => false },
  })

  const originalFetch = globalThis.fetch
  const prevLocation = Reflect.get(globalThis, 'location')
  try {
    // 1. parseMockFetchUrl resolves relative URLs against HTTP(S) globalThis.location.href,
    //    falls back to http://localhost when absent/non-HTTP, and preserves absolute & authenticated URLs.
    const seen: LoadedRequest[] = []
    const authUrl = ['https://', 'user', ':', 'pass', '@api.example.test/private?mode=strict'].join(
      '',
    )
    const ctl = mockFetch((req: LoadedRequest) => {
      seen.push(req)
      return jsonResponse({ pathname: req.pathname, q: req.searchParams.get('tag') })
    })
    try {
      Reflect.set(globalThis, 'location', { href: 'https://portal.example.test/app/feed' })
      await globalThis.fetch('/api/articles?tag=ts&page=2')

      Reflect.set(globalThis, 'location', { href: 'about:blank' })
      await globalThis.fetch('/api/items?page=3')
      await globalThis.fetch('https://api.example.test/v1/posts?limit=5')
      await globalThis.fetch(authUrl)

      expect(seen).toHaveLength(4)
      expect(seen[0]!.url).toBe('/api/articles?tag=ts&page=2')
      expect(seen[0]!.parsedUrl).toBeInstanceOf(URL)
      expect(seen[0]!.parsedUrl.href).toBe('https://portal.example.test/api/articles?tag=ts&page=2')
      expect(seen[0]!.pathname).toBe('/api/articles')
      expect(seen[0]!.searchParams.get('tag')).toBe('ts')
      expect(seen[0]!.searchParams.get('page')).toBe('2')

      expect(seen[1]!.url).toBe('/api/items?page=3')
      expect(seen[1]!.parsedUrl.href).toBe('http://localhost/api/items?page=3')
      expect(seen[1]!.pathname).toBe('/api/items')
      expect(seen[1]!.searchParams.get('page')).toBe('3')

      expect(seen[2]!.url).toBe('https://api.example.test/v1/posts?limit=5')
      expect(seen[2]!.pathname).toBe('/v1/posts')
      expect(seen[2]!.searchParams.get('limit')).toBe('5')

      expect(seen[3]!.url).toBe(authUrl)
      expect(seen[3]!.parsedUrl.username).toBe('user')
      expect(seen[3]!.parsedUrl.password).toBe('pass')
      expect(seen[3]!.pathname).toBe('/private')
      expect(seen[3]!.searchParams.get('mode')).toBe('strict')
      expect(ctl.errors).toEqual([])
    } finally {
      ctl.restore()
    }

    // 2. Thrown mock-handler TypeError surfaces IMMEDIATELY in waitForCondition (< 200ms vs 2000ms)
    //    with the real error message and { cause }, and is recorded on controller.errors.
    const buggyError = new TypeError('Invalid URL: /api/posts')
    const buggyCtl = mockFetch(() => {
      throw buggyError
    })
    try {
      await globalThis.fetch('/api/posts').catch(() => undefined)
      expect(buggyCtl.errors).toHaveLength(1)
      expect(buggyCtl.errors[0]).toMatchObject({
        method: 'GET',
        url: '/api/posts',
        error: buggyError,
      })

      const started = Date.now()
      let surfaced: Error | undefined
      try {
        await waitForCondition(() => false, {
          timeoutMs: 2_000,
          intervalMs: 10,
          message: 'posts list',
        })
      } catch (error) {
        surfaced = error as Error
      }
      const elapsed = Date.now() - started
      expect(elapsed).toBeLessThan(200)
      expect(surfaced).toBeInstanceOf(Error)
      expect(surfaced?.message).toContain('Mock fetch handler threw during GET /api/posts')
      expect(surfaced?.message).toContain('Invalid URL: /api/posts')
      expect(surfaced?.cause).toBe(buggyError)

      // Explicit opt-out suppresses immediate handler-error failure and runs normal timeout.
      await expect(
        waitForCondition(() => false, {
          timeoutMs: 30,
          intervalMs: 5,
          message: 'opt-out check',
          allowFetchHandlerErrors: true,
        }),
      ).rejects.toThrow(/Condition not met within 30ms: opt-out check/)
    } finally {
      buggyCtl.restore()
    }

    // 3. Counterexample: an intentional error-banner test whose mock handler throws and renders
    //    the error state on microtask tick 1 passes waitForCondition cleanly, AND a subsequent
    //    retry waitForCondition in the same test does not trip on the earlier handled error.
    let shouldFail = true
    const bannerCtl = mockFetch(() => {
      if (shouldFail) throw new Error('Network offline')
      return jsonResponse({ ok: true })
    })
    try {
      let alertMessage: string | null = null
      void globalThis.fetch('/api/feed').catch((error: unknown) => {
        alertMessage = error instanceof Error ? error.message : String(error)
      })
      const renderedAlert = await waitForCondition(() => alertMessage, {
        timeoutMs: 1_000,
        intervalMs: 10,
      })
      expect(renderedAlert).toBe('Network offline')

      // Retry succeeds asynchronously after 15ms; earlier acknowledged error must NOT cause false fail.
      shouldFail = false
      let recovered = false
      setTimeout(() => {
        void globalThis.fetch('/api/feed').then(() => {
          recovered = true
        })
      }, 15)
      expect(await waitForCondition(() => recovered, { timeoutMs: 1_000, intervalMs: 5 })).toBe(
        true,
      )
    } finally {
      bannerCtl.restore()
    }

    // 4. Wave 37 Phase 5: a pending sibling mock request MUST NOT mask a thrown handler error.
    let resolveSlowSibling!: () => void
    const siblingErr = new TypeError('Broken sibling route')
    const siblingCtl = mockFetch((req: LoadedRequest) => {
      if (req.pathname === '/api/slow') {
        return new Promise<Response>((resolve) => {
          resolveSlowSibling = () => resolve(jsonResponse({ ok: true }))
        })
      }
      throw siblingErr
    })
    try {
      const slowReq = globalThis.fetch('/api/slow')
      await globalThis.fetch('/api/broken').catch(() => undefined)
      expect(siblingCtl.pending).toHaveLength(1)
      expect(siblingCtl.errors).toHaveLength(1)

      const started = Date.now()
      await expect(
        waitForCondition(() => false, { timeoutMs: 2_000, intervalMs: 10, message: 'broken list' }),
      ).rejects.toThrow(/Mock fetch handler threw during GET \/api\/broken.*Broken sibling route/)
      expect(Date.now() - started).toBeLessThan(200)

      resolveSlowSibling()
      await slowReq
    } finally {
      siblingCtl.restore()
    }

    // 5. Wave 37 Phase 5: an unrelated passing waitForCondition MUST NOT silently acknowledge
    //    outstanding fetch handler errors from a different request.
    const unrelatedErr = new TypeError('Unrelated posts fetch failed')
    const unrelatedCtl = mockFetch((req: LoadedRequest) => {
      if (req.pathname === '/api/user') return jsonResponse({ id: 'u1' })
      throw unrelatedErr
    })
    try {
      let userLoaded = false
      void globalThis.fetch('/api/user').then(() => {
        userLoaded = true
      })
      await globalThis.fetch('/api/posts').catch(() => undefined)

      // Unrelated wait passes without observing or rendering the /api/posts error.
      expect(await waitForCondition(() => userLoaded, { timeoutMs: 1_000, intervalMs: 5 })).toBe(
        true,
      )

      // Subsequent wait for /api/posts MUST still immediately surface the unacknowledged error.
      const started = Date.now()
      await expect(
        waitForCondition(() => false, { timeoutMs: 2_000, intervalMs: 10, message: 'posts ready' }),
      ).rejects.toThrow(
        /Mock fetch handler threw during GET \/api\/posts.*Unrelated posts fetch failed/,
      )
      expect(Date.now() - started).toBeLessThan(200)
    } finally {
      unrelatedCtl.restore()
    }
  } finally {
    if (prevLocation === undefined) Reflect.deleteProperty(globalThis, 'location')
    else Reflect.set(globalThis, 'location', prevLocation)
    Reflect.set(globalThis, 'fetch', originalFetch)
  }
})
