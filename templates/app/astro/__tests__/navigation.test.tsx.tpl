// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import { RouterProvider } from '@molecule/app-react'
import { createMemoryRouter } from '@molecule/app-routing'

{{#feature auth}}
import { authClient, setupProviders } from '../bonds/index.js'
{{/feature}}
{{^feature auth}}
import { setupProviders } from '../bonds/index.js'
{{/feature}}
import { Header } from '../components/Header.js'
import { AppRoot } from '../components/Providers.js'

{{#feature auth}}
it('hides redundant auth chrome on /login, shows auth actions on public pages, and marks Dashboard active when signed in', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const router = createMemoryRouter({ initialEntries: ['/login'] })
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  try {
    await setupProviders()
    await authClient.initialize()
    await act(async () => {
      root.render(
        <RouterProvider router={router}>
          <AppRoot>
            <Header />
          </AppRoot>
        </RouterProvider>,
      )
    })
    expect(host.querySelector('nav li a[href="/"]')).toBeNull()
    expect(host.querySelectorAll('a[href="/login"]')).toHaveLength(0)
    expect(host.querySelectorAll('a[href="/signup"]')).toHaveLength(0)
    expect(host.querySelectorAll('button[data-mol-id="user-menu"]')).toHaveLength(0)

    await act(async () => {
      router.navigate('/public')
    })
    expect(host.querySelector('nav li a[href="/"]')).toBeNull()
    expect(host.querySelectorAll('a[href="/login"]')).toHaveLength(1)
    expect(host.querySelectorAll('a[href="/signup"]')).toHaveLength(1)

    await act(async () => {
      authClient.setSession({
        user: { id: 'nav-test-user', email: 'nav@example.test' },
        accessToken: 'nav-test-token',
      })
    })
    const dashboard = host.querySelector<HTMLAnchorElement>('nav li a[href="/"]')
{{#feature settings}}
    expect(host.querySelectorAll('button[data-mol-id="user-menu"]')).toHaveLength(1)
{{/feature}}
{{^feature settings}}
    expect(host.querySelectorAll('button[data-mol-id="log-out"]')).toHaveLength(1)
{{/feature}}
    if (!dashboard) throw new Error('The Dashboard link did not render.')
    expect(dashboard.getAttribute('aria-current')).toBeNull()
    await act(async () => dashboard.click())
    expect(dashboard.getAttribute('aria-current')).toBe('page')
  } finally {
    await act(async () => {
      await authClient.logout().catch(() => {})
      root.unmount()
    })
    host.remove()
    vi.unstubAllGlobals()
  }
})
{{/feature}}
{{^feature auth}}
it('renders primary navigation and marks the active route current', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const router = createMemoryRouter({ initialEntries: ['/other'] })
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  try {
    await setupProviders()
    await act(async () => {
      root.render(
        <RouterProvider router={router}>
          <AppRoot>
            <Header />
          </AppRoot>
        </RouterProvider>,
      )
    })
    const home = host.querySelector<HTMLAnchorElement>('nav li a[href="/"]')
    if (!home) throw new Error('The home link did not render.')
    expect(home.getAttribute('aria-current')).toBeNull()
    await act(async () => home.click())
    expect(home.getAttribute('aria-current')).toBe('page')
  } finally {
    await act(async () => {
      root.unmount()
    })
    host.remove()
    vi.unstubAllGlobals()
  }
})
{{/feature}}
