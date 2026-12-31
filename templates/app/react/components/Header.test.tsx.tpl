// @vitest-environment jsdom
/**
 * Focused Header navigation unit test: keeps `UserMenu` stubbed and uses an
 * isolated in-memory auth client so header tests stay fast and deterministic
 * without real HTTP requests or timer waits. Full authenticated shell, route
 * guard, and logout flows live in `src/__tests__/navigation.test.tsx` via
 * `renderRoute(...)`.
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

import { renderApp } from '../test-utils/renderApp.js'
import { Header } from './Header.js'
{{#feature auth}}
import type * as UserMenuModule from './UserMenu.js'
{{/feature}}

vi.mock('@molecule/app-header-react', async () => {
  const { Link } = await import('react-router')
  return {
    AppHeader: ({ navigation, userMenu, themeToggle }: AppHeaderProps) => (
      <header data-theme-toggle={themeToggle === null ? 'disabled' : 'enabled'}>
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

{{#feature auth}}
vi.mock('./UserMenu.js', async (importOriginal) => ({
  ...(await importOriginal<typeof UserMenuModule>()),
  UserMenu: () => null,
}))

it('hides private navigation while signed out and marks active routes current after sign-in', async () => {
  const client = createJWTAuthClient({
    storage: 'memory',
    autoRefresh: false,
    logoutEndpoint: null,
  })
  let mounted: Awaited<ReturnType<typeof renderApp>> | undefined
  try {
    await client.initialize()
    mounted = await renderApp(
      <MemoryRouter initialEntries={['/login']} signInPath={false}>
        <AuthProvider client={client}>
          <Header />
        </AuthProvider>
      </MemoryRouter>,
    )
    const { container } = mounted
    expect(container.querySelector('nav a[href="/"]')).toBeNull()

    await act(() => {
      client.setSession({
        user: { id: 'header-test-user', email: 'header@example.test' },
        accessToken: 'header-test-token',
      })
    })
    const links = [...container.querySelectorAll<HTMLAnchorElement>('nav a[href^="/"]')]
    const primary = container.querySelector<HTMLAnchorElement>('nav a[href="/"]') ?? links[0]
    expect(primary).toBeDefined()
    const primaryHref = primary?.getAttribute('href')
    expect(primary?.getAttribute('aria-current')).toBeNull()

    await act(() => primary?.click())
    expect(
      container.querySelector(`nav a[href="${primaryHref}"]`)?.getAttribute('aria-current'),
    ).toBe('page')

    const secondary = links.find((link) => link.getAttribute('href') !== primaryHref)
    if (secondary) {
      const secondaryHref = secondary.getAttribute('href')
      await act(() => secondary.click())
      expect(
        container.querySelector(`nav a[href="${secondaryHref}"]`)?.getAttribute('aria-current'),
      ).toBe('page')
      expect(
        container.querySelector(`nav a[href="${primaryHref}"]`)?.getAttribute('aria-current'),
      ).toBeNull()
    }
  } finally {
    await mounted?.unmount()
    client.destroy()
  }
})
{{/feature}}
{{^feature auth}}
it('renders navigation and marks the active route current', async () => {
  const mounted = await renderApp(
    <MemoryRouter initialEntries={['/other']} signInPath={false}>
      <Header />
    </MemoryRouter>,
  )
  const { container } = mounted
  try {
    const links = [...container.querySelectorAll<HTMLAnchorElement>('nav a[href^="/"]')]
    const primary = container.querySelector<HTMLAnchorElement>('nav a[href="/"]') ?? links[0]
    expect(primary).toBeDefined()
    const primaryHref = primary?.getAttribute('href')
    expect(primary?.getAttribute('aria-current')).toBeNull()

    await act(() => primary?.click())
    expect(
      container.querySelector(`nav a[href="${primaryHref}"]`)?.getAttribute('aria-current'),
    ).toBe('page')

    const secondary = links.find((link) => link.getAttribute('href') !== primaryHref)
    if (secondary) {
      const secondaryHref = secondary.getAttribute('href')
      await act(() => secondary.click())
      expect(
        container.querySelector(`nav a[href="${secondaryHref}"]`)?.getAttribute('aria-current'),
      ).toBe('page')
      expect(
        container.querySelector(`nav a[href="${primaryHref}"]`)?.getAttribute('aria-current'),
      ).toBeNull()
    }
  } finally {
    await mounted.unmount()
  }
})
{{/feature}}
