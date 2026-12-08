import { useCallback, useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { KpiCard } from '../components/KpiCard.js'
import { unwrapList } from '../lib/unwrap.js'

interface Review {
  id: string
  employee_name: string
  employee_initial: string
  role: string
  manager_name: string
  cycle: string
  status: 'not_started' | 'in_progress' | 'complete'
  self_review_done: boolean
  manager_review_done: boolean
  rating: 'exceeds' | 'meets' | 'below' | null
  due_date: string
  goals_total: number
  goals_done: number
}

const STATUS_PILL: Record<Review['status'], string> = {
  get not_started() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-low'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get in_progress() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 15),
      getClassMap().textColor('warning'),
    )
  },
  get complete() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 10),
      getClassMap().textColor('success'),
    )
  },
}

const STATUS_LABEL: Record<Review['status'], string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  complete: 'Complete',
}

const RATING_PILL: Record<NonNullable<Review['rating']>, string> = {
  get exceeds() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 10),
      getClassMap().textColor('success'),
    )
  },
  get meets() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 10),
      getClassMap().textColor('primary-dark'),
    )
  },
  get below() {
    return getClassMap().cn(getClassMap().bgColor('error', 10), getClassMap().textColor('error'))
  },
}

const RATING_LABEL: Record<NonNullable<Review['rating']>, string> = {
  exceeds: 'Exceeds',
  meets: 'Meets',
  below: 'Below',
}

export function Performance() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback((): Promise<void> => {
    setLoading(true)
    return http
      .get('/api/performance')
      .then((res) => {
        setReviews(unwrapList<Review>(res))
      })
      .catch(() => {
        setError(t('nav.failedToLoad', {}, { defaultValue: 'Failed to load.' }))
      })
      .finally(() => {
        setLoading(false)
      })
  }, [http, t])

  useEffect(() => {
    void load()
  }, [load])

  const counts = useMemo(() => {
    const total = reviews.length
    const complete = reviews.filter((r) => r.status === 'complete').length
    const inProgress = reviews.filter((r) => r.status === 'in_progress').length
    const notStarted = reviews.filter((r) => r.status === 'not_started').length
    return { total, complete, inProgress, notStarted }
  }, [reviews])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(6))}>
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary-dark'),
          )}
        >
          {t('performance.eyebrow', {}, { defaultValue: 'H1 2026 review cycle' })}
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
          {t('performance.heading', {}, { defaultValue: 'Performance' })}
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'performance.subheading',
            {},
            { defaultValue: 'Goals, reviews, and 1:1s for the half. Due May 15.' },
          )}
        </p>
      </header>

      {/* 2-up on phones, 4-up from md — see Dashboard for the rationale. */}
      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(2),
          cm.gap(4),
          cm.when({ from: 'md' }).gridColumns(4),
        )}
      >
        <KpiCard
          icon="group"
          label={t('performance.kpi.cycle', {}, { defaultValue: 'In cycle' })}
          value={counts.total}
        />
        <KpiCard
          icon="task_alt"
          label={t('common.complete', {}, { defaultValue: 'Complete' })}
          value={counts.complete}
          trend={{
            delta: `${Math.round((counts.complete / Math.max(counts.total, 1)) * 100)}%`,
            direction: 'up',
            tone: 'good',
          }}
        />
        <KpiCard
          icon="hourglass"
          label={t('status.inProgress', {}, { defaultValue: 'In progress' })}
          value={counts.inProgress}
        />
        <KpiCard
          icon="alarm"
          label={t('performance.kpi.notStarted', {}, { defaultValue: 'Not started' })}
          value={counts.notStarted}
          trend={{ delta: 'nudge', direction: 'flat', tone: 'warn' }}
          hint={t('performance.kpi.dueHint', {}, { defaultValue: 'Due May 15 — send reminders.' })}
        />
      </div>

      <section
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.overflow('hidden'),
        )}
      >
        <header
          className={cm.cn(
            cm.sp('p', 6),
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' }),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 20),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('performance.reviewsHeading', {}, { defaultValue: 'Review status' })}
          </h2>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('performance.due', {}, { defaultValue: 'Cycle ends May 15' })}
          </span>
        </header>
        {loading ? (
          <p className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : error ? (
          <LoadErrorBanner message={error} onRetry={load} />
        ) : reviews.length === 0 ? (
          <p className={cm.cn(cm.sp('p', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('performance.empty', {}, { defaultValue: 'No reviews scheduled.' })}
          </p>
        ) : (
          <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
            {reviews.map((r) => (
              <li
                key={r.id}
                className={cm.cn(
                  cm.sp('p', 5),
                  // wrap: on a 390px phone the status/rating/goals cluster
                  // drops below the name instead of squeezing it out.
                  cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                )}
              >
                <span
                  className={cm.cn(
                    cm.display('grid'),
                    cm.h(10),
                    cm.w(10),
                    cm.placeItems('center'),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary-dark'),
                    cm.fontWeight('bold'),
                    cm.flexShrink(0),
                  )}
                >
                  {r.employee_initial}
                </span>
                <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {r.employee_name}
                  </p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {r.role} ·{' '}
                    {t(
                      'performance.managerLabel',
                      { name: r.manager_name },
                      { defaultValue: 'manager: {{name}}' },
                    )}
                  </p>
                </div>
                <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexShrink(0))}>
                  <span
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      STATUS_PILL[r.status],
                    )}
                  >
                    {t(
                      `performance.status.${r.status}`,
                      {},
                      { defaultValue: STATUS_LABEL[r.status] },
                    )}
                  </span>
                  {r.rating ? (
                    <span
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.cornerRadius('full'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        RATING_PILL[r.rating],
                      )}
                    >
                      {t(
                        `performance.rating.${r.rating}`,
                        {},
                        { defaultValue: RATING_LABEL[r.rating] },
                      )}
                    </span>
                  ) : (
                    <span
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.cornerRadius('full'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                        cm.bgColor('surface-container-low'),
                      )}
                    >
                      {t('performance.rating.pending', {}, { defaultValue: 'Pending' })}
                    </span>
                  )}
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                      cm.tabularNumbers,
                    )}
                  >
                    {t(
                      'performance.goalsCount',
                      { done: r.goals_done, total: r.goals_total },
                      { defaultValue: '{{done}}/{{total}} goals' },
                    )}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
