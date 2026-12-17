import { onJoinRequest, onResume, setProvider } from '@molecule/api-realtime'
import { createProvider } from '@molecule/api-realtime-sse'

import { FEED_ROOM, replaySince } from '../lib/feed.js'
import { verifiedUserId } from '../lib/handshake-session.js'

/**
 * Wires Server-Sent Events as the app's realtime bond for the live feed.
 *
 * Replaces the stub `npx mlcl add @molecule/api-realtime-sse --inject` generates
 * at `api/src/bonds/realtime-sse.ts` — keep the `setupRealtimeSse` name, that is
 * what `api/src/bonds/index.ts` calls.
 *
 * - `deferAttach: true` — the provider binds NO port of its own; the API server
 *   attaches it to its own HTTP server at startup, so the stream shares the API
 *   port (a standalone port is one a container/proxy usually doesn't expose).
 * - `path: '/api/realtime'` — under `/api`, so the browser reaches it through
 *   the same dev proxy and same origin as every other API call. The default
 *   `/sse` sits outside `/api`, and the dev proxy never forwards it.
 *
 * The browser subscribes with `new EventSource('/api/realtime?room=feed:global')`:
 * the room is a QUERY param, never a path segment (`/api/realtime/feed:global` is
 * not the stream path and receives nothing).
 */
export function setupRealtimeSse(): void {
  setProvider(createProvider({ deferAttach: true, path: '/api/realtime' }))

  // SECURITY — not optional. With no join guard the realtime core lets ANY
  // client, signed in or not, subscribe to ANY room name it types. The feed is
  // for signed-in users only, and `feed:global` is the only joinable room here.
  // Add per-entity rooms (`feed:team:<id>`) only with a membership check that
  // mirrors the HTTP read authz for that entity.
  onJoinRequest(async ({ room, auth, headers }) => {
    if (room !== FEED_ROOM) return false
    return (await verifiedUserId(auth, headers)) !== null
  })

  // Reconnect replay. The browser's EventSource reconnects by itself after a
  // dropped connection and sends the last event id it saw as `Last-Event-ID`
  // (our manual reconnect sends `?lastEventId=` instead — a NEW EventSource
  // starts with no id). The frames returned here go to that one client only,
  // so authorize them exactly like the join: a resume carries a handshake too.
  onResume(async ({ lastEventId, auth, headers }) => {
    if ((await verifiedUserId(auth, headers)) === null) return null
    return replaySince(lastEventId)
  })
}
