import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { ProductPriceCard, type ProductPriceCardProduct } from '../components/ProductPriceCard.js'
import { unwrapList } from '../lib/unwrap.js'

interface ApiTrendingDrop {
  productId: string
  drop: number
  dropPercent: number
  currentPrice: number
  highPrice: number
  product: {
    id: string
    name: string
    brand?: string
    category?: string
    best_price?: number
    price?: number
  } | null
}

const dropToCard = (d: ApiTrendingDrop): ProductPriceCardProduct | null => {
  const p = d.product
  if (!p) return null
  return {
    id: p.id,
    name: p.name,
    brand: p.brand ?? '—',
    category: p.category ?? '—',
    best_price_cents: d.currentPrice,
    list_price_cents: d.highPrice,
    retailer_count: 5,
    drop_pct: Math.round(d.dropPercent),
    in_stock: true,
  }
}

export function Deals() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [deals, setDeals] = useState<ProductPriceCardProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setErrorMsg(null)
    void (async () => {
      try {
        const res = await http.get('/api/prices/trends/drops?limit=20&days=60')
        if (cancelled) return
        const drops = unwrapList<ApiTrendingDrop>(res)
        setDeals(drops.map(dropToCard).filter((x): x is ProductPriceCardProduct => x !== null))
      } catch (_error) {
        if (!cancelled)
          setErrorMsg(t('deals.loadFailed', {}, { defaultValue: 'Could not load live drops.' }))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [http, retryKey, t])

  const sorted = [...deals].sort((a, b) => (b.drop_pct ?? 0) - (a.drop_pct ?? 0))
  const hottest = sorted[0]

  return (
    <div
      className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(8, 'vertical'))}
      data-test="deals-page"
    >
      <header
        className={cm.cn(
          cm.sp('p', 8),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.gradientDirection('br'),
          cm.gradientFrom('error'),
          cm.gradientTo('primary'),
          cm.textColor('on-primary'),
        )}
      >
        <div
          className={cm.cn(cm.position('relative'), cm.spaceBetween(4, 'vertical'), cm.maxW('2xl'))}
        >
          <p
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
              local_fire_department
            </span>
            {t('deals.eyebrow', {}, { defaultValue: 'Trending drops' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight('tight'),
            )}
          >
            {t('deals.heading', {}, { defaultValue: 'Hottest drops right now' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.textColor('on-primary', 85),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'deals.subheading',
              {},
              {
                defaultValue:
                  'Live, retailer-verified price drops — sorted by deepest discount. Jump in fast, the deepest cuts evaporate within hours.',
              },
            )}
          </p>
          <div
            data-test="deals-summary"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
            )}
          >
            {hottest && (
              <span
                className={cm.cn(
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                )}
              >
                {t(
                  'deals.hottest',
                  { name: hottest.brand, pct: hottest.drop_pct ?? 0 },
                  { defaultValue: 'Hottest: {{name}} {{pct}}% off' },
                )}
              </span>
            )}
            <span
              className={cm.cn(
                cm.cornerRadius('full'),
                cm.bgColor('secondary'),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textColor('on-secondary'),
              )}
            >
              {t(
                'deals.totalCount',
                { count: deals.length },
                { defaultValue: '{{count}} live drops' },
              )}
            </span>
          </div>
        </div>
      </header>

      {errorMsg ? (
        <LoadErrorBanner
          data-test="error-banner"
          message={errorMsg}
          onRetry={() => setRetryKey((k) => k + 1)}
          retryMolId="error-retry"
        />
      ) : sorted.length === 0 ? (
        <div
          data-test="deals-empty"
          className={cm.cn(
            cm.sp('p', 12),
            cm.textCenter,
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.textColor('on-surface-variant'),
          )}
        >
          {loading
            ? t('deals.loading', {}, { defaultValue: 'Loading deals…' })
            : t('deals.empty', {}, { defaultValue: 'No live drops right now — try again soon.' })}
        </div>
      ) : (
        <div
          data-test="deals-grid"
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
            cm.when({ from: 'xl' }).gridColumns(4),
          )}
        >
          {sorted.map((p) => (
            <ProductPriceCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  )
}
