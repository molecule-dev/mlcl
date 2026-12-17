/** Connection state of a {@link LiveSocket}. */
export type LiveSocketStatus = 'connecting' | 'open' | 'reconnecting' | 'closed'

/** Handler for one server → client event; `data` is untrusted JSON. */
export type LiveEventHandler = (data: unknown) => void

/** Options for {@link createLiveSocket}. */
export interface LiveSocketOptions {
  /**
   * Builds the `ws(s)://…/api/realtime?…` URL for every (re)connect, or null to
   * stay closed (signed out). Called again on each reconnect so a refreshed
   * access token is used.
   */
  buildUrl: () => string | null
  /** Called on every status change. */
  onStatus?: (status: LiveSocketStatus) => void
}

/** A browser WebSocket speaking the molecule realtime room protocol. */
export interface LiveSocket {
  /** Join a room now (when open) and again after every reconnect. */
  join(room: string): void
  /** Leave a room and stop rejoining it. */
  leave(room: string): void
  /** Send an app event into a joined room. Returns false while disconnected. */
  send(room: string, event: string, data: unknown): boolean
  /** Listen for a server event (including `molecule:*` protocol events). Returns an unsubscribe. */
  on(event: string, handler: LiveEventHandler): () => void
  /** Reconnect immediately (e.g. after a denied join, with a fresh token). */
  reconnect(): void
  /** Close for good: no reconnects, listeners dropped. */
  close(): void
}

/** Keep idle proxies from closing a quiet socket (many drop idle connections at 60 s). */
const KEEPALIVE_MS = 25_000

/** Backoff: 1s, 2s, 4s … capped at 30s, plus jitter so tabs don't reconnect in lockstep. */
function backoffMs(attempt: number): number {
  return Math.min(30_000, 1_000 * 2 ** attempt) + Math.floor(Math.random() * 500)
}

/**
 * Open a WebSocket to the `@molecule/api-realtime-ws` bond.
 *
 * The protocol, as the bond implements it — JSON `{ event, data }` frames:
 *
 * - join:  `{ event: 'molecule:join', data: { room } }` → the server answers
 *   `molecule:joined` `{ room }` or `molecule:join-denied` `{ room, reason }`, and
 *   sends `molecule:presence` `{ room, presence: [{ clientId }] }` to the room on
 *   every join/leave/disconnect.
 * - send:  `{ event: 'molecule:room-send', data: { room, event, data } }` — reaches
 *   the server's `onMessage` handlers only. Nothing is relayed to the room unless
 *   the server broadcasts it.
 * - leave: `{ event: 'molecule:leave', data: { room } }`.
 *
 * A socket starts in NO room — `broadcast('live:<id>', …)` reaches it only after
 * `molecule:joined`. Rooms are rejoined after every reconnect (a new socket is a
 * new client to the server). A denied room is dropped from the rejoin set so a
 * reconnect loop never hammers a guard that keeps saying no.
 *
 * @param options - URL builder and status callback.
 * @returns The socket handle.
 */
export function createLiveSocket(options: LiveSocketOptions): LiveSocket {
  const rooms = new Set<string>()
  const handlers = new Map<string, Set<LiveEventHandler>>()
  let socket: WebSocket | null = null
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let keepaliveTimer: ReturnType<typeof setInterval> | null = null
  let attempt = 0
  let closed = false

  const setStatus = (status: LiveSocketStatus): void => options.onStatus?.(status)

  const dispatch = (event: string, data: unknown): void => {
    for (const handler of handlers.get(event) ?? []) {
      try {
        handler(data)
      } catch (_error) {
        // One broken listener must not stop the others (or kill the socket).
      }
    }
  }

  const write = (event: string, data: unknown): boolean => {
    if (!socket || socket.readyState !== WebSocket.OPEN) return false
    socket.send(JSON.stringify({ event, data }))
    return true
  }

  const stopTimers = (): void => {
    if (retryTimer) clearTimeout(retryTimer)
    if (keepaliveTimer) clearInterval(keepaliveTimer)
    retryTimer = null
    keepaliveTimer = null
  }

  const drop = (): void => {
    stopTimers()
    if (socket) {
      socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close(1000)
      }
      socket = null
    }
  }

  function connect(): void {
    drop()
    if (closed) return
    const url = options.buildUrl()
    if (!url) {
      setStatus('closed')
      return
    }
    setStatus(attempt === 0 ? 'connecting' : 'reconnecting')
    const ws = new WebSocket(url)
    socket = ws

    ws.onopen = () => {
      attempt = 0
      setStatus('open')
      for (const room of rooms) write('molecule:join', { room })
      keepaliveTimer = setInterval(() => write('keepalive', null), KEEPALIVE_MS)
    }

    ws.onmessage = (message: MessageEvent) => {
      if (typeof message.data !== 'string') return
      let frame: unknown
      try {
        frame = JSON.parse(message.data)
      } catch (_error) {
        return // not JSON — not ours
      }
      if (typeof frame !== 'object' || frame === null) return
      const { event, data } = frame as { event?: unknown; data?: unknown }
      if (typeof event !== 'string' || !event) return
      if (event === 'molecule:join-denied') {
        const room = (data as { room?: unknown } | null)?.room
        if (typeof room === 'string') rooms.delete(room)
      }
      dispatch(event, data)
    }

    // `close` always follows `error`, so recovery lives in one place.
    ws.onclose = () => {
      if (socket !== ws) return
      stopTimers()
      socket = null
      if (closed) return
      setStatus('reconnecting')
      retryTimer = setTimeout(connect, backoffMs(attempt))
      attempt += 1
    }
  }

  const onOnline = (): void => {
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      attempt = 0
      connect()
    }
  }
  window.addEventListener('online', onOnline)
  connect()

  return {
    join(room) {
      rooms.add(room)
      write('molecule:join', { room })
    },
    leave(room) {
      rooms.delete(room)
      write('molecule:leave', { room })
    },
    send(room, event, data) {
      return write('molecule:room-send', { room, event, data })
    },
    on(event, handler) {
      const set = handlers.get(event) ?? new Set<LiveEventHandler>()
      handlers.set(event, set)
      set.add(handler)
      return () => {
        set.delete(handler)
      }
    },
    reconnect() {
      attempt = 0
      connect()
    },
    close() {
      closed = true
      window.removeEventListener('online', onOnline)
      drop()
      handlers.clear()
      rooms.clear()
      setStatus('closed')
    },
  }
}
