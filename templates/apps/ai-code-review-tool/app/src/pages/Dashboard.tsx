import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { PullRequestHero } from '../components/PullRequestHero.js'
import { type PullRequest, PullRequestRow } from '../components/PullRequestRow.js'
import { ScoreCard } from '../components/ScoreCard.js'
import { SeverityBadgeRow } from '../components/SeverityBadgeRow.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface PullRequestApiRow {
  id: string
  title: string
  repository_id: string | null
  head_ref: string | null
  state: 'open' | 'merged' | 'closed' | 'draft'
  additions: number | null
  deletions: number | null
  opened_at: string | null
  author_login: string | null
}

interface RepositoryRow {
  id: string
  full_name: string
}

interface SummaryRow {
  openPrs: number
  mergedPrs: number
  criticalReviews: number
  totalReviews: number
  totalRepos: number
  avgScore: number
}

interface ReviewCommentRow {
  id: string
  body_md: string | null
  severity: string | null
  file_path: string | null
  line_start: number | null
  category: string | null
  createdAt: string | null
}

function toPR(row: PullRequestApiRow, repoName: string): PullRequest {
  return {
    id: row.id,
    title: row.title,
    repo: repoName,
    branch: row.head_ref ?? undefined,
    status: row.state,
    score: null,
    additions: row.additions ?? 0,
    deletions: row.deletions ?? 0,
    files: 0,
    createdAt: row.opened_at ?? new Date().toISOString(),
    authorName: row.author_login ?? undefined,
  }
}

