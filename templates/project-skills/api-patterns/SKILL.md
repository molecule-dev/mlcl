---
name: api-patterns
description: Backend architecture patterns. Creating resources, route registration, handlers, error handling, schema validation, environment variables.
---

# API Patterns

## Layout

- `api/src/handlers/<name>.ts`: Express `Router` for `/api/<name>` (register in `api/src/handlers/index.ts` via `router.use('/<name>', <name>)`).
- `api/src/App/router.ts`: mounts `handlers/index.ts` and built-in auth/user middleware (`verifyMiddleware` already populates `res.locals.session`). Never add domain features under `api/src/App/Resource/`.
- `api/src/bonds/`: provider wiring only. Handlers import from core packages (`@molecule/api-database`, `@molecule/api-resource`, `@molecule/api-logger`).
- Use `.js` extensions on all relative ESM imports. Use `Router({ mergeParams: true })` for child routers that read a parent mount parameter (e.g. `:projectId`).

## Handler Template

```typescript
// api/src/handlers/widgets.ts
import { Router, type Request, type Response } from 'express'
import { z } from 'zod'

import { create, deleteMany, findById, findMany } from '@molecule/api-database'
import { logger } from '@molecule/api-logger'
import { getParamId, getUserId } from '@molecule/api-resource'

const router = Router()
const createWidgetSchema = z.object({ name: z.string().min(1).max(255) })

router.get('/', async (_req: Request, res: Response): Promise<void> => {
  const userId = getUserId(res) // NOTE: takes res, not req
  if (!userId) {
    res.status(401).json({ error: 'Authentication required.' })
    return
  }
  const widgets = await findMany('widgets', {
    where: [{ field: 'userId', operator: '=', value: userId }],
  })
  res.json(widgets)
})

router.post('/', async (req: Request, res: Response): Promise<void> => {
  const userId = getUserId(res)
  if (!userId) {
    res.status(401).json({ error: 'Authentication required.' })
    return
  }
  const parsed = createWidgetSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input.' })
    return
  }
  try {
    const { data } = await create('widgets', { ...parsed.data, userId })
    res.status(201).json(data) // create/updateById return { data, affected }
  } catch (error) {
    logger.error('widgets.create', error)
    res.status(500).json({ error: 'Failed to create widget.' })
  }
})

router.delete('/:id', async (req: Request, res: Response): Promise<void> => {
  const userId = getUserId(res)
  if (!userId) {
    res.status(401).json({ error: 'Authentication required.' })
    return
  }
  const id = getParamId(req)
  const existing = await findById<Record<string, unknown>>('widgets', id)
  if (!existing || existing.userId !== userId) {
    res.status(404).json({ error: 'Widget not found.' })
    return
  }
  await deleteMany('widgets', [{ field: 'id', operator: '=', value: id }])
  res.status(204).end()
})

export default router
```

## Rules

- Scope every read/write to `userId` (401 if missing, including `scope=mine`/`mine=1` list filters; 404 if missing or not owned; 400 on invalid input/query filters via Zod; 409 on state or uniqueness conflict). Validate `PATCH` routes with a `.partial()` Zod schema and update only provided fields (never overwrite omitted fields with blanks or defaults). Wire `rateLimitResourceRoute('resource:write', getUserId)` from `@molecule/api-resource` on domain write routes (`POST`/`PUT`/`PATCH`/`DELETE`), and never call `configure()`/`setProvider()` on `@molecule/api-rate-limit` inside handlers.
- Keep `handlers/` as thin HTTP adapters with separate files per resource (never collapse multiple resources into one file; share `requireUserId`/`fail` helpers instead of copy-pasting); move domain workflows into `api/src/services/` and SQL/search queries into `api/src/repositories/` (delete unused exports, avoid `!` non-null assertions), sharing DTOs via `api/src/types/contracts.ts` (re-exported by `app/src/types/api.d.ts`). Never import `express` in `services/` or `repositories/`. Batch all related user IDs into ONE `getPublicProfiles([...ids])` call per query.
- Wrap multi-table writes and ownership- or state-guarded updates/deletes inside `withTransaction(async () => ...)` from `@molecule/api-database` (which propagates the active transaction via `AsyncLocalStorage` to all DataStore helpers like `create`/`updateById`/`updateMany`/`deleteById` and `query()` calls inside the callback; `withTransaction` takes a zero-argument callback with no `tx` parameter) or atomic conditional SQL (`WHERE "id" = $1 AND "ownerId" = $2 AND "status" = $3`), and map unique-constraint errors (`'SQLITE_CONSTRAINT_UNIQUE'` / Postgres `'23505'`) specifically (never `startsWith('SQLITE_CONSTRAINT')`) to `409 Conflict` so concurrent writes never return `500`.
- Never query all columns of `"users"` (`findMany('users', ...)` / `SELECT * FROM "users"`) or expose `users.email` in domain routes: use `getPublicProfiles(ids)` from `@molecule/api-resource-user`.
- For stateful workflows and exclusive-ownership constraints, enforce invariants in the schema (foreign keys, `CHECK` constraints, partial unique indexes, and composite sort indexes `("createdAt" DESC, "id")`), include explicit release/completion transitions where applicable, guard every write/transition atomically in SQL with actor and expected status, paginate every list endpoint (including secondary lists) with SQL `LIMIT`/`OFFSET`, and bound every query parameter (`q.max(200)`, `limit <= 50`, `offset.min(0).max(10000)`).
- API tests must run standalone on a fresh clone with NO `.env` file: never call `process.loadEnvFile` or read `.env` in `api/src/__tests__/`. Start an ephemeral in-process server via `startTestApi()` (`../test-utils/testServer.js`) against a fresh temp SQLite DB per test (`beforeEach`/`afterEach`, never shared mutable `beforeAll` state), call `api.createClient()` for each distinct actor (anonymous, owner, other user) because signup/login mutates that client's cookie jar, import shared DTOs from `../types/contracts.js`, and test validation (`400`), auth and ownership boundaries (`401`/`403`/`404`), conflict and concurrent transition races (`409`), post-logout token revocation (`assertLogoutRevokes` -> `401`), and restart persistence (`api.restart()`).
- Check installed `@molecule/api-resource-*` package configuration options via `read_package_doc` instead of assuming defaults, derive volatile per-viewer or availability state directly from SQL rather than caching it in `@molecule/api-search`, and remove search index documents whenever records are deleted or cascaded on account deletion.
- Log before every 500 (`logger.error('handler.action', error)`) or forward to `next(error)`: never silently return 500 from handlers or `api/src/lib/` helpers.
- When wiring `@molecule/api-search`, never swallow `indexDocument` errors while treating an empty search result as authoritative, and never call `deleteIndex()` or rebuild the full table on cold start (SQLite FTS5 persists across restarts).
- DataStore call shapes: `findMany(table, { where, orderBy, limit, offset })` takes an options object; `count`, `findOne`, `updateMany`, `deleteMany` take a bare `where` array.
- Generate `id` via `crypto.randomUUID()` so inserts work identically on SQLite and PostgreSQL.
