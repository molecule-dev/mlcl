import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { CountdownTimer } from './CountdownTimer.js'

/**
 * Auction grid card — 4:3 image with timer overlay, bid count chip, optional
 * status ribbon, body with title + lot subtitle + current bid in primary
 * orange + bidders count.
 *
 * Translated from online-store's CategoryProductCard treatment + the Stitch
 * Gavl baseline auction-card. Used in BrowseAuctions, Watchlist,
 * SellerProfile, and the Landing "Live now" strip.
 */
interface AuctionCardProps {
  id: string
  title: string
  lot: string
  category: string
  imageUrl?: string
  imageAlt: string
  currentBidCents: number
  bidCount: number
  endsAtIso: string
  status?: 'live' | 'ending' | 'closed' | 'reserve_not_met'
  badge?: string
}

function fmt(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
}

function ribbonStyle(status?: AuctionCardProps['status']): { bg: string; label: string } | null {
  switch (status) {
    case 'live':
      return { bg: 'var(--color-status-live-fg)', label: 'Live' }
    case 'ending':
      return { bg: 'var(--color-status-ending-fg)', label: 'Ending' }
    case 'reserve_not_met':
      return { bg: 'var(--color-status-neutral-fg)', label: 'Reserve' }
    case 'closed':
      return { bg: 'var(--color-status-closed-fg)', label: 'Closed' }
    default:
      return null
  }
}

export function AuctionCard({
  id,
  title,
  lot,
  category,
  imageUrl,
  imageAlt,
  currentBidCents,
  bidCount,
  endsAtIso,
  status = 'live',
  badge,
}: AuctionCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const ribbon = ribbonStyle(status)
  const placeholder = !imageUrl

  return (
    <Link
      to={`/auctions/${id}`}
      className={cm.cn(
        'group',
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.bgColor('surface'),
        cm.cornerRadius('xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.aspectRatio([4, 3]),
          cm.bgColor('surface-container'),
          cm.overflow('hidden'),
        )}
      >
        {placeholder ? (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w('full'),
              cm.h('full'),
            )}
            aria-hidden="true"
            style={{
              background:
                'linear-gradient(135deg, var(--color-bid-panel), var(--mol-color-background-secondary))',
            }}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('6xl'), cm.textColor('primary', 60))}
            >
              image
            </span>
          </div>
        ) : (
          <img
            src={imageUrl}
            alt={imageAlt}
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.w('full'),
              cm.h('full'),
              cm.objectFit('cover'),
              cm.when({ group: 'hover' }).scale(105),
              cm.transition('transform'),
              cm.duration(500),
            )}
          />
        )}

        {/* Bid count chip */}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.position('absolute'),
            cm.offset('top', 2),
            cm.offset('left', 2),
            cm.sp('px', 2),
            cm.sp('py', 1),
            cm.cornerRadius('md'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('white'),
            cm.shadow('sm'),
          )}
          style={{ backgroundColor: 'var(--color-accent)' }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden="true">
            groups
          </span>
          {t('auctionCard.bidCount', { count: bidCount }, { defaultValue: '{{count}} bids' })}
        </div>

        {ribbon ? (
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 3),
              cm.offset('right', { px: -32 }),
              cm.w(32),
              cm.textAlign('center'),
              '',
              cm.rotate(45),
              cm.sp('py', 1),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white'),
              cm.shadow('md'),
            )}
            style={{ backgroundColor: ribbon.bg }}
          >
            {badge ?? t(`auctionCard.ribbon.${status}`, {}, { defaultValue: ribbon.label })}
          </div>
        ) : null}

        {/* Timer overlay along the bottom of the image */}
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0, 'x'),
            cm.offset('bottom', 0),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.bgColor('foreground', 85),
            cm.backdropBlur('sm'),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('surface', undefined, 10),
          )}
        >
          <CountdownTimer endsAtIso={endsAtIso} size="sm" variant="overlay" showLabel />
        </div>
      </div>

      <div className={cm.cn(cm.sp('p', 4), cm.stack(2))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontWeight('bold'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {category}
        </p>
        <h3
          className={cm.cn(
            cm.textSize('base'),
            cm.fontWeight('bold'),
            cm.lineHeight('snug'),
            cm.lineClamp(2),
            cm.textColor('on-surface'),
          )}
        >
          {title}
        </h3>
        <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
          <span className={cm.cn(cm.textSize('xs'), cm.textMuted)}>{lot}</span>
          <div className={cm.flex({ direction: 'col', align: 'end' })}>
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('auctionCard.currentBid', {}, { defaultValue: 'Current bid' })}
            </span>
            <span
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.textColor('primary'),
                cm.tabularNumbers,
              )}
            >
              {fmt(currentBidCents)}
            </span>
          </div>
        </div>
      </div>
    </Link>
  )
}

export default AuctionCard
