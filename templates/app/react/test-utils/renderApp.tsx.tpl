import { act, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'

import { hasClassMap } from '@molecule/app-ui'

function isUnstubbedNativeFetch(fn: unknown): boolean {
  if (typeof fn !== 'function') return false
  if ('mock' in fn || '_isMockFunction' in fn) return false
  if (fn.name !== 'fetch') return false
  let src: string
  try {
    src = Function.prototype.toString.call(fn)
  } catch (_error) {
    return false
  }
  return (
    /\[\s*native code\s*\]/.test(src) ||
    /require\(\s*['"]internal\/deps\/undici\/undici['"]\s*\)/.test(src) ||
    (/\bfetchImpl\s*\(/.test(src) && /\bappendFetchStackTrace\b/.test(src))
  )
}

/** Options for {@link renderApp}. */
export interface RenderAppOptions {
  /**
   * Initialize Molecule providers (`setupProviders()`) before mounting when the
   * UI ClassMap bond is not yet registered. Defaults to `true`.
   */
  setupProviders?: boolean
}

/** Session seed accepted by {@link renderRoute} when simulating an authenticated user. */
export interface RenderRouteSession {
  user: { id: string; email?: string; name?: string; [key: string]: unknown }
  accessToken: string
  refreshToken?: string | null
}

/** Outgoing request metadata passed to {@link MockFetchHandler}. */
export interface MockFetchRequest {
  method: string
  url: string
  init?: RequestInit
}

/** JSON response descriptor accepted by {@link mockFetch} and {@link RenderRouteOptions.fetch}. */
export interface MockFetchResponse {
  status?: number
  body?: unknown
  headers?: Record<string, string>
}

/**
 * Handler for mocked HTTP requests. Return a `Response`, a {@link MockFetchResponse},
 * or `undefined` to trigger the fail-fast unexpected-request error.
 */
export type MockFetchHandler = (
  request: MockFetchRequest,
) => Response | MockFetchResponse | undefined | Promise<Response | MockFetchResponse | undefined>

/** Route map (`'GET /api/items'`, `'/api/*'`, etc.) or handler for {@link mockFetch}. */
export type MockFetchRoutes =
  MockFetchHandler | Record<string, Response | MockFetchResponse | MockFetchHandler>

/** Controller returned by {@link mockFetch} for inspecting calls and restoring `globalThis.fetch`. */
export interface MockFetchController {
  readonly calls: ReadonlyArray<MockFetchRequest>
  restore: () => void
}

/** Options for {@link renderRoute}. */
export interface RenderRouteOptions extends RenderAppOptions {
  /**
   * Optional auth session to seed before mounting (`null` resets to a clean
   * anonymous session locally with zero network requests). Seeded sessions are
   * cleared locally on `unmount()` without firing a logout request.
   */
  session?: RenderRouteSession | null
  /**
   * Clear the shared `@molecule/app-query` cache before mounting and on `unmount()`.
   * Defaults to `true`.
   */
  clearQueryCache?: boolean
  /**
   * Deterministic HTTP responses for the lifetime of this mount (restored on
   * `unmount()`). When omitted and `globalThis.fetch` has not already been
   * stubbed by the test, unexpected requests fail fast instead of hanging.
   */
  fetch?: MockFetchRoutes
  /** Opt out of the automatic fail-fast fetch guard when `options.fetch` is omitted. */
  allowUnmockedFetch?: boolean
}

/** Options for {@link waitForCondition}. */
export interface WaitForConditionOptions {
  /** Maximum wait duration in milliseconds before failing. Defaults to `2000`. */
  timeoutMs?: number
  /** Polling interval in milliseconds after initial microtask flushes. Defaults to `10`. */
  intervalMs?: number
  /** Optional message included when the condition times out. */
  message?: string
}

/** Handle returned by {@link renderApp} for rerendering and cleanup. */
export interface MountedApp {
  container: HTMLDivElement
  rerender: (element: ReactElement) => Promise<void>
  unmount: () => Promise<void>
}

let providersPromise: Promise<void> | null = null

/** Build a deterministic isolated authenticated session fixture for {@link renderRoute}. */
export function createTestSession(
  overrides?: Partial<RenderRouteSession['user']> & {
    accessToken?: string
    refreshToken?: string | null
  },
): RenderRouteSession {
  const { accessToken, refreshToken, ...userOverrides } = overrides ?? {}
  return {
    user: {
      id: 'test-user-1',
      email: 'test@example.test',
      name: 'Test User',
      ...userOverrides,
    },
    accessToken: accessToken ?? 'test-access-token',
    ...(refreshToken !== undefined ? { refreshToken } : {}),
  }
}

/** Build a JSON `Response` for deterministic HTTP mocks (handles 204/empty bodies cleanly). */
export function jsonResponse(
  body: unknown,
  status = 200,
  headers?: Record<string, string>,
): Response {
  const noBody = status === 204 || status === 205 || status === 304 || body === undefined
  const responseHeaders = new Headers(headers)
  if (!noBody && !responseHeaders.has('content-type')) {
    responseHeaders.set('content-type', 'application/json')
  }
  return new Response(noBody ? null : JSON.stringify(body), {
    status,
    headers: responseHeaders,
  })
}

function matchMockFetchRoute(
  routes: Record<string, Response | MockFetchResponse | MockFetchHandler>,
  method: string,
  url: string,
): Response | MockFetchResponse | MockFetchHandler | undefined {
  let pathname = url
  let pathWithQuery = url
  try {
    const parsed = new URL(url, 'http://localhost')
    pathname = parsed.pathname
    pathWithQuery = `${parsed.pathname}${parsed.search}`
  } catch (_error) {
    // Keep raw URL string when not parseable as a URL.
  }

  for (const key of [
    `${method} ${pathWithQuery}`,
    `${method} ${pathname}`,
    `${method} ${url}`,
    pathWithQuery,
    pathname,
    url,
  ]) {
    if (Object.prototype.hasOwnProperty.call(routes, key)) {
      return routes[key]
    }
  }

  for (const [pattern, entry] of Object.entries(routes)) {
    if (!pattern.endsWith('*')) continue
    const spaceIdx = pattern.indexOf(' ')
    const patternMethod = spaceIdx > 0 ? pattern.slice(0, spaceIdx).toUpperCase() : null
    const rawPrefix = (spaceIdx > 0 ? pattern.slice(spaceIdx + 1) : pattern).slice(0, -1)
    if (patternMethod && patternMethod !== method) continue
    if (
      pathname.startsWith(rawPrefix) ||
      pathWithQuery.startsWith(rawPrefix) ||
      url.startsWith(rawPrefix)
    ) {
      return entry
    }
  }
  return undefined
}

function toMockResponse(value: Response | MockFetchResponse): Response {
  return value instanceof Response
    ? value.clone()
    : jsonResponse(value.body, value.status ?? 200, value.headers)
}

/**
 * Install a deterministic `globalThis.fetch` mock that matches exact or wildcard
 * routes and fails fast on unexpected unmocked requests (avoiding hangs and retry
 * backoffs against closed ports). Always call `restore()` in `finally`/`afterEach`.
 */
export function mockFetch(routes?: MockFetchRoutes): MockFetchController {
  const previousFetch = globalThis.fetch
  const calls: MockFetchRequest[] = []
  let restored = false

  const stub: typeof globalThis.fetch = async (input, init) => {
    const method = (
      init?.method ??
      (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET')
    ).toUpperCase()
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const req: MockFetchRequest = { method, url, init }
    calls.push(req)

    let matched: Response | MockFetchResponse | undefined
    if (typeof routes === 'function') {
      matched = await routes(req)
    } else if (routes) {
      const entry = matchMockFetchRoute(routes, method, url)
      matched = typeof entry === 'function' ? await entry(req) : entry
    }

    if (matched !== undefined) {
      return toMockResponse(matched)
    }

    throw new Error(
      `Unexpected unmocked HTTP request: ${method} ${url}. Pass a response via mockFetch(...) or renderRoute(path, { fetch: ... }).`,
    )
  }

  Reflect.set(globalThis, 'fetch', stub)
  return {
    calls,
    restore(): void {
      if (restored) return
      restored = true
      if (globalThis.fetch === stub) {
        if (previousFetch === undefined) Reflect.deleteProperty(globalThis, 'fetch')
        else Reflect.set(globalThis, 'fetch', previousFetch)
      }
    },
  }
}

function nextMacrotask(delayMs: number): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, delayMs)
  })
}

function usesFakeTimers(): boolean {
  return typeof globalThis.setTimeout === 'function' && 'clock' in globalThis.setTimeout
}

/**
 * Wait for a DOM or state condition inside React `act()` without hardcoded sleep loops.
 * Accepts either a truthy predicate or an assertion callback that throws until ready.
 */
export async function waitForCondition<T>(
  condition: () => T | Promise<T>,
  options?: WaitForConditionOptions,
): Promise<Exclude<T, false | null | undefined>> {
  const timeoutMs = options?.timeoutMs ?? 2_000
  const intervalMs = options?.intervalMs ?? 10
  const started = Date.now()
  const fakeTimers = usesFakeTimers()
  let lastError: unknown
  let microtaskPasses = 0

  for (;;) {
    try {
      let value!: T
      await act(async () => {
        await Promise.resolve()
        value = await condition()
      })
      if (value !== false && value !== null && value !== undefined) {
        return value as Exclude<T, false | null | undefined>
      }
      lastError = undefined
    } catch (error) {
      lastError = error
    }

    const elapsed = Date.now() - started
    if (elapsed >= timeoutMs || (fakeTimers && microtaskPasses >= 12)) {
      if (lastError !== undefined) throw lastError
      const detail = options?.message ? `: ${options.message}` : ''
      throw new Error(`Condition not met within ${timeoutMs}ms${detail}`)
    }

    if (microtaskPasses < 6 || fakeTimers) {
      microtaskPasses += 1
      await act(async () => {
        await Promise.resolve()
      })
    } else {
      await act(async () => {
        await nextMacrotask(intervalMs)
      })
    }
  }
}

async function ensureProviders(): Promise<void> {
  if (hasClassMap()) return
  if (!providersPromise) {
    providersPromise = (async () => {
      const bonds = await import('../bonds/index.js')
      if (typeof bonds.setupProviders === 'function') {
        await bonds.setupProviders()
      }
    })().finally(() => {
      providersPromise = null
    })
  }
  await providersPromise
}

/**
 * Clear the shared `@molecule/app-query` cache when bonded so cached responses
 * cannot bleed across tests. Safe to call when `@molecule/app-query` is not installed.
 */
export async function clearQueryCache(): Promise<void> {
  const queryPackage = '@molecule/app-query'
  try {
    const mod = (await import(/* @vite-ignore */ queryPackage)) as {
      hasProvider?: () => boolean
      getQueryClient?: () => { clear?: () => void }
    }
    if (mod.hasProvider?.()) {
      mod.getQueryClient?.().clear?.()
    }
  } catch (_error) {
    // @molecule/app-query is optional; skip when not installed.
  }
}

{{#feature auth}}
async function resetLocalAuthSession(client: {
  setUser?: (user: null) => void
  setAccessToken?: (token: string | null) => void
  logout?: () => Promise<void>
}): Promise<void> {
  // Clear auth state and token storage locally without firing POST /users/logout over fetch.
  if (typeof client.setUser === 'function') {
    client.setUser(null)
    client.setAccessToken?.(null)
    return
  }
  await client.logout?.().catch(() => {})
}

{{/feature}}
/**
 * Mount a React element into an attached jsdom container inside `act()`.
 * Lazily initializes Molecule providers when `!hasClassMap()`.
 * Note: `@molecule/app-http` retries eligible 503 responses twice, so error-state
 * `fetch` stubs should keep returning 500/503 until the Retry button is clicked.
 */
export async function renderApp(
  element: ReactElement,
  options?: RenderAppOptions,
): Promise<MountedApp> {
  if (options?.setupProviders !== false) {
    await ensureProviders()
  }
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(element)
  })
  return {
    container,
    async rerender(next: ReactElement): Promise<void> {
      await act(async () => {
        root.render(next)
      })
    },
    async unmount(): Promise<void> {
      await act(async () => {
        root.unmount()
      })
      container.remove()
    },
  }
}

/**
 * Mount the real routed `<App />` inside `<MemoryRouter>` with Molecule providers,
 * `AppLayout`, and route guards (when auth is enabled). Clears `@molecule/app-query`
 * cache before mounting and on `unmount()`, isolates auth sessions locally without
 * network logout calls, and fails fast on unexpected unmocked `fetch` requests.
 */
export async function renderRoute(
  initialPath = '/',
  options?: RenderRouteOptions,
): Promise<MountedApp> {
  if (options?.setupProviders !== false) {
    await ensureProviders()
  }
  const shouldClearQuery = options?.clearQueryCache !== false
  if (shouldClearQuery) {
    await clearQueryCache()
  }
  let fetchGuard: MockFetchController | null = null
  if (options?.fetch !== undefined) {
    fetchGuard = mockFetch(options.fetch)
  } else if (
    !options?.allowUnmockedFetch &&
    (globalThis.fetch === undefined || isUnstubbedNativeFetch(globalThis.fetch))
  ) {
    fetchGuard = mockFetch()
  }
  try {
    const [{ MemoryRouter }, { App, AppRoot, routes }, { AppLayout }] = await Promise.all([
      import('@molecule/app-routing-react-router'),
      import('../App.js'),
      import('../components/AppLayout.js'),
    ])
{{#feature auth}}
    const [{ RouteAccess }, { authClient }] = await Promise.all([
      import('../components/AuthGuard.js'),
      import('../bonds/index.js'),
    ])
    const session = options?.session
    const seededSession = Boolean(session)
    if (session) {
      await act(async () => {
        authClient.setSession(session)
      })
    } else if (session === null) {
      await act(async () => {
        await resetLocalAuthSession(authClient)
      })
    } else if (!authClient.getState().initialized) {
      await act(async () => {
        await authClient.initialize().catch(() => {})
      })
    }
    let mounted: MountedApp
    try {
      mounted = await renderApp(
        <MemoryRouter initialEntries={[initialPath]}>
          <AppRoot>
            <AppLayout routes={routes}>
              <RouteAccess routes={routes}>
                <App />
              </RouteAccess>
            </AppLayout>
          </AppRoot>
        </MemoryRouter>,
        { setupProviders: false },
      )
    } catch (error) {
      if (seededSession) {
        await act(async () => {
          await resetLocalAuthSession(authClient)
        })
      }
      throw error
    }
{{/feature}}
{{^feature auth}}
    const mounted = await renderApp(
      <MemoryRouter initialEntries={[initialPath]} signInPath={false}>
        <AppRoot>
          <AppLayout routes={routes}>
            <App />
          </AppLayout>
        </AppRoot>
      </MemoryRouter>,
      { setupProviders: false },
    )
{{/feature}}
    return {
      container: mounted.container,
      rerender: mounted.rerender,
      async unmount(): Promise<void> {
        try {
          await mounted.unmount()
        } finally {
{{#feature auth}}
          if (seededSession) {
            await act(async () => {
              await resetLocalAuthSession(authClient)
            })
          }
{{/feature}}
          if (shouldClearQuery) {
            await clearQueryCache()
          }
          fetchGuard?.restore()
        }
      },
    }
  } catch (error) {
    fetchGuard?.restore()
    throw error
  }
}

/** Alias of {@link renderApp} kept for full-stack overlay tests. */
export const mountApp = renderApp
