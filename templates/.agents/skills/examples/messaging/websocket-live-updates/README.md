---
name: websocket-live-updates
intent: |
  - "Use WebSockets for live, two-way updates"
  - "Live reactions that everyone in the room sees instantly"
  - "Show how many people are watching right now"
  - "Broadcast an announcement to everyone on the page"
  - "Bidirectional realtime rooms with a plain browser WebSocket"
keywords:
  [
    websocket,
    ws,
    realtime,
    bidirectional,
    rooms,
    broadcast,
    presence,
    viewers,
    reactions,
    live,
    announcements,
  ]
---

# WebSocket live rooms (two-way events + presence + broadcasts)

**When to copy this example:** the browser must SEND events over the live
connection as well as receive them: live reactions, cursors, typing
indicators, votes, game moves. It also covers a viewer count and
server-pushed announcements. Prefer `messaging/server-sent-events/` when the
browser only receives (simpler, works on serverless hosts), and
`messaging/in-app-chat/` for a chat UI.

## What you'll install

```bash
npx mlcl add @molecule/api-realtime @molecule/api-realtime-ws @molecule/api-rate-limit-memory --inject
```

Run it from the project root. It generates `api/src/bonds/realtime-ws.ts`;
replace that file's body with `api/bonds/realtime-ws.ts` from this example
and keep the `setupRealtimeWs` name, which `api/src/bonds/index.ts` calls. The
reaction handler calls `consume()` from `@molecule/api-rate-limit`, which
needs the `@molecule/api-rate-limit-memory` provider installed above. Without
a provider, `consume()` throws at runtime. The handshake check uses the app's
session JWT and the device service that `@molecule/api-resource-device` provides
alongside `@molecule/api-resource-user`.

### Proxy the WebSocket upgrade in dev

The default Vite config proxies `/api` for HTTP only. A WebSocket upgrade to
`/api/realtime` needs its own `ws: true` entry, or the browser's socket fails to
open in dev. In `app/vite.config.ts`, after `const config = createDefaultViteConfig(...)`:

```ts
const apiTarget =
  process.env.VITE_API_URL?.replace(/\/api$/, '') || `http://localhost:${process.env.PORT || 4000}`
const realtimeProxy = { '/api/realtime': { target: apiTarget, changeOrigin: true, ws: true } }
config.server = { ...config.server, proxy: { ...realtimeProxy, ...config.server?.proxy } }
config.preview = { ...config.preview, proxy: { ...realtimeProxy, ...config.preview?.proxy } }
```

In production, whatever reverse proxy fronts the API must forward the
`Upgrade` and `Connection` headers on `/api/realtime`.

## Files in this example

| Path                           | What it does                                                                                                                                                                                                                                                                                          |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/bonds/realtime-ws.ts`     | `setupRealtimeWs()`: bonds `ws` with `deferAttach: true` (shares the API port) and `serverOptions.path: '/api/realtime'`. Registers the join guard, the `onMessage` handler and the disconnect cleanup.                                                                                               |
| `api/lib/handshake-session.ts` | `verifiedUserId(auth, headers)`: verifies the session from `?token=` on the upgrade URL or the session cookie on the upgrade request.                                                                                                                                                                 |
| `api/lib/live-rooms.ts`        | The realtime contract (`live:<id>` rooms, `reaction` / `announcement` / `live:slow-down` events). `authorizeLiveJoin` (verified user, room must exist, records who is behind the socket), `handleLiveMessage` (validate, rate-limit, broadcast), `broadcastToLiveRoom` (no audience is not an error). |
| `api/handlers/live-rooms.ts`   | `POST /` (create a room, caller is host), `GET /:roomId` (room, `isHost`, stored announcements), `POST /:roomId/announcements` (host only: store, then push). Mount at `/api/live-rooms`.                                                                                                             |
| `app/lib/live-socket.ts`       | `createLiveSocket({ buildUrl })`: a browser `WebSocket` client for the molecule room protocol. Handles `join` / `leave` / `send` (`molecule:room-send`) / `on`, rejoins rooms after every reconnect, backs off, sends a keepalive and reconnects when the device comes back online.                   |
| `app/hooks/useLiveRoom.ts`     | `useLiveRoom(roomId, handlers)`: one socket per mounted page, joins `live:<roomId>`, exposes `status`, `joined`, `denied`, `viewers` (from `molecule:presence`), `send` and `retry`.                                                                                                                  |
| `app/components/LiveRoom.tsx`  | The room page: viewer count, reaction buttons (sent over the socket), recent reactions, announcements (stored list plus live pushes), and the host-only announcement form.                                                                                                                            |
| `app/locales/en/liveRoom.ts`   | English strings for the `liveRoom.*` keys.                                                                                                                                                                                                                                                            |

