import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import type { TranslateFunction } from '@molecule/app-i18n'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { KpiSummaryCard } from '../components/KpiSummaryCard.js'
import { ObjectiveCard, type ObjectiveCardData } from '../components/ObjectiveCard.js'
import { ProgressRing } from '../components/ProgressRing.js'
import { type KeyResultRow, type NotificationRow, type ObjectiveRow, uiStatus } from '../lib/api.js'

interface ObjectiveWithCounts extends ObjectiveCardData {
  raw: ObjectiveRow
}

function formatRelative(iso: string, t: TranslateFunction): string {
  const ms = Date.now() - new Date(iso).getTime()
  if (!Number.isFinite(ms) || ms < 0) return ''
  const m = Math.round(ms / 60_000)
  if (m < 1) return t('common.relative.justNow', {}, { defaultValue: 'just now' })
  if (m < 60)
    return t('common.relative.minutesAgo', { count: m }, { defaultValue: '{{count}} min ago' })
  const h = Math.round(m / 60)
  if (h < 24)
    return t('common.relative.hoursAgo', { count: h }, { defaultValue: '{{count}} hr ago' })
  const d = Math.round(h / 24)
  if (d < 7) return t('common.relative.daysAgo', { count: d }, { defaultValue: '{{count}}d ago' })
  return new Date(iso).toLocaleDateString()
}

function notifTone(type: string): 'primary' | 'success' | 'warning' | 'neutral' {
  if (type === 'check_in_due' || type === 'review_open') return 'primary'
  if (type === 'kr_on_track' || type === 'kr_completed') return 'success'
  if (type === 'kr_at_risk' || type === 'kr_off_track') return 'warning'
  return 'neutral'
}

function notifIcon(type: string): string {
  if (type === 'check_in_due') return 'fact_check'
  if (type === 'review_open') return 'rate_review'
  if (type === 'kr_on_track') return 'trending_up'
  if (type === 'mention' || type === 'comment') return 'forum'
  return 'notifications'
}

