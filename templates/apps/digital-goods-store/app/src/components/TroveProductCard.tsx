import type { MouseEvent } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { addToCart } from '../lib/cart.js'

/**
 * Bespoke product card for Trove — 16:10 cover image, file-type badge,
 * tabular price, hover-lift (translateY(-2px)) per DESIGN.md "Product Card"
 * spec. Pricing badge variants: free / paid / pwyw.
 *
 * Translated from online-store/ArrivalCard.tsx + the §2.x grid card recipe.
 */

export interface TroveProduct {
  id: string
  slug: string
  name: string
  /** Short tagline. */
  description?: string
  /** Cover image URL. */
  coverImage?: string
  /** Price in cents. 0 means free. */
  priceCents: number
  /** Optional original price in cents (shows strikethrough). */
  originalPriceCents?: number
  /** "free" | "paid" | "pwyw". */
  pricingModel?: 'free' | 'paid' | 'pwyw'
  /** File type label, e.g. "PDF", "ZIP", "FIGMA". */
  fileType?: string
  /** Total sales counter for storefront badges. */
  totalSales?: number
  /** Optional "NEW" / "SALE" / custom badge label. */
  badge?: 'new' | 'sale' | 'bestseller'
}

interface TroveProductCardProps {
  product: TroveProduct
  /** Link target prefix; defaults to /shop/{slug}. */
  hrefPrefix?: string
}

function formatPrice(cents: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100)
}

const BADGE_STYLES: Record<NonNullable<TroveProduct['badge']>, string> = {
  get new() {
    return getClassMap().cn(
      getClassMap().bgColor('success-container'),
      getClassMap().textColor('on-success-container'),
    )
  },
  get sale() {
    return getClassMap().cn(getClassMap().bgColor('primary'), getClassMap().textColor('on-primary'))
  },
  get bestseller() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary-container'),
      getClassMap().textColor('on-secondary-container'),
    )
  },
}

export default function TroveProductCard({ product, hrefPrefix = '/shop' }: TroveProductCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const href = `${hrefPrefix}/${product.slug}`
  const isFree = product.pricingModel === 'free' || product.priceCents === 0
  const isPwyw = product.pricingModel === 'pwyw'

  const handleAddToCart = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    addToCart({
      productId: product.id,
      productSlug: product.slug,
      name: product.name,
      coverImage: product.coverImage ?? null,
      fileType: product.fileType ?? null,
      priceCents: product.priceCents,
      originalPriceCents: product.originalPriceCents,
      quantity: 1,
    })
  }

  return (
    <article
      data-testid="product-card"
      data-product-slug={product.slug}
      className={cm.cn(
        'group',
        cm.bgColor('surface'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.overflow('hidden'),
        cm.transition('all'),
        cm.duration(300),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.position('relative'),
      )}
    >
      <Link to={href} aria-label={product.name} className={cm.cn(cm.display('block'))}>
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.bgColor('bg-secondary'),
            cm.overflow('hidden'),
          )}
          style={{ aspectRatio: '16 / 10' }}
        >
          {product.coverImage ? (
            <img
              src={product.coverImage}
              alt={product.name}
              className={cm.cn(
                cm.w('full'),
                cm.h('full'),
                cm.objectFit('cover'),
                cm.transition('transform'),
                cm.duration(500),
                cm.when({ group: 'hover' }).scale(105),
              )}
            />
          ) : (
            <div
              className={cm.cn(
                cm.w('full'),
                cm.h('full'),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary-light'),
                cm.gradientTo('accent-light'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                style={{ fontSize: 56 }}
              >
                {isPwyw ? 'volunteer_activism' : 'inventory_2'}
              </span>
            </div>
          )}
          {product.badge && (
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.roundedFull,
                cm.fontWeight('bold'),
                cm.position('absolute'),
                cm.offset('top', 3),
                cm.offset('left', 3),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                BADGE_STYLES[product.badge],
              )}
            >
              {t(
                `troveProductCard.badge.${product.badge}`,
                {},
                { defaultValue: product.badge.toUpperCase() },
              )}
            </span>
          )}
          {product.fileType && (
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.position('absolute'),
                cm.offset('bottom', 3),
                cm.offset('right', 3),
                cm.textSize({ px: 10 }),
                cm.fontWeight('medium'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.cornerRadius('md'),
                cm.bgColor('foreground', 60),
                cm.textColor('white'),
              )}
              style={{ fontFamily: 'var(--font-family-mono)' }}
            >
              {product.fileType}
            </span>
          )}
        </div>
        <div className={cm.cn(cm.sp('p', 5))}>
          <h3
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.sp('mb', 1),
              cm.textColor('on-surface'),
              cm.lineClamp(1),
              cm.when({ group: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {product.name}
          </h3>
          {product.description && (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mb', 4),
                cm.textColor('on-surface-variant'),
                cm.lineClamp(2),
              )}
            >
              {product.description}
            </p>
          )}
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
            <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'xs' }))}>
              {isFree ? (
                <span
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.roundedFull,
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.bgColor('info-light'),
                    cm.textColor('info'),
                  )}
                >
                  {t('troveProductCard.free', {}, { defaultValue: 'Free' })}
                </span>
              ) : isPwyw ? (
                <span
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.roundedFull,
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.bgColor('accent-light'),
                    cm.textColor('accent'),
                  )}
                >
                  {t('troveProductCard.pwyw', {}, { defaultValue: 'Pay what you want' })}
                </span>
              ) : (
                <>
                  <span
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatPrice(product.priceCents)}
                  </span>
                  {product.originalPriceCents &&
                    product.originalPriceCents > product.priceCents && (
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.textDecoration('line-through'),
                          cm.textColor('on-surface-variant'),
                        )}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {formatPrice(product.originalPriceCents)}
                      </span>
                    )}
                </>
              )}
            </div>
            {product.totalSales && product.totalSales > 0 && (
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                  download
                </span>
                {t(
                  'troveProductCard.salesCount',
                  { count: product.totalSales },
                  { defaultValue: '{{count}} sales' },
                )}
              </span>
            )}
          </div>
        </div>
      </Link>
      <div className={cm.cn(cm.sp('px', 5), cm.sp('pb', 5))}>
        <button
          type="button"
          onClick={handleAddToCart}
          data-testid="card-add-to-cart"
          aria-label={t('troveProductCard.addToCart', {}, { defaultValue: 'Add to cart' })}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.gap(2),
            cm.w('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('lg'),
            cm.when({ on: 'hover' }).bgColor('primary-hover'),
            cm.transition('colors'),
          )}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
            shopping_cart
          </span>
          {isFree
            ? t('troveProductCard.getFree', {}, { defaultValue: 'Get for free' })
            : t('troveProductCard.addToCart', {}, { defaultValue: 'Add to cart' })}
        </button>
      </div>
    </article>
  )
}

export { TroveProductCard }
