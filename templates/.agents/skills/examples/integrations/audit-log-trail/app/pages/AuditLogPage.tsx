import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'

import { HttpError } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

/** One row of `GET /api/audit-log`. */
export interface AuditLogEntry {
  id: string
  actor: string
  action: string
  resource: string
  resourceId?: string
  details?: Record<string, unknown>
  ip?: string
  userAgent?: string
  timestamp: string
}

interface AuditLogResult {
  entries: AuditLogEntry[]
  total: number
  page: number
  perPage: number
  totalPages: number
}

interface Filters {
  actor: string
  action: string
  resource: string
  resourceId: string
  /** `YYYY-MM-DD` from the date input, in the viewer's time zone. */
  from: string
  to: string
}

type TextFilter = 'actor' | 'action' | 'resource' | 'resourceId'

const EMPTY_FILTERS: Filters = {
  actor: '',
  action: '',
  resource: '',
  resourceId: '',
  from: '',
  to: '',
}
const TEXT_FILTERS: TextFilter[] = ['actor', 'action', 'resource', 'resourceId']
const PER_PAGE = 25

const isEntry = (value: unknown): value is AuditLogEntry =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as AuditLogEntry).id === 'string' &&
  typeof (value as AuditLogEntry).actor === 'string' &&
  typeof (value as AuditLogEntry).action === 'string' &&
  typeof (value as AuditLogEntry).timestamp === 'string'

/**
 * A date input holds a calendar day; the API filters by instant. Convert the
 * day's start (`from`) or end (`to`) in the viewer's own time zone to ISO, so
 * "Dec 3 to Dec 3" means all of Dec 3 where the admin is.
 */
function dayToInstant(day: string, edge: 'start' | 'end'): string | undefined {
  if (!day) return undefined
  const local = new Date(`${day}T${edge === 'start' ? '00:00:00.000' : '23:59:59.999'}`)
  return Number.isNaN(local.getTime()) ? undefined : local.toISOString()
}

function toParams(filters: Filters): Record<string, string | undefined> {
  const params: Record<string, string | undefined> = {
    from: dayToInstant(filters.from, 'start'),
    to: dayToInstant(filters.to, 'end'),
  }
  for (const key of TEXT_FILTERS) params[key] = filters[key].trim() || undefined
  return params
}

/** The API's `{ error }` message — also when the body came back as a Blob (exports). */
async function serverError(error: unknown): Promise<string | null> {
  if (!(error instanceof HttpError)) return null
  let data: unknown = error.response?.data
  if (data instanceof Blob) {
    try {
      data = JSON.parse(await data.text())
    } catch (_parseError) {
      return null
    }
  }
  if (
    typeof data === 'object' &&
    data !== null &&
    typeof (data as { error?: unknown }).error === 'string'
  ) {
    return (data as { error: string }).error
  }
  return null
}

const timeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' })

/**
 * The audit trail, for admins: who did what to which record, and when.
 * Filter by actor, action, resource or date range, page through the history
 * newest first, and export the filtered window as CSV or JSON.
 *
 * Read-only by design — there is no edit or delete anywhere in this page or
 * its API. Non-admins get a clear "admins only" message (the API returns 403).
 */
