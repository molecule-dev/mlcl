import { useCallback, useRef } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { VirtualList, type VirtualListHandle } from '../components/VirtualList.js'
import { type RowPage, usePagedRows } from '../hooks/usePagedRows.js'

const cm = getClassMap()

/** Rows per request — keep it equal to the API's maximum `limit`. */
const PAGE_SIZE = 200
/** Estimated row height in px; rows are measured once rendered. */
const ROW_HEIGHT = 56
const LIST_HEIGHT = 560

/** One row of `GET /api/activity` (see `api/handlers/activity.ts`). */
interface ActivityEvent {
  id: string
  created_at: string
  actor_name: string
  summary: string
}

interface ActivityPageBody {
  rows: ActivityEvent[]
  total: number
  asOf: string
}

const isActivityEvent = (row: unknown): row is ActivityEvent =>
  typeof row === 'object' &&
  row !== null &&
  typeof (row as ActivityEvent).id === 'string' &&
  typeof (row as ActivityEvent).created_at === 'string' &&
  typeof (row as ActivityEvent).actor_name === 'string' &&
  typeof (row as ActivityEvent).summary === 'string'

const isActivityPage = (body: unknown): body is ActivityPageBody =>
  typeof body === 'object' &&
  body !== null &&
  Array.isArray((body as ActivityPageBody).rows) &&
  (body as ActivityPageBody).rows.every(isActivityEvent) &&
  typeof (body as ActivityPageBody).total === 'number' &&
  typeof (body as ActivityPageBody).asOf === 'string'

/**
 * An activity log with 10,000+ rows: `<VirtualList>` keeps ~20 rows in the
 * DOM, and `usePagedRows` fetches 200-row pages only for the part of the list
 * the user scrolls to.
 *
 * - `count` is the server's TOTAL from the first page, so the scrollbar spans
 *   every row immediately and "Oldest" jumps straight to the end.
 * - A row whose page has not arrived renders a same-height skeleton.
 * - The first response's `asOf` is sent with every later page, pinning the
 *   list to one snapshot: events created while the user scrolls cannot shift
 *   the offsets and duplicate or skip rows.
 */
export function ActivityLogPage() {
  const { t, formatDate, formatNumber } = useTranslation()
  const http = useHttpClient()
  const listRef = useRef<VirtualListHandle>(null)
  const asOf = useRef<string | null>(null)

  const loadPage = useCallback(
    async (offset: number, limit: number, signal: AbortSignal): Promise<RowPage<ActivityEvent>> => {
      const res = await http.get('/api/activity', {
        params: { offset, limit, before: asOf.current ?? undefined },
        signal,
      })
      // A 2xx proves the route answered, not that the body is a page of events.
      if (!isActivityPage(res.data)) throw new Error('Unexpected /api/activity response')
      asOf.current ??= res.data.asOf
      return { rows: res.data.rows, total: res.data.total }
    },
    [http],
  )

  const { total, getRow, ensureRange, failed, retry } = usePagedRows(loadPage, PAGE_SIZE)

  const renderRow = (index: number) => {
    const event = getRow(index)
    if (!event) {
      return (
        <div className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.borderB)}>
          <div className={cm.cn(cm.skeleton(), cm.h(6))} />
        </div>
      )
    }
    return (
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'md' }),
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.borderB,
        )}
        data-mol-id="activity-row"
      >
        <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'), cm.shrink0)}>
          {event.actor_name}
        </span>
        <span className={cm.cn(cm.flex1, cm.textSize('sm'), cm.textTruncate)}>{event.summary}</span>
        <time
          dateTime={event.created_at}
          className={cm.cn(cm.textSize('xs'), cm.textMuted, cm.tabularNumbers, cm.shrink0)}
        >
          {formatDate(event.created_at, { dateStyle: 'medium', timeStyle: 'short' })}
        </time>
      </div>
    )
  }

  return (
    <section
      className={cm.cn(
        cm.container({ size: 'lg' }),
        cm.flex({ direction: 'col', gap: 'md' }),
        cm.sp('py', 6),
      )}
      data-mol-id="activity-log"
    >
      <header
        className={cm.cn(
          cm.pageHeader,
          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
        )}
      >
        <div>
          <h1 className={cm.pageHeaderTitle}>
            {t('activity.title', undefined, { defaultValue: 'Activity' })}
          </h1>
          {total !== null ? (
            <p className={cm.pageHeaderDescription}>
              {t(
                'activity.count',
                { total: formatNumber(total) },
                {
                  count: total, // picks the plural form; {{total}} is the formatted number
                  defaultValue: '{{total}} events',
                  defaultValue_one: '{{total}} event',
                },
              )}
            </p>
          ) : null}
        </div>
        {total ? (
          <div className={cm.flex({ gap: 'xs' })}>
            <button
              type="button"
              onClick={() => listRef.current?.scrollToIndex(0, { align: 'start' })}
              className={cm.button({ variant: 'outline', size: 'sm' })}
            >
              {t('activity.newest', undefined, { defaultValue: 'Newest' })}
            </button>
            <button
              type="button"
              onClick={() => listRef.current?.scrollToIndex(total - 1, { align: 'end' })}
              className={cm.button({ variant: 'outline', size: 'sm' })}
            >
              {t('activity.oldest', undefined, { defaultValue: 'Oldest' })}
            </button>
          </div>
        ) : null}
      </header>

      {failed ? (
        <div className={cm.alert({ variant: 'error' })} role="alert">
          <p>
            {t('activity.loadFailed', undefined, {
              defaultValue: 'Some events could not be loaded.',
            })}
          </p>
          <button
            type="button"
            onClick={retry}
            className={cm.button({ variant: 'outline', size: 'sm' })}
          >
            {t('activity.retry', undefined, { defaultValue: 'Try again' })}
          </button>
        </div>
      ) : null}

      {total === null ? (
        failed ? null : (
          <div className={cm.cn(cm.skeleton(), cm.w('full'))} style={{ height: LIST_HEIGHT }} />
        )
      ) : total === 0 ? (
        <div className={cm.emptyState}>
          <p className={cm.emptyStateTitle}>
            {t('activity.empty', undefined, { defaultValue: 'No activity yet' })}
          </p>
        </div>
      ) : (
        <VirtualList
          ref={listRef}
          count={total}
          estimateSize={ROW_HEIGHT}
          height={LIST_HEIGHT}
          renderRow={renderRow}
          onRangeChange={ensureRange}
          aria-label={t('activity.listLabel', undefined, { defaultValue: 'Activity events' })}
          className={cm.cn(cm.card({ variant: 'outline' }), cm.sp('p', 0))}
        />
      )}
    </section>
  )
}

export default ActivityLogPage