export function Dashboard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [prs, setPrs] = useState<PullRequestApiRow[]>([])
  const [repos, setRepos] = useState<RepositoryRow[]>([])
  const [summary, setSummary] = useState<SummaryRow | null>(null)
  const [insights, setInsights] = useState<ReviewCommentRow[]>([])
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
      http.get('/api/pull-requests').catch(() => null),
      http.get('/api/repositories').catch(() => null),
      http.get('/api/reports/summary').catch(() => null),
      http.get('/api/reviews?limit=10').catch(() => null),
      http.get('/api/reports/severity-counts').catch(() => null),
    ])
      .then(async ([prRes, repoRes, sumRes, reviewRes, sevRes]) => {
        if (cancelled) return
        setPrs(unwrapList<PullRequestApiRow>(prRes))
        setRepos(unwrapList<RepositoryRow>(repoRes))
        setSummary(unwrapSingle<SummaryRow>(sumRes))
        setSevCounts(
          unwrapSingle<{
            critical: number
            changes_requested: number
            suggestion: number
            approved: number
          }>(sevRes),
        )
        const reviewList = unwrapList<{ id: string }>(reviewRes)
        if (reviewList.length > 0) {
          const allComments: ReviewCommentRow[] = []
          for (const r of reviewList.slice(0, 5)) {
            const cRes = await http.get(`/api/reviews/${r.id}/comments`).catch(() => null)
            if (cancelled) return
            allComments.push(...unwrapList<ReviewCommentRow>(cRes))
          }
          if (!cancelled) setInsights(allComments.slice(0, 5))
        }
      })
      .catch(() => {
        if (!cancelled)
          setError(
            t('nav.failedToLoadDashboard', {}, { defaultValue: 'Failed to load dashboard.' }),
          )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const repoNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const r of repos) map.set(r.id, r.full_name)
    return map
  }, [repos])

  const visiblePrs = useMemo(
    () => prs.map((p) => toPR(p, p.repository_id ? (repoNameById.get(p.repository_id) ?? '') : '')),
    [prs, repoNameById],
  )

  const avgScore = summary?.avgScore ?? 0
  const repoCount = summary?.totalRepos ?? repos.length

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
              'dashboard.eyebrow',
              { appName: APP_NAME },
              { defaultValue: '{{appName}} · review queue' },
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
            {t('nav.dashboard', {}, { defaultValue: 'Dashboard' })}
          </h1>
        </div>
        <Link
          to="/repos"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.bgColor('primary-dark'),
            cm.textColor('white'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
            cm.shadow('sm'),
            cm.shadowColor('primary', 30),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            add_link
          </span>
          {t('dashboard.connectRepoCta', {}, { defaultValue: 'Connect repository' })}
        </Link>
      </header>

      <PullRequestHero
        prCount={visiblePrs.length}
        reposConnected={repoCount}
        avgScore={avgScore}
        uptimePct={99.97}
      />

      <SeverityBadgeRow counts={severityCounts} />

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.gap(8),
        )}
      >
        <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(2))}>
          <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('bold'),
                cm.sp('mb', 4),
                cm.letterSpacing('tight'),
              )}
            >
              {t('dashboard.recentHeading', {}, { defaultValue: 'Recent pull requests' })}
            </h2>
            <Link
              to="/history"
              className={cm.cn(
                // Negative margins grow the tap target to 44px without
                // shifting the baseline-aligned header row.
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('px', 1),
                cm.sp('mx', -1),
                cm.sp('py', 3),
                cm.sp('my', -3),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('dashboard.viewAllPrs', {}, { defaultValue: 'Review history →' })}
            </Link>
          </div>
          {error ? (
            <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
          ) : loading ? (
            <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}>
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </p>
          ) : visiblePrs.length === 0 ? (
            <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}>
              {t(
                'dashboard.empty',
                {},
                { defaultValue: 'No pull requests yet — connect a repository to get started.' },
              )}
            </p>
          ) : (
            <ul
              className={cm.cn(
                cm.divider('y'),
                cm.dividerColor('outline-variant', 40),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.overflow('hidden'),
                cm.shadow('sm'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
              )}
            >
              {visiblePrs.slice(0, 6).map((pr) => (
                <li key={pr.id}>
                  <PullRequestRow pr={pr} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={cm.stack(6)}>
          <ScoreCard
            score={avgScore}
            label={t('dashboard.scoreLabel', {}, { defaultValue: 'Team avg quality' })}
            subtitle={t(
              'dashboard.scoreSubtitle',
              { count: visiblePrs.length },
              { defaultValue: 'across {{count}} PRs' },
            )}
            breakdown={[
              {
                label: t('dashboard.scoreBreakdown.openPrs', {}, { defaultValue: 'Open PRs' }),
                value: summary?.openPrs ?? 0,
              },
              {
                label: t('dashboard.scoreBreakdown.mergedPrs', {}, { defaultValue: 'Merged PRs' }),
                value: summary?.mergedPrs ?? 0,
              },
              {
                label: t('nav.reviews', {}, { defaultValue: 'Reviews' }),
                value: summary?.totalReviews ?? 0,
              },
              {
                label: t('dashboard.scoreBreakdown.repos', {}, { defaultValue: 'Repositories' }),
                value: summary?.totalRepos ?? 0,
              },
            ]}
          />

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
            <h3
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mb', 4),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('mono'),
              )}
            >
              {t('dashboard.insightsHeading', {}, { defaultValue: 'AI insights' })}
            </h3>
            {loading ? (
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
              </p>
            ) : insights.length === 0 ? (
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t('dashboard.insightsEmpty', {}, { defaultValue: 'No AI insights yet.' })}
              </p>
            ) : (
              <ul className={cm.stack(4)}>
                {insights.map((ins) => {
                  const sev = ins.severity ?? 'info'
                  const tint =
                    sev === 'high' || sev === 'critical'
                      ? { dot: cm.bgColor('red-500'), fg: cm.textColor('error') }
                      : sev === 'med' || sev === 'warning' || sev === 'changes_requested'
                        ? { dot: cm.bgColor('amber-500'), fg: cm.textColor('warning') }
                        : { dot: cm.bgColor('violet-500'), fg: cm.textColor('violet-600') }
                  return (
                    <li key={ins.id} className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
                      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                        <span
                          className={cm.cn(cm.w(2), cm.h(2), cm.cornerRadius('full'), tint.dot)}
                          aria-hidden="true"
                        />
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.fontFamily('mono'),
                            tint.fg,
                          )}
                        >
                          {t(`dashboard.severity.${sev}`, {}, { defaultValue: sev })}
                        </span>
                        {ins.file_path ? (
                          <span
                            className={cm.cn(
                              cm.sp('ml', 'auto'),
                              cm.textSize({ px: 10 }),
                              cm.fontFamily('mono'),
                              cm.textColor('on-surface-variant'),
                              cm.textTruncate,
                            )}
                          >
                            {ins.file_path}
                            {ins.line_start ? `:${ins.line_start}` : ''}
                          </span>
                        ) : null}
                      </div>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.lineHeight('relaxed'),
                        )}
                        data-mol-id="ai-insight-body"
                      >
                        {ins.body_md}
                      </p>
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
            data-mol-id="dashboard-active-repos"
          >
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 4))}>
              <span
                className={cm.cn(
                  cm.w(7),
                  cm.h(7),
                  cm.cornerRadius('md'),
                  cm.bgColor('primary', 10),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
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
                  code
                </span>
              </span>
              <h3
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('mono'),
                )}
              >
                {t('dashboard.activeReposHeading', {}, { defaultValue: 'Active repositories' })}
              </h3>
              <Link
                to="/repos"
                className={cm.cn(
                  cm.sp('ml', 'auto'),
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('dashboard.activeReposViewAll', {}, { defaultValue: 'View all' })}
              </Link>
            </div>
            {!loading && repos.length === 0 ? (
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'dashboard.activeReposEmpty',
                  {},
                  {
                    defaultValue: 'No repositories connected yet — connect one to start reviewing.',
                  },
                )}
              </p>
            ) : (
              <ul className={cm.stack(3)}>
                {repos.map((r) => (
                  <li key={r.id}>
                    <Link
                      to={`/repos/${r.id}`}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'sm' }),
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.cornerRadius('md'),
                        cm.sp('mx', -2),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                        cm.transition('colors'),
                        'group',
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.w(6),
                          cm.h(6),
                          cm.cornerRadius('md'),
                          cm.bgColor('inverse-surface'),
                          cm.textColor('inverse-on-surface'),
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.flexShrink(0),
                        )}
                        aria-hidden="true"
                      >
                        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 13 }))}>
                          code
                        </span>
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface'),
                          cm.textTruncate,
                          cm.when({ group: 'hover' }).textColor('primary'),
                          cm.transition('colors'),
                        )}
                      >
                        {r.full_name}
                      </span>
                      <span
                        className={cm.cn(
                          cm.sp('ml', 'auto'),
                          cm.w(2),
                          cm.h(2),
                          cm.cornerRadius('full'),
                          cm.bgColor('success'),
                          cm.flexShrink(0),
                        )}
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </div>
      </section>
    </div>
  )
}
