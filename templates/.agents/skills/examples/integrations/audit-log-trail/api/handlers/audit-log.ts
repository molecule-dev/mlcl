/**
 * The audit trail, for admins: filterable history + export.
 *
 * Mount at `/api/audit-log`:
 *
 *   GET /          ?actor&action&resource&resourceId&from&to&page&perPage
 *                  → { entries, total, page, perPage, totalPages } newest first
 *   GET /export    same filters + format=csv|json → file download
 *
 * Both routes are ADMIN-ONLY: the trail shows everyone's activity. There is
 * deliberately no create/update/delete route — entries are written only by the
 * handlers that perform actions (`lib/audit-trail.ts`), and history is never
 * edited. Every export is itself recorded (`audit.export`) before the file is
 * produced.
 */
import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'
import { z } from 'zod'

import { type AuditQuery, auditExport, query } from '@molecule/api-audit'
import { getLogger } from '@molecule/api-bond'
import { t } from '@molecule/api-i18n'

import { auditRecordsToCsv, parseExportedRecords } from '../lib/audit-csv.js'
import { recordAudit } from '../lib/audit-trail.js'

const logger = getLogger()

const requireAdmin = (_req: Request, res: Response, next: NextFunction): void => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  if (res.locals.session.role !== 'admin') {
    res.status(403).json({ error: t('auth.forbidden', undefined, { defaultValue: 'Forbidden' }) })
    return
  }
  next()
}

const DAY_MS = 24 * 60 * 60 * 1000
/** An export reads every matching row at once — keep its window bounded. */
const MAX_EXPORT_WINDOW_MS = 366 * DAY_MS
const DEFAULT_EXPORT_WINDOW_MS = 30 * DAY_MS

const text = z.string().trim().min(1).max(200).optional()

const filterSchema = z
  .object({
    actor: text,
    action: text,
    resource: text,
    resourceId: text,
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
  })
  .refine((f) => !f.from || !f.to || Date.parse(f.from) <= Date.parse(f.to), { path: ['to'] })

const listSchema = filterSchema.and(
  z.object({
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    perPage: z.coerce.number().int().min(1).max(100).default(25),
  }),
)

const exportSchema = filterSchema.and(z.object({ format: z.enum(['csv', 'json']).default('csv') }))

function toQuery(filters: z.infer<typeof filterSchema>): AuditQuery {
  return {
    actor: filters.actor,
    action: filters.action,
    resource: filters.resource,
    resourceId: filters.resourceId,
    startDate: filters.from ? new Date(filters.from) : undefined,
    endDate: filters.to ? new Date(filters.to) : undefined,
  }
}

const invalidFilters = (res: Response): void => {
  res.status(400).json({
    error: t('audit.invalidFilters', undefined, {
      defaultValue: 'Check the filters: dates must be valid and "from" must be before "to".',
    }),
  })
}

const router = Router()
router.use(requireAdmin)

router.get('/', async (req, res) => {
  const parsed = listSchema.safeParse(req.query)
  if (!parsed.success) return invalidFilters(res)
  const { page, perPage } = parsed.data
  const result = await query({ ...toQuery(parsed.data), page, perPage })
  res.json({
    entries: result.data.map((record) => ({
      ...record,
      timestamp: record.timestamp.toISOString(),
    })),
    total: result.total,
    page: result.page,
    perPage: result.perPage,
    totalPages: result.totalPages,
  })
})

router.get('/export', async (req, res) => {
  const parsed = exportSchema.safeParse(req.query)
  if (!parsed.success) return invalidFilters(res)
  const { format } = parsed.data

  const filters = toQuery(parsed.data)
  filters.endDate ??= new Date()
  filters.startDate ??= new Date(filters.endDate.getTime() - DEFAULT_EXPORT_WINDOW_MS)
  if (filters.endDate.getTime() - filters.startDate.getTime() > MAX_EXPORT_WINDOW_MS) {
    res.status(400).json({
      error: t('audit.exportWindow', undefined, {
        defaultValue: 'Export at most one year at a time.',
      }),
    })
    return
  }

  // Record the export FIRST: an export that cannot be audited does not happen.
  await recordAudit(req, res, {
    action: 'audit.export',
    resource: 'audit_log',
    details: {
      format,
      actor: filters.actor,
      action: filters.action,
      resource: filters.resource,
      resourceId: filters.resourceId,
      from: filters.startDate.toISOString(),
      to: filters.endDate.toISOString(),
    },
  })

  let json: string
  try {
    // Always JSON from the provider: the CSV is built formula-safe in lib/audit-csv.ts.
    json = (await auditExport(filters, 'json')).toString('utf-8')
  } catch (error) {
    logger.error('audit: export failed', error)
    res.status(500).json({
      error: t('audit.exportFailed', undefined, { defaultValue: 'The export failed. Try again.' }),
    })
    return
  }

  const stamp = new Date().toISOString().slice(0, 10)
  res.setHeader('Cache-Control', 'private, no-store')
  if (format === 'json') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="audit-log-${stamp}.json"`)
    res.send(json)
    return
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="audit-log-${stamp}.csv"`)
  res.send(auditRecordsToCsv(parseExportedRecords(json)))
})

export default router
