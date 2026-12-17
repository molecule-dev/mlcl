import { onDisconnection, onJoinRequest, onMessage, setProvider } from '@molecule/api-realtime'
import { createProvider } from '@molecule/api-realtime-ws'

import {
  authorizeDocumentJoin,
  handleCollabDisconnect,
  handleCollabMessage,
} from '../lib/collab-documents.js'

/**
 * Wires raw WebSockets (`ws`) as the app's realtime bond — the transport the
 * collaborative-document engine (`api/lib/collab-documents.ts`) rides on.
 *
 * Replaces the stub `npx mlcl add @molecule/api-realtime-ws --inject` generates
 * at `api/src/bonds/realtime-ws.ts` — keep the `setupRealtimeWs` name, that is
 * what `api/src/bonds/index.ts` calls.
 *
 * The yjs package is NOT bonded here: `@molecule/api-realtime-yjs` has no
 * network transport of its own, and the API server only attaches the BONDED
 * provider to its HTTP server. Bonding yjs would leave no socket at all.
 *
 * - `deferAttach: true` — no port of its own; attached to the API's HTTP server.
 * - `serverOptions.path: '/api/realtime'` — without it `ws` takes over every
 *   upgrade on the API server (the dev proxy needs a `ws: true` entry, README).
 * - `maxPayload: 2 MB` — a first sync carries the client's whole document.
 */
export function setupRealtimeWs(): void {
  setProvider(
    createProvider({
      deferAttach: true,
      serverOptions: { path: '/api/realtime', maxPayload: 2 * 1024 * 1024 },
    }),
  )

  // SECURITY — not optional: without it ANY socket may join ANY `doc:<id>` and
  // read and rewrite that document. Guards are AND-ed; if the app guards other
  // room prefixes too, merge them into ONE guard that switches on the prefix.
  onJoinRequest(authorizeDocumentJoin)
  onMessage(handleCollabMessage)
  onDisconnection((clientId) => handleCollabDisconnect(clientId))
}
