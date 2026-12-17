import {
  applyAwarenessUpdate,
  Awareness,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from 'y-protocols/awareness'
import * as Y from 'yjs'

/** Where a document session stands. */
export type CollabStatus =
  'connecting' | 'syncing' | 'synced' | 'reconnecting' | 'denied' | 'closed'

/** The identity this tab shows to the other editors (the server re-stamps it). */
export interface CollabUser {
  id: string
  name: string
  color: string
}

/** Options for {@link connectCollabDocument}. */
export interface CollabClientOptions {
  /** The `collab_documents.id`. */
  docId: string
  /** Builds the `ws(s)://…/api/realtime?…` URL per (re)connect, or null to stay closed. */
  buildUrl: () => string | null
  /** This tab's presence identity. */
  user: CollabUser
  /** Called on every status change. */
  onStatus?: (status: CollabStatus) => void
}

/** A live document session. */
export interface CollabSession {
  /** The shared document. Edit it inside `doc.transact(fn, LOCAL_ORIGIN)`. */
  doc: Y.Doc
  /** Presence: every editor's `{ user, cursor }` keyed by Yjs client id. */
  awareness: Awareness
  /** Leave the document: presence removed for the others, socket closed, doc destroyed. */
  destroy(): void
}

/** Transaction origin of edits made in THIS tab (anything else came from the server). */
export const LOCAL_ORIGIN = 'local-edit'
/** Transaction origin of updates applied from the server — never sent back. */
const REMOTE_ORIGIN = 'remote'
const KEEPALIVE_MS = 25_000

const toBase64 = (bytes: Uint8Array): string => {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

const fromBase64 = (value: string): Uint8Array => {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

const backoffMs = (attempt: number): number =>
  Math.min(30_000, 1_000 * 2 ** attempt) + Math.floor(Math.random() * 500)

/**
 * Open a collaborative document over the app's `ws` realtime transport.
 *
 * Sequence (the server half is `api/lib/collab-documents.ts`):
 * 1. socket open → `molecule:join` `doc:<id>` (the join guard checks access)
 * 2. `molecule:joined` → send `collab:sync`
 * 3. server → `yjs:update` (the full stored + live state) and `yjs:awareness`
 *    (who is here), then `collab:synced`
 * 4. on `collab:synced` → send THIS tab's full state once (edits made offline or
 *    while syncing merge — a CRDT merge is idempotent), then each local edit as
 *    it happens; presence goes out on change and every 15 s (the Awareness renewal).
 *
 * After a disconnect the same steps repeat on a new socket: local edits made
 * while offline are kept in the `Y.Doc` and merge on step 4.
 *
 * @param options - Document id, URL builder, identity and status callback.
 * @returns The session.
 */
export function connectCollabDocument(options: CollabClientOptions): CollabSession {
  const room = `doc:${options.docId}`
  const doc = new Y.Doc()
  const awareness = new Awareness(doc)
  awareness.setLocalStateField('user', options.user)

  let socket: WebSocket | null = null
  let synced = false
  let closed = false
  let attempt = 0
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let keepaliveTimer: ReturnType<typeof setInterval> | null = null
  const setStatus = (status: CollabStatus): void => options.onStatus?.(status)

  const write = (event: string, data: unknown): void => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ event, data }))
  }
  const sendToRoom = (event: string, data: unknown): void =>
    write('molecule:room-send', { room, event, data })

  const onDocUpdate = (update: Uint8Array, origin: unknown): void => {
    if (origin === REMOTE_ORIGIN || !synced) return // unsynced edits go out in step 4
    sendToRoom('yjs:update', { update: toBase64(update) })
  }
  doc.on('update', onDocUpdate)

  const onAwarenessUpdate = (
    changes: { added: number[]; updated: number[]; removed: number[] },
    origin: unknown,
  ): void => {
    if (origin !== 'local' || !synced) return
    const changed = [...changes.added, ...changes.updated, ...changes.removed]
    sendToRoom('yjs:awareness', { update: toBase64(encodeAwarenessUpdate(awareness, changed)) })
  }
  awareness.on('update', onAwarenessUpdate)

  /** Remote cursors must not linger while we cannot hear their owners leave. */
  const forgetPeers = (): void => {
    const peers = [...awareness.getStates().keys()].filter((id) => id !== doc.clientID)
    if (peers.length > 0) removeAwarenessStates(awareness, peers, REMOTE_ORIGIN)
  }

  const stopTimers = (): void => {
    if (retryTimer) clearTimeout(retryTimer)
    if (keepaliveTimer) clearInterval(keepaliveTimer)
    retryTimer = null
    keepaliveTimer = null
  }

  const handleFrame = (event: string, data: unknown): void => {
    const payload =
      typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {}
    if (payload.room !== room) return
    switch (event) {
      case 'molecule:joined':
        sendToRoom('collab:sync', null)
        return
      case 'molecule:join-denied':
      case 'collab:revoked':
        // Access refused or withdrawn: stop for good, no reconnect loop.
        synced = false
        closed = true
        stopTimers()
        socket?.close(1000)
        forgetPeers()
        setStatus('denied')
        return
      case 'yjs:update':
        if (typeof payload.update === 'string') {
          Y.applyUpdate(doc, fromBase64(payload.update), REMOTE_ORIGIN)
        }
        return
      case 'yjs:awareness':
        if (typeof payload.update === 'string') {
          applyAwarenessUpdate(awareness, fromBase64(payload.update), REMOTE_ORIGIN)
        }
        return
      case 'collab:synced': {
        synced = true
        attempt = 0
        setStatus('synced')
        sendToRoom('yjs:update', { update: toBase64(Y.encodeStateAsUpdate(doc)) })
        sendToRoom('yjs:awareness', {
          update: toBase64(encodeAwarenessUpdate(awareness, [doc.clientID])),
        })
        return
      }
    }
  }

  function connect(): void {
    stopTimers()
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
      setStatus('syncing')
      write('molecule:join', { room })
      keepaliveTimer = setInterval(() => write('keepalive', null), KEEPALIVE_MS)
    }
    ws.onmessage = (message: MessageEvent) => {
      if (typeof message.data !== 'string') return
      let frame: unknown
      try {
        frame = JSON.parse(message.data)
      } catch (_error) {
        return
      }
      if (typeof frame !== 'object' || frame === null) return
      const { event, data } = frame as { event?: unknown; data?: unknown }
      if (typeof event !== 'string') return
      try {
        handleFrame(event, data)
      } catch (_error) {
        // A corrupt update must not kill the session; the next sync heals it.
      }
    }
    ws.onclose = () => {
      if (socket !== ws) return
      socket = null
      synced = false
      stopTimers()
      forgetPeers()
      if (closed) return
      setStatus('reconnecting')
      retryTimer = setTimeout(connect, backoffMs(attempt))
      attempt += 1
    }
  }

  const onOnline = (): void => {
    if (!closed && !socket) {
      attempt = 0
      connect()
    }
  }
  window.addEventListener('online', onOnline)
  connect()

  return {
    doc,
    awareness,
    destroy() {
      // Tell the others we left (sent while still synced), then tear down.
      removeAwarenessStates(awareness, [doc.clientID], 'local')
      closed = true
      synced = false
      stopTimers()
      window.removeEventListener('online', onOnline)
      if (socket) {
        socket.onclose = null
        socket.close(1000)
        socket = null
      }
      doc.off('update', onDocUpdate)
      awareness.off('update', onAwarenessUpdate)
      awareness.destroy()
      doc.destroy()
      setStatus('closed')
    },
  }
}
