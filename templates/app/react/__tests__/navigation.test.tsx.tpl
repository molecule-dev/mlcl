// @vitest-environment jsdom
import { act } from 'react'
import { expect, it } from 'vitest'

{{#feature auth}}
import { getRouter } from '@molecule/app-routing'

import { routes } from '../App.js'
import type { AppRoute } from '../components/AuthGuard.js'
import {
  createTestSession,
  jsonResponse,
  type MockFetchRequest,
  renderRoute,
} from '../test-utils/renderApp.js'

function findRoutePathByAccess(
  list: readonly AppRoute[],
  target: 'public' | 'private',
  parentAccess?: 'public' | 'private',
): string | null {
  for (const route of list) {
    const effective = parentAccess === 'private' ? 'private' : route.access
    const path = route.path
    if (
      effective === target &&
      typeof path === 'string' &&
      path.startsWith('/') &&
      !path.includes(':') &&
      !path.includes('*') &&
      (target === 'private' || (path !== '/login' && path !== '/signup'))
    ) {
      return path
    }
    if (route.children) {
      const nested = findRoutePathByAccess(route.children, target, effective)
      if (nested) return nested
    }
  }
  return null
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
    return jsonResponse({ data: [], total: 0, page: 1, perPage: 20 })
  }
  return jsonResponse({ ok: true })
}

it('enforces private route redirects and hides redundant header auth chrome on /login', async () => {
  const privatePath = findRoutePathByAccess(routes, 'private')
  const mounted = await renderRoute(privatePath ?? '/login', {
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
  } finally {
    await authedView.unmount()
  }
})
{{/feature}}
{{^feature auth}}
import { jsonResponse, type MockFetchRequest, renderRoute } from '../test-utils/renderApp.js'

function navigationFetch({ method }: MockFetchRequest): Response {
  return method === 'GET'
    ? jsonResponse({ data: [], total: 0, page: 1, perPage: 20 })
    : jsonResponse({ ok: true })
}

it('renders the routed shell and marks the active route current', async () => {
  const mounted = await renderRoute('/other', { fetch: navigationFetch })
  const { container: host } = mounted
  try {
    const navLink =
      host.querySelector<HTMLAnchorElement>('nav li a[href="/"]') ??
      host.querySelector<HTMLAnchorElement>('header nav a[href^="/"]')
    if (!navLink) throw new Error('Expected at least one primary navigation link to render.')
    expect(navLink.getAttribute('aria-current')).toBeNull()
    await act(async () => navLink.click())
    expect(navLink.getAttribute('aria-current')).toBe('page')
    expect(host.querySelector('h1')).not.toBeNull()
  } finally {
    await mounted.unmount()
  }
})
{{/feature}}
