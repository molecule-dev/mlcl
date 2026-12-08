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

  try {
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
    expect(greeting()).toBe('Hello, World!')

    const user = { id: 'rust-home-user', name: 'Ada', email: 'rust-ada@example.test' }
    await act(async () => {
      client.setSession({ user, accessToken: 'rust-home-session-fixture' })
    })
    expect(greeting()).toBe('Hello, Ada!')

    await act(async () => {
      client.setUser({ id: user.id, email: user.email })
    })
    expect(greeting()).toBe('Hello, rust-ada@example.test!')

    await act(async () => {
      host.querySelector('button')?.click()
    })
    expect(greeting()).toBe('Hello, World!')
  } finally {
    await act(async () => {
      root.unmount()
    })
    host.remove()
    client.destroy()
    vi.unstubAllGlobals()
  }
})
