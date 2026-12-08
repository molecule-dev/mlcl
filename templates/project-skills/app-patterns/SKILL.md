---
name: app-patterns
description: Frontend architecture patterns. Composing pages from Molecule primitives, generated resource hooks, routing, forms, and branding.
---

# App Patterns

## Compose Molecule Primitives First

Do not hand-roll loading/error/empty state machines, confirmation dialogs, page headers, or API cache glue — compose the installed Molecule pieces directly:

- **Generated resource clients (`app/src/resources/*.ts`)**: For installed `@molecule/api-resource-*` packages, `mlcl create` / `mlcl add --inject` (or `npx mlcl resources --package <pkg>`) generates typed hooks and mutations (`use<Plural>`, `use<Plural>Page`, `use<Singular>`, `create<Singular>`, `update<Singular>`, `delete<Singular>`) backed by `createQueryResource`. Writes publish the saved record into the cache and refresh active lists automatically.
- **Queries (`@molecule/app-query-react`)**:
  - `useListQuery(route, { viewer, ... }, ({ viewer }, list) => ...)` pairs `useListRoute` with `useQuery` and pauses while auth restores (`viewer === null`) or `!route.canLoad`.
  - `useQuery(options | null)` returns `{ data, status, isFetching, isPreviousData, error, refetch }` (`principal` is required: `'public'` for viewer-independent reads, `viewerId` for personalized reads).
  - `<QueryContent query={query} pending={...} error={...} missing={...} empty={{ when, render }}>{(data) => ...}</QueryContent>` handles idle/loading, error, 404/null, empty, and keyed record remounts (`getRecordId` + `recordKey`) without mounting actions before data arrives.
  - `createQueryResource<T>(...)` describes a custom resource once (`list`, `listPage`, `detail`, `create`, `update`, `remove`, `toggle`) so pages never mirror API responses into `useState`.
- **UI primitives (`@molecule/app-ui-react`)**:
  - **Chrome & states**: `PageHeader` (`title`, `description`, `actions`, `breadcrumbs`), `PageShell`, `LoadErrorBanner` (`message`, `onRetry` — built-in pending Retry button), `EmptyState` (`icon`, `title`, `description`, `action`), `Spinner`, `Skeleton`, `Alert` (`status`).
  - **Actions & forms**: `Form` (awaits async `onFormSubmit`, disables its fieldset while pending, renders rejected submit errors), `FormField`, `Input`, `Textarea`, `Select`, `Checkbox`, `Switch`, `Button`, `ConfirmButton` (built-in two-step inline confirm + Cancel + pending state), `ConfirmDialog`, `PromptDialog`, `OptimisticToggleButton`, `Card`, `Badge`, `Modal`, `Tabs`, `Pagination`, `Table`.
- **HTTP (`@molecule/app-http`)**: `const http = useHttpClient()` (`baseURL` is already `'/api'` — pass `'/items'`, not `'/api/items'`). Helpers: `unwrapList<T>(res)`, `unwrapSingle<T>(res)`, `isHttpError(err)` (`err.status`, `err.message`).
- **React hooks (`@molecule/app-react`)**: `useAuth<UserProfile>()`, `useLogin<UserProfile>()`, `useSignup<UserProfile>()`, `useHttpClient()`, `useTranslation()`, `useProfileForm(options)`.
- **Markdown (`app/src/bonds/index.ts`)**: render safe Markdown with `<MarkdownContent markdown={text} />` imported from `'../bonds/index.js'` (keeps the concrete `@molecule/app-markdown-react-markdown` bond isolated inside `app/src/bonds/`; never import `react-markdown`, `rehype-raw`, or concrete markdown provider packages in pages).
- **Routing (`@molecule/app-routing-react-router`)**: import `BrowserRouter`, `MemoryRouter`, `Link`, and `useListRoute({ pageSize, filters, selections, auth })` from `'@molecule/app-routing-react-router'`. Add top-level routes in `app/src/App.tsx` and links in `app/src/components/Header.tsx` (`<AppHeader appName={APP_NAME} logoSize={LOGO_SIZE} navigation={{ label: 'Main', links }} userMenu={<UserMenu />} />`).
- **Styling & branding**: style ONLY with `getClassMap()` typed primitives (`cm.sp()`, `cm.bgColor()`, `cm.when(...)`, etc.) and `@molecule/app-ui-react` (never raw Tailwind class names; declare app-specific colours, fonts, or `@utility` styles in `src/app-colors.d.ts`, `src/app-fonts.d.ts`, or `src/app-styles.d.ts`). Brand constants live in `app/src/branding.ts` and `app/index.html` `<title>`. Use `.js` extensions on all relative imports.

