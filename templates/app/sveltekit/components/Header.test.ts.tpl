// @vitest-environment jsdom
import { authClient, i18nProvider, setupProviders, themeProvider } from '#lib/bonds/index.js'
import { flushSync, mount, unmount } from 'svelte'
import { expect, it } from 'vitest'

import { getClient as getHttpClient } from '@molecule/app-http'
import { createMemoryRouter } from '@molecule/app-routing'
import { getProvider as getStorageProvider } from '@molecule/app-storage'

import TestHost from '../__tests__/TestHost.svelte'
import Header from './Header.svelte'

it('marks a primary navigation link as current after clicking it', async () => {
  setupProviders()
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
