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

it('executes PaginatedList multi-pager + empty-page recovery, ValidatedForm noValidate validation, and waitForCondition', async () => {
  const React = await import('react')
  const { useListRoute } = await import('@molecule/app-routing-react-router')
  const { setIconSet } = await import('@molecule/app-icons')
  const { iconSet } = await import('@molecule/app-icons-molecule')
  const { setClassMap } = await import('@molecule/app-ui')
  const { classMap } = await import('@molecule/app-ui-tailwind')
  const { Alert, Button, Form, FormField, Input, Pagination } =
    await import('@molecule/app-ui-react')
  setIconSet(iconSet)
  setClassMap(classMap)

  const templatesDir = join(import.meta.dirname, '..', '..', '..', 'templates')
  const compileAndLoad = <T extends Record<string, unknown>>(
    source: string,
    imports: Record<string, unknown>,
  ): T => {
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

  // 1. PaginatedList: multi-pager (`page` + `commentsPage`) and empty Page 2+ recovery.
  const paginatedSrc = await readFile(
    join(templatesDir, 'recipes/react/PaginatedList.tsx.tpl'),
    'utf8',
  )
  const { PaginatedList } = compileAndLoad<{
    PaginatedList: ComponentType<{
      items: readonly { id: string; name: string }[]
      total: number
      getKey: (item: { id: string; name: string }) => string
      renderItem: (item: { id: string; name: string }) => ReactNode
      empty: ReactNode
      pageParam?: string
      pageSize?: number
    }>
  }>(paginatedSrc, {
    react: React,
    'react/jsx-runtime': jsxRuntime,
    '@molecule/app-routing-react-router': { useListRoute },
    '@molecule/app-ui': await import('@molecule/app-ui'),
    '@molecule/app-ui-react': { Pagination },
  })

  // Render empty Page 2+ (items=[] on page=2, total=10, pageSize=20 -> totalPages=1) AND a second independent pager (`commentsPage=3`).
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ['/bookings?page=2&commentsPage=3'] },
      createElement(
        'div',
        null,
        createElement(PaginatedList, {
          items: [],
          total: 10,
          pageSize: 20,
          pageParam: 'page',
          getKey: (item) => item.id,
          renderItem: (item) => item.name,
          empty: createElement('p', null, 'No bookings on this page'),
        }),
        createElement(PaginatedList, {
          items: [{ id: 'c1', name: 'Note 1' }],
          total: 60,
          pageSize: 20,
          pageParam: 'commentsPage',
          getKey: (item) => item.id,
          renderItem: (item) => item.name,
          empty: createElement('p', null, 'No notes'),
        }),
      ),
    ),
  )
  // Empty Page 2 MUST still render its empty message AND its <nav> Pagination control for recovery!
  expect(html).toContain('No bookings on this page')
  expect(html).toContain('Note 1')
  expect((html.match(/<nav\b/g) ?? []).length).toBe(2)

  // 2. ValidatedForm renders <form novalidate=""> with JS validation and no native required conflict.
  const formSrc = await readFile(join(templatesDir, 'recipes/react/ValidatedForm.tsx.tpl'), 'utf8')
  const { ValidatedForm } = compileAndLoad<{
    ValidatedForm: ComponentType<{
      initialTitle?: string
      fieldLabel: string
      requiredMessage: string
      submitLabel: string
      onSave: (title: string) => void
    }>
  }>(formSrc, {
    react: React,
    'react/jsx-runtime': jsxRuntime,
    '@molecule/app-ui': await import('@molecule/app-ui'),
    '@molecule/app-ui-react': { Alert, Button, Form, FormField, Input },
  })
  const formHtml = renderToStaticMarkup(
    createElement(ValidatedForm, {
      fieldLabel: 'Booking title',
      requiredMessage: 'Title is required',
      submitLabel: 'Save booking',
      onSave: () => {},
    }),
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
    expect(renderAppAuthSrc).toContain('<RouteAccess routes={routes}>')
    expect(renderAppAuthSrc).toContain('<MemoryRouter initialEntries={[initialPath]}>')
    expect(renderAppNoAuthSrc).not.toContain('RouteAccess')
    expect(renderAppNoAuthSrc).toContain(
      '<MemoryRouter initialEntries={[initialPath]} signInPath={false}>',
    )

    const navAuthSrc = await readFile(join(authTmp, 'src/__tests__/navigation.test.tsx'), 'utf8')
    const navNoAuthSrc = await readFile(
      join(noAuthTmp, 'src/__tests__/navigation.test.tsx'),
      'utf8',
    )
    expect(navAuthSrc).toContain("import { renderRoute } from '../test-utils/renderApp.js'")
    expect(navAuthSrc).toContain("renderRoute('/', { session: null })")
    expect(navAuthSrc).not.toContain('\u2014')
    expect(navNoAuthSrc).toContain("renderRoute('/other')")
    expect(navNoAuthSrc).not.toContain('\u2014')
  } finally {
    await rm(authTmp, { recursive: true, force: true })
    await rm(noAuthTmp, { recursive: true, force: true })
  }

  let queryClears = 0
  let setSessionCalls = 0
  let logoutCalls = 0
  let renderedTree: { props?: { initialEntries?: string[] } } | null = null
  const { waitForCondition, renderRoute } = compileAndLoad<{
    waitForCondition: <T>(
      condition: () => T | Promise<T>,
      options?: { timeoutMs?: number; intervalMs?: number; message?: string },
    ) => Promise<T>
    renderRoute: (
      initialPath?: string,
      options?: {
        session?: { user: { id: string }; accessToken: string } | null
        clearQueryCache?: boolean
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
        logout: async () => {
          logoutCalls += 1
        },
        getState: () => ({ initialized: true }),
        initialize: async () => {},
      },
    },
  })

  // Runtime check: renderRoute mounts MemoryRouter at initialPath, seeds session, clears query cache
  // before mount and on unmount, and logs out seeded session on unmount.
  const prevDoc = Reflect.get(globalThis, 'document')
  Reflect.set(globalThis, 'document', {
    createElement: () => ({ remove: () => {} }),
    body: { append: () => {} },
  })
  try {
    const mounted = await renderRoute('/articles/hello', {
      session: { user: { id: 'u1' }, accessToken: 'tok-1' },
    })
    expect(queryClears).toBe(1)
    expect(setSessionCalls).toBe(1)
    expect(logoutCalls).toBe(0)
    expect(renderedTree?.props?.initialEntries).toEqual(['/articles/hello'])
    await mounted.unmount()
    expect(queryClears).toBe(2)
    expect(logoutCalls).toBe(1)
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

  // Timeout surfaces the custom message cleanly.
  await expect(
    waitForCondition(() => false, { timeoutMs: 30, intervalMs: 5, message: 'banner missing' }),
  ).rejects.toThrow('Condition not met within 30ms: banner missing')
})
