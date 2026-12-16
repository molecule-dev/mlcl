// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { createApp, h, nextTick } from 'vue'

import { getClient as getHttpClient } from '@molecule/app-http'
import { createMemoryRouter } from '@molecule/app-routing'
import { getProvider as getStorageProvider } from '@molecule/app-storage'
import { moleculePlugin } from '@molecule/app-vue'

{{#feature auth}}
import { authClient, i18nProvider, setupProviders, themeProvider } from '../bonds/index.js'
{{/feature}}
{{^feature auth}}
import { i18nProvider, setupProviders, themeProvider } from '../bonds/index.js'
{{/feature}}
import Header from '../components/Header.vue'

{{#feature auth}}
it('hides redundant auth chrome on /login, shows auth actions on public pages, and marks Dashboard active when signed in', async () => {
  const router = createMemoryRouter({ initialEntries: ['/login'] })
  const host = document.createElement('div')
  document.body.append(host)
  setupProviders()
  await authClient.initialize()

  const app = createApp({
    render: () => h(Header),
  })
  app.use(moleculePlugin, {
    auth: authClient,
    i18n: i18nProvider,
    theme: themeProvider,
    http: getHttpClient(),
    storage: getStorageProvider(),
    router,
  })

  try {
    app.mount(host)
    await nextTick()
    expect(host.querySelector('nav li a[href="/"]')).toBeNull()
    expect(host.querySelectorAll('a[href="/login"]')).toHaveLength(0)
    expect(host.querySelectorAll('a[href="/signup"]')).toHaveLength(0)
    expect(host.querySelectorAll('button[data-mol-id="user-menu"]')).toHaveLength(0)

    router.navigate('/public')
    await nextTick()
    expect(host.querySelector('nav li a[href="/"]')).toBeNull()
    expect(host.querySelectorAll('a[href="/login"]')).toHaveLength(1)
    expect(host.querySelectorAll('a[href="/signup"]')).toHaveLength(1)

    authClient.setSession({
      user: { id: 'nav-test-user', email: 'nav@example.test' },
      accessToken: 'nav-test-token',
    })
    await nextTick()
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
    await nextTick()
    expect(dashboard.getAttribute('aria-current')).toBe('page')
  } finally {
    await authClient.logout().catch(() => {})
    app.unmount()
    host.remove()
  }
})
{{/feature}}
{{^feature auth}}
it('renders primary navigation and marks the active route current', async () => {
  const router = createMemoryRouter({ initialEntries: ['/other'] })
  const host = document.createElement('div')
  document.body.append(host)
  setupProviders()

  const app = createApp({
    render: () => h(Header),
  })
  app.use(moleculePlugin, {
    i18n: i18nProvider,
    theme: themeProvider,
    http: getHttpClient(),
    storage: getStorageProvider(),
    router,
  })

  try {
    app.mount(host)
    await nextTick()
    const home = host.querySelector<HTMLAnchorElement>('nav li a[href="/"]')
    if (!home) throw new Error('The home link did not render.')
    expect(home.getAttribute('aria-current')).toBeNull()
    home.click()
    await nextTick()
    expect(home.getAttribute('aria-current')).toBe('page')
  } finally {
    app.unmount()
    host.remove()
  }
})
{{/feature}}
