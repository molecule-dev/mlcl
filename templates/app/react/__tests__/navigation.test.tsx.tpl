// @vitest-environment jsdom
/**
 * Routed shell and navigation integration tests using `renderRoute(...)` with
 * deterministic mocked HTTP responses (no live server, no `setTimeout` sleeps).
 * Reuse `renderRoute(path, { session: createTestSession(...), fetch })` and
 * `waitForCondition(...)` when adding domain page flow tests.
 */
import { act } from 'react'
import { expect, it } from 'vitest'

{{#feature auth}}
import { getRouter } from '@molecule/app-routing'

import { routes } from '../App.js'
import { authClient } from '../bonds/index.js'
import type { AppRoute } from '../components/AuthGuard.js'
import {
  createTestSession,
  jsonResponse,
  type MockFetchRequest,
  renderRoute,
  waitForCondition,
} from '../test-utils/renderApp.js'

const AUTH_PATHS = new Set(['/login', '/signup', '/forgot-password', '/reset-password'])

function joinRoutePath(parentPath: string, childPath: string | undefined): string | null {
  if (!childPath) return null
  if (childPath.startsWith('/')) return childPath
  const base = parentPath.endsWith('/') ? parentPath.slice(0, -1) : parentPath
  return `${base}/${childPath}`
}

function findRoutePathByAccess(
  list: readonly AppRoute[],
  target: 'public' | 'private',
): string | null {
  const search = (
    entries: readonly AppRoute[],
    parentAccess: 'public' | 'private' | undefined,
    parentPath: string,
    allowParameterized: boolean,
    allowWildcard: boolean,
  ): string | null => {
    for (const route of entries) {
      const effective = parentAccess === 'private' ? 'private' : route.access
      const resolvedPath =
        joinRoutePath(parentPath, route.path) ?? (route.index ? parentPath || '/' : null)
      const hasPublicQueryGate =
        target === 'public' &&
        Boolean(route.publicQuery && Object.keys(route.publicQuery).length > 0)
      if (
        effective === target &&
        resolvedPath &&
        resolvedPath.startsWith('/') &&
        (allowWildcard || !resolvedPath.includes('*')) &&
        !hasPublicQueryGate &&
        (allowParameterized || !resolvedPath.includes(':')) &&
        !AUTH_PATHS.has(resolvedPath)
      ) {
        return resolvedPath.replace(/:[^/]+/g, 'test-id').replace(/\*+/g, 'private-check')
      }
      if (route.children) {
        const nextParent = resolvedPath && !resolvedPath.includes('*') ? resolvedPath : parentPath
        const nested = search(
          route.children,
          effective,
          nextParent,
          allowParameterized,
          allowWildcard,
        )
        if (nested) return nested
      }
    }
    return null
  }
  return (
    search(list, undefined, '', false, false) ??
    search(list, undefined, '', true, false) ??
    (target === 'private' ? search(list, undefined, '', true, true) : null)
  )
}

function hasPublicWildcardRoute(
  list: readonly AppRoute[],
  parentAccess?: 'public' | 'private',
): boolean {
  for (const route of list) {
    const effective = parentAccess === 'private' ? 'private' : route.access
    if (effective === 'public' && route.path && route.path.includes('*')) return true
    if (route.children && hasPublicWildcardRoute(route.children, effective)) return true
  }
  return false
}

function defaultGetResponse(pathname: string): Response {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  if (/\/(?:[a-z0-9-]+-)?counts?$/i.test(normalized)) {
    return jsonResponse({ count: 0, total: 0 })
  }
  if (/\/(?:tags|categories|labels|suggestions|options)$/i.test(normalized)) {
    return jsonResponse([])
  }
  return jsonResponse({ data: [], total: 0, limit: 20, offset: 0 })
}

// Deterministic HTTP responses for navigation smoke tests so routes querying API
// resources on mount settle immediately without hitting a live server.
function navigationFetch({ method, url, init }: MockFetchRequest): Response {
  const pathname = new URL(url, 'http://localhost').pathname
  if (method === 'POST' && /\/users\/log-?out$/i.test(pathname)) {
    return jsonResponse({ ok: true })
  }
  if (method === 'GET' && /\/users\/me$/i.test(pathname)) {
    const authHeader = new Headers(init?.headers).get('authorization')
    return authHeader
      ? jsonResponse({ user: { id: 'nav-test-user', email: 'nav@example.test' } })
      : jsonResponse({ error: 'Unauthorized' }, 401)
  }
  if (method === 'GET') {
    return defaultGetResponse(pathname)
  }
  return jsonResponse({ ok: true })
}

it('enforces private route redirects and hides redundant header auth chrome on /login', async () => {
  const privatePath = findRoutePathByAccess(routes, 'private')
  const startPath = privatePath ?? (hasPublicWildcardRoute(routes) ? '/login' : '/private-check')
  const mounted = await renderRoute(startPath, {
    session: null,
    fetch: navigationFetch,
  })
  const { container: host } = mounted
  try {
    const header = host.querySelector('header')
    expect(getRouter().getLocation().pathname).toBe('/login')
    if (privatePath === '/') {
      expect(header?.querySelector('nav li a[href="/"]')).toBeNull()
    }
    expect(header?.querySelectorAll('a[href="/login"]')).toHaveLength(0)
    expect(header?.querySelectorAll('a[href="/signup"]')).toHaveLength(0)
    expect(host.querySelectorAll('button[data-mol-id="user-menu"]')).toHaveLength(0)
  } finally {
    await mounted.unmount()
  }
})

it('shows header auth actions on public routes and renders the authenticated shell', async () => {
  const privatePath = findRoutePathByAccess(routes, 'private')
  const publicPath = findRoutePathByAccess(routes, 'public') ?? '/public'
  const publicView = await renderRoute(publicPath, { session: null, fetch: navigationFetch })
  try {
    const publicHeader = publicView.container.querySelector('header')
    if (privatePath === '/') {
      expect(publicHeader?.querySelector('nav li a[href="/"]')).toBeNull()
    }
    expect(publicHeader?.querySelectorAll('a[href="/login"]')).toHaveLength(1)
    expect(publicHeader?.querySelectorAll('a[href="/signup"]')).toHaveLength(1)
  } finally {
    await publicView.unmount()
  }

  const authedView = await renderRoute('/other', {
    session: createTestSession({ id: 'nav-test-user', email: 'nav@example.test' }),
    fetch: navigationFetch,
  })
  const { container: host } = authedView
  try {
    const navLink =
      host.querySelector<HTMLAnchorElement>('nav li a[href="/"]') ??
      host.querySelector<HTMLAnchorElement>('header nav a[href^="/"]')
{{#feature settings}}
    expect(host.querySelectorAll('button[data-mol-id="user-menu"]')).toHaveLength(1)
{{/feature}}
{{^feature settings}}
    expect(host.querySelectorAll('button[data-mol-id="log-out"]')).toHaveLength(1)
{{/feature}}
    if (!navLink) throw new Error('Expected at least one primary navigation link to render.')
    const targetPath = navLink.getAttribute('href') ?? '/'
    expect(navLink.getAttribute('aria-current')).toBeNull()
    await act(async () => navLink.click())
    expect(getRouter().getLocation().pathname).toBe(targetPath)
    expect(navLink.getAttribute('aria-current')).toBe('page')
    expect(host.querySelector('h1')).not.toBeNull()

    // When the header exposes additional primary routes, verify switching updates both router and aria-current.
    const allNavLinks =
      typeof host.querySelectorAll === 'function'
        ? [...host.querySelectorAll<HTMLAnchorElement>('header nav a[href^="/"]')]
        : []
    const secondLink = allNavLinks.find((link) => (link.getAttribute('href') ?? '') !== targetPath)
    if (secondLink) {
      const secondPath = secondLink.getAttribute('href') ?? '/'
      expect(secondLink.getAttribute('aria-current')).toBeNull()
      await act(async () => secondLink.click())
      expect(getRouter().getLocation().pathname).toBe(secondPath)
      expect(secondLink.getAttribute('aria-current')).toBe('page')
      expect(navLink.getAttribute('aria-current')).toBeNull()
      expect(host.querySelector('h1')).not.toBeNull()
    }
  } finally {
    await authedView.unmount()
  }
})

it('stays guest on public-route logout and redirects protected-route logout to /login', async () => {
  const publicPath =
    findRoutePathByAccess(routes, 'public') ?? (hasPublicWildcardRoute(routes) ? '/public' : null)
  if (publicPath) {
    const publicView = await renderRoute(publicPath, {
      session: createTestSession({ id: 'logout-public-user', email: 'public@example.test' }),
      fetch: navigationFetch,
    })
    try {
      const logoutBtn = publicView.container.querySelector<HTMLButtonElement>(
        'button[data-mol-id="log-out"]',
      )
      await act(async () => {
        if (logoutBtn) logoutBtn.click()
        else await authClient.logout()
      })
      await waitForCondition(() => {
        expect(getRouter().getLocation().pathname).toBe(publicPath)
        expect(publicView.container.querySelectorAll('header a[href="/login"]')).toHaveLength(1)
        expect(publicView.container.querySelectorAll('header a[href="/signup"]')).toHaveLength(1)
        return true
      })
    } finally {
      await publicView.unmount()
    }
  }

  const privatePath = findRoutePathByAccess(routes, 'private')
  if (privatePath) {
    const privateView = await renderRoute(privatePath, {
      session: createTestSession({ id: 'logout-private-user', email: 'private@example.test' }),
      fetch: navigationFetch,
    })
    try {
      const logoutBtn = privateView.container.querySelector<HTMLButtonElement>(
        'button[data-mol-id="log-out"]',
      )
      await act(async () => {
        if (logoutBtn) logoutBtn.click()
        else await authClient.logout()
      })
      await waitForCondition(() => {
        expect(getRouter().getLocation().pathname).toBe('/login')
        expect(privateView.container.querySelectorAll('header a[href="/login"]')).toHaveLength(0)
        expect(privateView.container.querySelectorAll('header a[href="/signup"]')).toHaveLength(0)
        return true
      })
    } finally {
      await privateView.unmount()
    }
  }
})
{{/feature}}
{{^feature auth}}
import { jsonResponse, type MockFetchRequest, renderRoute } from '../test-utils/renderApp.js'

function defaultGetResponse(pathname: string): Response {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  if (/\/(?:[a-z0-9-]+-)?counts?$/i.test(normalized)) {
    return jsonResponse({ count: 0, total: 0 })
  }
  if (/\/(?:tags|categories|labels|suggestions|options)$/i.test(normalized)) {
    return jsonResponse([])
  }
  return jsonResponse({ data: [], total: 0, limit: 20, offset: 0 })
}

function navigationFetch({ method, url }: MockFetchRequest): Response {
  if (method === 'GET') {
    const pathname = new URL(url, 'http://localhost').pathname
    return defaultGetResponse(pathname)
  }
  return jsonResponse({ ok: true })
}

it('renders the routed shell and marks the active route current', async () => {
  const mounted = await renderRoute('/other', { fetch: navigationFetch })
  const { container: host } = mounted
  try {
    const navLink =
      host.querySelector<HTMLAnchorElement>('nav li a[href="/"]') ??
      host.querySelector<HTMLAnchorElement>('header nav a[href^="/"]')
    if (!navLink) throw new Error('Expected at least one primary navigation link to render.')
    const targetPath = navLink.getAttribute('href') ?? '/'
    expect(navLink.getAttribute('aria-current')).toBeNull()
    await act(async () => navLink.click())
    expect(navLink.getAttribute('aria-current')).toBe('page')
    expect(host.querySelector('h1')).not.toBeNull()

    const allNavLinks =
      typeof host.querySelectorAll === 'function'
        ? [...host.querySelectorAll<HTMLAnchorElement>('header nav a[href^="/"]')]
        : []
    const secondLink = allNavLinks.find((link) => (link.getAttribute('href') ?? '') !== targetPath)
    if (secondLink) {
      expect(secondLink.getAttribute('aria-current')).toBeNull()
      await act(async () => secondLink.click())
      expect(secondLink.getAttribute('aria-current')).toBe('page')
      expect(navLink.getAttribute('aria-current')).toBeNull()
      expect(host.querySelector('h1')).not.toBeNull()
    }
  } finally {
    await mounted.unmount()
  }
})
{{/feature}}
