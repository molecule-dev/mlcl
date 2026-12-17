import { type FormEvent, type ReactElement, useCallback, useEffect, useRef, useState } from 'react'

import { formatRelativeTime } from '@molecule/app-i18n'
import { useAuthClient, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type StreamStatus, useEventSource } from '../hooks/useEventSource.js'

/** One feed row as `GET /api/feed` and the `feed:item` frame carry it. */
interface FeedItem {
  id: string
  author_id: string
  author_name: string
  body: string
  created_at: string
}

/**
 * The realtime contract — these strings MUST equal `api/lib/feed.ts`
 * (`FEED_ROOM`, `FEED_ITEM_EVENT`, `FEED_RESET_EVENT`). A mismatch is silent:
 * the stream opens fine and nothing ever arrives.
 */
const FEED_ROOM = 'feed:global'
const FEED_ITEM_EVENT = 'feed:item'
const FEED_RESET_EVENT = 'feed:reset'

/** Rows kept on screen. Live frames are appended forever; the window bounds memory and DOM. */
const MAX_ITEMS = 200

/**
 * Parse one feed row from untrusted input (a stream frame or a response body),
 * or null. A frame that is not JSON, or JSON without the fields the list keys
 * and renders on, is dropped — a `null` payload rendered as a row would throw
 * during render and blank the whole page.
 */
function toFeedItem(value: unknown): FeedItem | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Partial<Record<keyof FeedItem, unknown>>
  if (typeof v.id !== 'string' || !v.id) return null
  if (typeof v.body !== 'string' || typeof v.created_at !== 'string') return null
  return {
    id: v.id,
    author_id: typeof v.author_id === 'string' ? v.author_id : '',
    author_name: typeof v.author_name === 'string' ? v.author_name : '',
    body: v.body,
    created_at: v.created_at,
  }
}

/** Merge incoming rows into the list: dedupe by id, newest first, bounded. */
function mergeItems(current: FeedItem[], incoming: FeedItem[]): FeedItem[] {
  const byId = new Map(current.map((item) => [item.id, item]))
  for (const item of incoming) byId.set(item.id, item)
  return [...byId.values()]
    .sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0))
    .slice(0, MAX_ITEMS)
}

const cm = getClassMap()

/**
 * A live activity feed: renders `GET /api/feed`, then receives every new item
 * over Server-Sent Events without polling, and recovers from dropped
 * connections (see `useEventSource`).
 *
 * Writes go over plain HTTP (`POST /api/feed`); the stream delivers the stored
 * item to every open tab, this one included — the merge dedupes by id, so the
 * poster's own row never doubles.
 */
