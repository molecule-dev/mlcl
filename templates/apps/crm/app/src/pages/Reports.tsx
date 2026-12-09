import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface PipelineStage {
  stage: string
  label: string
  deals: Array<{ id: string; title: string; value: number }>
  total: number
  count: number
}

interface PipelineStats {
  total_open: number
  total_value: number
  won_count: number
  won_value: number
}

interface ActivityRecord {
  id: string
  type: string
  completed: boolean
  created_at: string
}

const STAGE_TONE: Record<string, string> = {
  get lead() {
    return getClassMap().cn(getClassMap().bgColor('border'), getClassMap().textColor('foreground'))
  },
  get qualified() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary-container'),
      getClassMap().textColor('on-secondary-container'),
    )
  },
  get proposal() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary-container'),
      getClassMap().textColor('on-tertiary-container'),
    )
  },
  get negotiation() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-container'),
      getClassMap().textColor('on-primary-container'),
    )
  },
  get closed_won() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get closed_lost() {
    return getClassMap().cn(getClassMap().bgColor('rose-100'), getClassMap().textColor('error'))
  },
}

function formatCurrency(value: number): string {
  if (!Number.isFinite(value)) return '$0'
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value)
}

export function ReportsPage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [pipeline, setPipeline] = useState<PipelineStage[]>([])
  const [stats, setStats] = useState<PipelineStats | null>(null)
  const [activities, setActivities] = useState<ActivityRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const [pipeRes, statsRes, actsRes] = await Promise.all([
        http.get<PipelineStage[]>('/api/pipeline'),
        http.get<PipelineStats>('/api/pipeline/stats'),
        http.get<ActivityRecord[]>('/api/activities'),
      ])
      setPipeline(Array.isArray(pipeRes.data) ? pipeRes.data : [])
      setStats(
        pipeRes.data && typeof statsRes.data === 'object' && statsRes.data !== null
          ? (statsRes.data as PipelineStats)
          : null,
      )
      setActivities(Array.isArray(actsRes.data) ? actsRes.data : [])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load reports.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load is defined inline and recreated each render; adding it would cause an infinite loop
  }, [])

  const activityByType = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of activities) {
      map.set(a.type, (map.get(a.type) ?? 0) + 1)
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }, [activities])

  const completionRate = useMemo(() => {
    if (activities.length === 0) return 0
    return Math.round((activities.filter((a) => a.completed).length / activities.length) * 100)
  }, [activities])

  return (
    <div
      aria-label={t('nav.reports', {}, { defaultValue: 'Reports' })}
      className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(6))}
    >
      <header>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('nav.reports', {}, { defaultValue: 'Reports' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'reports.subtitle',
            {},
            { defaultValue: 'Live snapshot of your pipeline, deals and activity.' },
          )}
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 3),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
          )}
        >
          {error}
        </div>
      )}

      {loading ? (
        <div data-mol-id="reports-loading" className={cm.textColor('on-surface-variant')}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </div>
      ) : (
        <>
          <section
            data-mol-id="reports-stats"
            className={cm.cn(cm.flex(), cm.gap(4), cm.flexWrap('wrap'))}
          >
            <KpiCard
              label={t('reports.openDeals', {}, { defaultValue: 'Open deals' }) as string}
              value={String(stats?.total_open ?? 0)}
              accent={cm.cn(cm.bgColor('primary-container'), cm.textColor('on-primary-container'))}
              molId="reports-open-count"
            />
            <KpiCard
              label={t('reports.openValue', {}, { defaultValue: 'Open value' }) as string}
              value={formatCurrency(Number(stats?.total_value ?? 0))}
              accent={cm.cn(
                cm.bgColor('secondary-container'),
                cm.textColor('on-secondary-container'),
              )}
              molId="reports-open-value"
            />
            <KpiCard
              label={t('reports.wonCount', {}, { defaultValue: 'Won' }) as string}
              value={String(stats?.won_count ?? 0)}
              accent={cm.cn(cm.bgColor('success-light'), cm.textColor('success'))}
              molId="reports-won-count"
            />
            <KpiCard
              label={t('reports.wonValue', {}, { defaultValue: 'Won value' }) as string}
              value={formatCurrency(Number(stats?.won_value ?? 0))}
              accent={cm.cn(
                cm.bgColor('tertiary-container'),
                cm.textColor('on-tertiary-container'),
              )}
              molId="reports-won-value"
            />
            <KpiCard
              label={
                t(
                  'reports.activityCompletion',
                  {},
                  { defaultValue: 'Activity completion' },
                ) as string
              }
              value={`${completionRate}%`}
              accent={cm.cn(
                cm.bgColor('surface-container-high'),
                cm.textColor('on-surface-variant'),
              )}
              molId="reports-completion"
            />
          </section>

          <section
            data-mol-id="reports-pipeline"
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
            )}
          >
            <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 3))}>
              {t('reports.pipelineTitle', {}, { defaultValue: 'Pipeline by stage' })}
            </h2>
            {pipeline.length === 0 ? (
              <div className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}>
                {t(
                  'reports.pipelineEmpty',
                  {},
                  { defaultValue: 'No deals yet. Create deals to see pipeline data.' },
                )}
              </div>
            ) : (
              <ul className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
                {pipeline.map((s) => (
                  <li
                    key={s.stage}
                    data-mol-id="reports-pipeline-stage"
                    data-stage={s.stage}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('p', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.cornerRadius('default'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        STAGE_TONE[s.stage] ??
                          cm.cn(cm.bgColor('border'), cm.textColor('foreground')),
                      )}
                    >
                      {s.label}
                    </span>
                    <div className={cm.cn(cm.flex(), cm.gap(6), cm.textSize('sm'))}>
                      <span data-mol-id="reports-pipeline-count">
                        {s.count === 1
                          ? t(
                              'reports.dealCountOne',
                              { count: s.count },
                              { defaultValue: '{{count}} deal' },
                            )
                          : t(
                              'reports.dealCountMany',
                              { count: s.count },
                              { defaultValue: '{{count}} deals' },
                            )}
                      </span>
                      <span
                        className={cm.cn(cm.fontWeight('semibold'))}
                        data-mol-id="reports-pipeline-value"
                      >
                        {formatCurrency(Number(s.total || 0))}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            data-mol-id="reports-activity"
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
            )}
          >
            <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 3))}>
              {t('reports.activityTitle', {}, { defaultValue: 'Activity by type' })}
            </h2>
            {activityByType.length === 0 ? (
              <div className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}>
                {t('reports.activityEmpty', {}, { defaultValue: 'No activities logged yet.' })}
              </div>
            ) : (
              <ul className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
                {activityByType.map(([type, count]) => (
                  <li
                    key={type}
                    data-mol-id="reports-activity-row"
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('p', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                    )}
                  >
                    <span className={cm.textTransform('capitalize')}>{type}</span>
                    <span className={cm.fontWeight('semibold')}>{count}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}

interface KpiCardProps {
  label: string
  value: string
  accent: string
  molId: string
}

function KpiCard({ label, value, accent, molId }: KpiCardProps) {
  const cm = getClassMap()
  return (
    <div
      data-mol-id={molId}
      className={cm.cn(
        cm.sp('p', 4),
        cm.flexFactor(1),
        cm.minW({ px: 160 }),
        cm.cornerRadius('xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 15),
        cm.bgColor('surface-container-lowest'),
      )}
    >
      <div
        className={cm.cn(
          cm.textSize('xs'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </div>
      <div
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('bold'),
          cm.sp('mt', 1),
          cm.textColor('on-surface'),
        )}
      >
        {value}
      </div>
      <div
        className={cm.cn(
          cm.sp('px', 2),
          cm.sp('py', 0.5),
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.display('inline-block'),
          cm.sp('mt', 2),
          cm.cornerRadius('default'),
          accent,
        )}
      >
        {label}
      </div>
    </div>
  )
}

export default ReportsPage
export { ReportsPage as Reports }
