// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import * as react from 'react'
import * as router from 'react-router'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AppHeader } from '@molecule/app-header-react'
import { I18nContext, ThemeContext } from '@molecule/app-react'
import { ListRouteNav, MemoryRouter, useListRoute } from '@molecule/app-routing-react-router'
import { TabFilter } from '@molecule/app-tab-filter-react'
import { Button } from '@molecule/app-ui-react'

import { formatGeneratedSource } from '../format.js'
import { applyFeatureSections } from '../optional-features.js'

vi.mock('@molecule/app-ui', () => ({
  getClassMap: () =>
    new Proxy(
      {},
      { get: (_target, key) => (key === 'cn' ? (...args: string[]) => args.join(' ') : () => '') },
    ),
}))
afterEach(cleanup)

type ViewId = 'all' | 'filtered'

/**
 * URL-backed collection views composed directly from `@molecule/app-routing-react-router`'s
 * `useListRoute` and `@molecule/app-tab-filter-react`'s `TabFilter`.
 */
function CollectionViews({
  path,
  labels,
}: {
  path: string
  labels: { all: string; filtered: string }
}): react.ReactElement {
  const route = useListRoute({
    selections: {
      all: { path },
      filtered: { path, query: { view: 'filtered' } },
    },
    defaultSelection: 'all',
  })
  const tabs: Array<{ id: ViewId; label: string }> =
    route.selection === 'filtered'
      ? [
          { id: 'all', label: labels.all },
          { id: 'filtered', label: labels.filtered },
        ]
      : [{ id: 'all', label: labels.all }]
  return react.createElement(TabFilter, {
    tabs,
    activeId: route.selection,
    onChange: (next) => route.select(next as ViewId),
  })
}

// A real non-X1 template's route graph supplies this consumer's collection path.
const blog = readFileSync(
  join(import.meta.dirname, '../../../templates/apps/blog/app/src/App.tsx'),
  'utf8',
)
const collectionPath = blog.match(/<Route path="([^"]+)" element={<PostList/)?.[1]

it('useListRoute + TabFilter returns from Blog filtered page two and preserves browser history', async () => {
  expect(collectionPath).toBe('/posts')
  const Location = (): react.ReactElement =>
    react.createElement('output', {}, router.useLocation().pathname + router.useLocation().search)
  const Back = (): react.ReactElement => {
    const navigate = router.useNavigate()
    return react.createElement('button', { onClick: () => navigate(-1) }, 'Back')
  }
  render(
    react.createElement(
      router.MemoryRouter,
      { initialEntries: [collectionPath + '?view=filtered&page=2'] },
      react.createElement(
        react.Fragment,
        {},
        react.createElement(CollectionViews, {
          path: collectionPath!,
          labels: { all: 'All posts', filtered: 'Saved posts' },
        }),
        react.createElement(Location),
        react.createElement(Back),
      ),
    ),
  )
  expect(screen.getByRole('tab', { name: 'Saved posts' }).getAttribute('aria-selected')).toBe(
    'true',
  )
  const collectionTab = screen.queryByRole('tab', { name: 'All posts' })
  expect(collectionTab, 'the selected view must retain navigation to its collection').not.toBeNull()
  fireEvent.click(collectionTab!)
  expect(screen.getByRole('status').textContent).toBe('/posts')
  expect(screen.queryByRole('tab', { name: 'Saved posts' })).toBeNull()
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Back' })))
  expect(screen.getByRole('status').textContent).toBe('/posts?view=filtered&page=2')
  expect(screen.getByRole('tab', { name: 'All posts' })).toBeTruthy()
})

