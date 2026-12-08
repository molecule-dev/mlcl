import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { type PullRequest, PullRequestRow } from '../components/PullRequestRow.js'
import { ScoreCard } from '../components/ScoreCard.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

const TAB_KEYS = ['prs', 'reviews', 'rules', 'settings'] as const
type TabKey = (typeof TAB_KEYS)[number]

const TAB_DEFAULTS: Record<TabKey, string> = {
  prs: 'Pull requests',
  reviews: 'Reviews',
  rules: 'Rules',
  settings: 'Repo settings',
}

interface RepositoryRow {
  id: string
  name?: string
  full_name?: string
  default_branch?: string
  provider?: string
  sync_status?: string
}

interface PullRequestApiRow {
  id: string
  title: string
  repository_id: string | null
  head_ref: string | null
  base_ref: string | null
  state: 'open' | 'merged' | 'closed' | 'draft'
  additions: number | null
  deletions: number | null
  opened_at: string | null
  author_login: string | null
}

interface ReviewApiRow {
  id: string
  pr_id: string
  status: string
  quality_score: number | null
  completed_at: string | null
}

interface CustomRuleRow {
  id: string
  name: string
  severity: string
  enabled: boolean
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

export function RepositoryDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [repo, setRepo] = useState<RepositoryRow | null>(null)
  const [prs, setPrs] = useState<PullRequestApiRow[]>([])
  const [reviews, setReviews] = useState<ReviewApiRow[]>([])
  const [rules, setRules] = useState<CustomRuleRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<TabKey>('prs')

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get(`/api/repositories/${id}`).catch(() => null),
      http.get(`/api/pull-requests?repository_id=${id}`).catch(() => null),
      http.get('/api/reviews').catch(() => null),
      http.get('/api/custom-rules').catch(() => null),
    ])
      .then(([repoRes, prRes, reviewRes, rulesRes]) => {
        if (cancelled) return
        setRepo(unwrapSingle<RepositoryRow>(repoRes))
        setPrs(unwrapList<PullRequestApiRow>(prRes))
        setReviews(unwrapList<ReviewApiRow>(reviewRes))
        setRules(unwrapList<CustomRuleRow>(rulesRes))
      })
      .catch(() => {
        if (!cancelled)
          setError(
            t('repositoryDetail.loadError', {}, { defaultValue: 'Failed to load repository.' }),
          )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  const repoLabel = repo?.full_name || repo?.name || id || ''
  const visiblePRs = useMemo(() => prs.map((p) => toPR(p, repoLabel)), [prs, repoLabel])
  const reviewsForRepo = useMemo(
    () => reviews.filter((r) => prs.some((p) => p.id === r.pr_id)),
    [reviews, prs],
  )

  const kpis = useMemo(() => {
    const open = prs.filter((p) => p.state === 'open').length
    const reviewed = prs.filter((p) => p.state === 'merged').length
    const critical = reviewsForRepo.filter((r) => r.status === 'failed').length
    const scored = reviewsForRepo.filter(
      (r) => r.quality_score !== null && r.quality_score !== undefined,
    )
    const avg =
      scored.length === 0
        ? 0
        : scored.reduce((acc, r) => acc + (r.quality_score ?? 0) / 10, 0) / scored.length
    return [
      { key: 'open', label: 'Open PRs', value: String(open), accent: 'var(--color-emerald-500)' },
      {
        key: 'reviewed',
        label: 'Reviewed (merged)',
        value: String(reviewed),
        accent: 'var(--color-violet-500)',
      },
      {
        key: 'critical',
        label: 'Critical issues',
        value: String(critical),
        accent: 'var(--color-red-500)',
      },
      {
        key: 'avg',
        label: 'Avg score',
        value: avg > 0 ? avg.toFixed(1) : '—',
        accent: 'var(--color-cyan-500)',
      },
    ]
  }, [prs, reviewsForRepo])

  const repoScore = useMemo(() => {
    const scored = reviewsForRepo.filter(
      (r) => r.quality_score !== null && r.quality_score !== undefined,
    )
    if (scored.length === 0) return 0
    return Number(
      (scored.reduce((acc, r) => acc + (r.quality_score ?? 0) / 10, 0) / scored.length).toFixed(1),
    )
  }, [reviewsForRepo])

  const contributors = useMemo(() => {
    const by = new Map<string, { name: string; prs: number }>()
    for (const pr of prs) {
      const author = pr.author_login || ''
      if (!author) continue
      if (!by.has(author)) by.set(author, { name: author, prs: 0 })
      const e = by.get(author)
      if (e) e.prs += 1
    }
    return [...by.values()].sort((a, b) => b.prs - a.prs).slice(0, 6)
  }, [prs])

  // Health trend — per-review quality scores over time (oldest → newest).
  const healthTrend = useMemo(() => {
    return reviewsForRepo
      .filter((r) => r.quality_score !== null && r.quality_score !== undefined && r.completed_at)
      .sort((a, b) => new Date(a.completed_at!).getTime() - new Date(b.completed_at!).getTime())
      .map((r) => Math.min(10, Math.max(0, (r.quality_score ?? 0) / 10)))
  }, [reviewsForRepo])

  const trendPoints = useMemo(() => {
    if (healthTrend.length === 0) return ''
    const stepX = 200 / Math.max(1, healthTrend.length - 1)
    return healthTrend
      .map((v, i) => `${(i * stepX).toFixed(1)},${(58 - (v / 10) * 54).toFixed(1)}`)
      .join(' ')
  }, [healthTrend])

  // Issue hotspots — the PRs that collect the most failed reviews.
  const hotspots = useMemo(() => {
    const byFailed = new Map<string, number>()
    for (const r of reviewsForRepo) {
      if (r.status !== 'failed') continue
      byFailed.set(r.pr_id, (byFailed.get(r.pr_id) ?? 0) + 1)
    }
    return [...byFailed.entries()]
      .map(([prId, count]) => ({
        prId,
        count,
        title: prs.find((p) => p.id === prId)?.title ?? prId,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
  }, [reviewsForRepo, prs])

  const activeRules = useMemo(() => rules.filter((r) => r.enabled).slice(0, 4), [rules])

  return (
    <div className={cm.cn(cm.flex1, cm.sp('px', 8), cm.sp('py', 8), cm.stack(6))}>
      <div
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontFamily('mono'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <Link
          to="/repos"
          className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'), cm.transition('colors'))}
        >
          {t('repositoryDetail.crumbRepos', {}, { defaultValue: 'Repositories' })}
        </Link>
        <span className={cm.cn(cm.sp('mx', 2), cm.opacity(60))}>/</span>
        <span>{repoLabel}</span>
      </div>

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
              'repositoryDetail.eyebrow',
              { appName: APP_NAME },
              { defaultValue: '{{appName}} · repository' },
            )}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.sp('mt', 1),
              cm.letterSpacing('tight'),
              cm.fontFamily('mono'),
            )}
          >
            {repoLabel}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'repositoryDetail.subheading',
              {},
              { defaultValue: 'Health snapshot, recent PRs, hotspots, and contributors.' },
            )}
          </p>
        </div>
      </header>

      {error ? (
        <p className={cm.cn(cm.sp('py', 4), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : null}

      <nav
        className={cm.cn(
          cm.flex({ gap: 'sm' }),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
        aria-label={t('repositoryDetail.tabsLabel', {}, { defaultValue: 'Repository sections' })}
      >
        {TAB_KEYS.map((tab) => {
          const active = tab === activeTab
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              aria-pressed={active}
              disabled={active}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.borderWidth(2, 'bottom'),
                cm.transition('colors'),
                active
                  ? cm.cn(cm.borderColor('primary'), cm.textColor('primary'))
                  : cm.cn(
                      cm.borderColor('transparent'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                    ),
              )}
            >
              {t(`repositoryDetail.tab.${tab}`, {}, { defaultValue: TAB_DEFAULTS[tab] })}
            </button>
          )
        })}
      </nav>

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(4),
          cm.gap(6),
        )}
      >
        {kpis.map((kpi) => (
          <article
            key={kpi.key}
            className={cm.cn(
              cm.sp('p', 5),
              cm.stack(2),
              cm.accentCard({ tone: 'custom' }),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
            )}
            style={{ ['--mol-accent' as string]: kpi.accent }}
          >
            <p className={cm.cn(cm.accentCardLabel({ tone: 'custom' }), cm.fontFamily('mono'))}>
              {t(`repositoryDetail.kpi.${kpi.key}`, {}, { defaultValue: kpi.label })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.tabularNumbers,
                cm.letterSpacing('tight'),
              )}
            >
              {kpi.value}
            </p>
          </article>
        ))}
      </section>

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.gap(6),
        )}
      >
        <div
          className={cm.cn(cm.when({ from: 'lg' }).columnSpan(2), cm.spaceBetween(6, 'vertical'))}
        >
          {activeTab === 'prs' ? (
            <div>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 4),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('repositoryDetail.recentHeading', {}, { defaultValue: 'Recent pull requests' })}
              </h2>
              {loading ? (
                <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textMuted)}>
                  {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
                </p>
              ) : visiblePRs.length === 0 ? (
                <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textMuted)}>
                  {t(
                    'repositoryDetail.empty',
                    {},
                    { defaultValue: 'No pull requests for this repository yet.' },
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
                  {visiblePRs.map((pr) => (
                    <li key={pr.id}>
                      <PullRequestRow pr={pr} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}

          {activeTab === 'reviews' ? (
            <div>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 4),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('repositoryDetail.reviewsHeading', {}, { defaultValue: 'Recent reviews' })}
              </h2>
              {loading ? (
                <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textMuted)}>
                  {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
                </p>
              ) : reviewsForRepo.length === 0 ? (
                <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textMuted)}>
                  {t(
                    'repositoryDetail.reviewsEmpty',
                    {},
                    { defaultValue: 'No reviews recorded for this repository.' },
                  )}
                </p>
              ) : (
                <ul
                  className={cm.cn(
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.overflow('hidden'),
                    cm.shadow('sm'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.divider('y'),
                    cm.dividerColor('outline-variant', 30),
                  )}
                >
                  {reviewsForRepo.map((r) => (
                    <li
                      key={r.id}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'md' }),
                        cm.sp('px', 5),
                        cm.sp('py', 3),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize({ px: 18 }),
                          cm.textColor('on-surface-variant'),
                        )}
                        aria-hidden="true"
                      >
                        rate_review
                      </span>
                      <Link
                        to={`/prs/${r.pr_id}`}
                        className={cm.cn(
                          cm.flexFactor(1),
                          cm.minW(0),
                          cm.fontFamily('mono'),
                          cm.textSize('sm'),
                          cm.textColor('on-surface'),
                          cm.textTruncate,
                          cm.when({ on: 'hover' }).textColor('primary'),
                          cm.transition('colors'),
                        )}
                      >
                        {prs.find((p) => p.id === r.pr_id)?.title ?? r.pr_id}
                      </Link>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {r.status}
                      </span>
                      {r.quality_score !== null && r.quality_score !== undefined ? (
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontFamily('mono'),
                            cm.tabularNumbers,
                            cm.fontWeight('bold'),
                            cm.textColor('success'),
                          )}
                        >
                          {(r.quality_score / 10).toFixed(1)}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}

          {activeTab === 'rules' ? (
            <div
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
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 2),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('repositoryDetail.rulesHeading', {}, { defaultValue: 'Rules' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 3),
                )}
              >
                {t(
                  'repositoryDetail.rulesDescription',
                  {},
                  { defaultValue: 'Custom rules apply across all repositories.' },
                )}
              </p>
              <Link
                to="/rules"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.display('inline-block'),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary-dark'),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.shadow('sm'),
                )}
              >
                {t('repositoryDetail.openRulesCta', {}, { defaultValue: 'Open rules editor' })}
              </Link>
            </div>
          ) : null}

          {activeTab === 'settings' ? (
            <div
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
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 2),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('repositoryDetail.settingsHeading', {}, { defaultValue: 'Repository settings' })}
              </h2>
              <dl className={cm.cn(cm.stack(2), cm.textSize('sm'), cm.fontFamily('mono'))}>
                <div className={cm.flex({ justify: 'between' })}>
                  <dt className={cm.textMuted}>
                    {t('repositoryDetail.provider', {}, { defaultValue: 'Provider' })}
                  </dt>
                  <dd>{repo?.provider || '—'}</dd>
                </div>
                <div className={cm.flex({ justify: 'between' })}>
                  <dt className={cm.textMuted}>
                    {t('repositoryDetail.defaultBranch', {}, { defaultValue: 'Default branch' })}
                  </dt>
                  <dd>{repo?.default_branch || '—'}</dd>
                </div>
                <div className={cm.flex({ justify: 'between' })}>
                  <dt className={cm.textMuted}>
                    {t('repositoryDetail.syncStatus', {}, { defaultValue: 'Sync status' })}
                  </dt>
                  <dd>{repo?.sync_status || '—'}</dd>
                </div>
              </dl>
            </div>
          ) : null}
        </div>

        <div className={cm.cn(cm.spaceBetween(6, 'vertical'))}>
          <ScoreCard
            score={repoScore}
            label={t('repositoryDetail.repoScoreLabel', {}, { defaultValue: 'Repo health' })}
            subtitle={t(
              'repositoryDetail.repoScoreSubtitle',
              {},
              { defaultValue: 'rolling avg · all branches' },
            )}
            breakdown={[
              {
                label: t(
                  'repositoryDetail.scoreBreakdown.openPrs',
                  {},
                  { defaultValue: 'Open PRs' },
                ),
                value: prs.filter((p) => p.state === 'open').length,
              },
              {
                label: t('repositoryDetail.scoreBreakdown.merged', {}, { defaultValue: 'Merged' }),
                value: prs.filter((p) => p.state === 'merged').length,
              },
              {
                label: t('nav.reviews', {}, { defaultValue: 'Reviews' }),
                value: reviewsForRepo.length,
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
            data-mol-id="repo-health-trend"
          >
            <h3
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mb', 3),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('mono'),
              )}
            >
              {t('repositoryDetail.healthTrendHeading', {}, { defaultValue: 'Code health trend' })}
            </h3>
            {healthTrend.length === 0 ? (
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'repositoryDetail.healthTrendEmpty',
                  {},
                  {
                    defaultValue:
                      'No scored reviews yet — the trend appears after the first review.',
                  },
                )}
              </p>
            ) : (
              <>
                <svg
                  viewBox="0 0 200 60"
                  className={cm.cn(cm.w('full'), cm.h(16))}
                  aria-label={t(
                    'repositoryDetail.healthTrendAria',
                    {},
                    { defaultValue: 'Code health trend chart' },
                  )}
                >
                  <polyline
                    points={trendPoints}
                    fill="none"
                    stroke="var(--color-chart-primary)"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                </svg>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontFamily('mono'),
                    cm.tabularNumbers,
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'repositoryDetail.healthTrendRange',
                    {
                      first: healthTrend[0]!.toFixed(1),
                      last: healthTrend[healthTrend.length - 1]!.toFixed(1),
                    },
                    { defaultValue: '{{first}} → {{last}} avg score' },
                  )}
                </p>
              </>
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
            data-mol-id="repo-issue-hotspots"
          >
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 3))}>
              <span
                className={cm.cn(
                  cm.w(7),
                  cm.h(7),
                  cm.cornerRadius('md'),
                  cm.bgColor('red-500', 10),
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
                    cm.textColor('error'),
                  )}
                >
                  local_fire_department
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
                {t('repositoryDetail.hotspotsHeading', {}, { defaultValue: 'Issue hotspots' })}
              </h3>
            </div>
            {hotspots.length === 0 ? (
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'repositoryDetail.hotspotsEmpty',
                  {},
                  {
                    defaultValue:
                      'No recurring issue hotspots — nothing is collecting failed reviews.',
                  },
                )}
              </p>
            ) : (
              <ul className={cm.stack(3)}>
                {hotspots.map((h) => (
                  <li key={h.prId} className={cm.stack(1)}>
                    <Link
                      to={`/prs/${h.prId}`}
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('medium'),
                        cm.textColor('on-surface'),
                        cm.textTruncate,
                        cm.display('block'),
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                      )}
                    >
                      {h.title}
                    </Link>
                    <span
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontFamily('mono'),
                        cm.textColor('error'),
                      )}
                    >
                      {t(
                        'repositoryDetail.hotspotFailedCount',
                        { count: h.count },
                        { defaultValue: '{{count}} failed reviews' },
                      )}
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
            data-mol-id="repo-active-rules"
          >
            <h3
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mb', 3),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('mono'),
              )}
            >
              {t('repositoryDetail.activeRulesHeading', {}, { defaultValue: 'Active rules' })}
            </h3>
            {activeRules.length === 0 ? (
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'repositoryDetail.activeRulesEmpty',
                  {},
                  {
                    defaultValue: 'No custom rules enabled — the built-in engine defaults apply.',
                  },
                )}
              </p>
            ) : (
              <ul className={cm.stack(2)}>
                {activeRules.map((r) => (
                  <li key={r.id} className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                    <span
                      className={cm.cn(
                        cm.w(1.5),
                        cm.h(1.5),
                        cm.cornerRadius('full'),
                        cm.bgColor('success'),
                        cm.flexShrink(0),
                      )}
                      aria-hidden="true"
                    />
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontFamily('mono'),
                        cm.textColor('on-surface'),
                        cm.textTruncate,
                        cm.flexFactor(1),
                      )}
                    >
                      {r.name}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize({ px: 9 }),
                        cm.fontWeight('extrabold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.fontFamily('mono'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {r.severity}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <Link
              to="/rules"
              data-mol-id="repo-detail-manage-rules"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.sp('mt', 3),
              )}
            >
              {t('repositoryDetail.manageRulesCta', {}, { defaultValue: 'Manage rules' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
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
            <h3
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mb', 3),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('mono'),
              )}
            >
              {t('repositoryDetail.contributorsHeading', {}, { defaultValue: 'Top contributors' })}
            </h3>
            {contributors.length === 0 ? (
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'repositoryDetail.contributorsEmpty',
                  {},
                  { defaultValue: 'No contributors recorded yet.' },
                )}
              </p>
            ) : (
              <ul className={cm.stack(3)}>
                {contributors.map((c) => (
                  <li key={c.name} className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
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
                      {c.name.slice(0, 2)}
                    </span>
                    <span
                      className={cm.cn(
                        cm.flexFactor(1),
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.textColor('on-surface'),
                        cm.textTruncate,
                      )}
                    >
                      {c.name}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontFamily('mono'),
                        cm.tabularNumbers,
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(
                        'repositoryDetail.prsCount',
                        { count: c.prs },
                        { defaultValue: '{{count}} PRs' },
                      )}
                    </span>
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
