/**
 * Editorial product card — gradient image splash with a category emoji,
 * "best price" pill in primary, retailer-count footer, drop badge in the
 * top-right when a drop has been detected, group-hover lift.
 *
 * Translated from coupon-deals-platform/DealCard.tsx and online-store's
 * ProductCard family — same rounded-xl shadow + group-hover lift, swapped
 * for a category-glyph splash and the Bargain-specific "from $X" / "across N
 * stores" affordances per DESIGN.md's Product Card spec.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { fmtUsd } from '../lib/unwrap.js'

export interface ProductPriceCardProduct {
  id: string
  name: string
  brand: string
  category: string
  best_price_cents: number
  list_price_cents: number
  retailer_count: number
  drop_pct?: number
  in_stock: boolean
}

export interface ProductPriceCardProps {
  product: ProductPriceCardProduct
  /** Render as a `<Link to="/products/:id">` (default true). */
  linked?: boolean
}

const CATEGORY_GLYPH: Record<string, string> = {
  Electronics: 'devices',
  Headphones: 'headphones',
  Laptops: 'laptop_mac',
  Phones: 'smartphone',
  Cameras: 'photo_camera',
  Home: 'chair',
  Kitchen: 'cooking',
  Fitness: 'fitness_center',
  Apparel: 'checkroom',
  Beauty: 'spa',
  Books: 'menu_book',
  Toys: 'toys',
  Outdoor: 'hiking',
  Gaming: 'sports_esports',
}

export function ProductPriceCard({ product, linked = true }: ProductPriceCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const glyph = CATEGORY_GLYPH[product.category] ?? 'shopping_bag'
  const dropPct = product.drop_pct ?? 0
  const hasDrop = dropPct > 0

  const inner = (
    <article
      data-mol-id={`product-card-${product.id}`}
      className={cm.cn(
        'group',
        cm.position('relative'),
        cm.display('block'),
        cm.overflow('hidden'),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 30),
        cm.transition('all'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.position('relative'),
          cm.h(40),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary-container', 40),
          cm.gradientTo('secondary-container', 30),
        )}
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize('6xl'),
            cm.textColor('primary', 70),
            cm.transition('transform'),
            cm.when({ group: 'hover' }).scale(110),
          )}
          aria-hidden="true"
          style={{ fontVariationSettings: "'FILL' 1, 'wght' 300" }}
        >
          {glyph}
        </span>

        {hasDrop && (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.position('absolute'),
              cm.offset('top', 3),
              cm.offset('right', 3),
              cm.cornerRadius('full'),
              cm.bgColor('secondary'),
              cm.textColor('on-secondary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              trending_down
            </span>
            {t('productPriceCard.drop', { pct: dropPct }, { defaultValue: '-{{pct}}%' })}
          </span>
        )}
        {!product.in_stock && (
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.position('absolute'),
              cm.offset('top', 3),
              cm.offset('left', 3),
              cm.cornerRadius('full'),
              cm.bgColor('surface'),
              cm.textColor('on-surface-variant'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
            )}
          >
            {t('productPriceCard.outOfStock', {}, { defaultValue: 'Out of stock' })}
          </span>
        )}
      </div>

      <div className={cm.cn(cm.sp('p', 4), cm.spaceBetween(2, 'vertical'))}>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {product.brand}
        </p>
        <h3
          className={cm.cn(
            cm.textSize('base'),
            cm.fontWeight('semibold'),
            cm.lineHeight('snug'),
            cm.lineClamp(2),
            cm.textColor('on-surface'),
          )}
        >
          {product.name}
        </h3>
        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'sm' }))}>
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('productPriceCard.from', {}, { defaultValue: 'from' })}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.textColor('on-surface'),
            )}
          >
            {fmtUsd(product.best_price_cents)}
          </span>
          {product.list_price_cents > product.best_price_cents && (
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.tabularNumbers,
                cm.textDecoration('line-through'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {fmtUsd(product.list_price_cents)}
            </span>
          )}
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.textSize('xs'),
            cm.sp('pt', 1),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.fontWeight('medium'))}>
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              storefront
            </span>
            {t(
              'productPriceCard.retailerCount',
              { count: product.retailer_count },
              { defaultValue: '{{count}} retailers' },
            )}
          </span>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.fontWeight('bold'),
              cm.textColor('primary'),
            )}
          >
            {t('productPriceCard.compare', {}, { defaultValue: 'Compare' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              arrow_forward
            </span>
          </span>
        </div>
      </div>
    </article>
  )

  return linked ? (
    <Link to={`/products/${product.id}`} className={cm.cn(cm.display('block'))}>
      {inner}
    </Link>
  ) : (
    inner
  )
}
