---
name: auth
description: Authentication and authorization patterns. Session access, ownership scoping, role checks, OAuth.
---

# Authentication & Authorization

## Session Middleware & User Access

- When `@molecule/api-resource-user` is installed, `api/src/App/router.ts` already mounts `authorization.verifyMiddleware()`, which verifies the JWT + device session and sets `res.locals.session`.
- Mounted auth endpoints (`@molecule/api-resource-user`, under `/api`): `POST /users` (`{ username, email, password, name? }` → `201`), `POST /users/log-in` (`{ username, password }` or `{ email, password }` → `200`), and `GET /users/me` return `{ user, props, accessToken }` — pass `Authorization: Bearer <accessToken>` on authenticated requests.
- Read the current user in handlers with `getUserId(res)` (returns `string | null`) or `requireUser(res)` (sends 401 and returns `null`) from `@molecule/api-resource`.
- **Never import `requireAuth` from a package** — there is no `@molecule/api-auth` package. Write a small local Express middleware using `getUserId(res)` / `requireUser(res)` if you need a shared guard.
- Read extra claims from `res.locals.session as { userId?: string; role?: string } | undefined` (return 403 if `session?.role !== 'admin'`).

## Ownership Scoping

Every read and write MUST scope to the authenticated user (401 if unauthenticated; 404 — not 403 — when a single row is missing or not owned so existence is not leaked):

```typescript
import { findById, deleteMany } from '@molecule/api-database'
import { getParamId, requireUser } from '@molecule/api-resource'

router.delete('/:id', async (req: Request, res: Response): Promise<void> => {
  const userId = requireUser(res)
  if (!userId) return
  const id = getParamId(req)
  const existing = await findById<Record<string, unknown>>('todos', id)
  if (!existing || existing.userId !== userId) {
    res.status(404).json({ error: 'Todo not found.' })
    return
  }
  await deleteMany('todos', [{ field: 'id', operator: '=', value: id }])
  res.status(204).end()
})
```

## OAuth & 2FA

- **OAuth**: Check `isBonded('oauth', 'github')` from `@molecule/api-bond`. On the frontend, use `useOAuth({ baseURL: '/api', oauthProviders, oauthEndpoint: '/users/oauth' })` from `@molecule/app-react` and call `redirect('google')` — it drives both `GET /users/oauth/:provider` (sets CSRF `oauth_state` + PKCE cookie) and `POST /users/log-in/oauth`. Never POST `{ server, code }` without step 1.
- **2FA (`@molecule/api-two-factor`)**: TOTP secrets live server-side only. Return the QR (`getUrls()`) + raw secret ONCE during setup/enroll (for manual entry), never again from `status` or other endpoints, and pass the stored secret + `afterTimeStep` to `verify()`. Never read/write 2FA tables directly from a browser DB client.
