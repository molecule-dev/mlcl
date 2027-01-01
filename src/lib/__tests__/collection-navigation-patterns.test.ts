// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import * as react from 'react'
import * as router from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'

import { ListRouteNav, useListRoute } from '@molecule/app-routing-react-router'
import { TabFilter } from '@molecule/app-tab-filter-react'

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
