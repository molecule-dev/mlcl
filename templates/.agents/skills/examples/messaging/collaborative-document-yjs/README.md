---
name: collaborative-document-yjs
intent: |
  - "Let several people edit the same document at the same time"
  - "Google Docs style real-time collaboration"
  - "Show who else is editing this document right now"
  - "Collaborative notes that merge edits without conflicts"
  - "Use Yjs / CRDT for shared editing"
keywords:
  [
    collaboration,
    collaborative-editing,
    yjs,
    crdt,
    shared-document,
    co-editing,
    presence,
    awareness,
    realtime,
    multiplayer,
    google-docs,
    notes,
  ]
---

# Collaborative document (Yjs CRDT + presence + saved state)

**When to copy this example:** two or more people must edit the same content
at the same time and every edit must survive: shared notes, docs, specs, a
whiteboard's shapes, a spreadsheet's cells. Use
`messaging/websocket-live-updates/` for live events that are not a shared
document (reactions, viewer counts), and `content/rich-text-editor/` for
single-author rich text.

## What you'll install

```bash
npx mlcl add @molecule/api-realtime @molecule/api-realtime-ws @molecule/api-realtime-yjs --inject
npx mlcl add @molecule/app-presence-indicator-react --inject
npm install yjs@13.6.33 y-protocols@1.0.7 --workspace=api
npm install yjs@13.6.33 y-protocols@1.0.7 --workspace=app
```

Run these from the project root. `yjs` and `y-protocols` are pinned to the
versions `@molecule/api-realtime-yjs` uses, so the API loads one copy of Yjs.
Two copies break Yjs's own type checks. The first command generates
`api/src/bonds/realtime-ws.ts`; replace its body with `api/bonds/realtime-ws.ts`
from this example and keep the `setupRealtimeWs` name, which
`api/src/bonds/index.ts` calls. Do **not** wire `@molecule/api-realtime-yjs` with
`setProvider`: it is the CRDT engine, created privately in
`api/lib/collab-documents.ts`, and `ws` is the bonded transport (see below). The
handshake check uses the app's session JWT and the device service that
`@molecule/api-resource-device` provides alongside `@molecule/api-resource-user`.

### Proxy the WebSocket upgrade in dev

The default Vite config proxies `/api` for HTTP only. In `app/vite.config.ts`,
after `const config = createDefaultViteConfig(...)`:

```ts
const apiTarget =
  process.env.VITE_API_URL?.replace(/\/api$/, '') || `http://localhost:${process.env.PORT || 4000}`
