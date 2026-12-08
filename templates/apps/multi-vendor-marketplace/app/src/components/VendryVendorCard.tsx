import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface VendryVendor {
  id: string
  slug: string
  name: string
  /** Short tagline / category. */
  tagline?: string
  /** Avatar / shop logo. */
  avatar_url?: string
  /** Hero / banner image. */
  banner_url?: string
  rating?: number
  product_count?: number
  total_sales?: number
  verified?: boolean
  featured?: boolean
  location?: string
}

interface VendryVendorCardProps {
  vendor: VendryVendor
  /** Optional callback when the follow toggle fires. */
  onFollow?: (vendor: VendryVendor) => void
  /** Compact variant: hides banner and stretches less. */
  compact?: boolean
}

/**
 * Vendor attribution card — banner + circular avatar overlap, verified
 * checkmark, stats row (products | rating | sales), vendor accent bar.
 *
 * Bespoke to the marketplace cluster — no direct sibling, but the
 * structural treatment borrows from property-listing AgentProfileHero
 * and online-store CategoryCard.
 */
export function VendryVendorCard({ vendor, onFollow, compact = false }: VendryVendorCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const seed = vendor.id || vendor.slug || vendor.name
  const banner =
    vendor.banner_url ?? `https://picsum.photos/seed/vendry-vendor-${seed}-banner/600/240`
  const avatar =
    vendor.avatar_url ?? `https://picsum.photos/seed/vendry-vendor-${seed}-avatar/120/120`
  const productCount = vendor.product_count ?? 0
  const totalSales = vendor.total_sales ?? 0

  return (
    <article
      className={cm.cn(
        cm.accentCard({ tone: 'info' }),
        'group',
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('info', undefined, 20),
        cm.bgColor('surface'),
        cm.transition('all'),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.when({ on: 'hover' }).translateY(-0.5),
      )}
    >
      {!compact && (
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.aspectRatio([5, 2]),
            cm.overflow('hidden'),
            cm.bgColor('info', 10),
          )}
        >
          <img
            src={banner}
            alt=""
            className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
            loading="lazy"
          />
          {/* Fade the banner's bottom edge into the card surface: the name +
              FEATURED row straddles this edge (-mt-10), so its dark text needs
              a light field here, not a tinted one (WAVE-3 contrast fix). */}
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0, 'x'),
              cm.offset('bottom', 0),
              cm.h(16),
              cm.gradientDirection('t'),
              cm.gradientFrom('surface'),
              cm.gradientVia('surface', 80),
              cm.gradientTo('transparent'),
            )}
            aria-hidden
          />
        </div>
      )}
      <div
        className={cm.cn(
          cm.sp('p', 5),
          cm.stack(3),
          compact ? '' : cm.cn(cm.sp('mt', -10), cm.position('relative')),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'start', gap: 'md' }))}>
          <div className={cm.cn(cm.position('relative'), cm.flexShrink(0))}>
            <img
              src={avatar}
              alt={vendor.name}
              className={cm.cn(
                cm.h(14),
                cm.w(14),
                cm.cornerRadius('2xl'),
                cm.objectFit('cover'),
                cm.ring(4),
                cm.ringColor('surface'),
                cm.bgColor('surface'),
              )}
              loading="lazy"
            />
            {vendor.verified && (
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.position('absolute'),
                  cm.offset('bottom', -1),
                  cm.offset('right', -1),
                  cm.textColor('secondary'),
                  cm.bgColor('surface'),
                  cm.cornerRadius('full'),
                )}
                style={{ fontSize: '20px', fontVariationSettings: "'FILL' 1" }}
                aria-label={t('vendryVendorCard.verified', {}, { defaultValue: 'Verified vendor' })}
              >
                verified
              </span>
            )}
          </div>
          <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
            <Link
              to={`/vendors/${vendor.slug}`}
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).textColor('info'),
                cm.transition('colors'),
                cm.display('block'),
                cm.textTruncate,
              )}
            >
              {vendor.name}
            </Link>
            {vendor.tagline && (
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.textTruncate,
                )}
              >
                {vendor.tagline}
              </p>
            )}
            {vendor.location && (
              <p
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('xs'),
                  cm.sp('mt', 1),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: '14px' }}
                  aria-hidden
                >
                  location_on
                </span>
                {vendor.location}
              </p>
            )}
          </div>
          {vendor.featured && (
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.roundedFull,
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('primary', 10),
                cm.textColor('orange-700'),
                cm.when({ dark: true }).textColor('primary'),
              )}
            >
              {t('vendryVendorCard.featuredBadge', {}, { defaultValue: 'Featured' })}
            </span>
          )}
        </div>
        <dl
          className={cm.cn(
            cm.grid({ cols: 3, gap: 'sm' }),
            cm.sp('pt', 2),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant'),
          )}
        >
          <div>
            <dt
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontWeight('semibold'),
              )}
            >
              {t('vendryVendorCard.productsLabel', {}, { defaultValue: 'Products' })}
            </dt>
            <dd
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.tabularNumbers,
              )}
            >
              {productCount.toLocaleString()}
            </dd>
          </div>
          <div>
            <dt
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontWeight('semibold'),
              )}
            >
              {t('form.rating', {}, { defaultValue: 'Rating' })}
            </dt>
            <dd
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.tabularNumbers,
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('warning'))}
                style={{ fontSize: '16px', fontVariationSettings: "'FILL' 1" }}
                aria-hidden
              >
                star
              </span>
              {(vendor.rating ?? 0).toFixed(1)}
            </dd>
          </div>
          <div>
            <dt
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontWeight('semibold'),
              )}
            >
              {t('vendryVendorCard.salesLabel', {}, { defaultValue: 'Sales' })}
            </dt>
            <dd
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.tabularNumbers,
              )}
            >
              {totalSales >= 1000
                ? `${Math.floor(totalSales / 1000)}k`
                : totalSales.toLocaleString()}
            </dd>
          </div>
        </dl>
        {onFollow && (
          <button
            type="button"
            onClick={() => onFollow(vendor)}
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('py', 2),
              cm.sp('px', 4),
              cm.roundedFull,
              cm.textSize('sm'),
              cm.borderWidth(),
              cm.borderColor('info'),
              cm.textColor('sky-700'),
              cm.when({ dark: true }).textColor('info'),
              cm.when({ on: 'hover' }).bgColor('info'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            {t('vendryVendorCard.followCta', {}, { defaultValue: 'Follow shop' })}
          </button>
        )}
      </div>
    </article>
  )
}

export default VendryVendorCard
