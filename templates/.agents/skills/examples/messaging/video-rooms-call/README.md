---
name: video-rooms-call
intent: |
  - "Add video calls to my app"
  - "Start a video meeting and invite people with a link"
  - "Group video chat with mute, camera and screen share"
  - "Use LiveKit for video rooms"
  - "Let the host lock or end a video call for everyone"
keywords:
  [
    video,
    video-call,
    video-chat,
    livekit,
    webrtc,
    meeting,
    conference,
    rooms,
    screen-share,
    camera,
    microphone,
    telehealth,
    classroom,
  ]
---

# Video call rooms (LiveKit room + per-user join tokens + tiles and controls)

**When to copy this example:** people in the app talk face to face, live:
team calls, tutoring and classrooms, telehealth visits, support calls. The
API keeps the call record and issues a short-lived join token per user. The
browser sends audio and video straight to LiveKit and renders
`@molecule/app-video-call-controls-react` tiles and controls. Use
`@molecule/api-video-meetings` instead for scheduled meetings on Zoom with a
start time and a calendar invite link, `messaging/websocket-live-updates/` for
live events without media, and `messaging/in-app-chat/` for text chat.

## What you'll install

```bash
npx mlcl add @molecule/api-video-rooms @molecule/api-video-rooms-livekit @molecule/api-rate-limit-memory --inject
npx mlcl add @molecule/app-video-call-controls-react --inject
npm install livekit-client@2.26.3 --workspace=app
```

Run these from the project root. The first command generates
`api/src/bonds/video-rooms-livekit.ts`; replace that file's body with
`api/bonds/video-rooms-livekit.ts` from this example and keep the
`setupVideoRoomsLivekit` name, which `api/src/bonds/index.ts` calls. The token
route calls `consume()` from `@molecule/api-rate-limit`, which needs the
`@molecule/api-rate-limit-memory` provider installed above. `livekit-client` is
the browser SDK that sends and receives the media; there is no `@molecule`
wrapper for it. The tiles and controls translate their own labels (`call.*`
keys) through `@molecule/app-locales-video-call-controls`.

### LiveKit keys

Set these three in the API's secrets (`api/.env` in development). Get them
from LiveKit Cloud → your project → Settings → Keys, or from your self-hosted
LiveKit server's config:

| Name                 | Value                                                |
| -------------------- | ---------------------------------------------------- |
| `LIVEKIT_URL`        | The project URL, e.g. `wss://your-app.livekit.cloud` |
| `LIVEKIT_API_KEY`    | The key's id from Settings → Keys                    |
| `LIVEKIT_API_SECRET` | The secret shown once, when the key is created       |

`LIVEKIT_API_SECRET` signs every join token and never leaves the API. Without
the keys the API still boots in development: the call page says video calls
are not set up and the token route answers 503. In production a missing key
stops the API at startup.

The browser connects straight to `LIVEKIT_URL`, not through the API. If your
app sends a Content-Security-Policy, allow that `wss://` host in `connect-src`.
Browsers only open the camera and microphone on `https://` pages or
`http://localhost`.

## Files in this example

