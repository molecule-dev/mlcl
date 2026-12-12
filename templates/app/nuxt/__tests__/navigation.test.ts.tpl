// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { createApp, h, nextTick } from 'vue'

import { getClient as getHttpClient } from '@molecule/app-http'
import { createMemoryRouter } from '@molecule/app-routing'
import { getProvider as getStorageProvider } from '@molecule/app-storage'
import { moleculePlugin } from '@molecule/app-vue'

import { authClient, i18nProvider, setupProviders, themeProvider } from '../bonds/index.js'
import Header from '../components/Header.vue'

it('marks the Dashboard link as active when the visitor opens it', async () => {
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
    const dashboard = host.querySelector<HTMLAnchorElement>('nav li a[href="/"]')
{{#feature settings}}
    expect(host.querySelectorAll('button[data-mol-id="user-menu"]')).toHaveLength(1)
{{/feature}}
{{^feature settings}}
    expect(host.querySelectorAll('a[href="/login"]')).toHaveLength(1)
    expect(host.querySelectorAll('a[href="/signup"]')).toHaveLength(1)
{{/feature}}
    if (!dashboard) throw new Error('The Dashboard link did not render.')
    expect(dashboard.getAttribute('aria-current')).toBeNull()
    dashboard.click()
    await nextTick()
    expect(dashboard.getAttribute('aria-current')).toBe('page')
  } finally {
    app.unmount()
    host.remove()
  }
})