export function Dashboard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<UserProfile>()
  const http = useHttpClient()
  const firstName = (
    user?.name ??
    user?.email ??
    t('profile.guestName', {}, { defaultValue: 'Climber' })
  ).split(/\s+|@/)[0]

  const [objectives, setObjectives] = useState<ObjectiveWithCounts[]>([])
  const [notifications, setNotifications] = useState<NotificationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let aborted = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get<ObjectiveRow[]>('/api/objectives'),
      http.get<KeyResultRow[]>('/api/key-results'),
      http.get<NotificationRow[]>('/api/notifications'),
    ])
      .then(([objsRes, krsRes, notifsRes]) => {
        if (aborted) return
        const objs = objsRes.data
        const krs = krsRes.data
        const notifs = notifsRes.data
        const krByObj = new Map<string, KeyResultRow[]>()
        for (const kr of krs ?? []) {
          const list = krByObj.get(kr.objective_id) ?? []
          list.push(kr)
          krByObj.set(kr.objective_id, list)
        }
        const ownerLabel =
          (user?.name ?? user?.email ?? '').split('@')[0] ||
          t('common.you', {}, { defaultValue: 'You' })
        const cards: ObjectiveWithCounts[] = (objs ?? []).map((o) => {
          const krs = krByObj.get(o.id) ?? []
          const completed = krs.filter((k) => k.status === 'completed').length
          return {
            id: o.id,
            title: o.title,
            description: o.description ?? undefined,
            ownerName: ownerLabel,
            period: t('objectives.periodCurrent', {}, { defaultValue: 'Current' }),
            progress: o.progress,
            status: uiStatus(o.status),
            keyResultCount: krs.length,
            keyResultsCompleted: completed,
            raw: o,
          }
        })
        setObjectives(cards)
        setNotifications(notifs ?? [])
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (aborted) return
        setError(err instanceof Error ? err.message : 'Failed to load dashboard')
        setLoading(false)
      })
    return () => {
      aborted = true
    }
  }, [http, t, user?.email, user?.name])

  const onTrack = objectives.filter(
    (o) => o.status === 'on-track' || o.status === 'completed',
  ).length
  const atRisk = objectives.filter((o) => o.status === 'at-risk').length
  const behind = objectives.filter((o) => o.status === 'behind').length
  const avgProgress = objectives.length
    ? Math.round(objectives.reduce((s, o) => s + o.progress, 0) / objectives.length)
    : 0

  return (
    <div className={cm.cn(cm.stack(8))}>
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.sp('p', 8),
        )}
        style={{
          background:
            'linear-gradient(135deg, var(--color-nav-bg) 0%, var(--color-primary-hover) 55%, var(--color-secondary) 100%)',
        }}
      >
        <div
          aria-hidden
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('bottom', -24),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
        />
        <div
          aria-hidden
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -16),
            cm.offset('top', -20),
            cm.w(64),
            cm.h(64),
            cm.cornerRadius('full'),
            cm.bgColor('sky-400', 30),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.flex({ justify: 'between', align: 'center', gap: 'lg' }),
            cm.position('relative'),
            cm.flexDirection('col'),
            cm.when({ from: 'lg' }).flexDirection('row'),
          )}
        >
          <div className={cm.cn(cm.stack(3), cm.maxW('2xl'))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.22 }),
                cm.textColor('sky-200'),
              )}
            >
              {t(
                'dashboard.eyebrow',
                { period: t('dashboard.periodThisQuarter', {}, { defaultValue: 'This quarter' }) },
                { defaultValue: '{{period}}' },
              )}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
                cm.textColor('white'),
              )}
            >
              {t(
                'dashboard.heroTitle',
                { name: firstName },
                { defaultValue: 'Good climbing, {{name}}.' },
              )}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('indigo-100'),
                cm.lineHeight('relaxed'),
              )}
            >
              {objectives.length === 0
                ? t(
                    'dashboard.heroEmpty',
                    {},
                    {
                      defaultValue:
                        "You don't have any objectives yet. Start by drafting your first one.",
                    },
                  )
                : t(
                    'dashboard.heroBody',
                    { count: objectives.length, atRisk },
                    {
                      defaultValue:
                        "You're owning {{count}} objectives. {{atRisk}} need a closer look — let's keep them on track.",
                    },
                  )}
            </p>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('pt', 2))}>
              <Link
                to="/check-in"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface'),
                  cm.textColor('indigo-700'),
                  cm.shadow('lg'),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                  cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
                  cm.transition('transform'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>fact_check</span>
                {t('dashboard.startCheckIn', {}, { defaultValue: 'Run weekly check-in' })}
              </Link>
              <Link
                to="/objectives/new"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface', 15),
                  cm.backdropBlur('md'),
                  cm.textColor('white'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 20),
                  cm.when({ on: 'hover' }).bgColor('surface', 25),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>add</span>
                {t('dashboard.newObjective', {}, { defaultValue: 'New objective' })}
              </Link>
            </div>
          </div>
          <div className={cm.cn(cm.position('relative'), cm.flexShrink(0))}>
            <ProgressRing
              value={avgProgress}
              size={170}
              stroke={14}
              status="on-track"
              label={t('dashboard.heroProgressLabel', {}, { defaultValue: 'Quarter progress' })}
              className={cm.textColor('white')}
            />
          </div>
        </div>
      </section>

      <section className={cm.cn(cm.grid({ cols: 4, gap: 'lg' }))}>
        <KpiSummaryCard
          icon="flag"
          tone="primary"
          label={t('dashboard.kpiActiveLabel', {}, { defaultValue: 'Active objectives' })}
          value={objectives.length}
        />
        <KpiSummaryCard
          icon="trending_up"
          tone="success"
          label={t('dashboard.kpiOnTrackLabel', {}, { defaultValue: 'On track' })}
          value={onTrack}
        />
        <KpiSummaryCard
          icon="warning"
          tone="warning"
          label={t('dashboard.kpiAtRiskLabel', {}, { defaultValue: 'At risk' })}
          value={atRisk}
        />
        <KpiSummaryCard
          icon="error"
          tone="danger"
          label={t('dashboard.kpiBehindLabel', {}, { defaultValue: 'Behind' })}
          value={behind}
        />
      </section>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('2xl'),
            cm.bgColor('error-light'),
            cm.borderWidth(),
            cm.borderColor('red-200'),
            cm.textColor('error'),
            cm.textSize('sm'),
          )}
        >
          {error}
        </div>
      )}

      <section className={cm.cn(cm.grid({ cols: 12, gap: 'xl' }))}>
        <div
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(8), cm.stack(4))}
        >
          <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }))}>
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('dashboard.objectivesHeading', {}, { defaultValue: 'Your objectives' })}
            </h2>
            <Link
              to="/objectives"
              className={cm.cn(
                // inline-flex + py: a bare text link is ~20px tall — under the
                // mobile tap-target floor (fleet-qa 2026-09-22).
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('indigo-700'),
                cm.when({ on: 'hover' }).textColor('indigo-900'),
                cm.transition('colors'),
              )}
            >
              {t('common.viewAllArrow', {}, { defaultValue: 'View all →' })}
            </Link>
          </div>
          {loading ? (
            <p
              data-testid="dashboard-loading"
              className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
            >
              {t('dashboard.loading', {}, { defaultValue: 'Loading objectives…' })}
            </p>
          ) : objectives.length === 0 ? (
            <div
              data-testid="dashboard-empty"
              className={cm.cn(
                cm.sp('p', 8),
                cm.stack(2),
                cm.textCenter,
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderStyle('dashed'),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container-low'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 40 }),
                  cm.textColor('on-surface-variant', 60),
                  cm.sp('mx', 'auto'),
                )}
                aria-hidden
              >
                flag
              </span>
              <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                {t('dashboard.emptyTitle', {}, { defaultValue: 'No objectives yet' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('md'),
                  cm.sp('mx', 'auto'),
                )}
              >
                {t(
                  'dashboard.emptyBody',
                  {},
                  { defaultValue: 'Draft your first objective to start tracking weekly progress.' },
                )}
              </p>
              <div>
                <Link
                  to="/objectives/new"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('xl'),
                    cm.textColor('white'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('indigo-600'),
                    cm.gradientTo('sky-500'),
                    cm.display('inline-flex'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>add</span>
                  {t('dashboard.newObjective', {}, { defaultValue: 'New objective' })}
                </Link>
              </div>
            </div>
          ) : (
            <div className={cm.cn(cm.grid({ cols: 2, gap: 'lg' }))}>
              {objectives.map((obj) => (
                <ObjectiveCard key={obj.id} objective={obj} href={`/objectives/${obj.id}`} />
              ))}
            </div>
          )}
        </div>
        <aside
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(4), cm.stack(4))}
        >
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(3),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <h3
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('nav.recentActivity', {}, { defaultValue: 'Recent activity' })}
            </h3>
            {!loading && notifications.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'dashboard.noActivity',
                  {},
                  { defaultValue: 'No activity yet. Run a check-in to start the climb.' },
                )}
              </p>
            ) : (
              <ul className={cm.cn(cm.stack(3))}>
                {notifications.slice(0, 3).map((n) => {
                  const tone = notifTone(n.type)
                  return (
                    <li key={n.id} className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }))}>
                      <span
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.w(9),
                          cm.h(9),
                          cm.cornerRadius('lg'),
                          cm.flexShrink(0),
                          tone === 'primary' &&
                            cm.cn(cm.bgColor('indigo-100'), cm.textColor('indigo-700')),
                          tone === 'success' &&
                            cm.cn(cm.bgColor('success-light'), cm.textColor('success-text')),
                          tone === 'warning' &&
                            cm.cn(cm.bgColor('warning-light'), cm.textColor('warning')),
                          tone === 'neutral' &&
                            cm.cn(
                              cm.bgColor('surface-secondary'),
                              cm.textColor('foreground-secondary'),
                            ),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          {notifIcon(n.type)}
                        </span>
                      </span>
                      <div className={cm.cn(cm.stack(1), cm.flexFactor(1), cm.minW(0))}>
                        <p
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('semibold'),
                            cm.textColor('on-surface'),
                            cm.lineHeight('tight'),
                          )}
                        >
                          {n.title}
                        </p>
                        {n.body && (
                          <p
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.textColor('on-surface-variant'),
                              cm.lineHeight('snug'),
                            )}
                          >
                            {n.body}
                          </p>
                        )}
                        <span
                          className={cm.cn(
                            cm.fontWeight('bold'),
                            cm.textSize({ px: 10 }),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.textColor('on-surface-variant', 70),
                          )}
                        >
                          {formatRelative(n.created_at, t)}
                        </span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            <Link
              to="/notifications"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('indigo-700'),
                cm.when({ on: 'hover' }).textColor('indigo-900'),
                cm.transition('colors'),
              )}
            >
              {t('dashboard.allActivity', {}, { defaultValue: 'See all activity →' })}
            </Link>
          </div>

          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(3),
              cm.cornerRadius('2xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('indigo-50'),
              cm.gradientTo('sky-50'),
              cm.borderWidth(),
              cm.borderColor('indigo-100'),
            )}
          >
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('indigo-700'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
                tips_and_updates
              </span>
              {t('dashboard.coachLabel', {}, { defaultValue: 'Coaching nudge' })}
            </span>
            {/* Fixed dark ink — this card keeps its light indigo tint in dark
                mode, so a theme-flipping text token would become unreadable. */}
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.lineHeight('snug'),
                cm.textColor('indigo-950'),
              )}
            >
              {atRisk + behind > 0
                ? t(
                    'dashboard.coachBodyAtRisk',
                    { atRisk: atRisk + behind },
                    {
                      defaultValue:
                        '{{atRisk}} KRs slipped this week. A 15-minute conversation today usually buys a full week of recovery.',
                    },
                  )
                : t(
                    'dashboard.coachBodyOk',
                    {},
                    {
                      defaultValue:
                        'Your KRs look healthy this week — keep the cadence and run your check-in.',
                    },
                  )}
            </p>
            <Link
              to="/check-in"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('indigo-700'),
                cm.when({ on: 'hover' }).textColor('indigo-900'),
                cm.transition('colors'),
              )}
            >
              {t('dashboard.coachCta', {}, { defaultValue: 'Open weekly check-in →' })}
            </Link>
          </div>
        </aside>
      </section>
    </div>
  )
}

export default Dashboard