| Path                                 | What it does                                                                                                                                                                                                                                                |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/bonds/video-rooms-livekit.ts`   | `setupVideoRoomsLivekit()`: `setProvider(createProvider())`. In development, when a `LIVEKIT_*` key is missing, it logs which and leaves video off instead of crashing the API.                                                                             |
| `api/lib/video-calls.ts`             | The call rules. `canJoinCall` (host, earlier joiners, or anyone with the link while unlocked), `issueJoinToken` (creates the LiveKit room on demand with `privacy: 'private'`, mints a 10-minute token whose identity is the user id), `closeProviderRoom`. |
| `api/handlers/video-calls.ts`        | `POST /` (create, caller hosts), `GET /:callId` (call, participant names, `configured`), `POST /:callId/token` (rate-limited join token), `PATCH /:callId` (host: lock), `POST /:callId/end` (host: end for everyone). Mount at `/api/video-calls`.         |
| `app/hooks/useVideoCall.ts`          | `useVideoCall()`: owns the `livekit-client` `Room`. Connects, publishes the microphone and camera, rebuilds the tile list on room events, maps `DisconnectReason` to a message, handles blocked autoplay, disconnects on unmount.                           |
| `app/components/TrackMedia.tsx`      | `TrackVideo` (attaches a camera or screen track to a `<video>`) and `TrackAudio` (plays one remote audio track). Both detach on unmount.                                                                                                                    |
| `app/components/VideoCall.tsx`       | The call page: lobby with Join / Rejoin and the end reason, then the `ParticipantTile` grid (screen shares first), remote audio, `VideoCallControls`, and the host's Lock and End-for-everyone buttons.                                                     |
| `app/components/StartCallButton.tsx` | Names and creates a call with `POST /api/video-calls`, then calls `onCreated(id)` so the app can navigate to the call page.                                                                                                                                 |
| `app/locales/en/videoCall.ts`        | English strings for the `videoCall.*` keys.                                                                                                                                                                                                                 |

### The `video_calls` and `video_call_participants` tables

Neither is a pre-built resource. Add this migration and run it before starting the API:

```sql
CREATE TABLE IF NOT EXISTS video_calls (
  id           UUID PRIMARY KEY,
  host_user_id UUID NOT NULL,
  title        TEXT NOT NULL,
  room_name    TEXT NOT NULL UNIQUE,
  locked       BOOLEAN NOT NULL DEFAULT FALSE,
  ended_at     TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS video_call_participants (
  id              UUID PRIMARY KEY,
  call_id         UUID NOT NULL REFERENCES video_calls (id) ON DELETE CASCADE,
  user_id         UUID NOT NULL,
  display_name    TEXT NOT NULL DEFAULT '',
  first_joined_at TIMESTAMPTZ NOT NULL,
  last_joined_at  TIMESTAMPTZ NOT NULL,
  UNIQUE (call_id, user_id)
);
```

## How the pieces connect

1. **Create:** `POST /api/video-calls` stores the row. No LiveKit call yet: the
   page URL that shows `<VideoCall callId={id} />` is the invitation.
2. **Join:** the Join click sends `POST /api/video-calls/:id/token`. The API
   applies `canJoinCall`, rate-limits the user, makes sure the LiveKit room
   exists (`getRoom`, else `createRoom({ name, privacy: 'private', maxParticipants })`),
   and calls `createMeetingToken(roomName, { userName: userId, isOwner, expiresAt })`.
   It returns `{ url, token }`.
3. **Connect:** `useVideoCall().join({ url, token })` runs `room.connect(url, token)`
   and turns on the microphone and camera. A refused camera keeps the user in
   the call with a message.
4. **Render:** every participant becomes a `ParticipantTile`. Its camera track
   goes into `TrackVideo`, and every remote microphone track into `TrackAudio`.
   The tile's name comes from `GET /api/video-calls/:id`, keyed by the
   participant identity (the user id).
5. **End:** the host's `POST /api/video-calls/:id/end` marks the call ended
   (no new tokens), then `deleteRoom()` disconnects everyone with
   `ROOM_DELETED`. Their page shows that the host ended the call.

## Anti-patterns

- Do not mint tokens in the browser or send `LIVEKIT_API_SECRET` to it, and do
  not invent `@molecule/app-video-rooms` or `@molecule/api-livekit`. The server
  side is `@molecule/api-video-rooms` wired with
  `setProvider(createProvider())` from `@molecule/api-video-rooms-livekit`. The
  browser side is `livekit-client`, given only the `{ url, token }` your
  endpoint returns.
- Do not pass the display name as `userName` in `createMeetingToken`. The
  LiveKit bond uses `userName` as the participant identity, and two
  participants with the same identity disconnect each other
  (`DUPLICATE_IDENTITY`): two users named "Alex" would keep kicking each other
  out. Pass the verified user id and look the name up from your own API.
- Do not hand the token from `createRoom()` to whoever joined first, and do not
  set `isOwner: true` from a request flag. That token is an owner (room admin)
  token. Only the host, decided by the stored row, gets `isOwner`. Always pass
  `privacy: 'private'`: the core's default is public on other providers, and
  the LiveKit bond throws on `'public'`.
- Do not render video tiles and forget audio. LiveKit plays nothing by itself:
  attach every remote microphone track to an `<audio>` element (`TrackAudio`),
  and when the browser blocks autoplay, show a button that calls
  `room.startAudio()` from the click.
- Do not create the LiveKit room once at call creation and assume it is still
  there, and do not mint long-lived tokens. LiveKit closes rooms that stay
  empty, so create the room when someone joins. Keep the token TTL short and
  refuse tokens for ended or locked calls: the TTL bounds how long a token
  fetched before the host locked or ended the call still admits anyone.

## Verify

Start a call, open its page in two browsers signed in as different users,
and join in both. Each sees and hears the other, the speaking tile gets a
ring, and muting shows the muted icon on the other side. Join with two users
who have the same display name: both stay connected. Share a screen from one:
the other sees an extra screen tile. As the host, lock the call: a third user
opening the link sees "The host has locked this call", while the second user
can leave and rejoin. End the call for everyone: both pages show that the
call has ended and no one can rejoin. Check a token from
`POST /api/video-calls/:id/token`:
`node -e "console.log(JSON.parse(Buffer.from(process.argv[1].split('.')[1], 'base64url')))" <token>`
shows `sub` set to the user id, `video.room` set to `call-<id>`,
`video.roomAdmin` true only for the host, and `exp` about 10 minutes away.
