---
name: authenticated-api-e2e-tests
intent: |
  - "Write authenticated API HTTP integration tests with shared DTO contracts"
  - "Test server-side logout token revocation returning 401"
  - "Write Playwright E2E tests using accessible role locators without header link collisions"
  - "Verify SQLite restart persistence and cross-user 403 boundaries in API tests"
keywords: [auth testing, api integration test, logout revocation, assertLogoutRevokes, contracts dto, playwright e2e, role locators, getByRole, testServer, restart persistence]
planPhrases: [authenticated http tests, logout token revocation test, accessible role locators]
---

# Authenticated API HTTP + Browser E2E Tests

**When to copy this example:** you are adding real HTTP integration tests and
Playwright browser specs to an authenticated full-stack app, and want to reuse
shared DTOs from `api/src/types/contracts.ts`, prove server-side logout token
revocation (`401`), and keep browser selectors resilient to strict-mode header
link collisions.

## What you'll install

Full-stack Node Express scaffolds already include `@molecule/api-testing` (in
`api/package.json`) and `@molecule/app-e2e-fixtures-default` (in
`app/package.json` when E2E is enabled). If you are adding auth to a custom
stack, add the user resource and database provider and apply the SQL migrations
(`users.sql`, `usersSecrets.sql`, and `devices.sql`) with `npm run db:setup`:

```bash
npx mlcl add @molecule/api-resource-user @molecule/api-database-sqlite --inject
npm run db:setup --workspace=api
```

## Files in this example

| Path | What it does |
| ---- | ------------ |
| `api/__tests__/auth-and-notes.test.ts` | Real-HTTP integration test booting `startTestApi()`, importing shared DTOs from `../types/contracts.js`, verifying `400`/`401`/`403`, calling `api.assertLogoutRevokes(accessToken)`, and testing `api.restart()` persistence across fresh per-test SQLite DBs. |
| `app/e2e/auth-and-navigation.spec.ts` | Playwright E2E spec using `expectHttpResponse` for scoped expected `401` checks and accessible `getByRole` locators (`navigation` landmark + link name) instead of brittle `header a[href="/"]`. |

## Key contracts demonstrated

- **Shared DTOs (`../types/contracts.js`):** import `ApiErrorResponse`,
  `AuthResponse`, and `PaginatedResponse` (plus your domain DTOs) directly from
  `../types/contracts.js` instead of re-declaring local interfaces or using
  `as unknown as` casts.
- **Per-actor clients (`api.createClient()`):** create one client per actor
  (anonymous, owner, other user) so signup/login cookies never bleed across
  actors, and re-acquire clients after `await api.restart()`.
- **Server-side logout revocation (`api.assertLogoutRevokes`):** asserts `200`
  before logout, `2xx` on `POST /api/users/logout`, and `401` when replaying the
  captured Bearer token or cookie with `cookies: false` after logout.
- **Accessible role locators (`getByRole`):** both the header brand link and the
  primary nav link often point to `/`. Scoping via
  `page.getByRole('navigation', { name: ... }).getByRole('link', { name: ... })`
  never collides in Playwright strict mode.

## Anti-patterns

- Do not share one `beforeAll()` database across multiple tests: use
  `beforeEach` + `afterEach` (`await api.cleanup()`) so each test starts with a
  fresh temp SQLite database and isolated rate-limit buckets.
- Do not test logout solely by calling `api.get('/api/users/me')` on the same
  cookie-jar client: clearing cookies locally hides a missing server-side
  revocation check. Always use `api.assertLogoutRevokes(...)`.
- Do not select navigation targets with `header a[href="/"]` or `a[href="/"]`:
  use `getByRole('navigation', ...).getByRole('link', { name: ... })` or a
  distinct `data-mol-id`.
- Do not disable console-error checks globally for an expected signed-out `401`:
  scope it with `expectHttpResponse({ method: 'GET', path: '/api/users/me', status: 401, phase: ..., count: 1 }, ...)`.