export function LiveFeed(): ReactElement {
  const { t } = useTranslation()
  const http = useHttpClient()
  const authClient = useAuthClient()
  const [items, setItems] = useState<FeedItem[]>([])
  const [loadFailed, setLoadFailed] = useState(false)
  const [draft, setDraft] = useState('')
  const [posting, setPosting] = useState(false)
  const [postFailed, setPostFailed] = useState(false)
  // Bumped per load so a slow, superseded response never overwrites a newer one.
  const loadSeq = useRef(0)

  const load = useCallback(async (): Promise<void> => {
    const seq = ++loadSeq.current
    try {
      const res = await http.get<unknown>('/api/feed')
      if (seq !== loadSeq.current) return
      if (!Array.isArray(res.data)) throw new Error('the answer is not a feed list')
      const fetched = res.data.map(toFeedItem).filter((item): item is FeedItem => item !== null)
      setLoadFailed(false)
      // MERGE, never replace: a live frame can land while this request is in
      // flight, and replacing would drop it.
      setItems((prev) => mergeItems(prev, fetched))
    } catch (_error) {
      if (seq !== loadSeq.current) return
      // Reported, never rendered as an empty feed.
      setLoadFailed(true)
    }
  }, [http])

  useEffect(() => {
    void load()
    return () => {
      loadSeq.current += 1
    }
  }, [load])

  const { status, reconnectNow } = useEventSource({
    // Rebuilt on every reconnect: the room rides the QUERY (never a path
    // segment), the access token is read fresh (bearer-token apps — cookie apps
    // get null and the browser sends the session cookie instead), and the
    // last event id lets the server replay what this tab missed.
    buildUrl: (lastEventId) => {
      const params = new URLSearchParams({ room: FEED_ROOM })
      const token = authClient.getAccessToken()
      if (token) params.set('token', token)
      if (lastEventId) params.set('lastEventId', lastEventId)
      return `/api/realtime?${params.toString()}`
    },
    events: {
      [FEED_ITEM_EVENT]: (data) => {
        let parsed: unknown
        try {
          parsed = JSON.parse(data)
        } catch (_error) {
          return // not JSON (a proxy keep-alive, a truncated frame) — nothing to render
        }
        const item = toFeedItem(parsed)
        if (item) setItems((prev) => mergeItems(prev, [item]))
      },
      // The server could not replay the gap (cursor too old): refetch the list.
      [FEED_RESET_EVENT]: () => {
        void load()
      },
    },
  })

  // After any RE-connect, refetch once: a tab that never received an event has
  // no cursor for the server to replay from. The merge makes this idempotent.
  const wasOpen = useRef(false)
  useEffect(() => {
    if (status !== 'open') return
    if (wasOpen.current) void load()
    wasOpen.current = true
  }, [status, load])

  async function post(e: FormEvent): Promise<void> {
    e.preventDefault()
    const body = draft.trim()
    if (!body || posting) return
    setPosting(true)
    setPostFailed(false)
    try {
      const res = await http.post<unknown>('/api/feed', { body })
      const item = toFeedItem(res.data)
      if (item) setItems((prev) => mergeItems(prev, [item]))
      // Clear only what was sent — text typed while the POST was in flight stays.
      setDraft((current) => (current.trim() === body ? '' : current))
    } catch (_error) {
      setPostFailed(true)
    } finally {
      setPosting(false)
    }
  }

  return (
    <section className={cm.flex({ direction: 'col', gap: 'md' })} data-mol-id="live-feed">
      <div className={cm.flex({ direction: 'row', align: 'center', justify: 'between' })}>
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
          {t('feed.title', undefined, { defaultValue: 'Live feed' })}
        </h2>
        <StatusBadge status={status} onRetry={reconnectNow} />
      </div>

      <form onSubmit={post} className={cm.flex({ direction: 'row', gap: 'sm' })}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={500}
          aria-label={t('feed.composerLabel', undefined, { defaultValue: 'Share an update' })}
          placeholder={t('feed.composerPlaceholder', undefined, {
            defaultValue: 'What is happening?',
          })}
          className={cm.cn(cm.flex1, cm.input())}
        />
        <button type="submit" disabled={posting} className={cm.button()}>
          {t('feed.post', undefined, { defaultValue: 'Post' })}
        </button>
      </form>
      {postFailed ? (
        <p role="alert" className={cm.textError}>
          {t('feed.postFailed', undefined, {
            defaultValue: 'Your update was not posted — try again.',
          })}
        </p>
      ) : null}

      {items.length === 0 && loadFailed ? (
        <div role="alert" className={cm.flex({ direction: 'col', align: 'center', gap: 'sm' })}>
          <p className={cm.textSize('sm')}>
            {t('feed.loadFailed', undefined, { defaultValue: 'Could not load the feed.' })}
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className={cm.button({ variant: 'ghost', size: 'sm' })}
          >
            {t('feed.retry', undefined, { defaultValue: 'Try again' })}
          </button>
        </div>
      ) : null}
      {items.length === 0 && !loadFailed ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
          {t('feed.empty', undefined, { defaultValue: 'No updates yet.' })}
        </p>
      ) : null}

      <ul className={cm.flex({ direction: 'col', gap: 'sm' })} aria-live="polite">
        {items.map((item) => (
          <li key={item.id} className={cm.cn(cm.card(), cm.sp('p', 3))}>
            <div className={cm.flex({ direction: 'row', justify: 'between', gap: 'sm' })}>
              <span className={cm.fontWeight('medium')}>
                {item.author_name || t('feed.someone', undefined, { defaultValue: 'Someone' })}
              </span>
              <time dateTime={item.created_at} className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
                {formatRelativeTime(new Date(item.created_at))}
              </time>
            </div>
            <p className={cm.textSize('sm')}>{item.body}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** "Live" / "Reconnecting…" / "Disconnected" with a retry when it gave up. */
function StatusBadge({
  status,
  onRetry,
}: {
  status: StreamStatus
  onRetry: () => void
}): ReactElement {
  const { t } = useTranslation()
  if (status === 'open') {
    return (
      <span className={cm.badge({ variant: 'success' })}>
        {t('feed.status.live', undefined, { defaultValue: 'Live' })}
      </span>
    )
  }
  if (status === 'connecting' || status === 'reconnecting') {
    return (
      <span className={cm.badge({ variant: 'warning' })} role="status">
        {status === 'connecting'
          ? t('feed.status.connecting', undefined, { defaultValue: 'Connecting…' })
          : t('feed.status.reconnecting', undefined, { defaultValue: 'Reconnecting…' })}
      </span>
    )
  }
  return (
    <span className={cm.flex({ direction: 'row', align: 'center', gap: 'xs' })} role="status">
      <span className={cm.badge({ variant: 'error' })}>
        {status === 'denied'
          ? t('feed.status.denied', undefined, { defaultValue: 'Sign in to see live updates' })
          : t('feed.status.offline', undefined, { defaultValue: 'Disconnected' })}
      </span>
      <button
        type="button"
        onClick={onRetry}
        className={cm.button({ variant: 'ghost', size: 'sm' })}
      >
        {t('feed.reconnect', undefined, { defaultValue: 'Reconnect' })}
      </button>
    </span>
  )
}
