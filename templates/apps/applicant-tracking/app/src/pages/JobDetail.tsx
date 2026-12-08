import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { KpiTile } from '../components/KpiTile.js'
import { ScoreBadge } from '../components/ScoreBadge.js'
import type { Stage } from '../components/StagePill.js'
import { StagePill } from '../components/StagePill.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Job {
  id: string
  title: string
  department?: string | null
  location?: string | null
  status: 'open' | 'filled' | 'paused' | 'closed' | 'draft'
  description?: string | null
  requirements?: string | null
  type?: string | null
  salary_min?: number | null
  salary_max?: number | null
  applicants_count?: number
  days_open?: number
  by_stage?: Partial<Record<Exclude<Stage, 'rejected'>, number>>
}

interface Candidate {
  id: string
  name?: string
  first_name?: string | null
  last_name?: string | null
  role?: string
  job_id?: string
  job_title?: string
  email?: string
  stage?: Stage
  ai_score?: number
  source?: string
  days_in_stage?: number
  applied_at?: string
  avatar_initial?: string
  activity?: { id: string; occurred_at: string; actor: string; action: string }[]
}

function candidateName(c: Candidate): string {
  return c.name ?? (`${c.first_name ?? ''} ${c.last_name ?? ''}`.trim() || (c.email ?? ''))
}

function candidateInitial(c: Candidate): string {
  if (c.avatar_initial) return c.avatar_initial
  const name = candidateName(c)
  return (name.charAt(0) || '?').toUpperCase()
}

const STAGE_ORDER: Exclude<Stage, 'rejected'>[] = [
  'sourced',
  'screening',
  'interview',
  'offer',
  'hired',
]

const STATUS_TONE: Record<string, string> = {
  get open() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 15),
      getClassMap().textColor('success'),
    )
  },
  get filled() {
    return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
  },
  get paused() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 15),
      getClassMap().textColor('warning'),
    )
  },
  get closed() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get draft() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

type Translate = ReturnType<typeof useTranslation>['t']

function fmtRelative(iso: string, t: Translate): string {
  const date = new Date(iso)
  const now = new Date()
  const diffH = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60))
  if (diffH < 1) return t('time.justNow', {}, { defaultValue: 'just now' })
  if (diffH < 24) return t('time.hoursAgo', { hours: diffH }, { defaultValue: '{{hours}}h ago' })
  return t('time.daysAgo', { days: Math.floor(diffH / 24) }, { defaultValue: '{{days}}d ago' })
}

