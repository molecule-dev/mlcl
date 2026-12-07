// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import { MemoryRouter } from '@molecule/app-routing-react-router'

import { AppRoot } from '../App.js'
import { setupProviders } from '../bonds/index.js'
import { Header } from '../components/Header.js'

it('marks the active account link and switches it when the visitor navigates', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  try {
    await setupProviders()
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/login']}>
          <AppRoot>
            <Header />
          </AppRoot>
        </MemoryRouter>,
      )
    })
    const login = host.querySelector('nav a[href="/login"]')
    const signup = host.querySelector<HTMLAnchorElement>('nav a[href="/signup"]')
    expect(host.querySelectorAll('a[href="/login"]')).toHaveLength(1)
    expect(host.querySelectorAll('a[href="/signup"]')).toHaveLength(1)
    expect(login?.getAttribute('aria-current')).toBe('page')
    expect(signup?.getAttribute('aria-current')).toBeNull()
    if (!signup) throw new Error('The sign-up link did not render.')
    await act(async () => signup.click())
    expect(login?.getAttribute('aria-current')).toBeNull()
    expect(signup.getAttribute('aria-current')).toBe('page')
  } finally {
    await act(async () => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  }
})
