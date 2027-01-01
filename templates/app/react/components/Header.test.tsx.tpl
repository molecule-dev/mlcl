// @vitest-environment jsdom
/**
{{#feature auth}}
 * Focused Header navigation unit test: derives public vs private navigation
 * expectations from configured routes (`routes` + `isPrivateRouteLocation`),
 * scopes link queries strictly to `header nav` by exact `href` (avoiding
 * duplicate accessible-name collisions with brand or page links), and verifies
 * auth controls remain mounted. Full shell and route flows live in
 * `src/__tests__/navigation.test.tsx` via `renderRoute(...)`.
{{/feature}}
{{^feature auth}}
 * Focused Header navigation unit test: scopes link queries strictly to
 * `header nav` by exact `href` (avoiding duplicate accessible-name collisions
 * with brand or page links) and verifies active route state. Full shell and
 * route flows live in `src/__tests__/navigation.test.tsx` via `renderRoute(...)`.
{{/feature}}
 */

import { act } from 'react'
import { expect, it, vi } from 'vitest'

{{#feature auth}}
import { createJWTAuthClient } from '@molecule/app-auth'
{{/feature}}
import type { AppHeaderProps } from '@molecule/app-header-react'
import type * as AppReact from '@molecule/app-react'
{{#feature auth}}
import { AuthProvider } from '@molecule/app-react'
{{/feature}}
import { MemoryRouter } from '@molecule/app-routing-react-router'

{{#feature auth}}
import { routes } from '../App.js'
import { appPrivateViews } from '../routes.js'
{{/feature}}
import { renderApp } from '../test-utils/renderApp.js'
{{#feature auth}}
import { isPrivateRouteLocation, privateViews } from './AuthGuard.js'
{{/feature}}
import { Header } from './Header.js'
{{#feature auth}}
import type * as UserMenuModule from './UserMenu.js'
{{/feature}}

vi.mock('@molecule/app-header-react', async () => {
  const { Link } = await import('react-router')
  return {
    AppHeader: ({ appName, navigation, userMenu, themeToggle }: AppHeaderProps) => (
      <header data-theme-toggle={themeToggle === null ? 'disabled' : 'enabled'}>
        <Link to="/">{appName}</Link>
        {navigation ? (
          <nav aria-label={navigation.label}>
            {Object.entries(navigation.links ?? {}).map(
              ([to, link]) =>
                link && (
                  <Link key={to} to={to} aria-current={link['aria-current']}>
                    {link.children}
                  </Link>
                ),
            )}
          </nav>
        ) : null}
        {userMenu}
      </header>
    ),
  }
})

vi.mock('@molecule/app-react', async (importOriginal) => ({
  ...(await importOriginal<typeof AppReact>()),
  useTranslation: () => ({ t: (key: string) => key }),
}))

function navLinksOf(container: ParentNode): HTMLAnchorElement[] {
  return [...container.querySelectorAll<HTMLAnchorElement>('header nav a[href^="/"]')]
}

function findNavLinkByHref(container: ParentNode, href: string): HTMLAnchorElement | undefined {
  return navLinksOf(container).find((link) => link.getAttribute('href') === href)
}

{{#feature auth}}
vi.mock('./UserMenu.js', async (importOriginal) => ({
  ...(await importOriginal<typeof UserMenuModule>()),
  UserMenu: () => <div data-testid="header-user-menu" />,
}))

function isPrivateHref(href: string): boolean {
  const parsed = new URL(href, 'http://localhost')
  return isPrivateRouteLocation(routes, { pathname: parsed.pathname, search: parsed.search }, [
    ...privateViews,
    ...appPrivateViews,
  ])
}

function hasAuthControls(container: ParentNode): boolean {
  return Boolean(
    container.querySelector(
      'header [data-testid="header-user-menu"], header a[href="/login"], header a[href="/signup"], header button[data-mol-id="log-out"], header button[data-mol-id="user-menu"]',
    ),
  )
}

it('derives public/private navigation from configured routes, preserves auth controls, and marks active routes current', async () => {
  const client = createJWTAuthClient({
    storage: 'memory',
    autoRefresh: false,
    logoutEndpoint: null,
  })
  let mounted: Awaited<ReturnType<typeof renderApp>> | undefined
  try {
    await client.initialize()
    mounted = await renderApp(
      <MemoryRouter initialEntries={['/__header-test-initial__']} signInPath={false}>
        <AuthProvider client={client}>
          <Header />
        </AuthProvider>
      </MemoryRouter>,
    )
    const { container } = mounted
    expect(hasAuthControls(container)).toBe(true)

    const signedOutHrefs = navLinksOf(container).map((link) => link.getAttribute('href') ?? '')
    for (const href of signedOutHrefs) {
      expect(isPrivateHref(href), `signed-out nav exposed private route ${href}`).toBe(false)
    }
    if (isPrivateHref('/')) {
      expect(signedOutHrefs).not.toContain('/')
    }

    await act(() => {
      client.setSession({
        user: { id: 'header-test-user', email: 'header@example.test' },
        accessToken: 'header-test-token',
      })
    })
    expect(hasAuthControls(container)).toBe(true)

    const links = navLinksOf(container)
    const signedInHrefs = links.map((link) => link.getAttribute('href') ?? '')
    for (const href of signedInHrefs) {
      if (isPrivateHref(href)) {
        expect(
          signedOutHrefs,
          `private route ${href} must stay hidden while signed out`,
        ).not.toContain(href)
      }
    }

    const primary = findNavLinkByHref(container, '/') ?? links[0]
    expect(primary).toBeDefined()
    const primaryHref = primary?.getAttribute('href') ?? ''
    expect(primaryHref).not.toBe('')
    expect(primary?.getAttribute('aria-current')).toBeNull()

    await act(() => primary?.click())
    expect(findNavLinkByHref(container, primaryHref)?.getAttribute('aria-current')).toBe('page')

    const secondary = links.find((link) => link.getAttribute('href') !== primaryHref)
    if (secondary) {
      const secondaryHref = secondary.getAttribute('href') ?? ''
      await act(() => secondary.click())
      expect(findNavLinkByHref(container, secondaryHref)?.getAttribute('aria-current')).toBe('page')
      expect(findNavLinkByHref(container, primaryHref)?.getAttribute('aria-current')).toBeNull()
    }

    await act(() => {
      client.setUser(null)
      client.setAccessToken(null)
    })
    expect(hasAuthControls(container)).toBe(true)
    for (const href of navLinksOf(container).map((link) => link.getAttribute('href') ?? '')) {
      expect(isPrivateHref(href), `nav exposed private route ${href} after sign-out`).toBe(false)
    }
  } finally {
    await mounted?.unmount()
    client.destroy()
  }
})
{{/feature}}
{{^feature auth}}
it('renders scoped header navigation and marks the active route current', async () => {
  const mounted = await renderApp(
    <MemoryRouter initialEntries={['/__header-test-initial__']} signInPath={false}>
      <Header />
    </MemoryRouter>,
  )
  const { container } = mounted
  try {
    const links = navLinksOf(container)
    const primary = findNavLinkByHref(container, '/') ?? links[0]
    expect(primary).toBeDefined()
    const primaryHref = primary?.getAttribute('href') ?? ''
    expect(primaryHref).not.toBe('')
    expect(primary?.getAttribute('aria-current')).toBeNull()

    await act(() => primary?.click())
    expect(findNavLinkByHref(container, primaryHref)?.getAttribute('aria-current')).toBe('page')

    const secondary = links.find((link) => link.getAttribute('href') !== primaryHref)
    if (secondary) {
      const secondaryHref = secondary.getAttribute('href') ?? ''
      await act(() => secondary.click())
      expect(findNavLinkByHref(container, secondaryHref)?.getAttribute('aria-current')).toBe('page')
      expect(findNavLinkByHref(container, primaryHref)?.getAttribute('aria-current')).toBeNull()
    }
  } finally {
    await mounted.unmount()
  }
})
{{/feature}}
