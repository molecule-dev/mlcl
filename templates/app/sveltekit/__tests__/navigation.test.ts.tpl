// @vitest-environment jsdom
import { authClient, i18nProvider, setupProviders, themeProvider } from '#lib/bonds/index.js'
import { flushSync, mount, unmount } from 'svelte'
import { expect, it } from 'vitest'

import { getClient as getHttpClient } from '@molecule/app-http'
import { createMemoryRouter } from '@molecule/app-routing'
import { getProvider as getStorageProvider } from '@molecule/app-storage'

import Header from '../components/Header.svelte'
import TestHost from './TestHost.svelte'

it('marks the Dashboard link as active when the visitor opens it', async () => {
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
    flushSync()
    expect(dashboard.getAttribute('aria-current')).toBe('page')
  } finally {
    await unmount(app)
    host.remove()
  }
})
