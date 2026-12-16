// @vitest-environment jsdom
{{#feature auth}}
import { authClient, i18nProvider, setupProviders, themeProvider } from '#lib/bonds/index.js'
{{/feature}}
{{^feature auth}}
import { i18nProvider, setupProviders, themeProvider } from '#lib/bonds/index.js'
{{/feature}}
import { flushSync, mount, unmount } from 'svelte'
import { expect, it } from 'vitest'

import { getClient as getHttpClient } from '@molecule/app-http'
import { createMemoryRouter } from '@molecule/app-routing'
import { getProvider as getStorageProvider } from '@molecule/app-storage'

import Header from '../components/Header.svelte'
import TestHost from './TestHost.svelte'

{{#feature auth}}
it('hides redundant auth chrome on /login, shows auth actions on public pages, and marks Dashboard active when signed in', async () => {
  setupProviders()
  await authClient.initialize()
  const router = createMemoryRouter({ initialEntries: ['/login'] })
  const host = document.createElement('div')
  document.body.append(host)
  const app = mount(TestHost, {
    target: host,
    props: {
      config: {
        auth: authClient,
        i18n: i18nProvider,
        theme: themeProvider,
        http: getHttpClient(),
        storage: getStorageProvider(),
        router,
      },
      component: Header,
    },
  })
  try {
    flushSync()
    expect(host.querySelector('nav li a[href="/"]')).toBeNull()
    expect(host.querySelectorAll('a[href="/login"]')).toHaveLength(0)
    expect(host.querySelectorAll('a[href="/signup"]')).toHaveLength(0)
    expect(host.querySelectorAll('button[data-mol-id="user-menu"]')).toHaveLength(0)

    router.navigate('/public')
    flushSync()
    expect(host.querySelector('nav li a[href="/"]')).toBeNull()
    expect(host.querySelectorAll('a[href="/login"]')).toHaveLength(1)
    expect(host.querySelectorAll('a[href="/signup"]')).toHaveLength(1)

    authClient.setSession({
      user: { id: 'nav-test-user', email: 'nav@example.test' },
      accessToken: 'nav-test-token',
    })
    flushSync()
    const dashboard = host.querySelector<HTMLAnchorElement>('nav li a[href="/"]')
{{#feature settings}}
    expect(host.querySelectorAll('button[data-mol-id="user-menu"]')).toHaveLength(1)
{{/feature}}
{{^feature settings}}
    expect(host.querySelectorAll('button[data-mol-id="log-out"]')).toHaveLength(1)
{{/feature}}
    if (!dashboard) throw new Error('The Dashboard link did not render.')
    expect(dashboard.getAttribute('aria-current')).toBeNull()
    dashboard.click()
    flushSync()
    expect(dashboard.getAttribute('aria-current')).toBe('page')
  } finally {
    await authClient.logout().catch(() => {})
    await unmount(app)
    host.remove()
  }
})
{{/feature}}
{{^feature auth}}
it('renders primary navigation and marks the active route current', async () => {
  setupProviders()
  const router = createMemoryRouter({ initialEntries: ['/other'] })
  const host = document.createElement('div')
  document.body.append(host)
  const app = mount(TestHost, {
    target: host,
    props: {
      config: {
        i18n: i18nProvider,
        theme: themeProvider,
        http: getHttpClient(),
        storage: getStorageProvider(),
        router,
      },
      component: Header,
    },
  })
  try {
    flushSync()
    const home = host.querySelector<HTMLAnchorElement>('nav li a[href="/"]')
    if (!home) throw new Error('The home link did not render.')
    expect(home.getAttribute('aria-current')).toBeNull()
    home.click()
    flushSync()
    expect(home.getAttribute('aria-current')).toBe('page')
  } finally {
    await unmount(app)
    host.remove()
  }
})
{{/feature}}
