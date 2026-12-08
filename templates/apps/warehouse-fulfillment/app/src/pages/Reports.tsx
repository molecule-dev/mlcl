import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { FulfillmentKpiCard } from '../components/FulfillmentKpiCard.js'

interface ApiCounts {
  pending?: number
  picking?: number
  packed?: number
  shipped?: number
  cancelled?: number
  rush?: number
  total?: number
}

interface ApiInventoryStats {
  total?: number
  units?: number
  lowStock?: number
  outOfStock?: number
}

export function Reports() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [counts, setCounts] = useState<ApiCounts>({})
  const [invStats, setInvStats] = useState<ApiInventoryStats>({})
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const [c, i] = await Promise.all([
          http
            .get<ApiCounts>('/orders/stats/counts')
            .then((r) => r.data)
            .catch(() => null),
          http
            .get<ApiInventoryStats>('/inventory/stats')
            .then((r) => r.data)
            .catch(() => null),
        ])
        if (cancelled) return
        setCounts(c ?? {})
        setInvStats(i ?? {})
        setLoadFailed(c === null && i === null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http])

  const total = Number(counts.total ?? 0)
  const shipped = Number(counts.shipped ?? 0)
  const pending = Number(counts.pending ?? 0)
  const picking = Number(counts.picking ?? 0)
  const packed = Number(counts.packed ?? 0)
  const cancelled = Number(counts.cancelled ?? 0)
  const completionPct = total > 0 ? Math.round((shipped / total) * 1000) / 10 : 0
  const cancelRate = total > 0 ? Math.round((cancelled / total) * 1000) / 10 : 0
  const totalUnits = Number(invStats.units ?? 0)
  const inventoryHealth = invStats.total
    ? Math.max(
        0,
        100 - Math.round((Number(invStats.outOfStock ?? 0) / Number(invStats.total)) * 100),
      )
    : 100

  const buckets = [
    { label: 'Pending', value: pending, color: 'var(--color-order-pending)' },
    { label: 'Picking', value: picking, color: 'var(--color-order-picking)' },
    { label: 'Packed', value: packed, color: 'var(--color-order-packed)' },
    { label: 'Shipped', value: shipped, color: 'var(--color-order-shipped)' },
    { label: 'Cancelled', value: cancelled, color: 'var(--color-stock-out)' },
  ]
  const maxBucket = Math.max(...buckets.map((b) => b.value), 1)

  return (
    <div className={cm.stack(8)} data-testid="reports-page">
      <header className={cm.stack(1)}>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.22 }),
            cm.textColor('primary'),
          )}
        >
          {t('reports.eyebrow', {}, { defaultValue: 'Performance analytics' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('reports.title', {}, { defaultValue: 'Throughput reports' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'reports.subtitle',
            {},
            { defaultValue: 'Live snapshot of orders, lifecycle, and inventory health' },
          )}
        </p>
      </header>

      {loadFailed && !loading && (
        <p
          role="alert"
          data-testid="reports-error"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 40),
            cm.bgColor('error', 10),
            cm.textColor('error'),
          )}
        >
          {t('reports.loadError', {}, { defaultValue: 'Could not load report data.' })}
        </p>
      )}

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(2),
          cm.when({ from: 'md' }).gridColumns(4),
          cm.gap(4),
        )}
      >
        <FulfillmentKpiCard
          label={t('reports.kpis.completion', {}, { defaultValue: 'Completion rate' })}
          value={`${completionPct}%`}
          tone="success"
          icon="verified"
          hint={t('reports.kpis.completionHint', {}, { defaultValue: 'Shipped / total' })}
        />
        <FulfillmentKpiCard
          label={t('reports.kpis.units', {}, { defaultValue: 'Units on hand' })}
          value={totalUnits.toLocaleString()}
          tone="primary"
          icon="inventory_2"
          hint={t('reports.kpis.unitsHint', {}, { defaultValue: 'Across active SKUs' })}
        />
        <FulfillmentKpiCard
          label={t('reports.kpis.health', {}, { defaultValue: 'Inventory health' })}
          value={`${inventoryHealth}%`}
          tone="info"
          icon="favorite"
          hint={t('reports.kpis.healthHint', {}, { defaultValue: '100% means no OOS' })}
        />
        <FulfillmentKpiCard
          label={t('reports.kpis.cancel', {}, { defaultValue: 'Cancel rate' })}
          value={`${cancelRate}%`}
          tone="warning"
          icon="cancel"
          hint={t('reports.kpis.cancelHint', {}, { defaultValue: 'Last 100 orders' })}
        />
      </section>

      <article
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 60),
          cm.bgColor('surface-container-lowest'),
          cm.stack(4),
        )}
        data-testid="reports-buckets"
      >
        <header className={cm.stack(1)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.2 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('reports.chart.eyebrow', {}, { defaultValue: 'Lifecycle breakdown' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('reports.chart.title', {}, { defaultValue: 'Orders by stage' })}
          </h2>
        </header>
        {loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : (
          <div
            className={cm.cn(cm.flex({ align: 'end', gap: 'sm' }), cm.h(48))}
            role="img"
            aria-label={t('reports.chart.aria', {}, { defaultValue: 'Order stages' })}
          >
            {buckets.map((b) => {
              const heightPct = (b.value / maxBucket) * 100
              return (
                <div
                  key={b.label}
                  className={cm.cn(
                    cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
                    cm.flexFactor(1),
                  )}
                  data-testid="report-bucket"
                >
                  <div
                    className={cm.cn(
                      cm.w('full'),
                      cm.cornerRadius('lg', 'top'),
                      cm.transition('all'),
                    )}
                    style={{ height: `${Math.max(heightPct, 4)}%`, backgroundColor: b.color }}
                  />
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {b.label}
                  </p>
                  <p
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                    )}
                    data-testid="report-bucket-value"
                  >
                    {b.value}
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </article>
    </div>
  )
}

export default Reports
