import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface FeaturedProduct {
  id: string
  name: string
  brand: string
  category: string
  size: string
  price_cents: number
  unit_price_cents?: number
  unit_label?: string
  in_stock?: boolean
  rating?: number
  review_count?: number
  thumbnail_url?: string | null
  badges?: ReadonlyArray<'organic' | 'sale' | 'new' | 'local'>
}

interface FeaturedProductsGridProps {
  products: ReadonlyArray<FeaturedProduct>
  /** Grid density preset. `2-3-5` is the default Shop grid; `2-3-4` is the
   * featured-row preset (one fewer column at xl). */
  cols?: '2-3-5' | '2-3-4'
  /** Called when the user taps the floating add chip on a card. */
  onAdd?: (productId: string) => void
}

const CATEGORY_GRADIENT: Record<string, string> = {
  produce: 'linear-gradient(135deg, var(--color-success) 0%, var(--color-gradient-end) 100%)',
  dairy: 'linear-gradient(135deg, #fef9c3 0%, #fde68a 100%)',
  bakery: 'linear-gradient(135deg, #fed7aa 0%, #f59e0b 100%)',
  meat: 'linear-gradient(135deg, #fda4af 0%, #e11d48 100%)',
  pantry: 'linear-gradient(135deg, #fde68a 0%, #d97706 100%)',
  frozen: 'linear-gradient(135deg, #bae6fd 0%, #0284c7 100%)',
  beverages: 'linear-gradient(135deg, #c7d2fe 0%, #6366f1 100%)',
  household: 'linear-gradient(135deg, #e9d5ff 0%, #9333ea 100%)',
  default: 'linear-gradient(135deg, var(--color-primary-light) 0%, var(--color-primary) 100%)',
}

const BADGE_LABEL: Record<string, { label: string; cls: string }> = {
  organic: {
    label: 'Organic',
    get cls() {
      return getClassMap().cn(
        getClassMap().bgColor('success-container'),
        getClassMap().textColor('on-success-container'),
      )
    },
  },
  sale: {
    label: 'Sale',
    get cls() {
      return getClassMap().cn(
        getClassMap().bgColor('error-container'),
        getClassMap().textColor('on-error-container'),
      )
    },
  },
  new: {
    label: 'New',
    get cls() {
      return getClassMap().cn(
        getClassMap().bgColor('info-container'),
        getClassMap().textColor('on-info-container'),
      )
    },
  },
  local: {
    label: 'Local',
    get cls() {
      return getClassMap().cn(
        getClassMap().bgColor('primary'),
        getClassMap().textColor('on-primary'),
      )
    },
  },
}

function fmt(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

/**
 * Editorial 5-column product grid (3 on tablet, 2 on mobile). Each card
 * has a category-gradient image well, stacked badges (organic/sale/new),
 * brand · name · size, prominent price, and a floating round add chip.
 *
 * Translated from food-delivery/FeaturedRestaurantsGrid.tsx, retuned to
 * grocery product semantics with the Bushel category palette.
 */
export function FeaturedProductsGrid({
  products,
  cols = '2-3-5',
  onAdd,
}: FeaturedProductsGridProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const gridCls =
    cols === '2-3-4'
      ? cm.cn(
          cm.display('grid'),
          cm.gridColumns(2),
          cm.when({ from: 'sm' }).gridColumns(3),
          cm.when({ from: 'lg' }).gridColumns(4),
          cm.gap(4),
        )
      : cm.cn(
          cm.display('grid'),
          cm.gridColumns(2),
          cm.when({ from: 'sm' }).gridColumns(3),
          cm.when({ from: 'lg' }).gridColumns(4),
          cm.when({ from: 'xl' }).gridColumns(5),
          cm.gap(4),
        )

  if (products.length === 0) return null

  return (
    <div className={gridCls}>
      {products.map((p) => {
        const gradient = CATEGORY_GRADIENT[p.category] ?? CATEGORY_GRADIENT.default
        const inStock = p.in_stock !== false
        const badges = (p.badges ?? []).slice(0, 2)
        return (
          <div
            key={p.id}
            className={cm.cn(
              'group',
              cm.position('relative'),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.when({ on: 'hover' }).shadow('lg'),
              cm.when({ on: 'hover' }).translateY(-0.5),
              cm.transition('all'),
              cm.overflow('hidden'),
            )}
          >
            <Link to={`/product/${p.id}`} className={cm.display('block')}>
              <div
                className={cm.cn(
                  cm.aspectRatio('square'),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                )}
                style={{ background: gradient }}
                aria-hidden="true"
              >
                {p.thumbnail_url ? (
                  <img
                    src={p.thumbnail_url}
                    alt={p.name}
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
                      cm.textSize({ px: 60 }),
                      cm.textColor('white', 60),
                    )}
                  >
                    shopping_basket
                  </span>
                )}
                {!inStock && (
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.inset(0),
                      cm.bgColor('foreground', 55),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.cornerRadius('full'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.bgColor('surface'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t('featuredProductsGrid.outOfStock', {}, { defaultValue: 'Out of stock' })}
                    </span>
                  </div>
                )}
                {badges.length > 0 && (
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 2),
                      cm.offset('left', 2),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.gap(1),
                    )}
                  >
                    {badges.map((b) => {
                      const meta = BADGE_LABEL[b]
                      if (!meta) return null
                      return (
                        <span
                          key={b}
                          className={cm.cn(
                            cm.sp('px', 2),
                            cm.sp('py', 0.5),
                            cm.cornerRadius('default'),
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.shadow('sm'),
                            meta.cls,
                          )}
                        >
                          {t(`featuredProductsGrid.badge.${b}`, {}, { defaultValue: meta.label })}
                        </span>
                      )
                    })}
                  </div>
                )}
                {p.rating != null && (
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 2),
                      cm.offset('right', 2),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.bgColor('surface', 95),
                      cm.textColor('on-surface'),
                      cm.shadow('sm'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 12 }),
                        cm.textColor('warning'),
                      )}
                      aria-hidden="true"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      star
                    </span>
                    <span className={cm.tabularNumbers}>{p.rating.toFixed(1)}</span>
                  </span>
                )}
              </div>

              <div className={cm.sp('p', 3)}>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.textTruncate,
                  )}
                >
                  {p.brand}
                </p>
                <h3
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                    cm.lineClamp(2),
                    cm.sp('mt', 0.5),
                    cm.when({ group: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                  style={{ fontFamily: 'DM Sans, sans-serif' }}
                >
                  {p.name}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 0.5),
                  )}
                >
                  {p.size}
                </p>
                <div
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.display('flex'),
                    cm.alignItems('baseline'),
                    cm.gap(2),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('black'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface'),
                    )}
                    style={{ fontFamily: 'DM Sans, sans-serif' }}
                  >
                    {fmt(p.price_cents)}
                  </span>
                  {p.unit_price_cents && p.unit_label && (
                    <span
                      className={cm.cn(cm.textSize({ px: 10 }), cm.textColor('on-surface-variant'))}
                    >
                      {fmt(p.unit_price_cents)}/{p.unit_label}
                    </span>
                  )}
                </div>
              </div>
            </Link>

            {inStock && onAdd && (
              <button
                type="button"
                onClick={() => onAdd(p.id)}
                aria-label={t(
                  'featuredProductsGrid.addAria',
                  { name: p.name },
                  { defaultValue: 'Add {{name}} to cart' },
                )}
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('bottom', 3),
                  cm.offset('right', 3),
                  cm.w(9),
                  cm.h(9),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('md'),
                  cm.when({ on: 'hover' }).bgColor('primary', 90),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                  add
                </span>
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
