/**
 * Paged activity feed for a virtualized list —
 * `GET /?offset=0&limit=200&before=<ISO>` returns
 * `{ rows, total, asOf }` for the signed-in user's events, newest first.
 *
 * - `limit` is capped at 200: the client asks for one page at a time as the
 *   user scrolls, never for all 10,000 rows at once.
 * - `before` pins a snapshot. The first request omits it and gets back
 *   `asOf` (now); the client sends that `asOf` on every later page, so events
 *   created mid-scroll neither shift the offsets (duplicated / skipped rows)
 *   nor change `total` under the scrollbar.
 * - The order is total (`created_at`, then `id`) — offset paging over a
 *   non-unique sort key returns overlapping pages.
 *
 * Mount it in `api/src/App/router.ts`: `router.use('/activity', activityHandler)`.
 * An index on `activity_events (user_id, created_at, id)` keeps deep pages fast.
 */
import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'

import { count, findMany, type WhereCondition } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'

const MAX_LIMIT = 200

const requireAuth = (_req: Request, res: Response, next: NextFunction): void => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  next()
}

/**
 * Reads a non-negative integer query value.
 *
 * @param value - The raw `req.query` value.
 * @param fallback - Used when the value is missing or not a whole number.
 * @returns The parsed integer.
 */
function intParam(value: unknown, fallback: number): number {
  const parsed = typeof value === 'string' ? Number(value) : Number.NaN
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback
}

const router = Router()

router.get('/', requireAuth, async (req, res) => {
  const limit = Math.min(Math.max(intParam(req.query.limit, MAX_LIMIT), 1), MAX_LIMIT)
  const offset = intParam(req.query.offset, 0)

  let asOf = new Date()
  if (req.query.before !== undefined) {
    const before = typeof req.query.before === 'string' ? new Date(req.query.before) : null
    if (!before || Number.isNaN(before.getTime())) {
      res.status(400).json({
        error: t('activity.beforeInvalid', undefined, {
          defaultValue: 'before must be an ISO 8601 date',
        }),
      })
      return
    }
    asOf = before
  }

  // Scope to the signed-in user's own events, and to the snapshot.
  const where: WhereCondition[] = [
    { field: 'user_id', operator: '=', value: res.locals.session.userId },
    { field: 'created_at', operator: '<=', value: asOf.toISOString() },
  ]

  const [rows, total] = await Promise.all([
    findMany('activity_events', {
      where,
      select: ['id', 'created_at', 'actor_name', 'summary'],
      orderBy: [
        { field: 'created_at', direction: 'desc' },
        { field: 'id', direction: 'desc' },
      ],
      limit,
      offset,
    }),
    count('activity_events', where),
  ])

  res.json({ rows, total, asOf: asOf.toISOString() })
})

export default router