## Composed Page Pattern

```tsx
import { type JSX, useEffect, useState } from 'react'
import type { UserProfile } from '@molecule/app-auth'
import { isHttpError } from '@molecule/app-http'
import { QueryContent, useListQuery } from '@molecule/app-query-react'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'
import {
  Alert,
  Button,
  ConfirmButton,
  EmptyState,
  Form,
  Input,
  LoadErrorBanner,
  PageHeader,
  Pagination,
  Spinner,
} from '@molecule/app-ui-react'

interface Item {
  id: string
  title: string
}

export function ItemList(): JSX.Element {
  const cm = getClassMap()
  const http = useHttpClient()
  const { t } = useTranslation()
  const { status, user } = useAuth<UserProfile>()
  const list = useListRoute({ pageSize: 20, filters: { q: { defaultValue: '' } } })
  const [searchDraft, setSearchDraft] = useState(list.filters.q)
  const [actionError, setActionError] = useState<string | null>(null)
  const viewer = status === 'loading' ? null : user ? String(user.id) : 'anonymous'

  // Sync draft input when URL query changes via Back/Forward or Clear without remounting the input.
  useEffect(() => {
    setSearchDraft(list.filters.q)
  }, [list.filters.q])

  const query = useListQuery(list, { viewer }, ({ viewer: principal }, route) => ({
    key: ['items', principal, route.filters, route.offset, route.pageSize],
    principal,
    keepPreviousData: true,
    fetch: async (signal: AbortSignal) =>
      (
        await http.get<{ data: Item[]; total: number }>('/items', {
          signal,
          params: { ...route.filters, limit: route.pageSize, offset: route.offset },
        })
      ).data,
  }))

  return (
    <section className={cm.container({ size: 'lg' })}>
      <PageHeader title={t('items.title', undefined, { defaultValue: 'Items' })} />
      {actionError ? <Alert status="error">{actionError}</Alert> : null}
      <Form role="search" onFormSubmit={() => list.setFilters({ q: searchDraft.trim() })}>
        <Input type="search" value={searchDraft} onChange={(e) => setSearchDraft(e.target.value)} />
        <Button type="submit">{t('common.search', undefined, { defaultValue: 'Search' })}</Button>
      </Form>
      <QueryContent
        query={query}
        pending={<Spinner label={t('common.loading', undefined, { defaultValue: 'Loading…' })} />}
        error={() => (
          <LoadErrorBanner
            message={t('items.loadFailed', undefined, { defaultValue: 'Could not load items.' })}
            onRetry={() => void query.refetch()}
          />
        )}
        empty={{
          when: (page) => page.data.length === 0,
          render: () => (
            <EmptyState
              title={
                list.filters.q
                  ? t('items.noMatches', undefined, { defaultValue: 'No matching items.' })
                  : t('items.empty', undefined, { defaultValue: 'No items yet.' })
              }
            />
          ),
        }}
      >
        {(page) => {
          const totalPages = Math.max(1, Math.ceil(page.total / list.pageSize))
          return (
            <>
              <ul>
                {page.data.map((item) => (
                  <li key={item.id}>
                    <span>{item.title}</span>
                    <ConfirmButton
                      size="sm"
                      variant="ghost"
                      color="error"
                      label={t('common.delete', undefined, { defaultValue: 'Delete' })}
                      aria-label={`Delete ${item.title}`}
                      onConfirm={async () => {
                        setActionError(null)
                        // The HTTP write interceptor invalidates active queries automatically.
                        await http.delete(`/items/${encodeURIComponent(item.id)}`)
                      }}
                      onError={(err) =>
                        setActionError(
                          isHttpError(err)
                            ? err.message
                            : t('items.deleteFailed', undefined, {
                                defaultValue: 'Could not delete item.',
                              }),
                        )
                      }
                    />
                  </li>
                ))}
              </ul>
              {totalPages > 1 || list.page > 1 ? (
                <Pagination
                  page={list.page}
                  totalPages={totalPages}
                  onPageChange={(p) => list.setPage(p)}
                />
              ) : null}
            </>
          )
        }}
      </QueryContent>
    </section>
  )
}
```