const realtimeProxy = { '/api/realtime': { target: apiTarget, changeOrigin: true, ws: true } }
config.server = { ...config.server, proxy: { ...realtimeProxy, ...config.server?.proxy } }
config.preview = { ...config.preview, proxy: { ...realtimeProxy, ...config.preview?.proxy } }
```

In production, the reverse proxy in front of the API must forward WebSocket
upgrades on `/api/realtime`.

## Files in this example

| Path                                     | What it does                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `api/bonds/realtime-ws.ts`               | `setupRealtimeWs()`: bonds `ws` at `/api/realtime` (`deferAttach`, shares the API port, 2 MB frames). Registers the document join guard, the message handler and the disconnect handler.                                                                                                                                                                           |
| `api/lib/handshake-session.ts`           | `verifiedUserId(auth, headers)`: verifies the session from `?token=` on the upgrade URL or the session cookie.                                                                                                                                                                                                                                                     |
| `api/lib/collab-documents.ts`            | The engine: `createProvider({ transport })` from `@molecule/api-realtime-yjs` delivers over `sendTo()`. Opens a document from its saved state, syncs joiners, merges and relays updates, stamps verified names onto presence, saves at most every 2 s and on the last leave, and revokes editors after a sharing change. `canEditDocument` is the one access rule. |
| `api/handlers/documents.ts`              | `POST /` (create, caller owns it), `GET /:docId` (metadata plus your presence identity; 404 without access), `PATCH /:docId/sharing` (owner only). Mount at `/api/documents`.                                                                                                                                                                                      |
| `app/lib/collab-client.ts`               | `connectCollabDocument({ docId, buildUrl, user })`: a `Y.Doc` plus `Awareness` over a browser `WebSocket`. Runs join, sync and the full-state push after sync, sends incremental updates, handles reconnect with backoff, keeps offline edits and stops on denial or revoke.                                                                                       |
| `app/hooks/useCollabDocument.ts`         | `useCollabDocument(docId, user)`: one session per mounted editor, `status`, `hasSynced`, and `peers` (one entry per user) from awareness.                                                                                                                                                                                                                          |
| `app/components/CollaborativeEditor.tsx` | Loads the document, binds a `<textarea>` to the shared `Y.Text` (minimal diffs out, remote edits in with the caret preserved, IME-safe), lists collaborators with `PresenceDot`, and gives the owner the link-sharing toggle.                                                                                                                                      |
| `app/locales/en/collab.ts`               | English strings for the `collab.*` keys.                                                                                                                                                                                                                                                                                                                           |

### The `collab_documents` table

Not a pre-built resource. Add this migration and run it before starting the API:

```sql
CREATE TABLE IF NOT EXISTS collab_documents (
  id          UUID PRIMARY KEY,
  owner_id    UUID NOT NULL,
  title       TEXT NOT NULL,
  link_access TEXT NOT NULL DEFAULT 'none' CHECK (link_access IN ('none', 'edit')),
  state       TEXT,
  created_at  TIMESTAMPTZ NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL
);
```

`state` holds the base64 `Y.encodeStateAsUpdate(doc)`. The server writes it.
Never accept document content through an HTTP body.

## Why two realtime packages

`@molecule/api-realtime-yjs` does the CRDT work: one `Y.Doc` and `Awareness` per
room, conflict-free merging, the full state for each joiner, and presence
removal when someone leaves. It has **no network transport**. It calls the
`transport.send` you give it. The API server attaches only the **bonded**
realtime provider to its port, so `@molecule/api-realtime-ws` is bonded as the
socket and the yjs provider runs as a private engine. Binary CRDT bytes travel
as base64 inside the JSON frames:

| Direction        | Frame (`molecule:room-send` into `doc:<id>`, or a direct server push)                           |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| browser → server | `molecule:join` `{ room: 'doc:<id>' }`, then `collab:sync`                                      |
| server → browser | `yjs:update` (full state), `yjs:awareness` (who is here), `collab:synced`                       |
| browser → server | `yjs:update` `{ update }` (full local state once, then each edit), `yjs:awareness` `{ update }` |
| server → others  | the same `yjs:update` / `yjs:awareness`, relayed by the engine                                  |
| server → browser | `collab:revoked` when sharing changed and this user lost access                                 |

If the app also uses `messaging/websocket-live-updates/`, keep ONE
`realtime-ws.ts`. Register both `onMessage` and `onDisconnection` handlers (each
ignores rooms it does not own) and merge the two join guards into one that
switches on the room prefix. Guards are AND-ed, so two prefix-specific guards
deny each other's rooms.

## Anti-patterns

- Do not `setProvider(createProvider(...))` the yjs package as the app's realtime
  bond, and do not invent `@molecule/app-realtime-yjs`. The yjs bond has no
  socket, so bonding it leaves the browser nothing to connect to. Do not add a
  separate `y-websocket` server either: it is a second socket server on its
  own port that skips the join guard. Bond `-ws` and drive the yjs engine
  through its `transport`.
- Do not send the whole text on each keystroke (`ytext.delete(0, len)` +
  `insert(0, value)`), and do not bind the textarea as controlled
  `value={text}`. A full rewrite erases what others typed at the same moment.
  A controlled re-render jumps the caret on every remote edit. Apply minimal
  diffs and shift the selection through the remote delta.
- Do not skip saving. The yjs bond keeps documents in memory only, so a
  restart or the last editor leaving loses everything not written. Seed the
  room from the saved state **before** the first join, save on a throttle, and
  snapshot before the last leave (the engine destroys the `Y.Doc` then).
- Do not trust presence or authorize from it. Awareness is client-asserted.
  The server re-stamps `user` with the verified identity, and access is
  decided by `canEditDocument` in the join guard, on every `collab:sync`, and
  after a sharing change (`revokeLostAccess`).
- Do not let a client edit before its first sync, or reconnect without
  resending its state. Typing into the empty local copy interleaves with the
  stored text. Edits made while offline are lost unless the full local state is
  pushed after `collab:synced`, which is idempotent for a CRDT.

## Verify

Create a document (`POST /api/documents`), turn on link sharing, and open it
in two browsers as different users. Each sees the other in the collaborator
list. Text typed in one appears in the other within a second, and typing at
the same spot in both keeps both edits. Set one browser offline, type, then
reconnect: its edits merge. Close both, restart the API, reopen: the text is
still there. Stop sharing: the second user's editor says they no longer have
access, and their edits no longer reach the owner.
