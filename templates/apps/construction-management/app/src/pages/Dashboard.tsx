import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SEVERITY_TONE, StatusBadge } from '../components/StatusBadge.js'
import { daysSince, formatDate, labelize } from '../lib/format.js'
import { unwrapList } from '../lib/unwrap.js'

interface Project {
  id: string
  code: string
  name: string
  phase: string
  budget_cents: number
  progress: number
}

interface Rfi {
  id: string
  project_id: string
  project: string
  number: number
  title: string
  status: string
  due_date: string | null
  created_at: string
}

interface PunchItem {
  id: string
  project_id: string
  project: string
  location: string
  severity: string
  description: string
  status: string
  created_at: string
}

interface DailyLog {
  id: string
  project_id: string
  project: string
  log_date: string
  weather: string
  crew_count: number
  hours: number
}

export function Dashboard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [projects, setProjects] = useState<Project[]>([])
  const [rfis, setRfis] = useState<Rfi[]>([])
  const [punch, setPunch] = useState<PunchItem[]>([])
  const [logs, setLogs] = useState<DailyLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load(): Promise<void> {
      try {
        const [p, r, pi, l] = await Promise.all([
          http.get('/api/projects'),
          http.get('/api/rfis'),
          http.get('/api/punch-items'),
          http.get('/api/daily-logs'),
        ])
        if (cancelled) return
        setProjects(unwrapList<Project>(p))
        setRfis(unwrapList<Rfi>(r))
        setPunch(unwrapList<PunchItem>(pi))
        setLogs(unwrapList<DailyLog>(l))
      } catch (_err) {
        if (!cancelled) {
          setError(t('dashboard.loadError', {}, { defaultValue: 'Failed to load the dashboard.' }))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http, t])

  const openRfis = useMemo(() => rfis.filter((r) => r.status === 'open'), [rfis])
  const agingRfis = useMemo(
    () =>
      openRfis
        .map((r) => ({ rfi: r, age: daysSince(r.created_at) ?? 0 }))
        .sort((a, b) => b.age - a.age)
        .slice(0, 5),
    [openRfis],
  )
  const punchBySeverity = useMemo(() => {
    const open = punch.filter((p) => p.status !== 'closed')
    const counts = { high: 0, medium: 0, low: 0 }
    for (const p of open) {
      if (p.severity in counts) counts[p.severity as keyof typeof counts] += 1
    }
    return counts
  }, [punch])
  // Upcoming inspections & pours — derived from live records: open
  // high-severity punch items are the holds waiting on an inspector's
  // sign-off, and active foundation/structure projects are where the
  // concrete is moving.
  const inspectionHolds = useMemo(
    () => punch.filter((p) => p.status !== 'closed' && p.severity === 'high').slice(0, 3),
    [punch],
  )
  const pourProjects = useMemo(
    () => projects.filter((p) => p.phase === 'foundations' || p.phase === 'structure').slice(0, 3),
    [projects],
  )
  const hasSchedule = inspectionHolds.length > 0 || pourProjects.length > 0

  if (error) {
    return <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
  }
  if (loading) {
    return (
      <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('common.loading', {}, { defaultValue: 'Loading…' })}
      </p>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <header className={cm.flex({ align: 'center', justify: 'between', gap: 'md', wrap: 'wrap' })}>
        <div>
          <h1
            className={cm.cn(
              cm.textSize('2xl'),
              cm.when({ from: 'md' }).textSize('3xl'),
              cm.fontWeight('bold'),
              cm.wordBreak('anywhere'),
            )}
          >
            {t('dashboard.heading', {}, { defaultValue: 'Dashboard' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'dashboard.subheading',
              { projects: projects.length },
              { defaultValue: '{{projects}} active jobsites at a glance' },
            )}
          </p>
        </div>
        <Link
          to="/projects"
          data-mol-id="dashboard-all-projects"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.cornerRadius('md'),
            'brand-gradient',
            cm.textColor('on-primary'),
          )}
        >
          {t('dashboard.newProject', {}, { defaultValue: 'Open projects' })}
        </Link>
      </header>

      {/* KPI row */}
      <div
        className={cm.cn(cm.grid({ cols: 1, gap: 'md' }), cm.when({ from: 'md' }).gridColumns(4))}
      >
        <StatCard
          label={t('dashboard.kpi.projects', {}, { defaultValue: 'Active projects' })}
          value={String(projects.filter((p) => p.phase !== 'closeout').length)}
          href="/projects"
        />
        <StatCard
          label={t('dashboard.kpi.openRfis', {}, { defaultValue: 'Open RFIs' })}
          value={String(openRfis.length)}
          tone="info"
        />
        <StatCard
          label={t('dashboard.kpi.highPunch', {}, { defaultValue: 'High-severity punch items' })}
          value={String(punchBySeverity.high)}
          tone="danger"
        />
        <StatCard
          label={t('dashboard.kpi.logsToday', {}, { defaultValue: 'Crew hours logged' })}
          value={logs.reduce((sum, l) => sum + l.hours, 0).toLocaleString()}
        />
      </div>

      <div
        className={cm.cn(cm.grid({ cols: 1, gap: 'lg' }), cm.when({ from: 'lg' }).gridColumns(2))}
      >
        {/* Open RFI aging */}
        <section className={cm.cn(cm.card(), cm.sp('p', 6))}>
          <h2 className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'))}>
            {t('dashboard.rfiAging', {}, { defaultValue: 'Open RFI aging' })}
          </h2>
          {agingRfis.length === 0 ? (
            <p
              className={cm.cn(
                cm.sp('mt', 4),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('dashboard.noOpenRfis', {}, { defaultValue: 'No open RFIs. Nice and quiet.' })}
            </p>
          ) : (
            <ul className={cm.cn(cm.sp('mt', 4), cm.spaceBetween(3, 'vertical'))}>
              {agingRfis.map(({ rfi, age }) => (
                <li
                  key={rfi.id}
                  className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}
                >
                  <Link
                    to={`/projects/${rfi.project_id}/rfis/${rfi.id}`}
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textTruncate,
                      cm.when({ on: 'hover' }).textDecoration('underline'),
                    )}
                  >
                    <span className={cm.textColor('on-surface-variant')}>#{rfi.number}</span>{' '}
                    {rfi.title}
                  </Link>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      age >= 5 ? cm.textColor('error') : cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('dashboard.rfiAge', { days: age }, { defaultValue: '{{days}}d open' })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Punch severity */}
        <section className={cm.cn(cm.card(), cm.sp('p', 6))}>
          <h2 className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'))}>
            {t('dashboard.punchSeverity', {}, { defaultValue: 'Open punch items by severity' })}
          </h2>
          <div className={cm.cn(cm.sp('mt', 4), cm.spaceBetween(3, 'vertical'))}>
            {(['high', 'medium', 'low'] as const).map((sev) => (
              <div key={sev} className={cm.flex({ align: 'center', justify: 'between' })}>
                <StatusBadge
                  value={sev}
                  tone={SEVERITY_TONE[sev] ?? 'neutral'}
                  translationKeyPrefix="punch.severity"
                />
                <div
                  className={cm.cn(
                    cm.flex1,
                    cm.sp('mx', 4),
                    cm.h(2),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-highest'),
                    cm.overflow('hidden'),
                  )}
                >
                  <div
                    className={
                      sev === 'high'
                        ? cm.cn(cm.h('full'), cm.bgColor('error'))
                        : sev === 'medium'
                          ? cm.cn(cm.h('full'), cm.bgColor('warning'))
                          : cm.cn(cm.h('full'), cm.bgColor('success'))
                    }
                    style={{ width: `${Math.min(100, punchBySeverity[sev] * 20)}%` }}
                  />
                </div>
                <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                  {punchBySeverity[sev]}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Upcoming inspections & pours */}
      <section
        data-mol-id="dashboard-inspections-pours"
        className={cm.cn(cm.card(), cm.sp('p', 6))}
      >
        <h2 className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'))}>
          {t('dashboard.inspectionsPours', {}, { defaultValue: 'Upcoming Inspections & Pours' })}
        </h2>
        {!hasSchedule ? (
          <p
            className={cm.cn(cm.sp('mt', 4), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t(
              'dashboard.noSchedule',
              {},
              {
                defaultValue:
                  'Nothing queued: no open high-severity punch holds and no projects in an active pour phase.',
              },
            )}
          </p>
        ) : (
          <div
            className={cm.cn(
              cm.sp('mt', 4),
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(2),
            )}
          >
            <div className={cm.spaceBetween(3, 'vertical')}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'dashboard.inspectionHolds',
                  { count: inspectionHolds.length },
                  { defaultValue: 'Inspection holds ({{count}})' },
                )}
              </p>
              {inspectionHolds.length === 0 ? (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'dashboard.noHolds',
                    {},
                    { defaultValue: 'No open high-severity punch items holding a sign-off.' },
                  )}
                </p>
              ) : (
                inspectionHolds.map((p) => (
                  <div
                    key={p.id}
                    className={cm.flex({
                      align: 'start',
                      justify: 'between',
                      gap: 'md',
                      wrap: 'wrap',
                    })}
                  >
                    <div className={cm.minW(0)}>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('medium'),
                          cm.textTruncate,
                        )}
                      >
                        {p.location} — {p.project}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.textTruncate,
                        )}
                      >
                        {p.description}
                      </p>
                    </div>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.textColor('error'),
                        cm.whiteSpace('nowrap'),
                      )}
                    >
                      {t(
                        'dashboard.holdForInspection',
                        {},
                        { defaultValue: 'Hold for inspection' },
                      )}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className={cm.spaceBetween(3, 'vertical')}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'dashboard.pourPhases',
                  { count: pourProjects.length },
                  { defaultValue: 'Active pour phases ({{count}})' },
                )}
              </p>
              {pourProjects.length === 0 ? (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'dashboard.noPours',
                    {},
                    { defaultValue: 'No projects currently in foundations or structure.' },
                  )}
                </p>
              ) : (
                pourProjects.map((p) => (
                  <div
                    key={p.id}
                    className={cm.flex({
                      align: 'center',
                      justify: 'between',
                      gap: 'md',
                      wrap: 'wrap',
                    })}
                  >
                    <Link
                      to="/projects"
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.textTruncate,
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                      )}
                    >
                      {p.name}
                    </Link>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.whiteSpace('nowrap'),
                      )}
                    >
                      {t(
                        'projects.phase.' + p.phase,
                        {},
                        { defaultValue: p.phase.replace(/_/g, ' ') },
                      )}{' '}
                      ·{' '}
                      {t(
                        'projects.progress',
                        { progress: p.progress },
                        { defaultValue: '{{progress}}% complete' },
                      )}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </section>

      {/* Recent daily logs */}
      <section className={cm.cn(cm.card(), cm.sp('p', 6))}>
        <h2 className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'))}>
          {t('dashboard.recentLogs', {}, { defaultValue: 'Recent daily logs' })}
        </h2>
        {logs.length === 0 ? (
          <p
            className={cm.cn(cm.sp('mt', 4), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t('dashboard.noLogs', {}, { defaultValue: 'No daily logs filed yet.' })}
          </p>
        ) : (
          <ul className={cm.cn(cm.sp('mt', 4), cm.spaceBetween(3, 'vertical'))}>
            {logs.map((l) => (
              <li
                key={l.id}
                className={cm.flex({
                  align: 'center',
                  justify: 'between',
                  gap: 'md',
                  wrap: 'wrap',
                })}
              >
                <div>
                  <Link
                    to={`/projects/${l.project_id}/logs`}
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.when({ on: 'hover' }).textDecoration('underline'),
                    )}
                  >
                    {l.project}
                  </Link>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {formatDate(l.log_date)} · {labelize(l.weather)} ·{' '}
                    {t(
                      'dashboard.crewCount',
                      { count: l.crew_count },
                      { defaultValue: '{{count}} on site' },
                    )}
                  </p>
                </div>
                <StatusBadge
                  value={l.weather}
                  tone="neutral"
                  translationKeyPrefix="dailyLogs.weather"
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function StatCard({
  label,
  value,
  href,
  tone,
}: {
  label: string
  value: string
  href?: string
  tone?: 'info' | 'danger'
}) {
  const cm = getClassMap()
  const body = (
    <>
      <p
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('bold'),
          tone === 'danger'
            ? cm.textColor('error')
            : tone === 'info'
              ? cm.textColor('secondary')
              : cm.textColor('on-surface'),
        )}
      >
        {value}
      </p>
      <p className={cm.cn(cm.sp('mt', 1), cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
        {label}
      </p>
    </>
  )
  return (
    <div className={cm.cn(cm.card(), cm.sp('p', 5))}>
      {href ? (
        <Link to={href} data-mol-id={`dashboard-kpi-${label}`} className={cm.display('block')}>
          {body}
        </Link>
      ) : (
        body
      )}
    </div>
  )
}

export default Dashboard
