import { useCallback, useEffect, useRef, useState } from 'react'

/** Where the subscription stands — drives the "Live" / "Reconnecting…" badge. */
export type StreamStatus = 'connecting' | 'open' | 'reconnecting' | 'denied' | 'closed'

/** Options for {@link useEventSource}. */
export interface UseEventSourceOptions {
  /**
   * Builds the query parameters for `/api/realtime` on every (re)connect, or
   * returns null to stay disconnected (e.g. signed out). It receives the id of
   * the last event this hook saw (null before the first one): a NEW
   * `EventSource` starts with no `Last-Event-ID`, so a manual reconnect passes
   * it as `?lastEventId=` — the SSE bond reads either — and the server replays
   * what was missed. Called again on every reconnect, so a refreshed access
   * token is picked up.
   */
  buildParams: (lastEventId: string | null) => URLSearchParams | null
  /**
   * Handlers for the stream's NAMED events (`event: feed:item`). Each receives
   * the frame's raw `data` string — parse it defensively, a frame is untrusted
   * input. Unnamed `message` frames are not used by the molecule SSE bond.
   */
  events: Record<string, (data: string) => void>
}

/** What {@link useEventSource} returns. */
export interface UseEventSourceResult {
  status: StreamStatus
  /** Drop the current connection (if any) and connect again right away. */
  reconnectNow: () => void
}

/** Backoff for manual reconnects: 1s, 2s, 4s … capped at 30s, plus jitter. */
function backoffMs(attempt: number): number {
  return Math.min(30_000, 1_000 * 2 ** attempt) + Math.floor(Math.random() * 500)
}

/**
 * Subscribe to a Server-Sent Events stream with reconnect that actually recovers.
 *
 * Two kinds of failure, two recoveries — the part hand-rolled `EventSource`
 * code gets wrong:
 *
 * 1. **A dropped connection** (`readyState === CONNECTING` in `onerror`): the
 *    browser retries by itself and sends `Last-Event-ID`. Leave it alone —
 *    closing it here throws that free resume away.
 * 2. **A dead connection** (`readyState === CLOSED`: the server answered
 *    non-200, e.g. a 502 during a deploy): the browser has GIVEN UP and never
 *    retries. Without our own backoff the page stays "live" forever while
 *    receiving nothing. We reconnect with exponential backoff, rebuilding the
 *    URL (fresh token, `?lastEventId=` cursor).
 *
 * A `molecule:join-denied` frame (the server's join guard said no — expired
 * token, signed out) stops retrying after one rebuild with a fresh URL; looping
 * on a denied join just hammers the API. `reconnectNow()` tries again on demand,
 * and coming back `online` reconnects immediately.
 *
 * The connection is closed on unmount — a leaked `EventSource` keeps one of the
 * browser's ~6 per-origin HTTP/1.1 connections open and stalls every other request.
 *
 * @param options - The URL builder and named-event handlers.
 * @returns The live status and a manual reconnect.
 */
export function useEventSource({
  buildParams,
  events,
}: UseEventSourceOptions): UseEventSourceResult {
  const [status, setStatus] = useState<StreamStatus>('connecting')
  const [generation, setGeneration] = useState(0)
  // Latest callbacks, read at event time so a re-render never re-subscribes.
  const buildParamsRef = useRef(buildParams)
  const eventsRef = useRef(events)
  useEffect(() => {
    buildParamsRef.current = buildParams
    eventsRef.current = events
  })
  // Survives reconnects: the cursor the server replays from.
  const lastEventIdRef = useRef<string | null>(null)
  // The event NAMES are part of the subscription; their handlers are not.
  const eventNames = Object.keys(events).sort().join('\n')

  useEffect(() => {
    let source: EventSource | null = null
    let currentUrl: string | null = null
    let retryTimer: ReturnType<typeof setTimeout> | null = null
    let attempt = 0
    let disposed = false
    const names = eventNames ? eventNames.split('\n') : []

    const clearRetry = (): void => {
      if (retryTimer) clearTimeout(retryTimer)
      retryTimer = null
    }

    const closeSource = (): void => {
      source?.close()
      source = null
    }

    const scheduleReconnect = (): void => {
      clearRetry()
      setStatus('reconnecting')
      retryTimer = setTimeout(connect, backoffMs(attempt))
      attempt += 1
    }

    function connect(): void {
      clearRetry()
      closeSource()
      if (disposed) return
      const params = buildParamsRef.current(lastEventIdRef.current)
      if (!params) {
        setStatus('closed')
        return
      }
      const query = params.toString()
      currentUrl = `/api/realtime?${query}`
      setStatus(attempt === 0 ? 'connecting' : 'reconnecting')
      const es = new EventSource(`/api/realtime?${query}`, { withCredentials: true })
      source = es

      es.onopen = () => {
        attempt = 0
        setStatus('open')
      }

      es.onerror = () => {
        if (source !== es) return
        if (es.readyState === EventSource.CLOSED) {
          // The browser gave up (non-200 answer): back off and rebuild.
          closeSource()
          scheduleReconnect()
        } else {
          // CONNECTING: the browser is already retrying with Last-Event-ID.
          setStatus('reconnecting')
        }
      }

      for (const name of names) {
        es.addEventListener(name, (event) => {
          const message = event as MessageEvent<string>
          if (message.lastEventId) lastEventIdRef.current = message.lastEventId
          eventsRef.current[name]?.(message.data)
        })
      }

      es.addEventListener('molecule:join-denied', () => {
        if (source !== es) return
        closeSource()
        // One retry with freshly built query params (a refreshed token); params
        // that did not change would only be denied again.
        const nextParams = buildParamsRef.current(lastEventIdRef.current)
        const next = nextParams ? `/api/realtime?${nextParams.toString()}` : null
        if (next && next !== currentUrl) {
          connect()
        } else {
          setStatus('denied')
        }
      })
    }

    const onOnline = (): void => {
      if (!source || source.readyState !== EventSource.OPEN) {
        attempt = 0
        connect()
      }
    }

    connect()
    window.addEventListener('online', onOnline)
    return () => {
      disposed = true
      window.removeEventListener('online', onOnline)
      clearRetry()
      closeSource()
    }
  }, [eventNames, generation])

  const reconnectNow = useCallback(() => setGeneration((n) => n + 1), [])
  return { status, reconnectNow }
}
