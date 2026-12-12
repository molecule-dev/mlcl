// @vitest-environment jsdom

import { expect, it, vi } from 'vitest'
import { createApp, h, nextTick } from 'vue'

import type { AppHeaderNavigation } from '@molecule/app-header-vue'
import { createMemoryRouter } from '@molecule/app-routing'
import * as AppVue from '@molecule/app-vue'

import Header from './Header.vue'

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

vi.mock('./UserMenu.vue', () => ({
  default: () => null,
}))

it('marks a primary navigation link as current after clicking it', async () => {
  const router = createMemoryRouter({ initialEntries: ['/login'] })
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({
    render: () => h(AppVue.RouterProvider, { router }, () => h(Header)),
  })
  try {
    app.mount(container)
    await nextTick()
    const link = container.querySelector('a')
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
