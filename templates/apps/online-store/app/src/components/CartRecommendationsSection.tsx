import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface RecommendationProduct {
  id: string
  name: string
  price: number | string
  thumbnails?: string[]
}

function toCurrency(price: number | string | null | undefined): string {
  const cents = typeof price === 'string' ? Number.parseFloat(price) : (price ?? 0)
  if (!Number.isFinite(cents)) return '0.00'
  return (cents / 100).toFixed(2)
}

function CartRecommendationsSection() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [products, setProducts] = useState<RecommendationProduct[]>([])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await http.get('/api/storefront/bestsellers?limit=4')
        const body = (res as { data?: unknown })?.data ?? res
        const list = Array.isArray(body)
          ? (body as RecommendationProduct[])
          : ((body as { data?: RecommendationProduct[] })?.data ?? [])
        if (!cancelled) setProducts(list.slice(0, 4))
      } catch (_error) {
        // Best-effort recommendations — network or parse failure silently falls back to empty list
        if (!cancelled) setProducts([])
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http])

  if (products.length === 0) return null

  return (
    <section className={cm.cn(cm.sp('mt', 24))}>
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 8))}>
        <h2
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.textColor('foreground'),
          )}
        >
          {t('cartRecommendations.heading', {}, { defaultValue: 'You May Also Like' })}
        </h2>
        <Link
          className={cm.cn(
            cm.textPrimary,
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
          to="/search"
        >
          {t('cartRecommendations.viewAll', {}, { defaultValue: 'View All Recommendations' })}
        </Link>
      </div>
      <div
        className={cm.cn(
          cm.grid({ cols: 1, gap: 'lg' }),
          cm.when({ from: 'sm' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(4),
        )}
      >
        {products.map((p) => (
          <Link
            key={p.id}
            to={`/product/${p.id}`}
            className={cm.cn(
              cm.display('block'),
              cm.bgColor('surface'),
              cm.cornerRadius('lg'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.overflow('hidden'),
              cm.when({ on: 'hover' }).shadow('md'),
              cm.transition('shadow'),
            )}
          >
            <div
              className={cm.cn(
                cm.aspectRatio('square'),
                cm.bgColor('surface-secondary'),
                cm.overflow('hidden'),
              )}
            >
              {p.thumbnails && p.thumbnails[0] ? (
                <img
                  alt={p.name}
                  src={p.thumbnails[0]}
                  className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                />
              ) : null}
            </div>
            <div className={cm.cn(cm.sp('p', 4), cm.stack(1))}>
              <h4
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.textColor('foreground'),
                  cm.lineClamp(2),
                )}
              >
                {p.name}
              </h4>
              <p className={cm.cn(cm.textPrimary, cm.fontWeight('bold'), cm.textSize('base'))}>
                ${toCurrency(p.price)}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}

export default CartRecommendationsSection
export { CartRecommendationsSection }