## Rules

- **Use `QueryContent` + `LoadErrorBanner` + `EmptyState` + `ConfirmButton` + `Form`** instead of repeating manual state checks, `window.confirm`, or custom error alerts. Treat `query.status === 'idle'` as loading (never flash `<EmptyState>` before the first response arrives). For detail/edit views, mount stateful detail children (comments, panels, edit forms) inside `<QueryContent query={query} getRecordId={(r) => r.id} recordKey={viewer}>` (or pass `key={record.id}`) so switching records starts clean state and failed/404 loads render `missing` instead of an empty form underneath. On edit pages for publicly readable records, verify ownership (`user?.id === record.authorId` / `ownerId`) before rendering the edit form.
- **Avoid `keepPreviousData: true` on tabbed/mode-switched lists**, and pass `missing={...}` to `<QueryContent>` so HTTP 404 errors render Not Found instead of a retryable error banner. Paginate EVERY list (including secondary lists like comments or requests — never hardcode `limit: 50`/`100` without `<Pagination>`), and keep `<Pagination>` rendered when `page > 1` so deleting the last item on page `N` never strands the user on a dead-end empty screen. Do not manually call `query.refetch()` right after a successful `http.post`/`put`/`patch`/`delete` — the bonded HTTP interceptor already invalidates queries (calling both triggers duplicate fetches).
- **Keep forms accessible and predictable**: wrap every create/edit form in `<Form noValidate onFormSubmit={...}>` (never mix HTML `required` with JS per-field errors, never disable Submit on empty fields, never unmount the form while saving). For multi-action forms (such as Save draft vs Publish), keep ONE `<Button type="submit">` that preserves the current state so pressing Enter never unexpectedly publishes or unpublishes, and wire status transitions to explicit `<Button type="button" onClick={...}>` controls. For sibling row actions (such as Approve and Decline), track per-action pending state (`pendingKey = `${row.id}:${action}``) so one button's spinner never spins its sibling. Validate client-side with per-field errors (`aria-invalid` / `aria-describedby`), mount comment forms only on published records (with owner/author moderation controls), use `useId()` for reusable form control IDs, surface `isHttpError(err) ? err.message : fallback` inside `<Alert status="error">` (`role="alert"`), and give repeated row buttons item-specific `aria-label`s.
- **URL-backed search & pagination**: submit search via `<Form role="search" onFormSubmit={...}>` using a single-line `<Input type="search">` (never `<Textarea>`) synced through `useListRoute` via `useEffect(() => { setSearchDraft(list.filters.q) }, [list.filters.q])` — NEVER put `key={list.filters.q}` on the search `<Form>` or `<Input>` (remounting steals keyboard focus) and never call `setFilters` on every keystroke. Put `type="button"` on Clear/Cancel buttons, pass `{ signal }` on all `useQuery` fetches, and encode dynamic URL params with `encodeURIComponent(...)`.
- **Clean navigation & shared types**: never duplicate `/login` or `/signup` in `Header` alongside `<UserMenu />`, omit `aria-label` on `<nav>`, hide header nav on mobile without a toggle, put `role="tab"` on `<Link>`, import sibling `pages/*.tsx`, or shadow `types/api.d.ts` with `api.ts`. Reuse `PaginatedResponse<T>` and resource contracts from `../types/api.js`.
- **Frontend tests**: render the real routed `<App>` inside `<MemoryRouter>` to verify protected-route redirects, search/filters, empty states, 500 + Retry recovery, form validation, and delete confirmation; reset `getQueryClient().clear()` and `await authClient.logout()` in `beforeEach` (never `window.localStorage.clear()`), and stub `globalThis.fetch` (never `vi.mock()` `app/src/lib/`).
