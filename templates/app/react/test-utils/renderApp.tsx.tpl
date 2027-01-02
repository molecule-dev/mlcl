/**
 * App jsdom test helpers (import directly; no need to read the full file):
 * - `renderRoute(initialPath = '/', { session?, fetch?, clearQueryCache? = true, setupProviders? = true, allowUnmockedFetch? })`:
 *   automatically runs `setupProviders()`, clears `@molecule/app-query` cache before mount and on
 *   `unmount()`, resets auth locally on `unmount()` without network calls, and installs a fail-fast
 *   `mockFetch()` guard. Returns `Promise<MountedApp>` (`{ container, rerender, unmount }`).
 * - `renderApp(element, { setupProviders? = true })`: mounts any React element with auto provider init.
 * - `createTestSession(overrides?)`, `jsonResponse(body, status = 200, headers?)`,
 *   `mockFetch(routes?)` (passes `parsedUrl`, `pathname`, `searchParams`, and raw `url` to handlers
 *   and tracks `errors`),
 *   `waitForCondition(fn, { timeoutMs?, message?, container?, allowFetchHandlerErrors? })`,
 *   `clearQueryCache()`, `cleanupMountedApps()`.
 *
 * @module
 */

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
  parsedUrl: URL
  pathname: string
  searchParams: URLSearchParams
  init?: RequestInit
}

/** Error recorded when a {@link MockFetchHandler} throws or an unmocked request fires. */
export interface MockFetchHandlerError {
  readonly method: string
  readonly url: string
  readonly error: unknown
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
  readonly pending: ReadonlyArray<MockFetchRequest>
  readonly errors: ReadonlyArray<MockFetchHandlerError>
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
  /** Optional DOM container to summarize in timeout diagnostics (defaults to the active mount or `document.body`). */
  container?: ParentNode | null
  /**
   * When `true`, suppress immediate failure when an active {@link mockFetch} handler throws
   * while waiting for the condition. Defaults to `false`.
   */
  allowFetchHandlerErrors?: boolean
}

/** Handle returned by {@link renderApp} for rerendering and cleanup. */
export interface MountedApp {
  container: HTMLDivElement
  rerender: (element: ReactElement) => Promise<void>
  unmount: () => Promise<void>
}

interface FetchTrackerState {
  readonly pending: MockFetchRequest[]
  readonly recent: Array<{ method: string; url: string; outcome: string }>
  readonly handlerErrors: MockFetchHandlerError[]
  readonly acknowledgedErrors: WeakSet<MockFetchHandlerError>
  lastAcknowledgedAlertSignature: string
}

let providersPromise: Promise<void> | null = null
const activeMounts = new Set<MountedApp>()
const activeMountOrder: MountedApp[] = []
const activeFetchTrackers: FetchTrackerState[] = []
let activeRoutePath: string | null = null

function trackMount(handle: MountedApp): void {
  activeMounts.add(handle)
  activeMountOrder.push(handle)
}

function untrackMount(handle: MountedApp): void {
  activeMounts.delete(handle)
  const idx = activeMountOrder.lastIndexOf(handle)
  if (idx !== -1) activeMountOrder.splice(idx, 1)
}

/**
 * Unmount all currently tracked {@link renderApp} and {@link renderRoute} mounts
 * (in reverse mount order). Safe to call in `afterEach` for strict test isolation.
 */
export async function cleanupMountedApps(): Promise<void> {
  const handles = [...activeMountOrder].reverse()
  let firstError: unknown
  for (const handle of handles) {
    try {
      await handle.unmount()
    } catch (error) {
      if (firstError === undefined) firstError = error
    }
  }
  activeRoutePath = null
  if (firstError !== undefined) throw firstError
}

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

function resolveMockFetchBaseUrl(): string {
  try {
    const href = globalThis.location?.href
    if (typeof href === 'string' && href) {
      const candidate = new URL(href)
      if (candidate.protocol === 'http:' || candidate.protocol === 'https:') {
        return candidate.href
      }
    }
  } catch (_error) {
    // Fall back to http://localhost when globalThis.location is absent or non-HTTP.
  }
  return 'http://localhost'
}

