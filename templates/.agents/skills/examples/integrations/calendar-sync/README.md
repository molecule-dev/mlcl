---
name: calendar-sync
intent: |
  - "Connect Google Calendar"
  - "Show my free time and let people book a slot"
  - "Add bookings to my calendar"
  - "Check availability before scheduling"
  - "Calendly-style scheduling"
keywords: [calendar, google-calendar, booking, scheduling, availability, free-busy, appointments, meetings, events, oauth]
---

# Calendar sync (connect Google Calendar → free slots → book an event)

**When to copy this example:** the user wants their app to read and write the
user's real calendar: connect Google Calendar, list the user's calendars, find free
slots across them, and create an event in a chosen slot. Different from
`auth/oauth-google-login/`: login asks Google only for identity and keeps no token.
This asks for calendar access and stores each user's tokens, encrypted.

## What you'll install

```bash
npx mlcl add @molecule/api-calendar @molecule/api-calendar-google --inject
npx mlcl add @molecule/api-oauth-client @molecule/api-oauth-client-generic --inject
npx mlcl add @molecule/api-encryption @molecule/api-encryption-aes --inject
```

Run these from the project root. mlcl wires each provider in `api/src/bonds/` with
its core's `setProvider(provider)`:

- **Calendar:** `@molecule/api-calendar` + `-google` lists calendars, computes
  free/busy (`findFreeSlots`) and creates events (`createEvent`). Every call takes
  the user's `CalendarUserCredentials`.
- **OAuth client:** `@molecule/api-oauth-client` + `-generic` runs the "Connect
  Google Calendar" consent: `getAuthorizationUrl`, `getToken` with PKCE, and
  `revokeToken`. The calendar bond only refreshes tokens; it cannot obtain them.
- **Encryption:** `@molecule/api-encryption` + `-aes` encrypts the stored access
  and refresh tokens. Skip that line if your project already wires an
  encryption bond.

## Files in this example

| Path                                    | What it does                                                                                                                                                                                                       |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `api/lib/google-calendar-oauth.ts`      | The Google `OAuthConfig` (least-privilege calendar scopes, server-side secret), `access_type=offline` + `prompt=consent` so Google returns a refresh token, state/PKCE generation, granted-scope check.            |
| `api/lib/calendar-connections.ts`       | The `calendar_connections` table: single-use pending state (hashed), tokens encrypted per user, and `withCalendarCredentials()`, which runs a calendar call with the caller's tokens and saves rotated tokens. |
| `api/lib/booking-slots.ts`              | `splitIntoSlots()` turns free gaps into back-to-back slots on a 15-minute grid; `isInsideFreeGap()` for the booking-time re-check.                                                                                |
| `api/handlers/calendar-connect.ts`      | `POST /calendar/connect` → `{ url }`, `GET /calendar/connect/callback` (state check → code exchange → store tokens → redirect), `DELETE /calendar/connect` (revoke + delete).                                     |
| `api/handlers/calendar.ts`              | `GET /calendar/status`, `GET /calendar/calendars`, `GET /calendar/slots`, `POST /calendar/events` (re-checks the slot is still free, 409 `slot_taken` if not).                                                    |
| `app/components/CalendarConnectCard.tsx`| Connect / Disconnect button plus the result banner from the callback's `?calendar=connected\|denied\|error`.                                                                                                       |
| `app/pages/BookingPage.tsx`             | Choose busy calendars, day, length and target calendar; "Find free times" shows slot buttons in the visitor's time zone; pick one, add a title and an optional invitee, and book.                                  |
| `app/locales/en/calendar.ts`            | English strings for every `calendar.*` key.                                                                                                                                                                        |

## Wiring the routes (api/src/App/router.ts)

```ts
import calendarConnectRouter from '../handlers/calendar-connect.js'
import calendarRouter from '../handlers/calendar.js'

router.use('/calendar/connect', calendarConnectRouter)
router.use('/calendar', calendarRouter)
```

