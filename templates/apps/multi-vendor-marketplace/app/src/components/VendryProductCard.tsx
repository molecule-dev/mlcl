import { useState } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface VendryProduct {
  id: string
  name: string
  /** Price in cents (preferred). */
  price_cents?: number
  /** Optional original price for sale display, in cents. */
  original_price_cents?: number
  image_url?: string
  rating?: number
  review_count?: number
  vendor_id?: string
  vendor_slug?: string
  vendor_name?: string
  vendor_verified?: boolean
  on_sale?: boolean
  badge?: string
}

interface VendryProductCardProps {
  product: VendryProduct
}

function formatCents(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(cents / 100)
}

/**
 * Marketplace product card with vendor attribution pill, sale badge,
 * favorite-on-hover, and elevation hover. Vendor pill uses the violet
 * info token (matches DESIGN.md vendor color #7c3aed).
 *
 * Translated from online-store's CategoryProductCard.tsx.
 */
export function VendryProductCard({ product }: VendryProductCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [favorited, setFavorited] = useState(false)

  const seed = product.id || product.name || 'product'
  const image = product.image_url ?? `https://picsum.photos/seed/vendry-${seed}/600/750`
  const ratingRounded = product.rating ? Math.round(product.rating * 10) / 10 : null
  const reviewCount = product.review_count ?? 0
  const priceCents = product.price_cents ?? 0
  const originalCents = product.original_price_cents
  const onSale = Boolean(product.on_sale && originalCents && originalCents > priceCents)

  const productHref = `/products/${product.id}`
  const vendorHref = product.vendor_slug ? `/vendors/${product.vendor_slug}` : null

  return (
    <article
      className={cm.cn(
        'group',
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
        cm.bgColor('surface'),
        cm.transition('all'),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.when({ on: 'hover' }).translateY(-0.5),
      )}
    >
      <Link to={productHref} aria-label={product.name} className={cm.display('block')}>
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.aspectRatio([4, 5]),
            cm.overflow('hidden'),
            cm.bgColor('surface-container-low'),
          )}
        >
          <img
            src={image}
            alt={product.name}
            className={cm.cn(
              cm.w('full'),
              cm.h('full'),
              cm.objectFit('cover'),
              cm.transition('transform'),
              cm.duration(500),
              cm.when({ group: 'hover' }).scale(105),
            )}
            loading="lazy"
          />
          {(onSale || product.badge) && (
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.position('absolute'),
                cm.offset('left', 0),
                cm.offset('top', 0),
                cm.cornerRadius('xl', 'bottom-right'),
                cm.bgColor('error'),
                cm.textColor('on-error'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {product.badge ?? t('vendryProductCard.saleBadge', {}, { defaultValue: 'Sale' })}
            </span>
          )}
        </div>
      </Link>
      <button
        type="button"
        onClick={() => setFavorited((f) => !f)}
        aria-pressed={favorited}
        aria-label={t('vendryProductCard.favoriteAria', {}, { defaultValue: 'Save to favorites' })}
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('p', 2),
          cm.minH({ px: 40 }),
          cm.minW({ px: 40 }),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', 3),
          cm.offset('top', 3),
          cm.bgColor('surface', 90),
          cm.backdropBlur('md'),
          cm.shadow('sm'),
          cm.when({ on: 'hover' }).bgColor('surface'),
          cm.transition('colors'),
        )}
      >
        <span
          className="material-symbols-outlined"
          style={{
            fontVariationSettings: favorited ? "'FILL' 1" : "'FILL' 0",
            color: favorited ? 'var(--color-primary)' : 'var(--color-on-surface-variant)',
          }}
          aria-hidden
        >
          favorite
        </span>
      </button>
      <div className={cm.cn(cm.sp('p', 4), cm.stack(2))}>
        {(product.vendor_name || vendorHref) && (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('info'))}
              style={{ fontSize: '14px' }}
              aria-hidden
            >
              storefront
            </span>
            {vendorHref ? (
              <Link
                to={vendorHref}
                className={cm.cn(
                  cm.textColor('sky-700'),
                  cm.when({ dark: true }).textColor('info'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.textTruncate,
                )}
                onClick={(e) => e.stopPropagation()}
              >
                {product.vendor_name}
              </Link>
            ) : (
              <span
                className={cm.cn(
                  cm.textColor('sky-700'),
                  cm.when({ dark: true }).textColor('info'),
                  cm.textTruncate,
                )}
              >
                {product.vendor_name}
              </span>
            )}
            {product.vendor_verified && (
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('secondary'))}
                style={{ fontSize: '14px', fontVariationSettings: "'FILL' 1" }}
                aria-label={t(
                  'vendryProductCard.verified',
                  {},
                  { defaultValue: 'Verified vendor' },
                )}
              >
                verified
              </span>
            )}
          </div>
        )}
        <Link to={productHref} className={cm.display('block')}>
          <h3
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('base'),
              cm.textColor('on-surface'),
              cm.lineClamp(1),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {product.name}
          </h3>
        </Link>
        {ratingRounded !== null && (
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.textSize('xs'))}>
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('warning'))}
              style={{ fontSize: '14px', fontVariationSettings: "'FILL' 1" }}
              aria-hidden
            >
              star
            </span>
            <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
              {ratingRounded.toFixed(1)}
            </span>
            <span className={cm.textColor('on-surface-variant')}>
              {t(
                'vendryProductCard.reviewCount',
                { count: reviewCount },
                { defaultValue: '({{count}})' },
              )}
            </span>
          </div>
        )}
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mt', 1))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('lg'),
              cm.textColor('on-surface'),
              cm.tabularNumbers,
              onSale && cm.textColor('error'),
            )}
          >
            {formatCents(priceCents)}
          </span>
          {onSale && originalCents && (
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.tabularNumbers,
                cm.textDecoration('line-through'),
              )}
            >
              {formatCents(originalCents)}
            </span>
          )}
        </div>
      </div>
    </article>
  )
}

export default VendryProductCard
