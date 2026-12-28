// @requires @molecule/app-routing-react-router 1.11.0
// @requires @molecule/app-ui-react 4.19.0
// @requires @molecule/app-ui 1.25.0
import type { ReactNode } from 'react'

import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'
import { Pagination } from '@molecule/app-ui-react'

/** Props for {@link PaginatedList}. */
export interface PaginatedListProps<T> {
  /** Items for the current page. */
  items: readonly T[]
  /** Total matching items across all pages. */
  total: number
  /** Stable key extractor for each item. */
  getKey: (item: T) => string
  /** Render one row/card. */
  renderItem: (item: T) => ReactNode
  /** Rendered when the current page has no items. */
  empty: ReactNode
  /**
   * URL query key for this pager. Pass distinct keys (for example `'page'` and
   * `'commentsPage'`) when rendering multiple independent pagers on one route.
   */
  pageParam?: string
  /** Page size passed to `useListRoute`. Defaults to `20`. */
  pageSize?: number
}

/**
 * URL-backed paginated list built on `useListRoute` and `<Pagination>`.
 *
 * Keeps pagination in the URL so reloads and Back/Forward preserve state,
 * supports multiple independent pagers via `pageParam`, and keeps `<Pagination>`
 * rendered whenever `totalPages > 1 || list.page > 1` so an empty Page 2+
 * always remains recoverable.
 */
export function PaginatedList<T>({
  items,
  total,
  getKey,
  renderItem,
  empty,
  pageParam = 'page',
  pageSize = 20,
}: PaginatedListProps<T>): ReactNode {
  const cm = getClassMap()
  const list = useListRoute({ pageSize, pageParam })
  const totalPages = Math.max(1, Math.ceil(total / list.pageSize))

  return (
    <div className={cm.flex({ direction: 'col', gap: 'md' })}>
      {items.length > 0 ? (
        <ul className={cm.flex({ direction: 'col', gap: 'sm' })}>
          {items.map((item) => (
            <li key={getKey(item)}>{renderItem(item)}</li>
          ))}
        </ul>
      ) : (
        empty
      )}
      {totalPages > 1 || list.page > 1 ? (
        <Pagination page={list.page} totalPages={totalPages} onChange={list.setPage} />
      ) : null}
    </div>
  )
}
