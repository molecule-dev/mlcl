import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Restaurant {
  id: string
  name: string
  cuisine: string
  category: string
  description?: string
  rating: number
  review_count: number
  estimated_delivery_min: string
  delivery_fee_cents: number
  thumbnail_url?: string | null
  open?: boolean
  tags?: string[]
}

interface FeaturedRestaurantsGridProps {
  restaurants: Restaurant[]
  /** Limit cards rendered; default unlimited. */
  limit?: number
}

const CUISINE_GRADIENT: Record<string, string> = {
  Japanese: 'linear-gradient(135deg, #ec4899 0%, #f43f5e 50%, #fb923c 100%)',
  Italian: 'linear-gradient(135deg, #16a34a 0%, #dc2626 50%, #f59e0b 100%)',
  Indian: 'linear-gradient(135deg, #f59e0b 0%, #dc2626 50%, #7c2d12 100%)',
  Chinese: 'linear-gradient(135deg, #dc2626 0%, #f97316 50%, #fbbf24 100%)',
  Mexican: 'linear-gradient(135deg, #16a34a 0%, #fbbf24 50%, #dc2626 100%)',
  Thai: 'linear-gradient(135deg, #16a34a 0%, #fbbf24 50%, #f97316 100%)',
  American: 'linear-gradient(135deg, #b91c1c 0%, #f97316 50%, #fbbf24 100%)',
  default: 'linear-gradient(135deg, #e8552d 0%, #f97316 50%, #f59e0b 100%)',
}

function fmtFee(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

/**
 * Photo-rich restaurant grid card: hero thumbnail with cuisine fallback
 * gradient + bold name + chef-y description + rating + ETA + delivery fee
 * pill. Translated from online-store's StorefrontTrendingSection /
 * property-listing's PropertyImageGallery + ListingCard pattern.
 */
export function FeaturedRestaurantsGrid({ restaurants, limit }: FeaturedRestaurantsGridProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const visible = typeof limit === 'number' ? restaurants.slice(0, limit) : restaurants

  if (visible.length === 0) {
    return (
      <p
        className={cm.cn(
          cm.sp('py', 12),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
          cm.textSize('sm'),
        )}
      >
        {t(
          'featuredRestaurantsGrid.empty',
          {},
          { defaultValue: 'No restaurants available right now.' },
        )}
      </p>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.grid({ gap: 'lg' }),
        cm.gridColumns(1),
        cm.when({ from: 'sm' }).gridColumns(2),
        cm.when({ from: 'lg' }).gridColumns(3),
      )}
    >
      {visible.map((r) => {
        const gradient = CUISINE_GRADIENT[r.cuisine] ?? CUISINE_GRADIENT.default
        const open = r.open !== false
        return (
          <Link
            key={r.id}
            to={`/restaurant/${r.id}`}
            className={cm.cn(
              'group',
              cm.display('block'),
              cm.cornerRadius('2xl'),
              cm.overflow('hidden'),
              cm.bgColor('surface-container-lowest'),
              cm.when({ on: 'hover' }).shadow('2xl'),
              cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
              cm.transition('all'),
            )}
          >
            <div
              className={cm.cn(
                cm.aspectRatio([16, 9]),
                cm.position('relative'),
                cm.overflow('hidden'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              style={{ background: gradient }}
              aria-hidden="true"
            >
              {r.thumbnail_url ? (
                <img
                  src={r.thumbnail_url}
                  alt=""
                  loading="lazy"
                  className={cm.cn(
                    cm.w('full'),
                    cm.h('full'),
                    cm.objectFit('cover'),
                    cm.when({ group: 'hover' }).scale(105),
                    cm.transition('transform'),
                  )}
                />
              ) : (
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 80 }),
                    cm.textColor('white', 40),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                  )}
                >
                  restaurant
                </span>
              )}
              {!open && (
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.bgColor('foreground', 50),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 1.5),
                      cm.cornerRadius('full'),
                      cm.textSize('xs'),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.bgColor('surface'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('featuredRestaurantsGrid.closed', {}, { defaultValue: 'Closed' })}
                  </span>
                </div>
              )}
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', 3),
                  cm.offset('left', 3),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.sp('px', 2),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.bgColor('surface', 90),
                  cm.textColor('on-surface'),
                  cm.shadow('md'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 14 }),
                    cm.textColor('warning'),
                  )}
                  aria-hidden="true"
                >
                  star
                </span>
                <span className={cm.tabularNumbers}>{r.rating.toFixed(1)}</span>
                <span className={cm.cn(cm.textColor('on-surface-variant'), cm.tabularNumbers)}>
                  ({r.review_count})
                </span>
              </span>
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', 3),
                  cm.offset('right', 3),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.sp('px', 2),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.bgColor('foreground', 40),
                  cm.backdropBlur('md'),
                  cm.textColor('white'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}
                  aria-hidden="true"
                >
                  schedule
                </span>
                {t(
                  'featuredRestaurantsGrid.eta',
                  { range: r.estimated_delivery_min },
                  { defaultValue: '{{range}} min' },
                )}
              </span>
            </div>

            <div className={cm.sp('p', 4)}>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {r.cuisine}
              </p>
              <h3
                className={cm.cn(
                  cm.textSize('base'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                  cm.lineClamp(1),
                  cm.sp('mt', 0.5),
                  cm.when({ group: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {r.name}
              </h3>
              {r.description && (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.lineClamp(2),
                    cm.sp('mt', 1),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {r.description}
                </p>
              )}
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('mt', 2),
                  cm.flexWrap('wrap'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('bold'),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    r.delivery_fee_cents === 0
                      ? cm.cn(cm.bgColor('success-container'), cm.textColor('on-success-container'))
                      : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
                  )}
                >
                  {r.delivery_fee_cents === 0
                    ? t(
                        'featuredRestaurantsGrid.freeDelivery',
                        {},
                        { defaultValue: 'Free delivery' },
                      )
                    : t(
                        'featuredRestaurantsGrid.deliveryFee',
                        { fee: fmtFee(r.delivery_fee_cents) },
                        { defaultValue: '{{fee}} delivery' },
                      )}
                </span>
                {(r.tags ?? []).slice(0, 2).map((tag) => (
                  <span
                    key={tag}
                    className={cm.cn(cm.textSize({ px: 10 }), cm.textColor('on-surface-variant'))}
                  >
                    · {tag}
                  </span>
                ))}
              </div>
            </div>
          </Link>
        )
      })}
    </div>
  )
}
