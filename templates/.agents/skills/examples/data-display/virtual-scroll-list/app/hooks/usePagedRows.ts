import { useCallback, useEffect, useRef, useState } from 'react'

/** One page of rows plus the total row count. */
export interface RowPage<T> {
  rows: T[]
  total: number
}

/** Loads rows `[offset, offset + limit)`; must reject on failure and honor `signal`. */
export type LoadRowPage<T> = (
  offset: number,
  limit: number,
  signal: AbortSignal,
) => Promise<RowPage<T>>

export interface PagedRows<T> {
  /** Total rows on the server, or `null` until the first page answers. */
  total: number | null
  /** The row at `index`, or `undefined` while its page is still loading. */
  getRow(index: number): T | undefined
  /** Loads every page touching rows `first..last` that is not loaded or loading. */
  ensureRange(first: number, last: number): void
  /** Whether a page request failed (shown until `retry()`). */
  failed: boolean
  /** Re-requests every page that failed. */
  retry(): void
}

/**
 * Loads a large list PAGE BY PAGE as the user scrolls, instead of fetching
 * 10,000 rows up front. Pair it with `<VirtualList>`: pass `total` as the
 * list's `count` (so the scrollbar spans every row from the start), render a
 * placeholder while `getRow(i)` is `undefined`, and wire the list's
 * `onRangeChange` to `ensureRange`.
 *
 * Each request carries its own AbortSignal: unmounting aborts everything in
 * flight, and a late answer from an aborted request is dropped instead of
 * landing in a list the user already left.
 *
 * @param loadPage - Fetches one page; the latest function is always used.
 * @param pageSize - Rows per request. Match the API's maximum `limit`.
 * @returns The paged-rows state and controls.
 */
export function usePagedRows<T>(loadPage: LoadRowPage<T>, pageSize = 200): PagedRows<T> {
  // Rendered data lives in state (a 10,000-row list is only ~50 pages, so
  // copying the Map per arrival is cheap). The refs below are bookkeeping
  // read only inside callbacks, never during render.
  const [pages, setPages] = useState<ReadonlyMap<number, T[]>>(() => new Map())
  const loaded = useRef(new Set<number>())
  const inFlight = useRef(new Map<number, AbortController>())
  const failedPages = useRef(new Set<number>())
  const [total, setTotal] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)

  const loadRef = useRef(loadPage)
  useEffect(() => {
    loadRef.current = loadPage
  })

  const fetchPage = useCallback(
    (pageIndex: number): void => {
      if (loaded.current.has(pageIndex) || inFlight.current.has(pageIndex)) return
      const controller = new AbortController()
      inFlight.current.set(pageIndex, controller)
      loadRef
        .current(pageIndex * pageSize, pageSize, controller.signal)
        .then((page) => {
          if (controller.signal.aborted) return
          loaded.current.add(pageIndex)
          failedPages.current.delete(pageIndex)
          setPages((previous) => new Map(previous).set(pageIndex, page.rows))
          setTotal(page.total)
        })
        .catch(() => {
          if (controller.signal.aborted) return
          failedPages.current.add(pageIndex)
          setFailed(true)
        })
        .finally(() => {
          // Only clear OUR marker — a retry may already own this page index.
          if (inFlight.current.get(pageIndex) === controller) inFlight.current.delete(pageIndex)
        })
    },
    [pageSize],
  )

  // The first page also tells us the total. On unmount (and StrictMode's
  // test unmount) abort everything and forget the in-flight markers, so the
  // remount requests page 0 again instead of waiting on an aborted request.
  useEffect(() => {
    const requests = inFlight.current
    fetchPage(0)
    return () => {
      for (const controller of requests.values()) controller.abort()
      requests.clear()
    }
  }, [fetchPage])

  const ensureRange = useCallback(
    (first: number, last: number): void => {
      for (let page = Math.floor(first / pageSize); page <= Math.floor(last / pageSize); page++) {
        // Never re-request a failed page while scrolling — retry() does that.
        if (!failedPages.current.has(page)) fetchPage(page)
      }
    },
    [fetchPage, pageSize],
  )

  const retry = useCallback((): void => {
    setFailed(false)
    const toRetry = [...failedPages.current]
    failedPages.current.clear()
    for (const page of toRetry) fetchPage(page)
  }, [fetchPage])

  const getRow = (index: number): T | undefined =>
    pages.get(Math.floor(index / pageSize))?.[index % pageSize]

  return { total, getRow, ensureRange, failed, retry }
}