### The `live_rooms` and `live_announcements` tables

Neither is a pre-built resource. Add this migration and run it before starting the API:

```sql
CREATE TABLE IF NOT EXISTS live_rooms (
  id           UUID PRIMARY KEY,
  host_user_id UUID NOT NULL,
  title        TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS live_announcements (
  id         UUID PRIMARY KEY,
  room_id    UUID NOT NULL REFERENCES live_rooms (id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS live_announcements_room_index ON live_announcements (room_id, created_at);
```

## The wire protocol (what both sides must agree on)

Every frame is JSON `{ event, data }`:

| Direction        | Frame                                                                         | Meaning                                                                  |
| ---------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| browser → server | `{ event: 'molecule:join', data: { room: 'live:<id>' } }`                     | Ask to join. The join guard decides.                                     |
| server → browser | `molecule:joined` / `molecule:join-denied` `{ room }`                         | The verdict. Nothing reaches the socket before `joined`.                 |
| server → room    | `molecule:presence` `{ room, presence: [{ clientId }] }`                      | Sent on every join, leave or disconnect, so the viewer count stays live. |
| browser → server | `{ event: 'molecule:room-send', data: { room, event: 'reaction', data } }`    | Reaches `onMessage` only. The server re-broadcasts what it accepts.      |
| server → room    | `reaction` `{ reaction, userId, name, at }`, `announcement` `{ id, body, … }` | App events, sent with `broadcast('live:<id>', …)`.                       |

## Anti-patterns

- Do not invent `@molecule/app-realtime-ws` or `@molecule/api-websocket`. The
  browser side is the native `WebSocket` (`app/lib/live-socket.ts`). The server
  side is `@molecule/api-realtime-ws`, wired with `setProvider(createProvider(...))`
  from `@molecule/api-realtime`.
- Do not create the provider without `serverOptions.path`, and do not forget the
  `ws: true` dev proxy entry. Without a path, `ws` answers every upgrade on the
  API server. Without the proxy entry the socket never opens in dev, and no
  error explains why.
- Do not listen without joining, and do not trust a `userId` sent in a payload.
  A socket starts in no room, so `broadcast('live:<id>', …)` reaches it only
  after `molecule:joined`. The sender's identity comes from the verified
  handshake that the join guard recorded, never from the message body.
- Do not ship without the join guard, or with a guard that skips the
  room-exists check. On ws a join CREATES the room, so an open guard lets
  anyone read any room and create unlimited rooms. Guards are AND-ed: merge
  room prefixes into one guard instead of registering one guard per feature.
- Do not `await broadcast(...)` unguarded after a write. The ws bond THROWS
  `Room "<name>" does not exist` when nobody has joined. Store first, then push
  through `broadcastToLiveRoom()`, which reports `delivered: false` instead of
  returning a 500.

## Verify

Create a room (`POST /api/live-rooms`), then open its page in two browsers
as different users. Both show "2 watching". A reaction clicked in one appears
in both within a second. More than 20 reactions in 10 seconds from one user
pauses that user's buttons with the slow-down note. The
host's announcement appears in the other browser without a reload, and a
third browser that opens later sees it in the list. Close one tab: the other
drops to "1 watching". Restart the API: both reconnect and rejoin on their own.