it('ListRouteNav keeps all collection links visible, resets pagination, and restores history on Back', async () => {
  expect(collectionPath).toBe('/posts')
  const Location = (): react.ReactElement =>
    react.createElement('output', {}, router.useLocation().pathname + router.useLocation().search)
  const Back = (): react.ReactElement => {
    const navigate = router.useNavigate()
    return react.createElement('button', { onClick: () => navigate(-1) }, 'Back')
  }
  render(
    react.createElement(
      router.MemoryRouter,
      { initialEntries: [collectionPath + '?view=filtered&page=2'] },
      react.createElement(
        react.Fragment,
        {},
        react.createElement(ListRouteNav, {
          'aria-label': 'Post views',
          defaultSelection: 'all',
          selections: {
            all: { path: collectionPath!, label: 'All posts' },
            filtered: { path: collectionPath!, query: { view: 'filtered' }, label: 'Saved posts' },
          },
        }),
        react.createElement(Location),
        react.createElement(Back),
      ),
    ),
  )
  expect(screen.getByRole('link', { name: 'Saved posts' }).getAttribute('aria-current')).toBe(
    'page',
  )
  fireEvent.click(screen.getByRole('link', { name: 'All posts' }))
  expect(screen.getByRole('status').textContent).toBe('/posts')
  expect(screen.getByRole('link', { name: 'All posts' }).getAttribute('aria-current')).toBe('page')
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Back' })))
  expect(screen.getByRole('status').textContent).toBe('/posts?view=filtered&page=2')
  expect(screen.getByRole('link', { name: 'Saved posts' }).getAttribute('aria-current')).toBe(
    'page',
  )
})

it('counterexample: an ordinary tab row has only the tabs the application supplies', () => {
  const onChange = vi.fn()
  render(
    react.createElement(TabFilter, {
      tabs: [
        { id: 'compact', label: 'Compact' },
        { id: 'expanded', label: 'Expanded' },
      ],
      activeId: 'compact',
      onChange,
    }),
  )
  expect(screen.getAllByRole('tab')).toHaveLength(2)
  fireEvent.click(screen.getByRole('tab', { name: 'Expanded' }))
  expect(onChange).toHaveBeenCalledWith('expanded')
})

