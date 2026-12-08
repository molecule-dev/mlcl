import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { ScoreCard } from '../components/ScoreCard.js'
import { SeverityBadgeRow } from '../components/SeverityBadgeRow.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

const RANGES = [7, 30, 90] as const
type Range = (typeof RANGES)[number]

// Scheduled report definitions surfaced in the Scheduled Reports section.
const SCHEDULED_REPORTS = [
  {
    key: 'weeklyExec',
    title: 'Weekly Executive Summary',
    body: 'One-screen digest of scores, merged PRs, and the week’s regression list.',
    cadence: 'Mondays · 09:00',
    recipients: 'Engineering leads',
    icon: 'summarize',
  },
  {
    key: 'securityAudit',
    title: 'Security Audit Log',
    body: 'Every critical and high-severity finding, exported for the audit trail.',
    cadence: 'Daily · 06:00',
    recipients: 'Security on-call',
    icon: 'security',
  },
  {
    key: 'teamVelocity',
    title: 'Team Velocity Metrics',
    body: 'Reviews completed, median time-to-review, and throughput per repository.',
    cadence: 'Fridays · 17:00',
    recipients: 'All workspace members',
    icon: 'speed',
  },
] as const

interface SummaryRow {
  openPrs: number
  mergedPrs: number
  criticalReviews: number
  totalReviews: number
  totalRepos: number
  avgScore: number
}

interface TopRepoRow {
  repository_id: string
  full_name: string
  prs: number
}

interface LeaderboardRow {
  author_login: string
  reviews: number
}

interface TrendRow {
  series: number[]
  days: number
}