Mount both after the user resource's `authorization.verifyMiddleware()`. The
callback must be reachable without a session header: Google redirects the browser
to it, and the handler identifies the user by the stored `state`. Serve
`BookingPage` at `/calendar`; the callback sends the user back there
(`CALENDAR_PAGE_PATH`).

In Google Cloud Console, open your OAuth client (the same one "Sign in with
Google" uses). Add `${SITE_ORIGIN}/api/calendar/connect/callback` as an
authorized redirect URI, and enable the **Google Calendar API** for the project.

## Database migration

Save this as a new migration in `api/migrations/` (e.g.
`1766000000000_create_calendar_connections_table.sql`, timestamped after your
`users` migration) and run `npm run db:setup` in `api/`. It works on PostgreSQL
and SQLite. The database store supplies `id`.

```sql
CREATE TABLE calendar_connections (
  id                 UUID PRIMARY KEY NOT NULL,
  user_id            UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  access_token       TEXT,
  refresh_token      TEXT,
  token_expires_at   TEXT,
  pending_state_hash TEXT UNIQUE,
  pending_verifier   TEXT,
  pending_expires_at TEXT,
  connected_at       TEXT,
  updated_at         TEXT NOT NULL
);
```

`access_token`, `refresh_token` and `pending_verifier` hold ciphertext from
`encrypt()`; `pending_state_hash` is a SHA-256 of the state, never the state
itself.

## Required env

```
OAUTH_GOOGLE_CLIENT_ID=...       # Google Cloud Console → APIs & Services → Credentials
OAUTH_GOOGLE_CLIENT_SECRET=...   # server-side only
SITE_ORIGIN=...                  # e.g. https://yourapp.com — builds the callback URL
ENCRYPTION_KEY=...               # 64 hex chars, read by @molecule/api-encryption-aes
                                 # (mlcl generates one; changing it makes stored tokens unreadable)
```

## Anti-patterns

- Do not reuse "Log in with Google" for calendar access. `@molecule/api-oauth-google`
  requests only `openid email profile` and keeps no token. Calendar access needs
  its own consent with calendar scopes and `access_type=offline`. Without a
  refresh token, the connection dies when the first access token expires.
- Do not ignore `credentials` on a calendar result. Every `@molecule/api-calendar`
  call returns `{ data, credentials? }`. When `credentials` is present, Google
  rotated the token, and you must save it over the stored one
  (`withCalendarCredentials()` does this). Otherwise the user's next call fails.
- Do not store tokens in plain text, send them to the browser, or share one
  user's tokens with another. Encrypt them with `@molecule/api-encryption`, key
  the row by the session's user id, and give the client only booleans, calendar
  names and slots.
- Do not skip the `state` check or trust a user id in the callback URL. Generate
  a random single-use `state` (and a PKCE verifier) per attempt. Look the user up
  by that state, and reject an unknown, reused or expired one before calling
  `getToken()`.
- Do not create the event straight from a slot the client sent. The slot list may
  be minutes old. Re-run `findFreeSlots()` for the exact time at booking, and
  return 409 if it is taken. Do not invent `@molecule/api-google-calendar`,
  `@molecule/api-scheduling` or `@molecule/app-calendar-sync`: the packages are
  `@molecule/api-calendar` + `@molecule/api-calendar-google`, and they are
  API-only.

## Verify

Click "Connect Google Calendar", approve on Google, and you land back on
`/calendar?calendar=connected` with your calendars listed. Pick a day and 30 min:
the slots skip every existing event. Book one: it appears in Google Calendar at
the same local time, and that slot is gone from the list. Booking the same slot
again from a stale list returns 409 "no longer free". Disconnect: the row is
deleted, the app is removed from your Google account's third-party access, and
`GET /api/calendar/calendars` returns 409 `calendar_not_connected`. In a
molecule.dev sandbox Google's consent screen cannot be driven; check the stored
connection row and the API responses instead.
