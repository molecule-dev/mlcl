import { randomUUID } from 'node:crypto'

import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'
import { z } from 'zod'

import { create, findById } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'

import { type FeedItem, listFeedItems, publishFeedItem } from '../lib/feed.js'

const requireAuth = (_req: Request, res: Response, next: NextFunction): void => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  next()
}

const createSchema = z.object({
  body: z.string().trim().min(1).max(500),
})

/**
 * The live feed's HTTP half. Mount at `/api/feed`:
 *
 * - `GET  /api/feed`  → the newest items, newest first (the initial render and
 *   the refetch after a `feed:reset`).
 * - `POST /api/feed`  → store an item, then push it to every subscribed browser.
 *
 * The browser never posts INTO the SSE stream for this: SSE is server → client
 * only. Writes are ordinary authenticated HTTP requests, and the stream carries
 * the result to everyone (the poster included — the client dedupes by id).
 */
const router = Router()

router.get('/', requireAuth, async (req, res) => {
  res.json(await listFeedItems(Number(req.query.limit) || 50))
})

router.post('/', requireAuth, async (req, res) => {
  const parsed = createSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('validation.failed', undefined, { defaultValue: 'Validation failed' }),
      errors: parsed.error.issues,
    })
    return
  }
  const userId: string = res.locals.session.userId
  // The author's display name is read from the users table at write time, never
  // taken from the request body (a client could post as anyone).
  const author = await findById<{ name?: string | null; username?: string | null }>('users', userId)
  const row = {
    id: randomUUID(),
    author_id: userId,
    author_name: author?.name || author?.username || '',
    body: parsed.data.body,
    // ISO with milliseconds: the replay query orders and compares on it.
    created_at: new Date().toISOString(),
  }
  const result = await create<FeedItem>('feed_items', row)
  const item = result.data ?? row
  // publishFeedItem never throws: a failed push (nobody subscribed right now)
  // must not turn a stored item into a 500 the client would retry.
  await publishFeedItem(item)
  res.status(201).json(item)
})

export default router