function trendPath(
  values: ReadonlyArray<number>,
  w: number,
  h: number,
): { line: string; area: string } {
  if (values.length === 0) return { line: '', area: '' }
  const min = 0
  const max = 10
  const stepX = w / Math.max(1, values.length - 1)
  const points = values.map((v, i) => {
    const x = i * stepX
    const norm = (v - min) / (max - min)
    const y = h - norm * h
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  const line = `M ${points.join(' L ')}`
  const area = `${line} L ${w.toFixed(1)},${h.toFixed(1)} L 0,${h.toFixed(1)} Z`
  return { line, area }
}

export function Reports() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [range, setRange] = useState<Range>(30)
  const [summary, setSummary] = useState<SummaryRow | null>(null)
  const [topRepos, setTopRepos] = useState<TopRepoRow[]>([])
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([])
  const [trend, setTrend] = useState<TrendRow>({ series: [], days: 0 })
  const [sevCounts, setSevCounts] = useState<{
    critical: number
    changes_requested: number
    suggestion: number
    approved: number
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get(`/api/reports/summary?days=${range}`).catch(() => null),
      http.get('/api/reports/top-repos').catch(() => null),
      http.get('/api/reports/leaderboard').catch(() => null),
      http.get(`/api/reports/trend?days=${range}`).catch(() => null),
      http.get('/api/reports/severity-counts').catch(() => null),
    ])
      .then(([sumRes, repoRes, leaderRes, trendRes, sevRes]) => {
        if (cancelled) return
        setSummary(unwrapSingle<SummaryRow>(sumRes))
        setTopRepos(unwrapList<TopRepoRow>(repoRes))
        setLeaderboard(unwrapList<LeaderboardRow>(leaderRes))
        const trendData = unwrapSingle<TrendRow>(trendRes)
        setTrend(trendData ?? { series: [], days: 0 })
        setSevCounts(
          unwrapSingle<{
            critical: number
            changes_requested: number
            suggestion: number
            approved: number
          }>(sevRes),
        )
      })
      .catch(() => {
        if (!cancelled)
          setError(t('nav.failedToLoadReports', {}, { defaultValue: 'Failed to load reports.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, range, t])

  const trendPaths = useMemo(() => trendPath(trend.series, 600, 120), [trend])

  const severityCounts = useMemo(() => {
    return [
      {
        severity: 'critical' as const,
        count: sevCounts?.critical ?? summary?.criticalReviews ?? 0,
      },
      { severity: 'changes_requested' as const, count: sevCounts?.changes_requested ?? 0 },
      { severity: 'suggestion' as const, count: sevCounts?.suggestion ?? 0 },
      { severity: 'approved' as const, count: sevCounts?.approved ?? summary?.mergedPrs ?? 0 },
    ]
  }, [sevCounts, summary])

  const avgScoreVal = summary?.avgScore ?? 0

  return (
    <div className={cm.cn(cm.flex1, cm.sp('px', 8), cm.sp('py', 8), cm.stack(8))}>
      <header
        className={cm.flex({ align: 'baseline', justify: 'between', wrap: 'wrap', gap: 'md' })}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
              cm.fontFamily('mono'),
            )}
          >
            {t(
              'reports.eyebrow',
              { appName: APP_NAME },
              { defaultValue: '{{appName}} · analytics' },
            )}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.sp('mt', 1),
              cm.letterSpacing('tight'),
            )}
          >
            {t('nav.reports', {}, { defaultValue: 'Reports' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'reports.subheading',
              {},
              {
                defaultValue:
                  'Quality trends, hotspots, and reviewer leaderboard — exported weekly.',
              },
            )}
          </p>
        </div>
        <div
          className={cm.cn(cm.flex({ gap: 'sm' }))}
          role="group"
          aria-label={t('reports.rangeLabel', {}, { defaultValue: 'Time range' })}
        >
          {RANGES.map((r) => {
            const active = r === range
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                aria-pressed={active}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontFamily('mono'),
                  cm.transition('colors'),
                  active
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('white'))
                    : cm.cn(
                        cm.bgColor('surface-container-low'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      ),
                )}
              >
                {t(`reports.range.${r}d`, {}, { defaultValue: `${r}d` })}
              </button>
            )
          })}
        </div>
      </header>

      {error ? (
        <p className={cm.cn(cm.sp('py', 6), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : null}

      <SeverityBadgeRow counts={severityCounts} />

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.gap(6),
        )}
      >
        <article
          className={cm.cn(
            cm.sp('p', 5),
            cm.stack(4),
            cm.when({ from: 'lg' }).columnSpan(2),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
          )}
        >
          <header className={cm.flex({ align: 'baseline', justify: 'between' })}>
            <h2
              className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
            >
              {t('reports.trendHeading', { days: range }, { defaultValue: 'Code quality trend' })}
            </h2>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontFamily('mono'),
                cm.tabularNumbers,
                cm.textColor('on-surface-variant'),
              )}
            >
              {avgScoreVal > 0 ? avgScoreVal.toFixed(1) : '—'}
            </span>
          </header>
          {loading ? (
            <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textMuted)}>
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </p>
          ) : trend.series.every((v) => v === 0) ? (
            <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textMuted)}>
              {t(
                'reports.trendEmpty',
                {},
                { defaultValue: 'No completed reviews in this range yet.' },
              )}
            </p>
          ) : (
            <svg
              viewBox="0 0 600 120"
              className={cm.cn(cm.w('full'), cm.h(32))}
              aria-label={t('reports.trendAria', {}, { defaultValue: 'Quality score trend chart' })}
            >
              <defs>
                <linearGradient id="reports-area" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-chart-primary)" stopOpacity="0.30" />
                  <stop offset="100%" stopColor="var(--color-chart-primary)" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={trendPaths.area} fill="url(#reports-area)" />
              <path
                d={trendPaths.line}
                fill="none"
                stroke="var(--color-chart-primary)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
          )}
        </article>
        <ScoreCard
          score={avgScoreVal}
          label={t('reports.cumulativeScoreLabel', {}, { defaultValue: 'Cumulative score' })}
          subtitle={t(
            'reports.cumulativeScoreSubtitle',
            { days: range },
            { defaultValue: 'all repos · {{days}}d' },
          )}
          breakdown={[
            {
              label: t('reports.scoreBreakdown.openPrs', {}, { defaultValue: 'Open PRs' }),
              value: summary?.openPrs ?? 0,
            },
            {
              label: t('reports.scoreBreakdown.mergedPrs', {}, { defaultValue: 'Merged PRs' }),
              value: summary?.mergedPrs ?? 0,
            },
            {
              label: t(
                'reports.scoreBreakdown.totalReviews',
                {},
                { defaultValue: 'Total reviews' },
              ),
              value: summary?.totalReviews ?? 0,
            },
            {
              label: t('reports.scoreBreakdown.repos', {}, { defaultValue: 'Repositories' }),
              value: summary?.totalRepos ?? 0,
            },
          ]}
        />
      </section>

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.gap(6),
        )}
      >
        <article
          className={cm.cn(
            cm.sp('p', 5),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
          )}
          data-mol-id="reports-issue-distribution"
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.sp('mb', 4),
              cm.letterSpacing('tight'),
            )}
          >
            {t('reports.distributionHeading', {}, { defaultValue: 'Issue distribution' })}
          </h2>
          {loading ? (
            <p className={cm.cn(cm.sp('py', 6), cm.textCenter, cm.textMuted)}>
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </p>
          ) : (
            <ul className={cm.stack(3)}>
              {severityCounts.map((row) => {
                const total = severityCounts.reduce((acc, r) => acc + r.count, 0)
                const pct = total === 0 ? 0 : Math.round((row.count / total) * 100)
                const bar =
                  row.severity === 'critical'
                    ? cm.bgColor('red-500')
                    : row.severity === 'changes_requested'
                      ? cm.bgColor('amber-500')
                      : row.severity === 'suggestion'
                        ? cm.bgColor('violet-500')
                        : cm.bgColor('emerald-500')
                return (
                  <li key={row.severity} className={cm.stack(1)}>
                    <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
                      <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}>
                        {t(
                          `reports.distribution.${row.severity}`,
                          {},
                          {
                            defaultValue:
                              row.severity === 'changes_requested'
                                ? 'Changes requested'
                                : row.severity === 'suggestion'
                                  ? 'Suggestions'
                                  : row.severity === 'approved'
                                    ? 'Approved'
                                    : 'Critical',
                          },
                        )}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.fontFamily('mono'),
                          cm.tabularNumbers,
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {row.count} · {pct}%
                      </span>
                    </div>
                    <div
                      className={cm.cn(
                        cm.h(1.5),
                        cm.cornerRadius('full'),
                        cm.bgColor('surface-variant'),
                      )}
                      aria-hidden="true"
                    >
                      <div
                        className={cm.cn(cm.h(1.5), cm.cornerRadius('full'), bar)}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </article>

        <article
          className={cm.cn(
            cm.sp('p', 5),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.sp('mb', 4),
              cm.letterSpacing('tight'),
            )}
          >
            {t('reports.topReposHeading', {}, { defaultValue: 'Top repositories by volume' })}
          </h2>
          {loading ? (
            <p className={cm.cn(cm.sp('py', 6), cm.textCenter, cm.textMuted)}>
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </p>
          ) : topRepos.length === 0 ? (
            <p className={cm.cn(cm.sp('py', 6), cm.textCenter, cm.textMuted)}>
              {t('reports.topReposEmpty', {}, { defaultValue: 'No repositories connected yet.' })}
            </p>
          ) : (
            <ul className={cm.stack(3)}>
              {topRepos.map((r) => (
                <li
                  key={r.repository_id}
                  className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}
                >
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                      cm.textColor('on-surface'),
                      cm.flexFactor(1),
                      cm.textTruncate,
                    )}
                  >
                    {r.full_name}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontFamily('mono'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface-variant'),
                      cm.w(16),
                      cm.textAlign('right'),
                    )}
                  >
                    {t('reports.prsCount', { count: r.prs }, { defaultValue: '{{count}} PRs' })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article
          className={cm.cn(
            cm.sp('p', 5),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.sp('mb', 4),
              cm.letterSpacing('tight'),
            )}
          >
            {t('reports.reviewersHeading', {}, { defaultValue: 'Reviewer performance' })}
          </h2>
          {loading ? (
            <p className={cm.cn(cm.sp('py', 6), cm.textCenter, cm.textMuted)}>
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </p>
          ) : leaderboard.length === 0 ? (
            <p className={cm.cn(cm.sp('py', 6), cm.textCenter, cm.textMuted)}>
              {t('reports.leaderboardEmpty', {}, { defaultValue: 'No reviewer activity yet.' })}
            </p>
          ) : (
            <ul className={cm.stack(3)}>
              {leaderboard.map((r) => (
                <li key={r.author_login} className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
                  <span
                    className={cm.cn(
                      cm.w(7),
                      cm.h(7),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-variant'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.textColor('on-surface'),
                    )}
                    aria-hidden="true"
                  >
                    {r.author_login.slice(0, 2)}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface'),
                      cm.flexFactor(1),
                      cm.textTruncate,
                    )}
                  >
                    {r.author_login}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontFamily('mono'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface-variant'),
                      cm.w(20),
                      cm.textAlign('right'),
                    )}
                  >
                    {t(
                      'common.countReviews',
                      { count: r.reviews },
                      { defaultValue: '{{count}} reviews' },
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      <section className={cm.stack(4)} aria-labelledby="reports-scheduled-heading">
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <h2
            id="reports-scheduled-heading"
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('reports.scheduledHeading', {}, { defaultValue: 'Scheduled reports' })}
          </h2>
          <span
            className={cm.cn(
              cm.sp('ml', 'auto'),
              cm.textSize('xs'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface-variant'),
            )}
            data-mol-id="reports-scheduled-count"
          >
            {t(
              'reports.scheduledCount',
              { count: SCHEDULED_REPORTS.length },
              { defaultValue: '{{count}} schedules active' },
            )}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(3),
            cm.gap(6),
          )}
        >
          {SCHEDULED_REPORTS.map((report) => (
            <article
              key={report.key}
              className={cm.cn(
                cm.sp('p', 5),
                cm.stack(3),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.bgColor('surface-container-lowest'),
                cm.shadow('sm'),
              )}
              data-mol-id={`reports-schedule-${report.key}`}
            >
              <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                <span
                  className={cm.cn(
                    cm.w(8),
                    cm.h(8),
                    cm.cornerRadius('md'),
                    cm.bgColor('primary', 10),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.flexShrink(0),
                  )}
                  aria-hidden="true"
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize({ px: 16 }),
                      cm.textColor('primary'),
                    )}
                  >
                    {report.icon}
                  </span>
                </span>
                <h3
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(`reports.schedule.${report.key}.title`, {}, { defaultValue: report.title })}
                </h3>
              </div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(`reports.schedule.${report.key}.body`, {}, { defaultValue: report.body })}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'xs' }),
                  cm.textSize({ px: 11 }),
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span className={cm.flex({ align: 'center', gap: 'xs' })}>
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                    aria-hidden="true"
                  >
                    event
                  </span>
                  {t(
                    `reports.schedule.${report.key}.cadence`,
                    {},
                    { defaultValue: report.cadence },
                  )}
                </span>
                <span className={cm.flex({ align: 'center', gap: 'xs' })}>
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                    aria-hidden="true"
                  >
                    group
                  </span>
                  {t(
                    'reports.schedule.recipients',
                    { who: report.recipients },
                    { defaultValue: 'Recipients: {{who}}' },
                  )}
                </span>
              </div>
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.alignSelf('start'),
                  cm.sp('px', 2),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('default'),
                  cm.textSize({ px: 9 }),
                  cm.fontWeight('extrabold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontFamily('mono'),
                  cm.bgColor('emerald-500', 15),
                  cm.textColor('success'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.w(1.5),
                    cm.h(1.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('success'),
                  )}
                  aria-hidden="true"
                />
                {t('reports.schedule.enabled', {}, { defaultValue: 'Enabled' })}
              </span>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
