import { useEffect, useState } from 'react'

import type { DateRange } from '@molecule/app-date-range-picker'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { DateRangeFilter } from '../components/DateRangeFilter.js'
import { presetRange, toQueryRange } from '../lib/date-range.js'

const cm = getClassMap()

/** The `GET /api/reports/summary` body (see `api/handlers/reports.ts`). */
interface SalesSummary {
  from: string | null
  to: string | null
  orderCount: number
  revenue: number
}

const isSalesSummary = (body: unknown): body is SalesSummary =>
  typeof body === 'object' &&
  body !== null &&
  typeof (body as SalesSummary).orderCount === 'number' &&
  typeof (body as SalesSummary).revenue === 'number'

/**
 * A sales report driven by `<DateRangeFilter>`: every range change re-queries
 * `GET /api/reports/summary` and the cards show only that range's orders.
 * Clear (range `null`) asks for the all-time summary.
 *
 * The range goes over the wire as ISO instants from `toQueryRange()` —
 * never as `toISOString().slice(0, 10)` days, which are UTC days.
 */
export function SalesReportPage({ currency = 'USD' }: { currency?: string }) {
  const { t, formatNumber } = useTranslation()
  const http = useHttpClient()
  // Same default the filter shows on mount, so the first request matches it.
  const [defaultRange] = useState<DateRange>(() => presetRange('last30'))
  const [range, setRange] = useState<DateRange | null>(defaultRange)
  const [summary, setSummary] = useState<SalesSummary | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    // Two quick preset clicks start two requests; the abort stops the older
    // one from landing last and showing the wrong range's numbers.
    const controller = new AbortController()
    setStatus('loading')
    const load = async (): Promise<void> => {
      try {
        const res = await http.get('/api/reports/summary', {
          params: range ? toQueryRange(range) : undefined,
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        // A 2xx proves the route answered, not that the body is a summary.
        if (!isSalesSummary(res.data)) {
          setStatus('error')
          return
        }
        setSummary(res.data)
        setStatus('ready')
      } catch {
        if (!controller.signal.aborted) setStatus('error')
      }
    }
    void load()
    return () => controller.abort()
  }, [http, range, reloadKey])

  const average = summary && summary.orderCount > 0 ? summary.revenue / summary.orderCount : 0
  const money = (value: number): string => formatNumber(value, { style: 'currency', currency })

  const cards: Array<{ id: string; label: string; value: string }> = summary
    ? [
        {
          id: 'orders',
          label: t('reports.orders', undefined, { defaultValue: 'Orders' }),
          value: formatNumber(summary.orderCount),
        },
        {
          id: 'revenue',
          label: t('reports.revenue', undefined, { defaultValue: 'Revenue' }),
          value: money(summary.revenue),
        },
        {
          id: 'average',
          label: t('reports.averageOrder', undefined, { defaultValue: 'Average order' }),
          value: money(average),
        },
      ]
    : []

  return (
    <section
      className={cm.cn(
        cm.container({ size: 'lg' }),
        cm.flex({ direction: 'col', gap: 'lg' }),
        cm.sp('py', 6),
      )}
      data-mol-id="sales-report"
    >
      <header className={cm.pageHeader}>
        <h1 className={cm.pageHeaderTitle}>
          {t('reports.title', undefined, { defaultValue: 'Sales report' })}
        </h1>
      </header>

      <DateRangeFilter defaultValue={defaultRange} onChange={setRange} />

      {status === 'error' ? (
        <div className={cm.alert({ variant: 'error' })} role="alert">
          <p>
            {t('reports.loadFailed', undefined, { defaultValue: 'Could not load the report.' })}
          </p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className={cm.button({ variant: 'outline', size: 'sm' })}
          >
            {t('reports.retry', undefined, { defaultValue: 'Try again' })}
          </button>
        </div>
      ) : null}

      <div
        className={cm.grid({ cols: 3, gap: 'md', responsive: true })}
        aria-busy={status === 'loading'}
      >
        {status === 'loading' && !summary
          ? [0, 1, 2].map((slot) => <div key={slot} className={cm.cn(cm.skeleton(), cm.h(24))} />)
          : cards.map((card) => (
              <div
                key={card.id}
                className={cm.card({ variant: 'outline' })}
                data-mol-id={`report-${card.id}`}
              >
                <div className={cm.cardContent}>
                  <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>{card.label}</p>
                  <p
                    className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.tabularNumbers)}
                  >
                    {card.value}
                  </p>
                </div>
              </div>
            ))}
      </div>
    </section>
  )
}

export default SalesReportPage
