// @vitest-environment jsdom

import { act } from 'react'
import { expect, it, vi } from 'vitest'

import { createJWTAuthClient } from '@molecule/app-auth'
import type { AppHeaderProps } from '@molecule/app-header-react'
import type * as AppReact from '@molecule/app-react'
import { AuthProvider } from '@molecule/app-react'
import { MemoryRouter } from '@molecule/app-routing-react-router'

import { setupAppUiTailwind } from '../bonds/app-ui-tailwind.js'
import { mountApp } from '../test-utils/renderApp.js'
import { Header } from './Header.js'
import type * as UserMenuModule from './UserMenu.js'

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

vi.mock('./UserMenu.js', async (importOriginal) => ({
  ...(await importOriginal<typeof UserMenuModule>()),
  UserMenu: () => null,
}))

it('shows Account navigation after sign-in and marks it current after clicking', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  setupAppUiTailwind()
  const client = createJWTAuthClient({
    storage: 'memory',
    autoRefresh: false,
    logoutEndpoint: null,
  })
  let mounted: Awaited<ReturnType<typeof mountApp>> | undefined

  try {
    await client.initialize()
    mounted = await mountApp(
      <MemoryRouter initialEntries={['/login']} signInPath={false}>
        <AuthProvider client={client}>
          <Header />
        </AuthProvider>
      </MemoryRouter>,
    )
    const dashboard = () =>
      mounted?.container.querySelector<HTMLAnchorElement>('a[href="/"]') ?? null
    const account = () =>
      mounted?.container.querySelector<HTMLAnchorElement>('a[href="/settings"]') ?? null
    expect(dashboard()).toBeNull()
    expect(account()).toBeNull()

    await act(async () => {
      client.setSession({
        user: { id: 'rust-header-user', email: 'rust-header@example.test' },
        accessToken: 'rust-header-session-fixture',
      })
    })
    expect(dashboard()).not.toBeNull()
    expect(dashboard()?.hasAttribute('aria-current')).toBe(false)
    const link = account()
    expect(link).not.toBeNull()
    expect(link?.hasAttribute('aria-current')).toBe(false)
    await act(async () => {
      link?.click()
    })
    expect(account()?.getAttribute('aria-current')).toBe('page')

    await act(async () => {
      await client.logout()
    })
    expect(dashboard()).toBeNull()
    expect(account()).toBeNull()
  } finally {
    await mounted?.unmount()
    client.destroy()
    vi.unstubAllGlobals()
  }
})
