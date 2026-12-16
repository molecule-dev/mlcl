// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import { MemoryRouter } from '@molecule/app-routing-react-router'

import { AppRoot } from '../App.js'
{{#feature auth}}
import { authClient, setupProviders } from '../bonds/index.js'
{{/feature}}
{{^feature auth}}
import { setupProviders } from '../bonds/index.js'
{{/feature}}
import { Header } from '../components/Header.js'

{{#feature auth}}
it('hides redundant auth chrome on /login, shows auth actions on public pages, and marks Dashboard active when signed in', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  try {
    await setupProviders()
    await act(async () => {
      root.render(
        <MemoryRouter key="login" initialEntries={['/login']}>
          <AppRoot>
            <Header />
          </AppRoot>
        </MemoryRouter>,
      )
    })
    // Signed out on /login: no private Dashboard link, no duplicate Log in / Sign up, no settings drawer.
    expect(host.querySelector('nav li a[href="/"]')).toBeNull()
    expect(host.querySelectorAll('a[href="/login"]')).toHaveLength(0)
    expect(host.querySelectorAll('a[href="/signup"]')).toHaveLength(0)
    expect(host.querySelectorAll('button[data-mol-id="user-menu"]')).toHaveLength(0)

    // Signed out on a non-auth public route: Log in + Sign up appear, still no private Dashboard link.
    await act(async () => {
      root.render(
        <MemoryRouter key="public" initialEntries={['/public']}>
          <AppRoot>
            <Header />
          </AppRoot>
        </MemoryRouter>,
      )
    })
    expect(host.querySelector('nav li a[href="/"]')).toBeNull()
    expect(host.querySelectorAll('a[href="/login"]')).toHaveLength(1)
    expect(host.querySelectorAll('a[href="/signup"]')).toHaveLength(1)

    // Signed in: Dashboard nav link and authenticated account controls appear.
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
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  try {
    await setupProviders()
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/other']}>
          <AppRoot>
            <Header />
          </AppRoot>
        </MemoryRouter>,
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
