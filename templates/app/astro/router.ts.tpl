import {
  createHistoryRouter,
  createMemoryRouter,
  fromHistoryStateRecord,
  type NavigationAction,
  parseLocation,
  type RouteLocation,
  type Router,
  type RouterHistory,
  setRouter,
  toHistoryStateRecord,
} from '@molecule/app-routing'

const ENTRY_KEY = '__moleculeKey'
const NAV_STATE_KEY = '__moleculeAstroNavState'

const newKey = (): string => Math.random().toString(36).slice(2)

function normalizePath(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, '') : path || '/'
}

function consumeTransferredState(pathname: string): unknown {
  if (typeof window === 'undefined') return undefined
  try {
    const raw = window.sessionStorage.getItem(NAV_STATE_KEY)
    if (!raw) return undefined
    window.sessionStorage.removeItem(NAV_STATE_KEY)
    const parsed = JSON.parse(raw) as { pathname?: unknown; state?: unknown }
    if (
      typeof parsed.pathname === 'string' &&
      normalizePath(parsed.pathname) === normalizePath(pathname)
    ) {
      return parsed.state
    }
  } catch (_error) {
    // Session storage may be unavailable in restricted contexts.
  }
  return undefined
}

function storeTransferredState(pathname: string, state: unknown): void {
  if (typeof window === 'undefined' || state === undefined) return
  try {
    window.sessionStorage.setItem(
      NAV_STATE_KEY,
      JSON.stringify({ pathname: normalizePath(pathname), state }),
    )
  } catch (_error) {
    // Session storage may be unavailable in restricted contexts.
  }
}

function readBrowserEntry(): { key: string; state: unknown } {
  const raw: unknown = window.history.state
  if (raw === null || typeof raw !== 'object' || !(ENTRY_KEY in raw)) {
    return { key: 'default', state: raw ?? undefined }
  }
  const rest = Object.fromEntries(Object.entries(raw).filter(([name]) => name !== ENTRY_KEY))
  return {
    key: String((raw as Record<string, unknown>)[ENTRY_KEY]),
    state: fromHistoryStateRecord(Object.keys(rest).length > 0 ? rest : undefined),
  }
}

function createAstroBrowserHistory(): RouterHistory {
  const listeners = new Set<(action?: NavigationAction) => void>()
  const emit = (action: NavigationAction): void => {
    for (const listener of [...listeners]) listener(action)
  }

  const transferred = consumeTransferredState(window.location.pathname)
  if (transferred !== undefined) {
    const entry = { ...toHistoryStateRecord(transferred), [ENTRY_KEY]: newKey() }
    window.history.replaceState(entry, '', window.location.href)
  }

  let lastHref = window.location.href
  let cachedLocation: { href: string; rawState: unknown; value: RouteLocation } | null = null

  const location = (): RouteLocation => {
    const href = window.location.href
    const rawState: unknown = window.history.state
    if (cachedLocation && cachedLocation.href === href && cachedLocation.rawState === rawState) {
      return cachedLocation.value
    }
    const { key, state } = readBrowserEntry()
    const value: RouteLocation = {
      pathname: window.location.pathname || '/',
      search: window.location.search,
      hash: window.location.hash,
      state,
      key,
    }
    cachedLocation = { href, rawState, value }
    return value
  }

  const commit = (path: string, state: unknown, action: 'push' | 'replace'): void => {
    const parsed = parseLocation(path)
    const currentPath = normalizePath(window.location.pathname)
    const nextPath = normalizePath(parsed.pathname)
    const url = parsed.pathname + parsed.search + parsed.hash

    if (currentPath !== nextPath) {
      storeTransferredState(parsed.pathname, state)
      if (action === 'replace') window.location.replace(url)
      else window.location.assign(url)
      return
    }

    const entry = { ...toHistoryStateRecord(state), [ENTRY_KEY]: newKey() }
    if (action === 'replace') window.history.replaceState(entry, '', url)
    else window.history.pushState(entry, '', url)
    lastHref = window.location.href
    cachedLocation = null
    emit(action)
  }

  const onPop = (): void => {
    if (window.location.href === lastHref) return
    lastHref = window.location.href
    cachedLocation = null
    emit('pop')
  }
  window.addEventListener('popstate', onPop)

  return {
    location,
    push: (path, state) => commit(path, state, 'push'),
    replace: (path, state) => commit(path, state, 'replace'),
    go: (delta) => window.history.go(delta),
    listen: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    createHref: (path) => path,
    destroy: () => {
      listeners.clear()
      window.removeEventListener('popstate', onPop)
    },
  }
}

let browserRouter: Router | null = null

/**
 * Return the Astro router for the current runtime: a per-render memory router during SSR
 * (initialized to `initialPath`) and a bonded MPA-aware History router in the browser.
 */
export function getAstroRouter(initialPath = '/'): Router {
  if (typeof window === 'undefined') {
    return createMemoryRouter({ initialEntries: [initialPath || '/'] })
  }
  if (!browserRouter) {
    browserRouter = createHistoryRouter(createAstroBrowserHistory())
    setRouter(browserRouter)
  }
  return browserRouter
}
