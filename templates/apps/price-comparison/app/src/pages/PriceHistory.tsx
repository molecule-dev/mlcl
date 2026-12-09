import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { PriceHistoryChart, type PriceHistoryPoint } from '../components/PriceHistoryChart.js'
import { fmtUsd } from '../lib/unwrap.js'

interface ApiHistoryPoint {
  recorded_at: string
  price: number
  source_id: string
}

interface ApiHistoryResponse {
  product?: {
    id: string
    name: string
    brand?: string | null
    best_price?: number | null
  } | null
  history?: ApiHistoryPoint[]
  stats?: { min: number; max: number; avg: number; current: number }
}

interface ApiSource {
  id: string
  name: string
  slug: string
}

const HISTORY_LABEL = (iso: string): string => {
  const d = new Date(iso)
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ]
  return `${months[d.getMonth()]} ${d.getDate()}`
}

const RETAILER_GLYPH: Record<string, string> = {
  amazon: 'shopping_cart',
  bestbuy: 'storefront',
  target: 'storefront',
  walmart: 'storefront',
  bh: 'photo_camera',
}

export function PriceHistory() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const [data, setData] = useState<ApiHistoryResponse | null>(null)
  const [perRetailer, setPerRetailer] = useState<
    Array<{ source: ApiSource; series: PriceHistoryPoint[]; dropPct: number }>
  >([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setErrorMsg(null)
    void (async () => {
      try {
        const [hRes, sRes] = await Promise.all([
          http.get(`/api/prices/history/${id}?period=1y`),
          http.get('/api/sources'),
        ])
        if (cancelled) return
        const wrapped = (hRes as { data?: ApiHistoryResponse }).data ?? {}
        setData(wrapped)
        const sources: ApiSource[] = (sRes as { data?: ApiSource[] | { data?: ApiSource[] } }).data
          ? Array.isArray((sRes as { data: unknown }).data)
            ? (sRes as { data: ApiSource[] }).data
            : ((sRes as { data: { data: ApiSource[] } }).data.data ?? [])
          : []

        const points = wrapped.history ?? []
        const perBySource: Record<string, ApiHistoryPoint[]> = {}
        for (const p of points) {
          if (!perBySource[p.source_id]) perBySource[p.source_id] = []
          perBySource[p.source_id].push(p)
        }
        const out: Array<{ source: ApiSource; series: PriceHistoryPoint[]; dropPct: number }> = []
        for (const src of sources) {
          const pts = perBySource[src.id] ?? []
          if (pts.length === 0) continue
          const grouped: Record<string, { price: number; count: number }> = {}
          for (const p of pts) {
            const lbl = HISTORY_LABEL(p.recorded_at)
            if (!grouped[lbl]) grouped[lbl] = { price: 0, count: 0 }
            grouped[lbl].price += p.price
            grouped[lbl].count += 1
          }
          const series = Object.entries(grouped).map(([label, v]) => ({
            label,
            price_cents: Math.round(v.price / Math.max(1, v.count)),
          }))
          const max = Math.max(...series.map((s) => s.price_cents))
          const min = Math.min(...series.map((s) => s.price_cents))
          const dropPct = max > 0 ? Math.round(((max - min) / max) * 100) : 0
          out.push({ source: src, series, dropPct })
        }
        setPerRetailer(out)
      } catch (_error) {
        if (!cancelled)
          setErrorMsg(
            t('priceHistory.loadFailed', {}, { defaultValue: 'Could not load price history.' }),
          )
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http, id, retryKey])

  if (loading && !data) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textCenter)} data-test="history-loading">
        {t('priceHistory.loading', {}, { defaultValue: 'Loading price history…' })}
      </div>
    )
  }
  if (errorMsg && !data?.product) {
    return (
      <div className={cm.cn(cm.sp('p', 8))} data-test="history-error">
        <LoadErrorBanner
          data-test="error-banner"
          message={errorMsg}
          onRetry={() => setRetryKey((k) => k + 1)}
          retryMolId="error-retry"
        />
      </div>
    )
  }
  if (!data?.product) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textCenter)} data-test="history-missing">
        {t('priceHistory.notFound', {}, { defaultValue: 'Product not found.' })}
      </div>
    )
  }

  const product = data.product
  const stats = data.stats
  const blendedPoints = (data.history ?? []).reduce(
    (acc: Record<string, { price: number; count: number }>, p) => {
      const lbl = HISTORY_LABEL(p.recorded_at)
      if (!acc[lbl]) acc[lbl] = { price: 0, count: 0 }
      acc[lbl].price += p.price
      acc[lbl].count += 1
      return acc
    },
    {},
  )
  const blendedSeries: PriceHistoryPoint[] = Object.entries(blendedPoints).map(([label, v]) => ({
    label,
    price_cents: Math.round(v.price / Math.max(1, v.count)),
  }))

  const insights = stats
    ? [
        {
          label: t('priceHistory.statAvg', {}, { defaultValue: 'Average (1y)' }),
          value: fmtUsd(stats.avg),
          tone: 'neutral' as const,
          glyph: 'show_chart',
        },
        {
          label: t('priceHistory.statMin', {}, { defaultValue: 'Lowest ever' }),
          value: fmtUsd(stats.min),
          tone: 'good' as const,
          glyph: 'arrow_downward',
        },
        {
          label: t('priceHistory.statMax', {}, { defaultValue: 'Highest ever' }),
          value: fmtUsd(stats.max),
          tone: 'bad' as const,
          glyph: 'arrow_upward',
        },
        {
          label: t('priceHistory.statCurrent', {}, { defaultValue: 'Current best' }),
          value: fmtUsd(stats.current),
          tone: 'good' as const,
          glyph: 'event',
        },
      ]
    : []

  return (
    <div
      className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(8, 'vertical'))}
      data-test="price-history-page"
    >
      <nav>
        <Link
          to={`/products/${product.id}`}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('primary'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_back
          </span>
          {t('priceHistory.backToProduct', {}, { defaultValue: 'Back to product' })}
        </Link>
      </nav>

      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {product.brand ?? '—'} ·{' '}
          {t('priceHistory.eyebrow', {}, { defaultValue: 'Price history deep-dive' })}
        </p>
        <h1
          data-test="history-product-name"
          className={cm.cn(
            cm.sp('mt', 1),
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {product.name}
        </h1>
        <p
          className={cm.cn(
            cm.flex({ align: 'baseline', gap: 'sm' }),
            cm.sp('mt', 2),
            cm.textSize('lg'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span>{t('priceHistory.bestNow', {}, { defaultValue: 'Best now:' })}</span>
          <span
            data-test="history-best-now"
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.letterSpacing('tighter'),
              cm.textColor('primary'),
            )}
          >
            {fmtUsd(Number(product.best_price ?? 0))}
          </span>
        </p>
      </header>

      {insights.length > 0 && (
        <div
          data-test="history-insights"
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(4),
          )}
        >
          {insights.map((ins) => (
            <div
              key={ins.label}
              className={cm.cn(
                cm.sp('p', 5),
                cm.accentCard({ tone: ins.tone === 'bad' ? 'error' : 'custom' }),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.shadow('sm'),
              )}
              style={
                ins.tone === 'bad'
                  ? undefined
                  : {
                      ['--mol-accent' as string]:
                        ins.tone === 'good' ? 'var(--color-secondary)' : 'var(--color-tertiary)',
                    }
              }
            >
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.h(9),
                  cm.w(9),
                  cm.cornerRadius('lg'),
                  ins.tone === 'good'
                    ? cm.cn(cm.bgColor('secondary', 15), cm.textColor('secondary'))
                    : ins.tone === 'bad'
                      ? cm.cn(cm.bgColor('error', 15), cm.textColor('error'))
                      : cm.cn(cm.bgColor('tertiary', 15), cm.textColor('tertiary')),
                )}
                aria-hidden="true"
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>{ins.glyph}</span>
              </span>
              <p
                className={cm.cn(
                  cm.accentCardLabel({ tone: ins.tone === 'bad' ? 'error' : 'custom' }),
                  cm.sp('mt', 3),
                )}
              >
                {ins.label}
              </p>
              <p
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {ins.value}
              </p>
            </div>
          ))}
        </div>
      )}

      <PriceHistoryChart
        points={blendedSeries}
        eyebrow={t('priceHistory.allEyebrow', {}, { defaultValue: 'All retailers blended' })}
        heading={t('priceHistory.allHeading', {}, { defaultValue: 'Best price across the market' })}
      />

      {perRetailer.length > 0 && (
        <section className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
          <header>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('tertiary'),
              )}
            >
              {t('priceHistory.byRetailerEyebrow', {}, { defaultValue: 'Per retailer' })}
            </p>
            <h2
              className={cm.cn(
                cm.sp('mt', 1),
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('priceHistory.byRetailerHeading', {}, { defaultValue: 'Who drops the deepest?' })}
            </h2>
          </header>
          <div
            data-test="history-by-retailer"
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {perRetailer.map((r) => (
              <article
                key={r.source.id}
                data-test={`history-retailer-${r.source.slug}`}
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.shadow('sm'),
                  cm.spaceBetween(3, 'vertical'),
                )}
              >
                <header className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(9),
                      cm.w(9),
                      cm.cornerRadius('lg'),
                      cm.bgColor('primary', 15),
                      cm.textColor('primary'),
                    )}
                    aria-hidden="true"
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>
                      {RETAILER_GLYPH[r.source.slug] ?? 'storefront'}
                    </span>
                  </span>
                  <p
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('extrabold'),
                      cm.textColor('on-surface'),
                      cm.letterSpacing('tight'),
                    )}
                  >
                    {r.source.name}
                  </p>
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.sp('ml', 'auto'),
                      cm.cornerRadius('full'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      r.dropPct >= 15
                        ? cm.cn(cm.bgColor('secondary', 15), cm.textColor('secondary'))
                        : cm.cn(cm.bgColor('tertiary', 15), cm.textColor('tertiary')),
                    )}
                  >
                    -{r.dropPct}%
                  </span>
                </header>
                <PriceHistoryChart points={r.series} />
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
