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

import TestHost from '../__tests__/TestHost.svelte'
import Header from './Header.svelte'

{{#feature auth}}
it('hides private navigation while signed out and marks it current after sign-in', async () => {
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

    authClient.setSession({
      user: { id: 'header-test-user', email: 'header@example.test' },
      accessToken: 'header-test-token',
    })
    flushSync()
    const link = host.querySelector<HTMLAnchorElement>('nav li a[href="/"]')
    if (!link) throw new Error('The primary navigation link did not render.')
    expect(link.getAttribute('aria-current')).toBeNull()

    link.click()
    flushSync()
    expect(link.getAttribute('aria-current')).toBe('page')
  } finally {
    await authClient.logout().catch(() => {})
    await unmount(app)
    host.remove()
  }
})
{{/feature}}
{{^feature auth}}
it('renders navigation and marks the active route current', async () => {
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
    const link = host.querySelector<HTMLAnchorElement>('nav li a[href="/"]')
    if (!link) throw new Error('The primary navigation link did not render.')
    expect(link.getAttribute('aria-current')).toBeNull()

    link.click()
    flushSync()
    expect(link.getAttribute('aria-current')).toBe('page')
  } finally {
    await unmount(app)
    host.remove()
  }
})
{{/feature}}
