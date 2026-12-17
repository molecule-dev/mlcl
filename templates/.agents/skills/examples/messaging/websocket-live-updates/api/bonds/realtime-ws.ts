import { onDisconnection, onJoinRequest, onMessage, setProvider } from '@molecule/api-realtime'
import { createProvider } from '@molecule/api-realtime-ws'

import { authorizeLiveJoin, forgetLiveClient, handleLiveMessage } from '../lib/live-rooms.js'

/**
 * Wires raw WebSockets (`ws`) as the app's realtime bond for live rooms.
 *
 * Replaces the stub `npx mlcl add @molecule/api-realtime-ws --inject` generates
 * at `api/src/bonds/realtime-ws.ts` — keep the `setupRealtimeWs` name, that is
 * what `api/src/bonds/index.ts` calls.
 *
 * - `deferAttach: true` — no port of its own; the API server attaches the
 *   provider to its HTTP server at startup, so sockets share the API port.
 * - `serverOptions.path: '/api/realtime'` — WITHOUT a path, `ws` takes over
 *   EVERY upgrade request on the API server. With it, only
 *   `ws(s)://<host>/api/realtime` upgrades, under `/api` like every API call
 *   (the dev proxy needs one `ws: true` entry for it — see the README).
 * - `maxPayload` — the largest frame a client may send. Reactions are tiny;
 *   the 1 MB default only gives a misbehaving client room to waste memory.
 *
 * The wire protocol is JSON `{ event, data }` both ways. The browser joins with
 * `{ event: 'molecule:join', data: { room: 'live:<id>' } }` and sends into the
 * room with `{ event: 'molecule:room-send', data: { room, event, data } }`.
 */
export function setupRealtimeWs(): void {
  setProvider(
    createProvider({
      deferAttach: true,
      serverOptions: { path: '/api/realtime', maxPayload: 16 * 1024 },
    }),
  )

  // SECURITY — not optional. With no join guard ANY connected client may join
  // ANY room name, and on ws a join CREATES the room. Guards are AND-ed: if your
  // app already registers one for other rooms, merge both into ONE guard that
  // switches on the room prefix — two prefix-specific guards deny each other.
  onJoinRequest(authorizeLiveJoin)
  // Client → server frames for joined rooms (reactions).
  onMessage(handleLiveMessage)
  onDisconnection((clientId) => forgetLiveClient(clientId))
}
