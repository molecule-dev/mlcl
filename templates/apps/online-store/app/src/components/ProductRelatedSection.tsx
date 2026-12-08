import { useState } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface RelatedProductCard {
  id: string | number
  name: string
  category?: string
  price?: number
  rating?: number | null
  image?: string
  images?: string[]
  thumbnails?: string[]
}

function ProductRelatedSection({
  relatedProducts = [],
}: {
  relatedProducts?: RelatedProductCard[]
}) {
  const { t } = useTranslation()
  const cm = getClassMap()
  const [favorited, setFavorited] = useState<Set<string | number>>(new Set())
  return (
    <section className={cm.cn(cm.sp('mb', 24))}>
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 8))}>
        <h2
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.textColor('foreground'),
          )}
        >
          {t('productRelatedSection.title', {}, { defaultValue: 'You May Also Like' })}
        </h2>
        <Link
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textPrimary,
            cm.textSize('sm'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
          data-mol-id="see-all-related"
          to="/search"
        >
          {t('productRelatedSection.seeAll', {}, { defaultValue: 'See All Recommendations' })}
        </Link>
      </div>
      {relatedProducts.length === 0 ? (
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))}
          data-mol-id="related-empty"
        >
          {t(
            'productRelatedSection.empty',
            {},
            { defaultValue: 'No related products to show right now.' },
          )}
        </p>
      ) : (
        <div
          className={cm.cn(
            cm.grid({ gap: 'xl' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(4),
          )}
        >
          {relatedProducts.map((p) => {
            const imgSrc =
              p.image ??
              p.thumbnails?.[0] ??
              p.images?.[0] ??
              `https://picsum.photos/seed/related-${p.id}/400/400`
            const priceCents = Number(p.price ?? 0)
            return (
              <Link key={p.id} to={`/product/${p.id}`} className={cm.cn(cm.display('contents'))}>
                <div className={cm.cn(cm.cursorPointer, 'group')}>
                  <div
                    className={cm.cn(
                      cm.sp('mb', 4),
                      cm.aspectRatio('square'),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-secondary'),
                      cm.overflow('hidden'),
                      cm.position('relative'),
                      cm.shadow('sm'),
                      cm.when({ on: 'hover' }).shadow('md'),
                      cm.transition('shadow'),
                    )}
                  >
                    <img
                      className={cm.cn(
                        cm.sp('p', 6),
                        cm.w('full'),
                        cm.h('full'),
                        cm.objectFit('contain'),
                        cm.mixBlend('multiply'),
                        cm.when({ group: 'hover' }).scale(110),
                        cm.transition('transform'),
                        cm.duration(500),
                      )}
                      src={imgSrc}
                      alt={p.name}
                    />
                    <button
                      type="button"
                      aria-label={t(
                        'productRelatedSection.favorite',
                        {},
                        { defaultValue: 'Favorite' },
                      )}
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.roundedFull,
                        cm.w(8),
                        cm.h(8),
                        cm.position('absolute'),
                        cm.offset('top', 4),
                        cm.offset('right', 4),
                        cm.bgColor('surface', 80),
                        cm.backdropBlur(),
                        cm.textColor('foreground-secondary'),
                        cm.opacity(0),
                        cm.when({ group: 'hover' }).opacity(100),
                        cm.transition('opacity'),
                      )}
                      onClick={(e) => {
                        e.preventDefault()
                        setFavorited((prev) => {
                          const next = new Set(prev)
                          if (next.has(p.id)) next.delete(p.id)
                          else next.add(p.id)
                          return next
                        })
                      }}
                    >
                      <span
                        className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
                        style={{
                          fontVariationSettings: favorited.has(p.id) ? "'FILL' 1" : "'FILL' 0",
                        }}
                      >
                        favorite
                      </span>
                    </button>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.sp('mb', 1),
                      cm.textColor('foreground'),
                    )}
                  >
                    {p.name}
                  </h3>
                  {p.category && (
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.sp('mb', 2),
                        cm.textColor('foreground-secondary'),
                      )}
                    >
                      {p.category}
                    </p>
                  )}
                  <div className={cm.flex({ align: 'center', justify: 'between' })}>
                    <span
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('black'),
                        cm.textColor('foreground'),
                        cm.tabularNumbers,
                      )}
                    >
                      {t(
                        'productRelatedSection.price',
                        { price: (priceCents / 100).toFixed(2) },
                        { defaultValue: '${{price}}' },
                      )}
                    </span>
                    {p.rating != null && (
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 1 }),
                          cm.textColor('warning'),
                          cm.scale(75),
                        )}
                      >
                        <span
                          className={cm.cn('material-symbols-outlined')}
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          star
                        </span>
                        <span
                          className={cm.cn(
                            cm.fontWeight('bold'),
                            cm.textSize('sm'),
                            cm.textColor('foreground'),
                          )}
                        >
                          {p.rating}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default ProductRelatedSection
export { ProductRelatedSection }
