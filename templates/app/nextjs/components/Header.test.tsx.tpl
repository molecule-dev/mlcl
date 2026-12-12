// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import type { AppHeaderProps } from '@molecule/app-header-react'
import * as AppReact from '@molecule/app-react'
import { createMemoryRouter } from '@molecule/app-routing'

import { Header } from './Header.js'

vi.mock('@molecule/app-header-react', async () => {
  const { Link } = await import('@molecule/app-react/link')
  return {
    AppHeader: ({ navigation }: AppHeaderProps) => (
      <nav aria-label={navigation?.label}>
        {Object.entries(navigation?.links ?? {}).map(
          ([to, link]) =>
            link && (
              <Link key={to} to={to} aria-current={link['aria-current']}>
                {link.children}
              </Link>
            ),
        )}
      </nav>
    ),
  }
})

vi.mock('@molecule/app-react', async (importOriginal) => ({
  ...(await importOriginal<typeof AppReact>()),
  useTranslation: () => ({ t: (key: string) => key }),
}))

vi.mock('./UserMenu.js', () => ({ UserMenu: () => null }))

it('marks a primary navigation link as current after clicking it', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const router = createMemoryRouter({ initialEntries: ['/login'] })
  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    await act(() =>
      root.render(
        <AppReact.RouterProvider router={router}>
          <Header />
        </AppReact.RouterProvider>,
      ),
    )
    expect(container.querySelector('a')?.getAttribute('aria-current')).toBeNull()

    await act(() => container.querySelector('a')?.click())
    expect(container.querySelector('a')?.getAttribute('aria-current')).toBe('page')
  } finally {
    await act(() => root.unmount())
    vi.unstubAllGlobals()
  }
})
