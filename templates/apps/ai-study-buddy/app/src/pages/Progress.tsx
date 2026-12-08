import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { MasteryRing } from '../components/MasteryRing.js'
import { PageBody, PageHeader } from '../components/PageHeader.js'
import { StatCard } from '../components/StatCard.js'
import { StreakBadge } from '../components/StreakBadge.js'

interface ProgressPayload {
  weekly: Array<{ day: string; minutes: number }>
  kpis: {
    week_minutes: number
    avg_mastery: number
    recall_rate: number
    streak_days: number
  }
  overall_mastery: number
  subject_trends: Array<{
    id: string
    name: string
    mastery: number
    delta: number
    tone: 'success' | 'warning'
  }>
}

export function Progress() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [data, setData] = useState<ProgressPayload | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get<ProgressPayload>('/api/progress')
      .then((res) => {
        if (cancelled) return
        setData(res.data ?? null)
        setError(null)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(
          e instanceof Error
            ? e.message
            : t('progress.error', {}, { defaultValue: 'Could not load progress.' }),
        )
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const weekly = data?.weekly ?? []
  const peak = weekly.length > 0 ? Math.max(...weekly.map((d) => d.minutes), 1) : 1
  const totalMinutes = weekly.reduce((s, d) => s + d.minutes, 0)
  const kpis = data?.kpis
  const trends = data?.subject_trends ?? []

  return (
    <div
      data-mol-id="page-progress"
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      <PageHeader
        eyebrow={t('progress.eyebrow', {}, { defaultValue: 'Insights' })}
        title={t('progress.title', {}, { defaultValue: 'Your learning trajectory' })}
        subtitle={t(
          'progress.subtitle',
          {},
          { defaultValue: "Where you've been, what to revisit, and the next mountain." },
        )}
        actions={
          kpis ? <StreakBadge days={kpis.streak_days} active={kpis.streak_days > 0} /> : null
        }
      />

      <PageBody>
        {error ? <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p> : null}

        {data === null && !error ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('progress.loading', {}, { defaultValue: 'Loading progress…' })}
          </p>
        ) : (
          <>
            <section
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.gap(4),
                cm.when({ from: 'md' }).gridColumns(4),
              )}
            >
              <StatCard
                tone="primary"
                icon="schedule"
                label={t('status.thisWeek', {}, { defaultValue: 'This week' })}
                value={`${(totalMinutes / 60).toFixed(1)}h`}
              />
              <StatCard
                tone="success"
                icon="trending_up"
                label={t('progress.kpi.mastery', {}, { defaultValue: 'Avg. mastery' })}
                value={`${kpis?.avg_mastery ?? 0}%`}
              />
              <StatCard
                tone="info"
                icon="psychology"
                label={t('progress.kpi.recall', {}, { defaultValue: 'Recall rate' })}
                value={`${kpis?.recall_rate ?? 0}%`}
              />
              <StatCard
                tone="primary"
                icon="emoji_events"
                label={t('progress.kpi.streak', {}, { defaultValue: 'Streak' })}
                value={t(
                  'progress.kpi.streakValue',
                  { count: kpis?.streak_days ?? 0 },
                  { defaultValue: '{{count}} days' },
                )}
              />
            </section>

            <section
              className={cm.cn(
                cm.sp('p', 8),
                cm.cornerRadius('3xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                'shadow-ambient',
              )}
            >
              <div
                className={cm.cn(cm.flex({ justify: 'between', align: 'center' }), cm.sp('mb', 6))}
              >
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('primary'),
                      cm.sp('mb', 1),
                    )}
                  >
                    {t('progress.chart.label', {}, { defaultValue: 'Weekly minutes' })}
                  </p>
                  <h2
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(
                      'progress.chart.title',
                      {},
                      { defaultValue: 'Your study minutes — last 7 days' },
                    )}
                  </h2>
                </div>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                >
                  {t('progress.chart.peak', { peak }, { defaultValue: 'Peak: {{peak}}m' })}
                </span>
              </div>
              {weekly.length === 0 ? (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    'serif-text',
                    cm.italic,
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'progress.chart.empty',
                    {},
                    {
                      defaultValue: 'No study activity yet — your first session will show up here.',
                    },
                  )}
                </p>
              ) : (
                <div
                  className={cm.cn(
                    cm.display('grid'),
                    cm.gridColumns(7),
                    cm.alignItems('end'),
                    cm.gap(3),
                    cm.h(48),
                  )}
                >
                  {weekly.map((d) => {
                    const ratio = d.minutes / peak
                    return (
                      <div
                        key={d.day}
                        className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 'xs' }))}
                      >
                        <div
                          className={cm.cn(
                            cm.w('full'),
                            cm.flexFactor(1),
                            cm.display('flex'),
                            cm.alignItems('end'),
                          )}
                        >
                          <div
                            className={cm.cn(
                              cm.w('full'),
                              cm.cornerRadius('xl'),
                              cm.gradientDirection('t'),
                              cm.gradientFrom('primary'),
                              cm.gradientTo('inverse-primary'),
                              cm.transition('all'),
                              cm.when({ on: 'hover' }).opacity(80),
                            )}
                            style={{ height: `${Math.max(ratio * 100, 8)}%` }}
                          />
                        </div>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            cm.textColor('on-surface-variant'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('wider'),
                          )}
                        >
                          {d.day}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.tabularNumbers,
                            cm.textColor('on-surface-variant', 70),
                          )}
                        >
                          {d.minutes}m
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            <section
              className={cm.cn(
                cm.display('grid'),
                cm.gap(6),
                cm.when({ from: 'lg' }).gridTemplate([{ px: 280 }, { fr: 1 }]),
              )}
            >
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('3xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                )}
              >
                <MasteryRing
                  mastered={data?.overall_mastery ?? 0}
                  reviewing={Math.max(0, 100 - (data?.overall_mastery ?? 0))}
                  learning={0}
                  notStarted={0}
                  size={200}
                />
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.sp('mt', 4),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('primary'),
                  )}
                >
                  {t('progress.overall', {}, { defaultValue: 'Overall' })}
                </p>
              </div>
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('3xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(3),
                )}
              >
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('progress.subjects', {}, { defaultValue: 'Subject trends (last 30 days)' })}
                </h3>
                {trends.length === 0 ? (
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      'serif-text',
                      cm.italic,
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'progress.trends.empty',
                      {},
                      { defaultValue: 'Add courses to see subject-level trends.' },
                    )}
                  </p>
                ) : (
                  <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
                    {trends.map((s) => (
                      <li key={s.id}>
                        <div
                          className={cm.cn(
                            cm.flex({ justify: 'between', align: 'center' }),
                            cm.sp('mb', 1),
                          )}
                        >
                          <span
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.fontWeight('semibold'),
                              cm.textColor('on-surface'),
                            )}
                          >
                            {s.name}
                          </span>
                          <span
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.tabularNumbers,
                              s.tone === 'success'
                                ? cm.textColor('success')
                                : cm.textColor('warning'),
                            )}
                          >
                            {s.mastery}% · {s.delta >= 0 ? '+' : ''}
                            {s.delta}
                          </span>
                        </div>
                        <div
                          className={cm.cn(
                            cm.h(2),
                            cm.w('full'),
                            cm.overflow('hidden'),
                            cm.cornerRadius('full'),
                            cm.bgColor('surface-container-highest'),
                          )}
                        >
                          <div
                            className={cm.cn(
                              cm.h('full'),
                              cm.cornerRadius('full'),
                              cm.gradientDirection('r'),
                              cm.gradientFrom('primary'),
                              cm.gradientTo('inverse-primary'),
                            )}
                            style={{ width: `${s.mastery}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </>
        )}
      </PageBody>
    </div>
  )
}
