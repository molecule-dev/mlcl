---
name: server-sent-events
intent: |
  - "Push live updates from the server to the browser"
  - "Live activity feed that updates without refreshing"
  - "Use Server-Sent Events / EventSource for realtime"
  - "Stream new items to every open tab"
  - "Realtime feed that reconnects after the connection drops"
keywords:
  [
    sse,
    server-sent-events,
    eventsource,
    live-feed,
    activity-feed,
    realtime,
    push,
    stream,
    reconnect,
    last-event-id,
    broadcast,
  ]
---

# Server-Sent Events live feed (push + reconnect + replay)

**When to copy this example:** the server needs to push updates to the
browser and the browser only sends ordinary HTTP requests: live activity
feeds, dashboards, order or build status, scores, notifications. SSE is
plain HTTP, so it is also the only realtime option on a serverless or
edge host. Use `messaging/websocket-live-updates/` when the browser must
send events over the socket too (reactions, cursors, typing), and
`messaging/in-app-chat/` for a chat UI.

## What you'll install

```bash
npx mlcl add @molecule/api-realtime @molecule/api-realtime-sse --inject
```

Run it from the project root. It generates `api/src/bonds/realtime-sse.ts`;
replace that file's body with `api/bonds/realtime-sse.ts` from this example
and keep the `setupRealtimeSse` name, which `api/src/bonds/index.ts` calls.
The handshake check uses the app's session JWT and the device service that
`@molecule/api-resource-device` provides alongside `@molecule/api-resource-user`
(both already in every scaffold). The feed formats times with
`formatRelativeTime` from `@molecule/app-i18n`.

## Files in this example

| Path                           | What it does                                                                                                                                                                                                                                                                                 |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/bonds/realtime-sse.ts`    | `setupRealtimeSse()`: bonds SSE with `createProvider({ deferAttach: true, path: '/api/realtime' })` (shares the API port, reachable through the `/api` proxy). Registers the **join guard** (only `feed:global`, only signed-in users) and the **resume handler** that replays missed items. |
| `api/lib/handshake-session.ts` | `verifiedUserId(auth, headers)`: verifies the session from the `?token=` query or the session cookie on the subscribe request (EventSource cannot set headers).                                                                                                                              |
| `api/lib/feed.ts`              | The realtime contract (`FEED_ROOM`, `feed:item`, `feed:reset`), `publishFeedItem()` (broadcast with the item id as the SSE event id, never throws), `listFeedItems()`, and `replaySince(lastEventId)`.                                                                                       |
| `api/handlers/feed.ts`         | `GET /` (newest items) and `POST /` (store, then push). Mount at `/api/feed`.                                                                                                                                                                                                                |
| `app/hooks/useEventSource.ts`  | `useEventSource({ buildParams, events })`: opens `/api/realtime`, lets the browser's own retry resume with `Last-Event-ID`, backs off and rebuilds the query params when the browser gives up, stops on `molecule:join-denied`, reconnects when the device comes back online, closes on unmount. |
| `app/components/LiveFeed.tsx`  | Renders `GET /api/feed`, subscribes to `/api/realtime?room=feed:global`, merges live items by id, shows Live / Reconnecting / Disconnected, posts with `POST /api/feed`.                                                                                                                     |
| `app/locales/en/feed.ts`       | English strings for the `feed.*` keys.                                                                                                                                                                                                                                                       |

### The `feed_items` table

`api/lib/feed.ts` reads and writes a `feed_items` table. It is not a pre-built
resource, so add this migration and run it before starting the API:

```sql
CREATE TABLE IF NOT EXISTS feed_items (
  id          UUID PRIMARY KEY,
  author_id   UUID NOT NULL,
  author_name TEXT NOT NULL DEFAULT '',
  body        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS feed_items_created_at_index ON feed_items (created_at);
```

## How the pieces connect

1. **Wire:** `setupRealtimeSse()` bonds the provider. The API server attaches it to
   its own HTTP server at startup, so the stream answers `GET /api/realtime`.
2. **Subscribe:** the browser opens
   `new EventSource('/api/realtime?room=feed:global&token=<access token>')`. The
   room is a **query param**. Cookie-auth apps leave out `token`, because the
   browser sends the session cookie.
3. **Push:** `POST /api/feed` stores the row and calls
   `broadcast('feed:global', 'feed:item', item, { id: item.id })`. The `id` becomes
   the frame's SSE `id:` line.
4. **Reconnect:** after a dropped connection the browser reconnects on its own
   and sends the last id as `Last-Event-ID`. The resume handler sends only that
   client the items it missed, or one `feed:reset` frame when the gap is too
   big. When the server answered an error, the browser stops retrying, so
   `useEventSource` reconnects with backoff and passes `?lastEventId=`.

## Anti-patterns

- Do not invent `@molecule/app-realtime-sse` or `@molecule/api-sse`. The browser
  side is the native `EventSource`. The server side is
  `@molecule/api-realtime-sse` behind `@molecule/api-realtime`, wired with
  `setProvider(createProvider(...))`.
- Do not subscribe with a path segment (`/api/realtime/feed:global`) or leave out
  `path: '/api/realtime'`. The bond serves exactly one path (default `/sse`, which
  the `/api` dev proxy never forwards), and rooms are joined with `?room=`. Both
  mistakes open nothing or receive nothing, with no error.
- Do not `await broadcast(...)` unguarded in a write handler. The SSE bond
  **throws** `Room "feed:global" does not exist` when nobody is subscribed, which
  turns a stored row into a 500 the client retries, so the item gets posted twice.
  `publishFeedItem()` catches it.
- Do not ship without the `onJoinRequest` guard, and do not authorize from a
  `?userId=` query param. Without a guard anyone can subscribe to any room name,
  including private per-user rooms. Verify the token or cookie
  (`verifiedUserId`) and allow only the rooms that user may read.
- Do not close the `EventSource` in `onerror` while `readyState` is
  `CONNECTING`. Closing throws away the browser's free resume. Do not trust
  `onerror` to retry when `readyState` is `CLOSED` either, because the browser
  has given up. Also close the stream on unmount: each leaked stream holds one
  of the browser's ~6 HTTP/1.1 connections to the origin.

## Verify

Open the feed in two browsers signed in as different users. A post in one
appears in the other within a second with no reload, and the poster sees it
once. Set the first browser offline (DevTools → Network → Offline): its
badge leaves Live. Post from the second browser, then set the first back
online: the badge returns to Live and the missed post appears without a
reload. Restart the API: both tabs reconnect on their own. A signed-out
tab never receives `feed:item` frames.
