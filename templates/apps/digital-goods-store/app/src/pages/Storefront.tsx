import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'
import type { TroveProduct } from '../components/TroveProductCard.js'
import { TroveProductCard } from '../components/TroveProductCard.js'

interface ApiProduct {
  id: string
  slug: string
  name: string
  description?: string
  price_cents: number
  original_price_cents?: number
  pricing_model?: 'free' | 'paid' | 'pwyw'
  file_type?: string
  cover_image?: string
  total_sales?: number
  badge?: 'new' | 'sale' | 'bestseller'
  category?: string
}

const CATEGORIES = ['All', 'UI Kits', 'Icons', 'Fonts', 'eBooks', 'Templates', 'Brushes']

function unwrap(res: unknown): ApiProduct[] {
  if (Array.isArray(res)) return res as ApiProduct[]
  if (res && typeof res === 'object' && 'data' in res) {
    const data = (res as { data: unknown }).data
    if (Array.isArray(data)) return data as ApiProduct[]
    // useHttpClient wraps API JSON in `{ data: <json>, status, ... }`,
    // and our API returns `{ data: [...] }`, so peel the second layer.
    if (data && typeof data === 'object' && 'data' in (data as Record<string, unknown>)) {
      const inner = (data as { data: unknown }).data
      if (Array.isArray(inner)) return inner as ApiProduct[]
    }
  }
  return []
}

function toCardProps(p: ApiProduct): TroveProduct {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description,
    coverImage: p.cover_image,
    priceCents: p.price_cents,
    originalPriceCents: p.original_price_cents,
    pricingModel: p.pricing_model,
    fileType: p.file_type,
    totalSales: p.total_sales,
    badge: p.badge,
  }
}

export function Storefront() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [products, setProducts] = useState<ApiProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState('All')

  useEffect(() => {
    setLoading(true)
    setError(null)
    http
      .get('/api/products')
      .then((res) => {
        setProducts(unwrap(res))
      })
      .catch((err: unknown) =>
        setError(
          err instanceof Error
            ? err.message
            : t('storefront.loadError', {}, { defaultValue: 'Failed to load products' }),
        ),
      )
      .finally(() => setLoading(false))
  }, [http, t])

  const filtered = products
    .filter((p) => activeCategory === 'All' || p.category === activeCategory)
    .filter(
      (p) =>
        !search ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.description ?? '').toLowerCase().includes(search.toLowerCase()),
    )

  return (
    <div className={cm.cn(cm.page, cm.flex({ direction: 'col' }), cm.minH('screen'))}>
      <Header />
      <main
        className={cm.cn(
          cm.mxAuto,
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.w('full'),
          cm.maxW({ px: 1200 }),
        )}
      >
        <div className={cm.cn(cm.sp('mb', 10))}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary-dark'),
            )}
          >
            {t('storefront.eyebrow', {}, { defaultValue: 'Storefront' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('bold'),
              cm.sp('mt', 2),
              cm.textColor('on-surface'),
            )}
          >
            {t('storefront.title', {}, { defaultValue: 'Discover handmade digital goods' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.sp('mt', 2),
              cm.textColor('on-surface-variant'),
              cm.maxW('2xl'),
            )}
          >
            {t(
              'storefront.subtitle',
              {},
              {
                defaultValue:
                  'UI kits, fonts, ebooks, and more — sold directly by the indie creators who made them.',
              },
            )}
          </p>
        </div>

        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.sp('mb', 8),
            cm.flexWrap('wrap'),
          )}
        >
          <div className={cm.cn(cm.position('relative'), cm.flexFactor(1), cm.minW({ px: 240 }))}>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
              )}
            >
              search
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(
                'storefront.searchPlaceholder',
                { appName: APP_NAME },
                { defaultValue: 'Search {{appName}}…' },
              )}
              aria-label={t('storefront.searchAria', {}, { defaultValue: 'Search products' })}
              className={cm.cn(
                cm.sp('pl', 10),
                cm.sp('pr', 5),
                cm.sp('py', 3),
                cm.w('full'),
                cm.roundedFull,
                cm.bgColor('bg-secondary'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).borderColor('primary'),
              )}
            />
          </div>
        </div>

        <div className={cm.cn(cm.flex({ gap: 'xs' }), cm.sp('mb', 10), cm.flexWrap('wrap'))}>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.roundedFull,
                cm.transition('colors'),
                activeCategory === cat
                  ? cm.cn(
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.shadow('sm'),
                      cm.shadowColor('primary', 30),
                    )
                  : cm.cn(
                      cm.bgColor('bg-secondary'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('primary-light'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                    ),
              )}
            >
              {t(
                `storefront.cat.${cat.replace(/\s+/g, '').toLowerCase()}`,
                {},
                { defaultValue: cat },
              )}
            </button>
          ))}
        </div>

        {loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : error ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p>
        ) : filtered.length === 0 ? (
          <div className={cm.cn(cm.sp('py', 16), cm.textAlign('center'))}>
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
              style={{ fontSize: 56 }}
            >
              inventory_2
            </span>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('semibold'),
                cm.sp('mt', 4),
                cm.textColor('on-surface'),
              )}
            >
              {t('storefront.empty', {}, { defaultValue: 'Nothing matches yet' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 2),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'storefront.emptyHint',
                {},
                { defaultValue: 'Try a different category or clear the search.' },
              )}
            </p>
          </div>
        ) : (
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {filtered.map((p) => (
              <TroveProductCard key={p.id} product={toCardProps(p)} />
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default Storefront
