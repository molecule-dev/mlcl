// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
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

import { Header } from './Header.js'

vi.mock('@molecule/app-header-react', async () => {
  const { Link } = await import('react-router')
  return {
    AppHeader: ({ navigation }: AppHeaderProps) => (
      <nav aria-label={navigation?.label}>
        {Object.entries(navigation?.links ?? {}).map(
          ([to, link]) =>
            link && (
              <Link key={to} to={to} aria-current={link['aria-current']}>
                {link.children}
              </Link>
            ),
        )}
      </nav>
    ),
  }
})

vi.mock('@molecule/app-react', async (importOriginal) => ({
  ...(await importOriginal<typeof AppReact>()),
  useTranslation: () => ({ t: (key: string) => key }),
}))

{{#feature auth}}
vi.mock('./UserMenu.js', () => ({ UserMenu: () => null }))

it('hides private navigation while signed out and marks it current after sign-in', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const container = document.createElement('div')
  const root = createRoot(container)
  const client = createJWTAuthClient({
    storage: 'memory',
    autoRefresh: false,
    logoutEndpoint: null,
  })
  try {
    await client.initialize()
    await act(() =>
      root.render(
        <MemoryRouter initialEntries={['/login']} signInPath={false}>
          <AuthProvider client={client}>
            <Header />
          </AuthProvider>
        </MemoryRouter>,
      ),
    )
    expect(container.querySelector('a[href="/"]')).toBeNull()

    await act(() => {
      client.setSession({
        user: { id: 'header-test-user', email: 'header@example.test' },
        accessToken: 'header-test-token',
      })
    })
    const dashboard = container.querySelector<HTMLAnchorElement>('a[href="/"]')
    expect(dashboard).not.toBeNull()
    expect(dashboard?.getAttribute('aria-current')).toBeNull()

    await act(() => dashboard?.click())
    expect(container.querySelector('a[href="/"]')?.getAttribute('aria-current')).toBe('page')
  } finally {
    await act(() => root.unmount())
    client.destroy()
    vi.unstubAllGlobals()
  }
})
{{/feature}}
{{^feature auth}}
it('renders navigation and marks the active route current', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    await act(() =>
      root.render(
        <MemoryRouter initialEntries={['/other']} signInPath={false}>
          <Header />
        </MemoryRouter>,
      ),
    )
    const home = container.querySelector<HTMLAnchorElement>('a[href="/"]')
    expect(home).not.toBeNull()
    expect(home?.getAttribute('aria-current')).toBeNull()

    await act(() => home?.click())
    expect(container.querySelector('a[href="/"]')?.getAttribute('aria-current')).toBe('page')
  } finally {
    await act(() => root.unmount())
    vi.unstubAllGlobals()
  }
})
{{/feature}}
