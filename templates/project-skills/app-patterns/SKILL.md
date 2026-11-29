---
name: app-patterns
description: Frontend architecture patterns. Creating pages, components, React hooks, state management, routing, and branding.
---

# App Patterns

## Key Imports & Return Shapes

- **Queries (`@molecule/app-query-react`)**: `useQuery(options | null)` returns `{ data, status, isFetching, isPreviousData, error, refetch }`. Options: `{ key, principal, enabled?, keepPreviousData?, staleTime?, fetch: (signal) => Promise<T> }` (`principal` is **required** on every query — use `'public'` for public queries, `viewerId` for personalized queries; pass `enabled: false` or `null` to skip). To invalidate cached queries by key prefix after a mutation, call `getQueryClient().invalidate([prefix])` from `@molecule/app-query` (note: `invalidate` marks stale; call `refetch()` on the active query when refreshing a view already on screen).
- **HTTP (`@molecule/app-http`)**: `const http = useHttpClient()` (or `getClient()` outside React). `baseURL` is already `'/api'` — pass base-relative paths like `http.get<T>('/todos')` (not `'/api/todos'`). Returns `{ data: T, status }`; helpers: `unwrapList<T>(res)`, `unwrapSingle<T>(res)`, `isHttpError(err)` (`err.status`, `err.message`, `err.response`).
- **React hooks (`@molecule/app-react`)**: `useAuth<UserProfile>()` → `{ user, status, isAuthenticated, login, register, logout }`; `useLogin<UserProfile>()` → `{ status, value, error, login, reset }`; `useSignup<UserProfile>()` → `{ status, value, error, signup, reset }`; `useHttpClient()`; `useTranslation()` → `{ t }`; `useProfileForm(options)`.
- **UI components (`@molecule/app-ui-react`)**: `Button`, `Input`, `Select`, `Textarea`, `Card`, `Badge`, `Modal`, `Alert`, `Spinner`, `Form`, `FormField`, `Tabs`, `Pagination`, `OptimisticToggleButton`. Always check props of template-shipped components in `app/src/components/` before passing custom props.
- **Routing (`@molecule/app-routing-react-router`)**: import `BrowserRouter`, `MemoryRouter`, `Link`, and `useListRoute({ pageSize, filters, selections, auth })` from `'@molecule/app-routing-react-router'` (not `'react-router'`, which triggers `router-commits-with-url`). Add top-level `<Route>` entries in `app/src/App.tsx` AND nav links in `app/src/components/Header.tsx` (`<AppHeader appName={APP_NAME} logoSize={LOGO_SIZE} navigation={{ label: 'Main', links }} userMenu={<UserMenu />} />` where `links: Record<string, { children: ReactNode }>`).
- **Dev server & branding**: Vite runs on `VITE_PORT` (default `3000`) and proxies `/api` to `VITE_API_TARGET` (default `http://localhost:4000`). Brand constants live in `app/src/branding.ts` (`APP_NAME`, `APP_LOGO`, `BRAND_COLOR`) and `app/index.html` `<title>`. Use `.js` extensions on all relative imports.

## Page Template

```tsx
import type { JSX } from 'react'
import type { UserProfile } from '@molecule/app-auth'
import { unwrapList } from '@molecule/app-http'
import { useQuery } from '@molecule/app-query-react'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { Link, useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

interface Todo {
  id: string
  title: string
}

export function TodoList(): JSX.Element {
  const cm = getClassMap()
  const http = useHttpClient()
  const { t } = useTranslation()
  const { status, user } = useAuth<UserProfile>()
  const label = (key: string, fallback: string) => t(key, undefined, { defaultValue: fallback })
  const list = useListRoute({ pageSize: 20, filters: { search: { defaultValue: '' } } })
  const viewer = user ? String(user.id) : 'anonymous'

  const items = useQuery(
    status === 'loading'
      ? null
      : {
          key: [http.baseURL, 'todos', viewer, list.filters, list.page],
          principal: viewer,
          keepPreviousData: true,
          fetch: (signal: AbortSignal) =>
            http
              .get('/todos', {
                signal,
                params: { ...list.filters, limit: list.pageSize, offset: list.offset },
              })
              .then(unwrapList<Todo>),
        },
  )

  return (
    <section className={cm.sp('p', 4)}>
      <h1>{label('todos.title', 'My Todos')}</h1>
      <input
        value={list.filters.search}
        onChange={(e) => list.setFilters({ search: e.target.value })}
        className={cm.cn(cm.input(), cm.sp('px', 3), cm.sp('py', 2))}
      />
      {status === 'loading' || items.isFetching ? (
        <p role="status">{label('common.loading', 'Loading...')}</p>
      ) : null}
      {items.status === 'error' ? (
        <p role="alert">{label('todos.loadFailed', 'Could not load todos.')}</p>
      ) : null}
      <ul>
        {items.data?.map((item) => (
          <li key={item.id}>{item.title}</li>
        ))}
      </ul>
      {!items.isPreviousData && items.data?.length === 0 ? (
        <p>{label('todos.empty', 'No todos yet.')}</p>
      ) : null}
      {list.page > 1 ? (
        <Link to={list.href({ page: list.page - 1 })}>{label('common.previous', 'Previous')}</Link>
      ) : null}
      <Link to={list.href({ page: list.page + 1 })}>{label('common.next', 'Next')}</Link>
    </section>
  )
}
```

## Rules

- Always render loading (`role="status"`), error (`role="alert"`), and empty states outside the item list on every list/detail view.
- Disable submit/action buttons while a mutation is in flight, and call `refetch()` on every list affected by the mutation.
- Key every query on its viewer (`principal`) when the response depends on the authenticated user; keep public URLs public after login.
- For edit forms, initialize fields from props inside a `<Form key={record.id} initial={record} />` child — never sync loaded record fields into `useState` via `useEffect` (triggers `molecule-local/effects-preserve-form-edits`).
