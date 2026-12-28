// @vitest-environment jsdom

import { expect, it, vi } from 'vitest'
import { createApp, h, nextTick } from 'vue'

{{#feature auth}}
import { createJWTAuthClient } from '@molecule/app-auth'
{{/feature}}
import type { AppHeaderNavigation } from '@molecule/app-header-vue'
import { createMemoryRouter } from '@molecule/app-routing'
import { createEchoClassMap, setClassMap } from '@molecule/app-ui'
import * as AppVue from '@molecule/app-vue'

import Header from './Header.vue'

setClassMap(createEchoClassMap())

vi.mock('@molecule/app-header-vue', async () => {
  const { Link } = await import('@molecule/app-vue')
  return {
    AppHeader: (props: { navigation?: AppHeaderNavigation }) =>
      h(
        'nav',
        { 'aria-label': props.navigation?.label },
        Object.entries(props.navigation?.links ?? {}).map(([to, link]) => {
          if (!link) return null
          const { children, ...attributes } = link
          return h(Link, { key: to, to, ...attributes }, () =>
            Array.isArray(children) ? children : [children],
          )
        }),
      ),
  }
})

vi.mock('@molecule/app-vue', async (importOriginal) => ({
  ...(await importOriginal<typeof AppVue>()),
  useTranslation: () => ({ t: (key: string) => key }),
}))

{{#feature auth}}
vi.mock('./UserMenu.vue', () => ({
  default: () => null,
}))

it('hides private navigation while signed out and marks it current after sign-in', async () => {
  const router = createMemoryRouter({ initialEntries: ['/login'] })
  const client = createJWTAuthClient({
    storage: 'memory',
    autoRefresh: false,
    logoutEndpoint: null,
  })
  const container = document.createElement('div')
  document.body.append(container)
  await client.initialize()
  const app = createApp({
    render: () => h(Header),
  })
  app.use(AppVue.moleculePlugin, { auth: client, router })
  try {
    app.mount(container)
    await nextTick()
    expect(container.querySelector('a[href="/"]')).toBeNull()

    client.setSession({
      user: { id: 'header-test-user', email: 'header@example.test' },
      accessToken: 'header-test-token',
    })
    await nextTick()
    const link = container.querySelector<HTMLAnchorElement>('a[href="/"]')
    if (!link) throw new Error('The primary navigation link did not render.')
    expect(link.getAttribute('aria-current')).toBeNull()

    link.click()
    await nextTick()
    expect(link.getAttribute('aria-current')).toBe('page')
  } finally {
    app.unmount()
    client.destroy()
    container.remove()
  }
})
{{/feature}}
{{^feature auth}}
it('renders navigation and marks the active route current', async () => {
  const router = createMemoryRouter({ initialEntries: ['/other'] })
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({
    render: () => h(Header),
  })
  app.use(AppVue.moleculePlugin, { router })
  try {
    app.mount(container)
    await nextTick()
    const link = container.querySelector<HTMLAnchorElement>('a[href="/"]')
    if (!link) throw new Error('The primary navigation link did not render.')
    expect(link.getAttribute('aria-current')).toBeNull()

    link.click()
    await nextTick()
    expect(link.getAttribute('aria-current')).toBe('page')
  } finally {
    app.unmount()
    container.remove()
  }
})
{{/feature}}
