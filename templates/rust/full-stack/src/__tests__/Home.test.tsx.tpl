// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import { createJWTAuthClient } from '@molecule/app-auth'
import { AuthProvider, I18nProvider } from '@molecule/app-react'

import { setupAppUiTailwind } from '../bonds/app-ui-tailwind.js'
import { i18nProvider } from '../bonds/i18n-default.js'
import { Home } from '../pages/Home.js'

it('updates the greeting as the active session and profile change', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  setupAppUiTailwind()
  const client = createJWTAuthClient({
    storage: 'memory',
    autoRefresh: false,
    logoutEndpoint: null,
  })
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  const greeting = () => host.querySelector('h1')?.textContent
  const expectedGreeting = (name: string) => `${i18nProvider.t('home.greeting')}${name}!`

  try {
    await i18nProvider.setLocale(i18nProvider.getLocale())
    await client.initialize()
    await act(async () => {
      root.render(
        <I18nProvider provider={i18nProvider}>
          <AuthProvider client={client}>
            <Home />
            <button type="button" onClick={() => void client.logout()}>
              End fixture session
            </button>
          </AuthProvider>
        </I18nProvider>,
      )
    })
    const anonymous = expectedGreeting(i18nProvider.t('home.world'))
    await expect.poll(greeting, { message: 'Greeting before sign-in' }).toBe(anonymous)

    const user = { id: 'rust-home-user', name: 'Ada', email: 'rust-ada@example.test' }
    await act(async () => {
      client.setSession({ user, accessToken: 'rust-home-session-fixture' })
    })
    await expect
      .poll(greeting, { message: 'Greeting after sign-in' })
      .toBe(expectedGreeting(user.name))

    await act(async () => {
      client.setUser({ id: user.id, email: user.email })
    })
    await expect
      .poll(greeting, { message: 'Greeting after changing profile' })
      .toBe(expectedGreeting(user.email))

    await act(async () => {
      host.querySelector('button')?.click()
    })
    await expect.poll(greeting, { message: 'Greeting after sign-out' }).toBe(anonymous)
  } finally {
    await act(async () => {
      root.unmount()
    })
    host.remove()
    client.destroy()
    vi.unstubAllGlobals()
  }
}, 15_000)
