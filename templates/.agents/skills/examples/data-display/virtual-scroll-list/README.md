---
name: virtual-scroll-list
intent: |
  - "My list has 10,000 rows and the page is slow"
  - "Virtual scrolling / windowing for a huge list"
  - "Infinite scroll through thousands of records"
  - "Render a long activity log or feed smoothly"
  - "Only render the rows on screen"
keywords:
  [
    virtual scroll,
    virtualized list,
    virtual list,
    windowing,
    infinite scroll,
    large list,
    long list,
    10000 rows,
    performance,
    lazy loading,
    tanstack virtual,
    react-window,
    feed,
    log,
  ]
---

# Virtualized list (10,000+ rows, loaded page by page)

**When to copy this example:** a list or feed is long enough that rendering
every row makes the page slow: an activity log, audit trail, message
history, contact list or transaction list with thousands of rows.

**No API keys.** `@molecule/app-virtual-scroll-tanstack` runs TanStack
Virtual in the browser. It is **headless**: it returns geometry (which rows
are visible and where they go) and renders nothing. `VirtualList.tsx`
renders the rows. Only about 20 rows plus `overscan` exist in the DOM at any
scroll position.

## What you'll install

```bash
npx mlcl add @molecule/app-virtual-scroll @molecule/app-virtual-scroll-tanstack --inject
```

Run this from the project root. The API side only uses `@molecule/api-database`
and `@molecule/api-i18n`, which every scaffold already has. The handler reads
your existing `activity_events` table (`id`, `user_id`, `created_at`,
`actor_name`, `summary`) and ships no migration. Rename it to fit your data,
and index `(user_id, created_at, id)`.

## Files in this example

| Path                             | What it does                                                                                                                                                                                                                                                                                                                                                                                              |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/components/VirtualList.tsx` | Reusable list. Creates the virtualizer once (`createVirtualizer(scrollEl, …)`, `onChange` re-renders), renders a bounded scroll box, a spacer sized to `getTotalSize()`, and only `getVirtualItems()` at `translateY(item.start)`. Measures each row (`data-index` + `measureElement`), updates `count` in place with `setCount()`, reports the visible range, and exposes `scrollToIndex` through `ref`. |
| `app/hooks/usePagedRows.ts`      | Fetches 200-row pages only for the rows being viewed. Gives the server total from the first page, `getRow(i)` (`undefined` while loading), `ensureRange(first, last)` and `retry()`. Each request is abortable and late answers are dropped.                                                                                                                                                              |
| `app/pages/ActivityLogPage.tsx`  | Concrete usage: `count` = server total (so the scrollbar spans every row), skeleton rows while a page loads, Newest/Oldest jump buttons, empty and error states, and a pinned `asOf` snapshot sent as `before`.                                                                                                                                                                                           |
| `app/locales/en/activity.ts`     | English copy for the `activity.*` keys.                                                                                                                                                                                                                                                                                                                                                                   |
| `api/handlers/activity.ts`       | `GET /?offset&limit&before`: the signed-in user's events, newest first, `limit` capped at 200, total ordering (`created_at`, `id`), and `{ rows, total, asOf }` so later pages read the same snapshot.                                                                                                                                                                                                    |

Mount the handler in `api/src/App/router.ts`:
`router.use('/activity', activityHandler)`. The client calls `/api/activity`.

## Bond wiring (app entry, e.g. `app/src/main.tsx`, ONCE)

`--inject` writes this for you. Check that it is there:

```typescript
import { setProvider } from '@molecule/app-virtual-scroll'
import { provider } from '@molecule/app-virtual-scroll-tanstack'

setProvider(provider) // createVirtualizer() throws until this has run
```

In unit tests (jsdom / happy-dom report every element as 0x0), bond
`setProvider(createTestProvider({ viewport: { width: 800, height: 560 } }))`
from `@molecule/app-virtual-scroll` instead. `VirtualList` also passes
`initialRect` so rows render before the first layout measurement.

## Anti-patterns

- Do not install `react-window`, `react-virtualized` or
  `@tanstack/react-virtual`, and do not invent
  `@molecule/app-virtual-list` or `@molecule/app-infinite-scroll`. The real
  packages are `@molecule/app-virtual-scroll` (core) +
  `@molecule/app-virtual-scroll-tanstack` (provider).
- Do not map over all rows and hope the provider hides some. The instance
  returns geometry only. Render ONLY `getVirtualItems()` inside a spacer of
  `getTotalSize()`, each row absolutely positioned at `item.start`. Skip
  the spacer and the scrollbar is wrong. Skip the positioning and rows overlap.
- Do not put the list in a container without a bounded height (a flex child
  that grows with its content). The scroll box must be the thing that
  scrolls, or every row is "visible" and all 10,000 render.
- Do not forget `onChange` → re-render. The instance changes internally as
  the user scrolls. Without the callback the visible window never moves and
  you see blank space.
- Do not fetch all rows up front (`?limit=10000`), and do not recreate the
  virtualizer when data arrives. Load pages for the visible range, pass the
  server total as `count`, and call `setCount()` when it changes. Recreating
  the virtualizer resets the scroll position.
- Do not page with `offset` over a sort key that is not unique, or over a
  table that grows while the user scrolls. Order by `created_at, id` and pin
  the snapshot with `before=asOf`, or pages overlap and rows show twice.

## Verify

Seed 10,000+ events for one user and open the page → the first rows show at
once, the header reads "10,000 events", and devtools shows about 20–40 row
elements in the list. Drag the scrollbar to the middle → skeleton rows fill
in with the right events, with no gaps or overlaps. "Oldest" jumps to the
last event. The network tab shows separate `/api/activity?offset=…&limit=200`
requests for each region you scrolled through, never one huge request.
