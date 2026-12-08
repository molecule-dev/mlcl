import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { DurationKpiCard } from '../components/DurationKpiCard.js'
import { type TimeEntry as RowEntry, TimeEntryRow } from '../components/TimeEntryRow.js'
import { formatCents, formatHms, formatHourMinute, formatTimeOfDay } from '../lib/format.js'
import { useTimer } from '../lib/TimerContext.js'
import type { ApiClient, ApiInvoice, ApiProject, ApiTimeEntry } from '../lib/types.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

export function ProjectDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { entriesVersion } = useTimer()

  const [project, setProject] = useState<ApiProject | null>(null)
  const [client, setClient] = useState<ApiClient | null>(null)
  const [entries, setEntries] = useState<ReadonlyArray<ApiTimeEntry>>([])
  const [invoices, setInvoices] = useState<ReadonlyArray<ApiInvoice>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get(`/api/projects/${id}`)
      .then(async (res) => {
        if (cancelled) return
        const proj = unwrapSingle<ApiProject>(res)
        if (!proj) {
          setProject(null)
          return
        }
        setProject(proj)
        const tasks: Array<Promise<void>> = []
        if (proj.client_id) {
          tasks.push(
            http
              .get(`/api/clients/${proj.client_id}`)
              .then((r) => {
                if (!cancelled) setClient(unwrapSingle<ApiClient>(r))
              })
              .catch(() => {
                if (!cancelled) setClient(null)
              }),
          )
        }
        tasks.push(
          http
            .get(`/api/entries?project_id=${encodeURIComponent(proj.id)}`)
            .then((r) => {
              if (!cancelled) setEntries(unwrapList<ApiTimeEntry>(r))
            })
            .catch(() => {
              if (!cancelled) setEntries([])
            }),
        )
        tasks.push(
          http
            .get('/api/invoices')
            .then((r) => {
              if (!cancelled) setInvoices(unwrapList<ApiInvoice>(r))
            })
            .catch(() => {
              if (!cancelled) setInvoices([])
            }),
        )
        await Promise.all(tasks)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, entriesVersion])

  const trackedSeconds = useMemo(
    () => entries.reduce((acc, e) => acc + (e.duration_seconds ?? 0), 0),
    [entries],
  )
  const billableSeconds = useMemo(
    () =>
      entries.filter((e) => e.is_billable).reduce((acc, e) => acc + (e.duration_seconds ?? 0), 0),
    [entries],
  )

  const weekStart = useMemo(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() - d.getDay())
    return d.getTime()
  }, [])

  const trackedThisWeek = useMemo(
    () =>
      entries
        .filter((e) => new Date(e.started_at).getTime() >= weekStart)
        .reduce((acc, e) => acc + (e.duration_seconds ?? 0), 0),
    [entries, weekStart],
  )

  const projectInvoices = useMemo(
    () => (project?.client_id ? invoices.filter((i) => i.client_id === project.client_id) : []),
    [invoices, project?.client_id],
  )
  const openInvoices = useMemo(
    () =>
      projectInvoices.filter(
        (i) => i.status !== 'paid' && i.status !== 'void' && i.status !== 'cancelled',
      ),
    [projectInvoices],
  )
  const openInvoiceTotal = openInvoices.reduce((acc, i) => acc + (i.total_cents ?? 0), 0)

  const recentRows: ReadonlyArray<RowEntry> = useMemo(
    () =>
      entries.slice(0, 8).map((e) => ({
        id: e.id,
        description: e.description,
        projectName: project?.name ?? null,
        projectColor: project?.color ?? null,
        startLabel: formatTimeOfDay(e.started_at),
        endLabel: e.ended_at
          ? formatTimeOfDay(e.ended_at)
          : t('projectDetail.now', {}, { defaultValue: 'now' }),
        durationLabel: formatHms(e.duration_seconds ?? 0),
        billable: e.is_billable,
      })),
    [entries, project, t],
  )

  const onArchive = async () => {
    if (!project) return
    try {
      await http.post(`/api/projects/${project.id}/archive`, {})
      void track({
        name: 'project.archived',
        properties: { project_id: project.id },
      })
      navigate('/projects')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to archive')
    }
  }

  if (loading) {
    return (
      <p
        className={cm.cn(
          cm.sp('p', 12),
          cm.textCenter,
          cm.textSize('sm'),
          cm.textColor('foreground-secondary'),
        )}
        data-test="project-loading"
      >
        {t('projectDetail.loading', {}, { defaultValue: 'Loading project…' })}
      </p>
    )
  }

  if (!project) {
    return (
      <div
        className={cm.cn(cm.sp('p', 12), cm.textCenter, cm.stack(4))}
        data-test="project-missing"
      >
        <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.textColor('foreground'))}>
          {t('projectDetail.notFound', {}, { defaultValue: 'Project not found.' })}
        </p>
        <Link
          to="/projects"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('blue-600'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('projectDetail.back', {}, { defaultValue: 'Back to projects' })}
        </Link>
      </div>
    )
  }

  const hourlyRate = (project.hourly_rate_cents ?? 0) / 100
  const trackedHours = trackedSeconds / 3600
  const revenueCents = Math.round((billableSeconds / 3600) * (project.hourly_rate_cents ?? 0))
  const budgetHours =
    project.budget_cents && project.hourly_rate_cents && project.hourly_rate_cents > 0
      ? project.budget_cents / project.hourly_rate_cents
      : null
  const burnPct =
    budgetHours && budgetHours > 0 ? Math.round((trackedHours / budgetHours) * 100) : 0
  const overBudget = burnPct > 100

  return (
    <div
      className={cm.cn(cm.sp('p', 8), cm.stack(6), cm.maxW({ px: 1400 }), cm.sp('mx', 'auto'))}
      data-test="project-detail"
    >
      <nav
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.textSize('xs'),
          cm.textColor('foreground-secondary'),
        )}
      >
        <Link
          to="/projects"
          className={cm.cn(
            cm.when({ on: 'hover' }).textColor('blue-600'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontWeight('bold'),
          )}
        >
          {t('nav.projects', {}, { defaultValue: 'Projects' })}
        </Link>
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>chevron_right</span>
        <span
          className={cm.cn(
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontWeight('bold'),
            cm.textColor('foreground'),
          )}
        >
          {project.name}
        </span>
      </nav>

      {error && (
        <p
          className={cm.cn(
            cm.sp('p', 3),
            cm.textSize('sm'),
            cm.textColor('error'),
            cm.bgColor('rose-50'),
            cm.borderWidth(),
            cm.borderColor('rose-200'),
            cm.cornerRadius('lg'),
          )}
        >
          {error}
        </p>
      )}

      <section
        className={cm.cn(
          cm.flex({ direction: 'col', justify: 'between' }),
          cm.sp('p', 10),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.minH({ px: 260 }),
        )}
        style={{ background: `linear-gradient(135deg, ${project.color}, #0f172a 80%)` }}
      >
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mb', 2),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 70),
            )}
          >
            {client?.name ?? t('projectDetail.internal', {}, { defaultValue: 'Internal project' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {project.name}
          </h1>
          <div
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }), cm.sp('mt', 4))}
          >
            {project.billable && project.hourly_rate_cents != null && (
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                )}
              >
                <span className={cm.cn(cm.textSize('xs'), 'material-symbols-outlined')}>
                  attach_money
                </span>
                {t(
                  'projectDetail.billable',
                  { rate: hourlyRate },
                  { defaultValue: 'Billable · ${{rate}}/hr' },
                )}
              </span>
            )}
            {budgetHours != null && (
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                )}
              >
                <span className={cm.cn(cm.textSize('xs'), 'material-symbols-outlined')}>
                  schedule
                </span>
                {t(
                  'projectDetail.budget',
                  { hours: budgetHours.toFixed(0) },
                  { defaultValue: '{{hours}}h budget' },
                )}
              </span>
            )}
          </div>
        </div>
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('grid'),
            cm.gridColumns(3),
            cm.gap(6),
          )}
        >
          <Stat
            label={t('projectDetail.tracked', {}, { defaultValue: 'Tracked' })}
            value={formatHourMinute(trackedSeconds)}
          />
          <Stat
            label={t('projectDetail.remaining', {}, { defaultValue: 'Remaining' })}
            value={
              budgetHours != null ? `${Math.max(budgetHours - trackedHours, 0).toFixed(1)}h` : '—'
            }
          />
          <Stat
            label={t('projectDetail.revenue', {}, { defaultValue: 'Revenue' })}
            value={formatCents(revenueCents)}
          />
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', 12),
            cm.offset('top', 12),
            cm.w(20),
            cm.h(20),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('xl'),
          )}
        />
      </section>

      <section className={cm.cn(cm.flex({ justify: 'end', gap: 'sm' }))}>
        <ConfirmButton
          label={t('projectDetail.archive', {}, { defaultValue: 'Archive project' })}
          confirmLabel={t(
            'projectDetail.archiveConfirm',
            {},
            { defaultValue: 'Archive this project? It will hide from listings.' },
          )}
          onConfirm={onArchive}
          disarmSeconds={6}
          variant="outline"
          color="secondary"
          size="sm"
          data-mol-id="project-archive"
          data-test="project-archive"
        />
      </section>

      {budgetHours != null && (
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.textColor('foreground'),
              )}
            >
              {t('projectDetail.budgetTitle', {}, { defaultValue: 'Budget burn-down' })}
            </h2>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                overBudget ? cm.textColor('error') : cm.textColor('foreground'),
              )}
            >
              {trackedHours.toFixed(1)}h / {budgetHours.toFixed(0)}h · {burnPct}%
            </span>
          </div>
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.h(3),
              cm.w('full'),
              cm.cornerRadius('full'),
              cm.bgColor('surface-secondary'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0, 'y'),
                cm.offset('left', 0),
                cm.cornerRadius('full'),
                cm.transition('all'),
                overBudget ? cm.bgColor('rose-500') : cm.bgColor('emerald-500'),
              )}
              style={{ width: `${Math.min(burnPct, 100)}%` }}
            />
          </div>
        </section>
      )}

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(4),
          cm.gap(4),
        )}
      >
        <DurationKpiCard
          label={t('status.thisWeek', {}, { defaultValue: 'This week' })}
          value={formatHourMinute(trackedThisWeek)}
          icon="schedule"
          accent="primary"
        />
        <DurationKpiCard
          label={t('projectDetail.kpi.openInvoices', {}, { defaultValue: 'Open invoices' })}
          value={String(openInvoices.length)}
          icon="receipt_long"
          accent="amber"
          mono={false}
          trend={openInvoiceTotal > 0 ? formatCents(openInvoiceTotal) : undefined}
        />
        <DurationKpiCard
          label={t('projectDetail.kpi.entries', {}, { defaultValue: 'Entries' })}
          value={String(entries.length)}
          icon="list"
          accent="emerald"
          mono={false}
        />
        <DurationKpiCard
          label={t('projectDetail.kpi.billable', {}, { defaultValue: 'Billable hours' })}
          value={formatHourMinute(billableSeconds)}
          icon="attach_money"
          accent="violet"
        />
      </section>

      <section
        className={cm.cn(
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('px', 6),
            cm.sp('py', 5),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('border'),
          )}
        >
          <h3
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.textColor('foreground'))}
          >
            {t('projectDetail.recentEntries', {}, { defaultValue: 'Recent entries' })}
          </h3>
          <Link
            to="/entries"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('blue-600'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('common.viewAll', {}, { defaultValue: 'View all' })}
          </Link>
        </div>
        {recentRows.length === 0 ? (
          <p
            className={cm.cn(
              cm.sp('p', 12),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('foreground-secondary'),
            )}
            data-test="project-entries-empty"
          >
            {t(
              'projectDetail.noEntries',
              {},
              { defaultValue: 'No entries logged on this project yet.' },
            )}
          </p>
        ) : (
          <div className={cm.cn(cm.divider('y'), cm.dividerColor('border'))}>
            {recentRows.map((e) => (
              <TimeEntryRow key={e.id} entry={e} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  const cm = getClassMap()
  return (
    <div className={cm.stack(1)}>
      <p
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.fontWeight('bold'),
          cm.textColor('white', 70),
        )}
      >
        {label}
      </p>
      <p
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
          cm.fontFamily('mono'),
        )}
      >
        {value}
      </p>
    </div>
  )
}

export default ProjectDetail
export { ProjectDetail as ProjectDetailPage }