/**
 * Parse a relative or absolute request URL for {@link mockFetch}. Relative URLs resolve
 * against `globalThis.location.href` when it is an HTTP(S) URL, otherwise `http://localhost`.
 * Absolute URLs (including authenticated URLs and query strings) are preserved intact.
 */
function parseMockFetchUrl(rawUrl: string): URL {
  return new URL(rawUrl, resolveMockFetchBaseUrl())
}

function matchMockFetchRoute(
  routes: Record<string, Response | MockFetchResponse | MockFetchHandler>,
  method: string,
  url: string,
): Response | MockFetchResponse | MockFetchHandler | undefined {
  let pathname = url
  let pathWithQuery = url
  try {
    const parsed = parseMockFetchUrl(url)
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
  const tracker: FetchTrackerState = {
    pending: [],
    recent: [],
    handlerErrors: [],
    acknowledgedErrors: new WeakSet<MockFetchHandlerError>(),
    lastAcknowledgedAlertSignature: '',
  }
  activeFetchTrackers.push(tracker)
  let restored = false

  const recordRecent = (method: string, url: string, outcome: string): void => {
    tracker.recent.push({ method, url, outcome })
    if (tracker.recent.length > 8) tracker.recent.shift()
  }

  const stub: typeof globalThis.fetch = async (input, init) => {
    const method = (
      init?.method ??
      (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET')
    ).toUpperCase()
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const parsedUrl = parseMockFetchUrl(url)
    const req: MockFetchRequest = {
      method,
      url,
      parsedUrl,
      pathname: parsedUrl.pathname,
      searchParams: parsedUrl.searchParams,
      init,
    }
    calls.push(req)
    tracker.pending.push(req)

    try {
      let matched: Response | MockFetchResponse | undefined
      if (typeof routes === 'function') {
        matched = await routes(req)
      } else if (routes) {
        const entry = matchMockFetchRoute(routes, method, url)
        matched = typeof entry === 'function' ? await entry(req) : entry
      }

      if (matched !== undefined) {
        const response = toMockResponse(matched)
        recordRecent(method, url, String(response.status))
        return response
      }

      recordRecent(method, url, 'UNMOCKED')
      throw new Error(
        `Unexpected unmocked HTTP request: ${method} ${url}. Pass a response via mockFetch(...) or renderRoute(path, { fetch: ... }).`,
      )
    } catch (error) {
      tracker.handlerErrors.push({ method, url, error })
      if (!(
        error instanceof Error && error.message.startsWith('Unexpected unmocked HTTP request:')
      )) {
        recordRecent(
          method,
          url,
          `ERROR(${error instanceof Error ? error.message : String(error)})`,
        )
      }
      throw error
    } finally {
      const pendingIdx = tracker.pending.indexOf(req)
      if (pendingIdx !== -1) tracker.pending.splice(pendingIdx, 1)
    }
  }

  Reflect.set(globalThis, 'fetch', stub)
  return {
    calls,
    pending: tracker.pending,
    errors: tracker.handlerErrors,
    restore(): void {
      if (restored) return
      restored = true
      const trackerIdx = activeFetchTrackers.lastIndexOf(tracker)
      if (trackerIdx !== -1) activeFetchTrackers.splice(trackerIdx, 1)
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

function collapseDiagnosticText(raw: string | null | undefined, maxLen: number): string {
  const normalized = (raw ?? '').replace(/\s+/g, ' ').trim()
  if (!normalized) return ''
  return normalized.length > maxLen ? `${normalized.slice(0, maxLen - 3)}...` : normalized
}

async function resolveDiagnosticRoute(): Promise<string> {
  const routingPackage = '@molecule/app-routing'
  try {
    const mod = (await import(/* @vite-ignore */ routingPackage)) as {
      hasProvider?: () => boolean
      getRouter?: () => { getLocation?: () => { pathname?: string; search?: string } }
    }
    if (mod.hasProvider?.()) {
      const loc = mod.getRouter?.().getLocation?.()
      if (loc?.pathname) return `${loc.pathname}${loc.search ?? ''}`
    }
  } catch (_error) {
    // @molecule/app-routing is optional or unbonded in raw component tests.
  }
  if (activeRoutePath) return activeRoutePath
  try {
    const loc = globalThis.location
    if (loc && typeof loc.pathname === 'string' && loc.pathname) {
      return `${loc.pathname}${typeof loc.search === 'string' ? loc.search : ''}`
    }
  } catch (_error) {
    // Ignore absent global location.
  }
  return '(unknown)'
}

async function collectWaitDiagnostics(explicitContainer?: ParentNode | null): Promise<string> {
  const parts: string[] = []
  parts.push(`route=${await resolveDiagnosticRoute()}`)
  parts.push(`mounts=${activeMounts.size}`)

  const tracker = activeFetchTrackers[activeFetchTrackers.length - 1]
  if (tracker) {
    if (tracker.pending.length > 0) {
      const pendingList = tracker.pending
        .slice(0, 4)
        .map((req) => `${req.method} ${req.url}`)
        .join(', ')
      parts.push(`pendingFetches=${tracker.pending.length} [${pendingList}]`)
    } else {
      parts.push('pendingFetches=0')
    }
    if (tracker.recent.length > 0) {
      const recentList = tracker.recent
        .slice(-5)
        .map((entry) => `${entry.method} ${entry.url}->${entry.outcome}`)
        .join(', ')
      parts.push(`recentFetches=[${recentList}]`)
    }
  }

  const latestMount = activeMountOrder[activeMountOrder.length - 1]
  const fallbackBody =
    typeof document !== 'undefined' && document && typeof document.body === 'object'
      ? (document.body as ParentNode | null)
      : null
  const rootNode = explicitContainer ?? latestMount?.container ?? fallbackBody
  if (rootNode && typeof rootNode === 'object') {
    if (typeof rootNode.querySelectorAll === 'function') {
      try {
        const alerts = [...rootNode.querySelectorAll('[role="alert"]')]
          .map((el) => collapseDiagnosticText(el.textContent, 80))
          .filter(Boolean)
        if (alerts.length > 0) {
          parts.push(`alerts=${JSON.stringify(alerts.slice(0, 3))}`)
        }
        const loadingCount = rootNode.querySelectorAll(
          '[aria-busy="true"], [data-mol-loading], [role="progressbar"]',
        ).length
        if (loadingCount > 0) {
          parts.push(`loading=${loadingCount}`)
        }
        const headings = [...rootNode.querySelectorAll('h1, h2')]
          .map((el) => collapseDiagnosticText(el.textContent, 60))
          .filter(Boolean)
        if (headings.length > 0) {
          parts.push(`headings=${JSON.stringify(headings.slice(0, 3))}`)
        }
      } catch (_error) {
        // Ignore minimal non-DOM test stubs.
      }
    }
    const text =
      'textContent' in rootNode && typeof rootNode.textContent === 'string'
        ? collapseDiagnosticText(rootNode.textContent, 220)
        : ''
    parts.push(`dom=${JSON.stringify(text || '(empty)')}`)
  }

  return `Diagnostics: ${parts.join('; ')}`
}

function findUnhandledFetchHandlerError(): MockFetchHandlerError | undefined {
  for (let i = activeFetchTrackers.length - 1; i >= 0; i -= 1) {
    const tracker = activeFetchTrackers[i]!
    for (const entry of tracker.handlerErrors) {
      if (!tracker.acknowledgedErrors.has(entry)) {
        return entry
      }
    }
  }
  return undefined
}

function readRenderedAlertSignature(explicitContainer?: ParentNode | null): string {
  const latestMount = activeMountOrder[activeMountOrder.length - 1]
  const fallbackBody =
    typeof document !== 'undefined' && document && typeof document.body === 'object'
      ? (document.body as ParentNode | null)
      : null
  const rootNode = explicitContainer ?? latestMount?.container ?? fallbackBody
  if (
    !rootNode ||
    typeof rootNode !== 'object' ||
    typeof rootNode.querySelectorAll !== 'function'
  ) {
    return ''
  }
  try {
    return [...rootNode.querySelectorAll('[role="alert"]')]
      .map((el) => collapseDiagnosticText(el.textContent, 80))
      .filter(Boolean)
      .join('\0')
  } catch (_error) {
    return ''
  }
}

function valueObservesHandlerError(value: unknown, entry: MockFetchHandlerError): boolean {
  if (value === entry.error) return true
  const causeMessage =
    entry.error instanceof Error ? entry.error.message.trim() : String(entry.error).trim()
  if (typeof value === 'string') {
    return causeMessage.length > 0 && value.includes(causeMessage)
  }
  if (value && typeof value === 'object') {
    if (
      'getAttribute' in value &&
      typeof value.getAttribute === 'function' &&
      value.getAttribute('role') === 'alert'
    ) {
      return true
    }
    if (
      'textContent' in value &&
      typeof value.textContent === 'string' &&
      causeMessage.length > 0 &&
      value.textContent.includes(causeMessage)
    ) {
      return true
    }
  }
  return false
}

function acknowledgeObservedFetchHandlerErrors(
  value: unknown,
  options?: WaitForConditionOptions,
): void {
  if (activeFetchTrackers.length === 0) return
  const activeTracker = activeFetchTrackers[activeFetchTrackers.length - 1]!
  const alertSignature = readRenderedAlertSignature(options?.container)
  if (!alertSignature) {
    activeTracker.lastAcknowledgedAlertSignature = ''
  }
  const hasNewRenderedAlert =
    alertSignature.length > 0 && alertSignature !== activeTracker.lastAcknowledgedAlertSignature
  const allowActiveTrackerErrors = Boolean(options?.allowFetchHandlerErrors) || hasNewRenderedAlert
  if (hasNewRenderedAlert) {
    activeTracker.lastAcknowledgedAlertSignature = alertSignature
  }
  for (const tracker of activeFetchTrackers) {
    for (const entry of tracker.handlerErrors) {
      if (tracker.acknowledgedErrors.has(entry)) continue
      if (
        (allowActiveTrackerErrors && tracker === activeTracker) ||
        valueObservesHandlerError(value, entry)
      ) {
        tracker.acknowledgedErrors.add(entry)
      }
    }
  }
}

/**
 * Wait for a DOM or state condition inside React `act()` without hardcoded sleep loops.
 * Accepts either a truthy predicate or an assertion callback that throws until ready.
 * Surfaces thrown {@link mockFetch} handler errors immediately once microtasks settle
 * (unless `allowFetchHandlerErrors: true`), and includes route, active-mount, fetch,
 * alert, loading, and DOM diagnostics on failure.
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
  let zeroTicked = false

  for (;;) {
    try {
      let value!: T
      await act(async () => {
        await Promise.resolve()
        value = await condition()
      })
      if (value !== false && value !== null && value !== undefined) {
        acknowledgeObservedFetchHandlerErrors(value, options)
        return value as Exclude<T, false | null | undefined>
      }
      lastError = undefined
    } catch (error) {
      lastError = error
    }

    if (!options?.allowFetchHandlerErrors && (microtaskPasses >= 2 || zeroTicked)) {
      const handlerError = findUnhandledFetchHandlerError()
      if (handlerError) {
        const diagnostics = await collectWaitDiagnostics(options?.container)
        const detail = options?.message ? ` while waiting (${options.message})` : ''
        const causeMessage =
          handlerError.error instanceof Error
            ? handlerError.error.message
            : String(handlerError.error)
        throw new Error(
          `Mock fetch handler threw during ${handlerError.method} ${handlerError.url}${detail}: ${causeMessage}\n${diagnostics}`,
          { cause: handlerError.error },
        )
      }
    }

    const elapsed = Date.now() - started
    if (elapsed >= timeoutMs || (fakeTimers && microtaskPasses >= 24)) {
      const diagnostics = await collectWaitDiagnostics(options?.container)
      const detail = options?.message ? `: ${options.message}` : ''
      if (lastError instanceof Error) {
        throw new Error(`${lastError.message}\n${diagnostics}`, { cause: lastError })
      }
      if (lastError !== undefined) {
        throw new Error(
          `Condition failed within ${timeoutMs}ms${detail}: ${String(lastError)}\n${diagnostics}`,
        )
      }
      throw new Error(`Condition not met within ${timeoutMs}ms${detail}\n${diagnostics}`)
    }

    if (fakeTimers) {
      microtaskPasses += 1
      await act(async () => {
        await Promise.resolve()
        await Promise.resolve()
      })
    } else if (microtaskPasses < 4) {
      microtaskPasses += 1
      await act(async () => {
        await Promise.resolve()
      })
    } else if (!zeroTicked) {
      zeroTicked = true
      await act(async () => {
        await nextMacrotask(0)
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
  let unmounted = false
  try {
    await act(async () => {
      root.render(element)
    })
    await act(async () => {
      await Promise.resolve()
    })
  } catch (error) {
    try {
      await act(async () => {
        root.unmount()
      })
    } catch (_unmountError) {
      // Preserve the original render error.
    }
    container.remove()
    throw error
  }
  const handle: MountedApp = {
    container,
    async rerender(next: ReactElement): Promise<void> {
      if (unmounted) {
        throw new Error('Cannot rerender an unmounted MountedApp instance.')
      }
      await act(async () => {
        root.render(next)
      })
      await act(async () => {
        await Promise.resolve()
      })
    },
    async unmount(): Promise<void> {
      if (unmounted) return
      unmounted = true
      try {
        await act(async () => {
          root.unmount()
        })
      } finally {
        container.remove()
        untrackMount(handle)
      }
    },
  }
  trackMount(handle)
  return handle
}

/**
 * Mount the real routed `<App />` inside `<MemoryRouter>` with Molecule providers,
 * `AppLayout`, and route guards (when auth is enabled). Clears `@molecule/app-query`
 * cache before mounting and on `unmount()`, resets auth sessions locally on `unmount()`
 * without network logout calls, and fails fast on unexpected unmocked `fetch` requests.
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
  const previousRoutePath = activeRoutePath
  activeRoutePath = initialPath
  try {
    const [{ MemoryRouter }, appModule, { AppLayout }] = await Promise.all([
      import('@molecule/app-routing-react-router'),
      import('../App.js'),
      import('../components/AppLayout.js'),
    ])
    const { App, AppRoot, routes } = appModule
{{#feature auth}}
    const { appPrivateViews } = appModule
    const [{ RouteAccess }, { authClient }] = await Promise.all([
      import('../components/AuthGuard.js'),
      import('../bonds/index.js'),
    ])
    const session = options?.session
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
              <RouteAccess routes={routes} views={appPrivateViews}>
                <App />
              </RouteAccess>
            </AppLayout>
          </AppRoot>
        </MemoryRouter>,
        { setupProviders: false },
      )
    } catch (error) {
      await act(async () => {
        await resetLocalAuthSession(authClient)
      })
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
    untrackMount(mounted)
    let routeUnmounted = false
    const routeHandle: MountedApp = {
      container: mounted.container,
      rerender: mounted.rerender,
      async unmount(): Promise<void> {
        if (routeUnmounted) return
        routeUnmounted = true
        try {
          await mounted.unmount()
        } finally {
          untrackMount(routeHandle)
          if (activeRoutePath === initialPath) {
            activeRoutePath = previousRoutePath
          }
{{#feature auth}}
          // Always clear local auth state on unmount so a session seeded or created
          // via login/signup inside one test never leaks into the next test.
          await act(async () => {
            await resetLocalAuthSession(authClient)
          })
{{/feature}}
          if (shouldClearQuery) {
            await clearQueryCache()
          }
          fetchGuard?.restore()
        }
      },
    }
    trackMount(routeHandle)
    return routeHandle
  } catch (error) {
    if (activeRoutePath === initialPath) {
      activeRoutePath = previousRoutePath
    }
    fetchGuard?.restore()
    throw error
  }
}

/** Alias of {@link renderApp} kept for full-stack overlay tests. */
export const mountApp = renderApp
