// @vitest-environment jsdom
import { act } from 'react'
import { expect, it } from 'vitest'

{{#feature auth}}
import { getRouter } from '@molecule/app-routing'

{{/feature}}
import { renderRoute } from '../test-utils/renderApp.js'

{{#feature auth}}
it('redirects signed-out visits to / to /login and hides redundant header auth chrome', async () => {
  const mounted = await renderRoute('/', { session: null })
  const { container: host } = mounted
  try {
    const header = host.querySelector('header')
    // Private / redirects to /login with no private Dashboard link or duplicate header auth links.
    expect(getRouter().getLocation().pathname).toBe('/login')
    expect(header?.querySelector('nav li a[href="/"]')).toBeNull()
    expect(header?.querySelectorAll('a[href="/login"]')).toHaveLength(0)
    expect(header?.querySelectorAll('a[href="/signup"]')).toHaveLength(0)
    expect(host.querySelectorAll('button[data-mol-id="user-menu"]')).toHaveLength(0)
  } finally {
    await mounted.unmount()
  }
})

it('shows header auth actions on public routes and renders the authenticated shell on /', async () => {
  const publicView = await renderRoute('/public', { session: null })
  try {
    const publicHeader = publicView.container.querySelector('header')
    expect(publicHeader?.querySelector('nav li a[href="/"]')).toBeNull()
    expect(publicHeader?.querySelectorAll('a[href="/login"]')).toHaveLength(1)
    expect(publicHeader?.querySelectorAll('a[href="/signup"]')).toHaveLength(1)
  } finally {
    await publicView.unmount()
  }

  const authedView = await renderRoute('/other', {
    session: {
      user: { id: 'nav-test-user', email: 'nav@example.test' },
      accessToken: 'nav-test-token',
    },
  })
  const { container: host } = authedView
  try {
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
    expect(host.querySelector('h1')).not.toBeNull()
  } finally {
    await authedView.unmount()
  }
})
{{/feature}}
{{^feature auth}}
it('renders the routed shell and marks the active route current', async () => {
  const mounted = await renderRoute('/other')
  const { container: host } = mounted
  try {
    const home = host.querySelector<HTMLAnchorElement>('nav li a[href="/"]')
    if (!home) throw new Error('The home link did not render.')
    expect(home.getAttribute('aria-current')).toBeNull()
    await act(async () => home.click())
    expect(home.getAttribute('aria-current')).toBe('page')
    expect(host.querySelector('h1')).not.toBeNull()
  } finally {
    await mounted.unmount()
  }
})
{{/feature}}
