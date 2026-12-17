---
name: external-auth-supabase
intent: |
  - "My app already uses Supabase auth, protect my API routes"
  - "Verify the Supabase JWT on the server"
  - "Know which Supabase user is calling the backend"
  - "Keep the Lovable / Supabase login but add a molecule API"
  - "Authenticate imported app users without migrating passwords"
keywords: [supabase, jwt, external-auth, bearer, access-token, lovable, imported-app, protected-route, verify-token]
---

# External auth with Supabase (verify Supabase JWTs on the API)

**When to copy this example:** the app was built on Supabase (Lovable and similar) and its
users already sign in through Supabase. You are adding molecule API routes and need to know
which user is calling, without rebuilding the login, migrating passwords, or holding any
secret. For a NEW app with its own accounts, use `auth/email-password-login/` instead.

## What you'll install

```bash
npx mlcl add @molecule/api-external-auth-supabase --inject
```

Run it from the project root. mlcl adds the core `@molecule/api-external-auth` and writes
`api/src/bonds/external-auth-supabase.ts`, the same file as this example's
`api/bonds/external-auth-supabase.ts`. Make sure `setupExternalAuthSupabase()` runs at
startup. The frontend keeps using `@supabase/supabase-js` as it already does: there is no
`@molecule/app-*` Supabase package.

## Required env

```
SUPABASE_URL=https://<project-ref>.supabase.co     # or the app's existing VITE_SUPABASE_URL
SUPABASE_ANON_KEY=eyJ...                           # PUBLIC anon key; VITE_SUPABASE_ANON_KEY / VITE_SUPABASE_PUBLISHABLE_KEY also work
```

No secret is needed to verify tokens. `SUPABASE_SERVICE_ROLE_KEY` is only for admin calls
through `getServiceClient()`. It is not provisioned by default: check `hasServiceRole()`
before any admin path, and never send it to the browser.

## Database migration (for the notes example)

`api/handlers/notes.ts` stores rows in the API's own database (the provisioned
`DATABASE_URL` Postgres), keyed on the Supabase user id. Run this migration first. Do not
create the API's tables in the user's hosted Supabase project through
`getServiceClient()`: the service-role key is usually absent, and migrations cannot run
there from the sandbox.
Supabase user ids are UUIDs, but they come from another system, so store them as `TEXT`
with no foreign key to `users`.

```sql
CREATE TABLE IF NOT EXISTS notes (
  id UUID PRIMARY KEY NOT NULL,
  external_user_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS notes_external_user_created_idx ON notes (external_user_id, created_at);
```

## Wiring

Mount `api/handlers/me.ts` at `/api/me` and `api/handlers/notes.ts` at `/api/notes`.
Protect any other route by putting `requireExternalUser` in front of it and reading the
user with `externalUserOf(res)`. In the frontend, build one client from
`app/lib/api-client.ts` with the app's existing Supabase client (see the comment at the
top of that file), so every call carries `Authorization: Bearer <access_token>`.

## Files in this example

| Path                                    | What it does                                                                                                                                                                       |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/bonds/external-auth-supabase.ts`   | `setupExternalAuthSupabase()`: `setProvider(provider)` from the core. Without it every `verifyUserToken()` throws.                                                                 |
| `api/middleware/require-external-user.ts` | `requireExternalUser`: reads `Authorization: Bearer`, calls `verifyUserToken()`, answers 401 (with `WWW-Authenticate`) for a missing, bad or expired token. `externalUserOf(res)` returns the verified `{ userId, email }`. |
| `api/handlers/me.ts`                    | `GET /me`: the verified Supabase user id and email. The quickest end-to-end check.                                                                                                |
| `api/handlers/notes.ts`                 | `GET /notes`, `POST /notes`, `DELETE /notes/:id`: rows keyed on the verified `userId`. Every query filters by it, so another user's token gets 404, never the row.                 |
| `app/lib/api-client.ts`                 | `createApiClient(getAccessToken)`: `me()`, `listNotes()`, `createNote()`, `deleteNote()`. Sends the session's access token on every call and throws `ApiError` (status 401 = sign in again). |

## Anti-patterns

- Do not decode the JWT yourself (`jwt.decode`, `atob` on the payload) or verify it with
  a hand-copied JWT secret. A decoded token is unverified. `verifyUserToken()` asks
  Supabase Auth, which also rejects tokens of signed-out or deleted users.
- Do not invent `@molecule/api-supabase`, `@molecule/api-auth-supabase` or
  `@molecule/app-supabase`. The packages are `@molecule/api-external-auth` (core) +
  `@molecule/api-external-auth-supabase` (provider). Do not install
  `@molecule/api-resource-user` to "import" Supabase users either: no passwords move.
- Do not turn a bad token into a 500. `verifyUserToken()` resolves `null` for invalid,
  expired or empty tokens: answer 401. It throws only when no provider is bonded, which is
  a wiring bug to fix in `api/src/bonds/`.
- Do not take the user id from the request body, query or a custom header. Key every
  read and write on `externalUserOf(res).userId`, and include it in the `where` of
  deletes and updates (an id alone is an IDOR).
- Do not send the anon key (or the service-role key) as the bearer token, and do not
  cache the access token at login. Call `supabase.auth.getSession()` per request: the
  token rotates hourly.

## Verify

Sign in through the app's existing Supabase screen, then load a page that calls
`api.me()`: it returns the same user id as `supabase.auth.getUser()`. Create a note, sign
in as a second user: the first user's note is not listed, and `DELETE /api/notes/<that id>`
answers 404. A request with `Authorization: Bearer garbage` or no header answers 401,
never 500.