describe('W39-10 scaffold Header and navigation.ts contracts', () => {
  const templatesDir = join(import.meta.dirname, '../../../templates/app/react')

  function evalTsx(source: string, deps: Record<string, unknown>): Record<string, unknown> {
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.React,
      },
    })
    const exports: Record<string, unknown> = {}
    new Function('require', 'exports', 'React', outputText)(
      (spec: string) => {
        if (spec in deps) return deps[spec]
        throw new Error(`Unexpected module in Header/navigation test: ${spec}`)
      },
      exports,
      react,
    )
    return exports
  }

  it.each([
    ['auth', new Set(['auth'])],
    ['auth+settings', new Set(['auth', 'settings'])],
    ['no-auth', new Set<string>()],
  ])(
    'keeps navigation.ts, Header.tsx, and UserMenu.tsx Prettier-clean and exercises real AppHeader + UserMenu in signed-out and signed-in states with ariaLabel forwarding (%s)',
    async (mode, features) => {
      const navRaw = readFileSync(join(templatesDir, 'navigation.ts.tpl'), 'utf8')
      const headerRaw = readFileSync(join(templatesDir, 'components', 'Header.tsx.tpl'), 'utf8')
      const navSrc = applyFeatureSections(navRaw, features)
      const headerSrc = applyFeatureSections(headerRaw, features)

      expect(navSrc).toBe(await formatGeneratedSource(navSrc, join(templatesDir, 'navigation.ts')))
      expect(headerSrc).toBe(
        await formatGeneratedSource(headerSrc, join(templatesDir, 'components', 'Header.tsx')),
      )
      expect(navSrc).not.toContain('\u2014')
      expect(headerSrc).not.toContain('\u2014')

      if (mode === 'no-auth') {
        expect(navSrc).not.toMatch(/UserMenu|extraAuthPaths|userMenuActions/)
        expect(headerSrc).not.toMatch(/UserMenu|useIsAuthenticated/)
      }

      const hasAuth = features.has('auth')
      let userMenuSrc: string | undefined
      if (hasAuth) {
        const userMenuRaw = readFileSync(
          join(templatesDir, 'features', 'auth', 'components', 'UserMenu.tsx.tpl'),
          'utf8',
        )
        userMenuSrc = applyFeatureSections(userMenuRaw, features)
        expect(userMenuSrc).toBe(
          await formatGeneratedSource(
            userMenuSrc,
            join(templatesDir, 'components', 'UserMenu.tsx'),
          ),
        )
        expect(userMenuSrc).not.toContain('\u2014')
        expect(userMenuSrc).toContain('aria-label={item.ariaLabel}')
      }

      const navMod = evalTsx(navSrc, {}) as {
        getAppNavigation: (t: (key: string) => string) => {
          label?: string
          items: ReadonlyArray<{ to: string; label: string }>
          themeToggle?: react.ReactNode
          extraActions?: react.ReactNode
        }
      }
      const defaultConfig = navMod.getAppNavigation((k) => k)
      expect(defaultConfig.themeToggle).toBeUndefined()

      let authState = {
        isAuthenticated: false,
        user: null as { id: string; name?: string; email?: string } | null,
      }
      const logoutSpy = vi.fn(async () => {
        authState = { isAuthenticated: false, user: null }
      })

      const customNavMod = {
        getAppNavigation: () => ({
          label: 'Primary navigation',
          items: [
            {
              to: '/articles',
              label: 'Articles',
              visibility: 'public' as const,
              ariaLabel: 'Browse articles',
              isActive: (pathname: string) => pathname.startsWith('/articles'),
            },
            {
              to: '/studio',
              label: 'Studio',
              visibility: 'auth' as const,
              ariaLabel: 'Author studio',
            },
          ],
          userMenuActions: [
            {
              to: '/drafts',
              label: 'Drafts',
              ariaLabel: 'Open personal drafts',
              dataMolId: 'user-drafts',
            },
          ],
          extraActions: react.createElement(
            'form',
            { role: 'search', 'aria-label': 'Search articles' },
            react.createElement('input', { type: 'search', 'aria-label': 'Search query' }),
          ),
        }),
      }

      const appReactShim = {
        useTranslation: () => ({
          t: (k: string, _v?: unknown, opts?: { defaultValue?: string }) => opts?.defaultValue ?? k,
        }),
        useIsAuthenticated: () => authState.isAuthenticated,
        useAuth: () => ({
          isAuthenticated: authState.isAuthenticated,
          user: authState.user,
          logout: logoutSpy,
        }),
      }

      const classMapShim = {
        getClassMap: () =>
          new Proxy(
            {},
            {
              get: (_target, key) =>
                key === 'cn' ? (...args: string[]) => args.filter(Boolean).join(' ') : () => '',
            },
          ),
      }

      const userMenuMod = userMenuSrc
        ? (evalTsx(userMenuSrc, {
            react,
            'react-router': router,
            '@molecule/app-react': appReactShim,
            '@molecule/app-ui': classMapShim,
            '@molecule/app-ui-react': {
              Button,
              UserMenu: ({ children }: { children?: react.ReactNode }) =>
                react.createElement(
                  'div',
                  { 'data-mol-id': 'user-menu' },
                  react.createElement('button', { type: 'button' }, 'Account drawer'),
                  children,
                ),
              usePanelClose: () => () => undefined,
            },
            '../navigation.js': customNavMod,
            './SettingsPanel.js': {
              SettingsPanel: () => react.createElement('div', null, 'Settings'),
            },
          }) as { UserMenu: () => react.ReactElement | null })
        : undefined

      // Use REAL @molecule/app-header-react AppHeader (not a fake stub) alongside real Header + UserMenu.
      const headerMod = evalTsx(headerSrc, {
        'react-router': router,
        '@molecule/app-header-react': { AppHeader },
        '@molecule/app-react': appReactShim,
        '@molecule/app-ui': classMapShim,
        '../branding.js': { APP_NAME: 'Notebook', LOGO_SIZE: 28 },
        '../navigation.js': customNavMod,
        ...(userMenuMod ? { './UserMenu.js': userMenuMod } : {}),
      }) as { Header: () => react.ReactElement }

      const themeProviderStub = {
        getTheme: () => ({ name: 'light', mode: 'light' as const }),
        getThemes: () => [
          { name: 'light', mode: 'light' as const },
          { name: 'dark', mode: 'dark' as const },
        ],
        setTheme: vi.fn(),
        cycleTheme: vi.fn(),
        subscribe: () => () => undefined,
      }
      const i18nProviderStub = {
        getLocale: () => 'en',
        setLocale: vi.fn(),
        getLocales: () => [{ code: 'en', name: 'English' }],
        addLocale: vi.fn(),
        addTranslations: vi.fn(),
        t: (k: string, _v?: unknown, opts?: { defaultValue?: string }) => opts?.defaultValue ?? k,
        exists: () => true,
        formatNumber: (n: number) => String(n),
        formatDate: (d: Date) => d.toISOString(),
        formatRelativeTime: () => '',
        formatList: (items: string[]) => items.join(', '),
        onLocaleChange: () => () => undefined,
        getDirection: () => 'ltr' as const,
      }

      const renderHeaderAt = (initialPath: string): ReturnType<typeof render> =>
        render(
          react.createElement(
            I18nContext.Provider,
            { value: i18nProviderStub as never },
            react.createElement(
              ThemeContext.Provider,
              { value: themeProviderStub as never },
              react.createElement(
                MemoryRouter,
                { initialEntries: [initialPath], signInPath: false },
                react.createElement(headerMod.Header),
              ),
            ),
          ),
        )

      // 1. Signed-out state on public route
      authState = { isAuthenticated: false, user: null }
      const guestView = renderHeaderAt('/articles/first-post')
      expect(screen.getByRole('search', { name: 'Search articles' })).toBeTruthy()
      const publicLink = screen.getByRole('link', { name: 'Browse articles' })
      expect(publicLink.getAttribute('aria-current')).toBe('page')
      expect(screen.queryByRole('link', { name: 'Author studio' })).toBeNull()
      if (hasAuth) {
        expect(screen.getByRole('link', { name: 'Log in' })).toBeTruthy()
        expect(screen.getByRole('link', { name: 'Sign up' })).toBeTruthy()
      }
      guestView.unmount()

      // 2. Signed-out state on /login omits header Log in / Sign up links
      if (hasAuth) {
        const loginView = renderHeaderAt('/login')
        expect(screen.queryByRole('link', { name: 'Log in' })).toBeNull()
        expect(screen.queryByRole('link', { name: 'Sign up' })).toBeNull()
        loginView.unmount()
      }

      // 3. Signed-in state exposes auth nav link AND UserMenu userMenuActions with forwarded aria-label
      if (hasAuth) {
        authState = { isAuthenticated: true, user: { id: 'u-1', name: 'Ada Lovelace' } }
        const authedView = renderHeaderAt('/studio')
        const studioLink = screen.getByRole('link', { name: 'Author studio' })
        expect(studioLink.getAttribute('aria-current')).toBe('page')
        const draftsAction = screen.getByRole('link', { name: 'Open personal drafts' })
        expect(draftsAction.getAttribute('href')).toBe('/drafts')
        expect(draftsAction.getAttribute('data-mol-id')).toBe('user-drafts')
        expect(screen.queryByRole('link', { name: 'Log in' })).toBeNull()
        if (features.has('settings')) {
          expect(screen.getByRole('button', { name: 'Account drawer' })).toBeTruthy()
        } else {
          expect(screen.getByText('Ada Lovelace')).toBeTruthy()
          const logoutBtn = screen.getByRole('button', { name: 'Log out' })
          await act(async () => {
            fireEvent.click(logoutBtn)
          })
          expect(logoutSpy).toHaveBeenCalledTimes(1)
        }
        authedView.unmount()
      }
    },
  )
})