export function AuditLogPage() {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS)
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<AuditLogResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [forbidden, setForbidden] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [exporting, setExporting] = useState<'csv' | 'json' | null>(null)
  // Only the newest request may write state (quick filter/page changes overlap).
  const loadSeq = useRef(0)

  const load = useCallback(async () => {
    const ticket = ++loadSeq.current
    setLoading(true)
    try {
      const res = await http.get<Partial<AuditLogResult>>('/api/audit-log', {
        params: { ...toParams(applied), page, perPage: PER_PAGE },
      })
      if (ticket !== loadSeq.current) return
      setResult({
        entries: Array.isArray(res.data.entries) ? res.data.entries.filter(isEntry) : [],
        total: res.data.total ?? 0,
        page: res.data.page ?? page,
        perPage: res.data.perPage ?? PER_PAGE,
        totalPages: res.data.totalPages ?? 0,
      })
      setForbidden(false)
      setError(null)
    } catch (err) {
      if (ticket !== loadSeq.current) return
      if (err instanceof HttpError && err.status === 403) {
        setForbidden(true)
        return
      }
      setError(
        (await serverError(err)) ??
          t('audit.list.loadFailed', undefined, { defaultValue: 'Could not load the audit log.' }),
      )
    } finally {
      if (ticket === loadSeq.current) setLoading(false)
    }
  }, [http, applied, page, t])

  useEffect(() => {
    void load()
    return () => {
      loadSeq.current++
    }
  }, [load])

  function applyFilters(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    setApplied(draft)
    setPage(1)
  }

  function clearFilters(): void {
    setDraft(EMPTY_FILTERS)
    setApplied(EMPTY_FILTERS)
    setPage(1)
  }

  async function exportLog(format: 'csv' | 'json'): Promise<void> {
    if (exporting) return
    setExporting(format)
    setError(null)
    try {
      // Through the authenticated client (not a bare link): works with
      // header-based auth as well as cookie sessions.
      const res = await http.get('/api/audit-log/export', {
        params: { ...toParams(applied), format },
        responseType: 'blob',
      })
      const url = URL.createObjectURL(res.data)
      const link = document.createElement('a')
      link.href = url
      link.download = `audit-log-${new Date().toISOString().slice(0, 10)}.${format}`
      link.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(
        (await serverError(err)) ??
          t('audit.export.failed', undefined, { defaultValue: 'The export failed. Try again.' }),
      )
    } finally {
      setExporting(null)
    }
  }

  const filterLabel = (key: TextFilter): string =>
    ({
      actor: t('audit.filters.actor', undefined, { defaultValue: 'Actor' }),
      action: t('audit.filters.action', undefined, { defaultValue: 'Action' }),
      resource: t('audit.filters.resource', undefined, { defaultValue: 'Resource type' }),
      resourceId: t('audit.filters.resourceId', undefined, { defaultValue: 'Resource ID' }),
    })[key]

  const filterHint = (key: TextFilter): string =>
    ({
      actor: t('audit.filters.actorHint', undefined, { defaultValue: 'user:123' }),
      action: t('audit.filters.actionHint', undefined, { defaultValue: 'project.delete' }),
      resource: t('audit.filters.resourceHint', undefined, { defaultValue: 'project' }),
      resourceId: t('audit.filters.resourceIdHint', undefined, { defaultValue: 'Exact ID' }),
    })[key]

  if (forbidden) {
    return (
      <div className={cm.cn(cm.page, cm.maxW('3xl'), cm.mxAuto, cm.sp('p', 6))}>
        <div className={cm.alert({ variant: 'warning' })} role="alert">
          {t('audit.page.forbidden', undefined, {
            defaultValue: 'Only admins can view the audit log.',
          })}
        </div>
      </div>
    )
  }

  const totalPages = result?.totalPages ?? 0

  return (
    <div className={cm.cn(cm.page, cm.maxW('6xl'), cm.mxAuto, cm.sp('p', 6), cm.stack(6))}>
      <header className={cm.pageHeader}>
        <h1 className={cm.pageHeaderTitle}>
          {t('audit.page.title', undefined, { defaultValue: 'Audit log' })}
        </h1>
        <p className={cm.pageHeaderDescription}>
          {t('audit.page.description', undefined, {
            defaultValue:
              'Who did what, to which record, and when. Entries cannot be edited or deleted.',
          })}
        </p>
      </header>

      <form className={cm.cn(cm.card(), cm.sp('p', 6), cm.stack(4))} onSubmit={applyFilters}>
        <h2 className={cm.cardTitle}>
          {t('audit.filters.heading', undefined, { defaultValue: 'Filter' })}
        </h2>
        <div className={cm.grid({ cols: 3, gap: 'md', responsive: true })}>
          {TEXT_FILTERS.map((key) => (
            <div key={key} className={cm.formField}>
              <label className={cm.label()} htmlFor={`audit-filter-${key}`}>
                {filterLabel(key)}
              </label>
              <input
                id={`audit-filter-${key}`}
                className={cm.input()}
                value={draft[key]}
                maxLength={200}
                placeholder={filterHint(key)}
                onChange={(e) => setDraft((current) => ({ ...current, [key]: e.target.value }))}
              />
            </div>
          ))}
          <div className={cm.formField}>
            <label className={cm.label()} htmlFor="audit-filter-from">
              {t('audit.filters.from', undefined, { defaultValue: 'From' })}
            </label>
            <input
              id="audit-filter-from"
              type="date"
              className={cm.input()}
              value={draft.from}
              max={draft.to || undefined}
              onChange={(e) => setDraft((current) => ({ ...current, from: e.target.value }))}
            />
          </div>
          <div className={cm.formField}>
            <label className={cm.label()} htmlFor="audit-filter-to">
              {t('audit.filters.to', undefined, { defaultValue: 'To' })}
            </label>
            <input
              id="audit-filter-to"
              type="date"
              className={cm.input()}
              value={draft.to}
              min={draft.from || undefined}
              onChange={(e) => setDraft((current) => ({ ...current, to: e.target.value }))}
            />
          </div>
        </div>
        <div className={cm.flex({ gap: 'sm', wrap: 'wrap' })}>
          <button type="submit" className={cm.button()}>
            {t('audit.filters.apply', undefined, { defaultValue: 'Apply filters' })}
          </button>
          <button
            type="button"
            className={cm.button({ variant: 'outline' })}
            onClick={clearFilters}
          >
            {t('audit.filters.clear', undefined, { defaultValue: 'Clear' })}
          </button>
        </div>
      </form>

      <div className={cm.flex({ justify: 'between', align: 'center', gap: 'sm', wrap: 'wrap' })}>
        <p className={cm.textMuted} aria-live="polite">
          {loading
            ? t('audit.list.loading', undefined, { defaultValue: 'Loading…' })
            : t(
                'audit.list.total',
                { count: result?.total ?? 0 },
                { defaultValue: 'Matching entries: {{count}}' },
              )}
        </p>
        <div className={cm.flex({ gap: 'sm' })}>
          <button
            type="button"
            className={cm.button({ variant: 'outline', size: 'sm' })}
            disabled={exporting !== null}
            onClick={() => void exportLog('csv')}
          >
            {exporting === 'csv'
              ? t('audit.export.working', undefined, { defaultValue: 'Exporting…' })
              : t('audit.export.csv', undefined, { defaultValue: 'Export CSV' })}
          </button>
          <button
            type="button"
            className={cm.button({ variant: 'outline', size: 'sm' })}
            disabled={exporting !== null}
            onClick={() => void exportLog('json')}
          >
            {exporting === 'json'
              ? t('audit.export.working', undefined, { defaultValue: 'Exporting…' })
              : t('audit.export.json', undefined, { defaultValue: 'Export JSON' })}
          </button>
        </div>
      </div>
      <p className={cm.textMuted}>
        {t('audit.export.window', undefined, {
          defaultValue:
            'Exports use the filters above. Without dates they cover the last 30 days; at most one year.',
        })}
      </p>

      {error ? (
        <div className={cm.alert({ variant: 'error' })} role="alert">
          {error}
        </div>
      ) : null}

      {result && result.entries.length === 0 && !loading ? (
        <div className={cm.emptyState}>
          <p className={cm.emptyStateTitle}>
            {t('audit.list.empty', undefined, { defaultValue: 'No entries match these filters.' })}
          </p>
        </div>
      ) : null}

      {result && result.entries.length > 0 ? (
        <div className={cm.tableWrapper}>
          <table className={cm.table}>
            <thead className={cm.tableHeader}>
              <tr className={cm.tableRow}>
                <th className={cm.tableHead}>
                  {t('audit.list.when', undefined, { defaultValue: 'When' })}
                </th>
                <th className={cm.tableHead}>
                  {t('audit.list.actor', undefined, { defaultValue: 'Actor' })}
                </th>
                <th className={cm.tableHead}>
                  {t('audit.list.action', undefined, { defaultValue: 'Action' })}
                </th>
                <th className={cm.tableHead}>
                  {t('audit.list.resource', undefined, { defaultValue: 'Resource' })}
                </th>
                <th className={cm.tableHead}>
                  {t('audit.list.details', undefined, { defaultValue: 'Details' })}
                </th>
              </tr>
            </thead>
            <tbody className={cm.tableBody}>
              {result.entries.map((entry) => (
                <tr key={entry.id} className={cm.tableRow}>
                  <td className={cm.cn(cm.tableCell, cm.whiteSpace('nowrap'))}>
                    <time dateTime={entry.timestamp}>
                      {timeFormat.format(new Date(entry.timestamp))}
                    </time>
                  </td>
                  <td className={cm.cn(cm.tableCell, cm.fontFamily('mono'))}>{entry.actor}</td>
                  <td className={cm.cn(cm.tableCell, cm.fontFamily('mono'))}>{entry.action}</td>
                  <td className={cm.cn(cm.tableCell, cm.fontFamily('mono'), cm.wordBreak('all'))}>
                    {entry.resourceId ? `${entry.resource} ${entry.resourceId}` : entry.resource}
                  </td>
                  <td
                    className={cm.cn(
                      cm.tableCell,
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      cm.wordBreak('all'),
                    )}
                  >
                    {entry.details ? JSON.stringify(entry.details) : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {totalPages > 1 ? (
        <nav
          className={cm.flex({ justify: 'between', align: 'center', gap: 'sm' })}
          aria-label={t('audit.pagination.label', undefined, { defaultValue: 'Audit log pages' })}
        >
          <button
            type="button"
            className={cm.button({ variant: 'outline', size: 'sm' })}
            disabled={page <= 1 || loading}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            {t('audit.pagination.previous', undefined, { defaultValue: 'Newer' })}
          </button>
          <span className={cm.textMuted}>
            {t(
              'audit.pagination.pageOf',
              { page, totalPages },
              { defaultValue: 'Page {{page}} of {{totalPages}}' },
            )}
          </span>
          <button
            type="button"
            className={cm.button({ variant: 'outline', size: 'sm' })}
            disabled={page >= totalPages || loading}
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
          >
            {t('audit.pagination.next', undefined, { defaultValue: 'Older' })}
          </button>
        </nav>
      ) : null}
    </div>
  )
}
