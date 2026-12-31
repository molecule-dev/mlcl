// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

{{#feature auth}}
import { createJWTAuthClient } from '@molecule/app-auth'
{{/feature}}
import type { AppHeaderProps } from '@molecule/app-header-react'
import * as AppReact from '@molecule/app-react'
import { createMemoryRouter } from '@molecule/app-routing'
import { createEchoClassMap, setClassMap } from '@molecule/app-ui'

import { Header } from './Header.js'
{{#feature auth}}
import type * as UserMenuModule from './UserMenu.js'
{{/feature}}

setClassMap(createEchoClassMap())

vi.mock('@molecule/app-header-react', async () => {
  const { Link } = await import('@molecule/app-react/link')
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
vi.mock('./UserMenu.js', async (importOriginal) => ({
  ...(await importOriginal<typeof UserMenuModule>()),
  UserMenu: () => null,
}))

it('hides private navigation while signed out and marks it current after sign-in', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const router = createMemoryRouter({ initialEntries: ['/login'] })
  const client = createJWTAuthClient({
    storage: 'memory',
    autoRefresh: false,
    logoutEndpoint: null,
  })
  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    await client.initialize()
    await act(() =>
      root.render(
        <AppReact.RouterProvider router={router}>
          <AppReact.AuthProvider client={client}>
            <Header />
          </AppReact.AuthProvider>
        </AppReact.RouterProvider>,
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
  const router = createMemoryRouter({ initialEntries: ['/other'] })
  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    await act(() =>
      root.render(
        <AppReact.RouterProvider router={router}>
          <Header />
        </AppReact.RouterProvider>,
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
