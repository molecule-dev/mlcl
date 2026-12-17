/**
 * Sales summary for a date range — `GET /summary?from=<ISO>&to=<ISO>` returns
 * `{ from, to, orderCount, revenue }` for the signed-in user's orders with
 * `from <= created_at < to`. Omit BOTH params for an all-time summary (what
 * the filter's Clear button asks for).
 *
 * The client sends INSTANTS (start of the first local day, start of the day
 * after the last local day), so this handler never guesses the user's time
 * zone. It still re-validates everything: client-side clamping (`minDate` /
 * `maxDate`) is UX, not a boundary — anyone can call this URL with any query.
 *
 * Mount it in `api/src/App/router.ts`: `router.use('/reports', reportsHandler)`.
 */
import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'

import { count, findMany, type WhereCondition } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'

const PAGE_SIZE = 1000

const requireAuth = (_req: Request, res: Response, next: NextFunction): void => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  next()
}

type ParsedRange = { from: Date; to: Date } | null | { error: string }

/**
 * Reads `?from=&to=`: both absent means all time; otherwise both must be
 * valid dates with `from < to`.
 *
 * @param query - `req.query`.
 * @returns The range, `null` for all time, or a translated error.
 */
function parseRange(query: Request['query']): ParsedRange {
  const { from, to } = query
  if (from === undefined && to === undefined) return null
  if (typeof from !== 'string' || typeof to !== 'string') {
    return {
      error: t('reports.rangeIncomplete', undefined, {
        defaultValue: 'Send both from and to, or neither',
      }),
    }
  }
  const start = new Date(from)
  const end = new Date(to)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return {
      error: t('reports.rangeInvalid', undefined, {
        defaultValue: 'from and to must be ISO 8601 dates',
      }),
    }
  }
  if (start.getTime() >= end.getTime()) {
    return {
      error: t('reports.rangeOrder', undefined, { defaultValue: 'from must be before to' }),
    }
  }
  return { from: start, to: end }
}

const router = Router()

router.get('/summary', requireAuth, async (req, res) => {
  const range = parseRange(req.query)
  if (range && 'error' in range) {
    res.status(400).json({ error: range.error })
    return
  }

  // Scope to the signed-in user's orders. For a merchant/admin report across
  // every customer, drop this condition and gate the route on an admin role.
  const where: WhereCondition[] = [
    { field: 'user_id', operator: '=', value: res.locals.session.userId },
  ]
  if (range) {
    where.push(
      { field: 'created_at', operator: '>=', value: range.from.toISOString() },
      // End-EXCLUSIVE: `to` is the start of the day after the last selected
      // day, so `<=` would also count orders placed exactly at midnight.
      { field: 'created_at', operator: '<', value: range.to.toISOString() },
    )
  }

  const orderCount = await count('orders', where)

  // DataStore has no SUM, so total in pages. A stable order (created_at, then
  // id) keeps offset paging from skipping or repeating rows that share a
  // timestamp. For very large tables, keep a daily-totals table instead.
  let revenue = 0
  for (let offset = 0; offset < orderCount; offset += PAGE_SIZE) {
    const batch = await findMany<{ total: unknown }>('orders', {
      where,
      select: ['total'],
      orderBy: [
        { field: 'created_at', direction: 'asc' },
        { field: 'id', direction: 'asc' },
      ],
      limit: PAGE_SIZE,
      offset,
    })
    // Postgres returns NUMERIC columns as strings — Number() handles both.
    for (const row of batch) revenue += Number(row.total) || 0
    if (batch.length < PAGE_SIZE) break
  }

  res.json({
    from: range ? range.from.toISOString() : null,
    to: range ? range.to.toISOString() : null,
    orderCount,
    revenue: Math.round(revenue * 100) / 100,
  })
})

export default router
