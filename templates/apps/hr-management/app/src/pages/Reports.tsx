import { useCallback, useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { HeadcountHeroCard } from '../components/HeadcountHeroCard.js'
import { KpiCard } from '../components/KpiCard.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface DashboardStats {
  headcount: number
  headcount_delta: number
  active_today: number
  on_leave: number
  open_pto_requests: number
  anniversaries_this_week: number
  starting_this_month: number
  headcount_by_dept: { name: string; count: number; color: string }[]
  tenure_buckets: { label: string; count: number }[]
}

export function Reports() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback((): Promise<void> => {
    setLoading(true)
    return http
      .get('/api/dashboard-stats')
      .then((res) => {
        setStats(unwrapSingle<DashboardStats>(res))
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

  if (loading)
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  if (error) return <LoadErrorBanner message={error} onRetry={load} className={cm.sp('p', 8)} />
  if (!stats)
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('reports.empty', {}, { defaultValue: 'No data yet.' })}
      </div>
    )

  const tenureMax = Math.max(...stats.tenure_buckets.map((b) => b.count), 1)
  const turnoverPct = 4.2
  const promoRate = 11.0
  const ptoUtilization = 68

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(8))}>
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
          {t('nav.analytics', {}, { defaultValue: 'Analytics' })}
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
          {t('reports.heading', {}, { defaultValue: 'People reports' })}
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'reports.subheading',
            {},
            {
              defaultValue:
                'Headcount, tenure, turnover, PTO utilization, and diversity at a glance.',
            },
          )}
        </p>
      </header>

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(2),
          cm.gap(4),
          cm.when({ from: 'md' }).gridColumns(4),
        )}
      >
        <KpiCard
          icon="trending_up"
          label={t('reports.kpi.headcount', {}, { defaultValue: 'Headcount' })}
          value={stats.headcount}
          trend={{ delta: `+${stats.headcount_delta}`, direction: 'up', tone: 'good' }}
          hint={t('reports.kpi.headcountHint', {}, { defaultValue: 'Net 30 days.' })}
        />
        <KpiCard
          icon="trending_down"
          label={t('reports.kpi.turnover', {}, { defaultValue: 'Turnover (annualised)' })}
          value={`${turnoverPct}%`}
          trend={{ delta: '-0.4', direction: 'down', tone: 'good' }}
          hint={t('reports.kpi.turnoverHint', {}, { defaultValue: 'Below SaaS industry avg.' })}
        />
        <KpiCard
          icon="rocket_launch"
          label={t('reports.kpi.promotions', {}, { defaultValue: 'Promotions' })}
          value={`${promoRate}%`}
          hint={t('reports.kpi.promotionsHint', {}, { defaultValue: 'Of eligible cohort.' })}
        />
        <KpiCard
          icon="calendar_month"
          label={t('reports.kpi.ptoUtilization', {}, { defaultValue: 'PTO utilization' })}
          value={`${ptoUtilization}%`}
          trend={{ delta: '+5', direction: 'up', tone: 'warn' }}
          hint={t('reports.kpi.ptoHint', {}, { defaultValue: 'YTD vs allocation.' })}
        />
      </div>

      <div
        className={cm.cn(cm.display('grid'), cm.gap(6), cm.when({ from: 'lg' }).gridColumns(12))}
      >
        <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}>
          <HeadcountHeroCard
            total={stats.headcount}
            delta={stats.headcount_delta}
            active={stats.active_today}
            onLeave={stats.on_leave}
            departments={stats.headcount_by_dept}
            eyebrow={t('reports.heroEyebrow', {}, { defaultValue: 'Headcount by department' })}
            title={t(
              'reports.heroTitle',
              { appName: APP_NAME },
              { defaultValue: 'Where {{appName}} lives' },
            )}
          />
        </div>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.when({ from: 'lg' }).columnSpan(5),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
          )}
        >
          <header>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('reports.tenureEyebrow', {}, { defaultValue: 'Tenure distribution' })}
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
              {t('reports.tenureHeading', {}, { defaultValue: 'How long people stay' })}
            </h2>
          </header>
          <ul className={cm.cn(cm.sp('mt', 6), cm.stack(4))}>
            {stats.tenure_buckets.map((b) => (
              <li key={b.label}>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.textSize('sm'),
                    cm.sp('mb', 1),
                  )}
                >
                  <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                    {b.label}
                  </span>
                  <span
                    className={cm.cn(
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface'),
                    )}
                  >
                    {b.count}
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.h(2.5),
                    cm.overflow('hidden'),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-low'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.h('full'),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                      cm.transition('all'),
                    )}
                    style={{ width: `${(b.count / tenureMax) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
