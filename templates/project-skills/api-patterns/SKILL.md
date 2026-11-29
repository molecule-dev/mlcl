---
name: api-patterns
description: Backend architecture patterns. Creating resources, route registration, handlers, error handling, schema validation, environment variables.
---

# API Patterns

## Layout

- `api/src/handlers/<name>.ts` — Express `Router` for `/api/<name>` (register in `api/src/handlers/index.ts` via `router.use('/<name>', <name>)`).
- `api/src/App/router.ts` — mounts `handlers/index.ts` and built-in auth/user middleware (`verifyMiddleware` already populates `res.locals.session`). Never add domain features under `api/src/App/Resource/`.
- `api/src/bonds/` — provider wiring only. Handlers import from core packages (`@molecule/api-database`, `@molecule/api-resource`, `@molecule/api-logger`).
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

- Scope every read/write to `userId` (401 if missing, 404 if missing or not owned, 400 on bad input, 409 on state/uniqueness conflict).
- Log before every 500 (`logger.error('handler.action', error)`) and return a specific error message, never generic `"Internal server error"`.
- DataStore call shapes: `findMany(table, { where, orderBy, limit, offset })` takes an options object; `count`, `findOne`, `updateMany`, `deleteMany` take a bare `where` array.
- Give `id` columns a DB default so `create()` omits `id` (or use `crypto.randomUUID()`).