export function JobDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [job, setJob] = useState<Job | null>(null)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    Promise.all([http.get(`/api/jobs/${id}`), http.get('/api/candidates')])
      .then(([jobRes, candsRes]) => {
        if (cancelled) return
        const found = unwrapSingle<Job>(jobRes)
        setJob(found)
        const allCandidates = unwrapList<Candidate>(candsRes)
        setCandidates(allCandidates.filter((c) => c.job_id === id))
      })
      .catch((err) => {
        if (cancelled) return
        const message = err instanceof Error ? err.message : ''
        setError(message || t('jobDetail.loadError', {}, { defaultValue: 'Failed to load job.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  const topApplicants = useMemo(
    () => [...candidates].sort((a, b) => (b.ai_score ?? 0) - (a.ai_score ?? 0)).slice(0, 6),
    [candidates],
  )

  if (loading)
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  if (error || !job)
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.stack(4))}>
        <p className={cm.cn(cm.textColor('on-surface-variant'))}>
          {error ??
            t('jobDetail.unavailable', {}, { defaultValue: 'This job is no longer listed.' })}
        </p>
        <Link
          to="/jobs"
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textColor('primary-container'),
            cm.transition('colors'),
          )}
        >
          ← {t('jobDetail.back', {}, { defaultValue: 'All jobs' })}
        </Link>
      </div>
    )

  const totalApplicants = job.applicants_count ?? candidates.length
  const byStage = job.by_stage ?? {}
  const maxStageCount = Math.max(...STAGE_ORDER.map((s) => byStage[s] ?? 0), 1)

  return (
    <div
      data-mol-id="page-job-detail"
      className={cm.cn(
        cm.sp('py', 8),
        cm.stack(8),
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
      )}
    >
      <Link
        to="/jobs"
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.textColor('primary'),
          cm.when({ on: 'hover' }).textColor('primary-container'),
          cm.transition('colors'),
        )}
      >
        ← {t('jobDetail.back', {}, { defaultValue: 'All jobs' })}
      </Link>

      <header className={cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {job.department ?? '\u2014'}
          </p>
          <h1
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {job.title}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 2),
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.alignItems('center'),
              cm.gap(3),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span className={cm.cn(cm.display('inline-flex'), cm.alignItems('center'), cm.gap(1))}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
                place
              </span>
              {job.location ?? '\u2014'}
            </span>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                STATUS_TONE[job.status as Job['status']] ??
                  cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
              )}
            >
              {t(`jobDetail.status.${job.status}`, {}, { defaultValue: job.status })}
            </span>
          </p>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <Link
            to="/pipeline"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            {t('jobDetail.viewPipeline', {}, { defaultValue: 'Open pipeline →' })}
          </Link>
          <Link
            to={`/candidates?job=${job.id}`}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.cornerRadius('xl'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.shadow('md'),
              cm.shadowColor('primary', 20),
            )}
          >
            {t('jobDetail.viewCandidatesCta', {}, { defaultValue: 'View candidates' })}
          </Link>
        </div>
      </header>

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gap(4),
          cm.when({ from: 'sm' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(4),
        )}
      >
        <KpiTile
          icon="group"
          label={t('jobDetail.kpi.applicants', {}, { defaultValue: 'Applicants' })}
          value={totalApplicants}
        />
        <KpiTile
          icon="schedule"
          label={t('jobDetail.kpi.daysOpen', {}, { defaultValue: 'Days open' })}
          value={job.days_open ?? 0}
        />
        <KpiTile
          icon="trending_up"
          label={t('jobDetail.kpi.inInterview', {}, { defaultValue: 'In interview' })}
          value={byStage.interview ?? 0}
        />
        <KpiTile
          icon="celebration"
          label={t('jobDetail.kpi.hires', {}, { defaultValue: 'Hires' })}
          value={byStage.hired ?? 0}
        />
      </div>

      <div
        className={cm.cn(cm.display('grid'), cm.gap(6), cm.when({ from: 'lg' }).gridColumns(12))}
      >
        <section
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(7),
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('jobDetail.descriptionEyebrow', {}, { defaultValue: 'Role description' })}
          </p>
          <h2
            className={cm.cn(
              cm.sp('mt', 1),
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('jobDetail.aboutHeading', {}, { defaultValue: 'About this role' })}
          </h2>
          <div
            className={cm.cn(
              cm.sp('mt', 4),
              cm.stack(4),
              cm.textSize('sm'),
              cm.lineHeight('relaxed'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {job.description?.trim() ? (
              job.description.split(/\n{2,}/).map((para, idx) => (
                <p key={idx} className={cm.cn(cm.whiteSpace('pre-line'))}>
                  {para.trim()}
                </p>
              ))
            ) : (
              <p className={cm.cn(cm.italic)}>
                {t(
                  'jobDetail.descriptionMissing',
                  {},
                  { defaultValue: 'No description provided yet.' },
                )}
              </p>
            )}
            {job.salary_min || job.salary_max ? (
              <p data-mol-id="job-detail-salary">
                {t(
                  'jobDetail.salary',
                  {
                    min: job.salary_min ? `$${job.salary_min.toLocaleString()}` : '',
                    max: job.salary_max ? `$${job.salary_max.toLocaleString()}` : '',
                  },
                  { defaultValue: 'Salary: {{min}} – {{max}}' },
                )}
              </p>
            ) : null}
            {job.type ? (
              <p data-mol-id="job-detail-type">
                {t(
                  'jobDetail.employmentType',
                  { type: job.type },
                  { defaultValue: 'Employment type: {{type}}' },
                )}
              </p>
            ) : null}
            {job.requirements?.trim() ? (
              <>
                <h3
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('jobDetail.requirementsHeading', {}, { defaultValue: 'Requirements' })}
                </h3>
                <ul
                  data-mol-id="job-detail-requirements"
                  className={cm.cn(
                    cm.listStyle('disc'),
                    cm.sp('pl', 5),
                    cm.spaceBetween(1, 'vertical'),
                  )}
                >
                  {job.requirements
                    .split(/\n+/)
                    .map((line) => line.trim())
                    .filter(Boolean)
                    .map((line, idx) => (
                      <li key={idx}>{line}</li>
                    ))}
                </ul>
              </>
            ) : null}
          </div>
        </section>

        <aside
          className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5), cm.spaceBetween(6, 'vertical'))}
        >
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.shadow('sm'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('jobDetail.funnelEyebrow', {}, { defaultValue: 'Stage funnel' })}
            </p>
            <h2
              className={cm.cn(
                cm.sp('mt', 1),
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('jobDetail.funnelHeading', {}, { defaultValue: 'Where applicants stand' })}
            </h2>
            <ul className={cm.cn(cm.sp('mt', 4), cm.stack(3))}>
              {STAGE_ORDER.map((stage) => {
                const count = byStage[stage] ?? 0
                return (
                  <li key={stage}>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between' }),
                        cm.sp('mb', 1),
                      )}
                    >
                      <StagePill stage={stage} size="xs" />
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.tabularNumbers,
                          cm.textColor('on-surface'),
                        )}
                      >
                        {count}
                      </span>
                    </div>
                    <div
                      className={cm.cn(
                        cm.h(1.5),
                        cm.overflow('hidden'),
                        cm.cornerRadius('full'),
                        cm.bgColor('surface-container'),
                      )}
                    >
                      <div
                        className={cm.cn(cm.h('full'), cm.cornerRadius('full'))}
                        style={{
                          width: `${(count / maxStageCount) * 100}%`,
                          backgroundColor: `var(--color-stage-${stage})`,
                        }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.shadow('sm'),
            )}
          >
            <header
              className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}
            >
              <div>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('jobDetail.topEyebrow', {}, { defaultValue: 'Top applicants' })}
                </p>
                <h2
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('jobDetail.topHeading', {}, { defaultValue: 'AI-matched first' })}
                </h2>
              </div>
              <Link
                to="/candidates"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textColor('primary-container'),
                  cm.transition('colors'),
                )}
              >
                {t('jobDetail.viewAll', {}, { defaultValue: 'All →' })}
              </Link>
            </header>
            {topApplicants.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t('jobDetail.empty', {}, { defaultValue: 'No applicants yet.' })}
              </p>
            ) : (
              <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
                {topApplicants.map((c) => (
                  <li
                    key={c.id}
                    className={cm.cn(cm.sp('py', 3), cm.flex({ align: 'center', gap: 'sm' }))}
                  >
                    <span
                      className={cm.cn(
                        cm.h(9),
                        cm.w(9),
                        cm.display('grid'),
                        cm.placeItems('center'),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary', 10),
                        cm.textColor('primary'),
                        cm.fontWeight('bold'),
                        cm.flexShrink(0),
                      )}
                    >
                      {candidateInitial(c)}
                    </span>
                    <Link
                      to={`/candidates/${c.id}`}
                      className={cm.cn(
                        cm.minW(0),
                        cm.flexFactor(1),
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.textTruncate,
                      )}
                    >
                      {candidateName(c)}
                    </Link>
                    <ScoreBadge score={c.ai_score ?? 0} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('nav.recentActivity', {}, { defaultValue: 'Recent activity' })}
        </p>
        <h2
          className={cm.cn(
            cm.sp('mt', 1),
            cm.sp('mb', 4),
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('jobDetail.activityHeading', {}, { defaultValue: 'Pipeline events' })}
        </h2>
        {candidates.flatMap((c) =>
          (c.activity ?? []).map((ev) => ({ ...ev, candidate: candidateName(c) })),
        ).length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('jobDetail.activityEmpty', {}, { defaultValue: 'No activity yet.' })}
          </p>
        ) : (
          <ol className={cm.stack(3)}>
            {candidates
              .flatMap((c) =>
                (c.activity ?? []).map((ev) => ({ ...ev, candidate: candidateName(c) })),
              )
              .sort((a, b) => (a.occurred_at < b.occurred_at ? 1 : -1))
              .slice(0, 6)
              .map((ev) => (
                <li
                  key={`${ev.candidate}-${ev.id}`}
                  className={cm.cn(
                    cm.flex({ align: 'start', gap: 'sm' }),
                    cm.sp('p', 3),
                    cm.cornerRadius('xl'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.display('grid'),
                      cm.h(9),
                      cm.w(9),
                      cm.placeItems('center'),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary', 10),
                      cm.textColor('primary'),
                      cm.iconGlyphFont,
                      cm.textSize({ px: 18 }),
                      cm.flexShrink(0),
                    )}
                  >
                    history
                  </span>
                  <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
                      <span className={cm.cn(cm.fontWeight('semibold'))}>{ev.actor}</span>{' '}
                      {ev.action}
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {ev.candidate}
                    </p>
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {fmtRelative(ev.occurred_at, t)}
                  </p>
                </li>
              ))}
          </ol>
        )}
      </section>
    </div>
  )
}

export default JobDetail
