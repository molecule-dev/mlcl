import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { CountdownTimer } from './CountdownTimer.js'

/**
 * Featured auction hero — gradient peach card with rotated "Ending soon"
 * ribbon, countdown bar, oversized current bid, place-bid CTA. Used on the
 * Landing hero (logged-out preview) and as the SellerProfile spotlight.
 *
 * Translated from the Stitch Gavl baseline featured-auction tile + the
 * personal-finance NetWorthCard hero composition.
 */
interface HeroAuctionCardProps {
  id: string
  title: string
  lot: string
  category: string
  imageUrl?: string
  imageAlt: string
  currentBidCents: number
  bidCount: number
  endsAtIso: string
  ribbonLabel?: string
}

function fmt(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
}

export function HeroAuctionCard({
  id,
  title,
  lot,
  category,
  imageUrl,
  imageAlt,
  currentBidCents,
  bidCount,
  endsAtIso,
  ribbonLabel,
}: HeroAuctionCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const placeholder = !imageUrl
  return (
    <div className={cm.cn(cm.position('relative'), cm.w('full'), cm.maxW('lg'))}>
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(-1),
          cm.cornerRadius({ rem: 2 }),
          cm.blur('2xl'),
          cm.opacity(30),
        )}
        style={{
          background: 'linear-gradient(135deg, var(--mol-color-primary), var(--color-accent))',
        }}
        aria-hidden="true"
      />
      <article
        className={cm.cn(
          cm.position('relative'),
          cm.bgColor('surface'),
          cm.cornerRadius({ rem: 2 }),
          cm.overflow('hidden'),
          cm.shadow('2xl'),
          cm.shadowColor('primary', 20),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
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
                className={cm.cn(cm.iconGlyphFont, cm.textSize('7xl'), cm.textColor('primary', 60))}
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
              )}
            />
          )}

          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.position('absolute'),
              cm.offset('top', 4),
              cm.offset('left', 4),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('md'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white'),
              cm.shadow('md'),
            )}
            style={{ backgroundColor: 'var(--color-accent)' }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              groups
            </span>
            {t('heroAuctionCard.bidCount', { count: bidCount }, { defaultValue: '{{count}} bids' })}
          </div>

          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 4),
              cm.offset('right', { px: -32 }),
              cm.w(36),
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
            style={{ backgroundColor: 'var(--color-urgent)' }}
          >
            {ribbonLabel ?? t('heroAuctionCard.endingSoon', {}, { defaultValue: 'Ending soon' })}
          </div>

          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0, 'x'),
              cm.offset('bottom', 0),
              cm.sp('p', 3),
              cm.bgColor('foreground', 85),
              cm.backdropBlur('sm'),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('surface', undefined, 10),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
            )}
          >
            <CountdownTimer endsAtIso={endsAtIso} size="md" showLabel />
          </div>
        </div>

        <div
          className={cm.cn(cm.sp('p', 6), cm.stack(4))}
          style={{
            background: 'linear-gradient(135deg, var(--color-bid-panel), var(--mol-color-surface))',
          }}
        >
          <div className={cm.stack(1)}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {category}
            </p>
            <h3
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {title}
            </h3>
            <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>{lot}</p>
          </div>
          <div className={cm.flex({ align: 'end', justify: 'between' })}>
            <div className={cm.stack(1)}>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('heroAuctionCard.currentBid', {}, { defaultValue: 'Current bid' })}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.letterSpacing('tight'),
                )}
                style={{ color: 'var(--mol-color-primary)' }}
              >
                {fmt(currentBidCents)}
              </span>
            </div>
            <Link
              to={`/auctions/${id}`}
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.cornerRadius('lg'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.shadowColor('primary', 30),
                cm.when({ on: 'hover' }).shadow('lg'),
                cm.when({ on: 'active' }).scale(95),
                cm.transition('all'),
              )}
              style={{
                background:
                  'linear-gradient(135deg, var(--mol-color-primary), var(--color-primary-gradient-end))',
              }}
            >
              {t('heroAuctionCard.placeBid', {}, { defaultValue: 'Place bid' })}
            </Link>
          </div>
        </div>
      </article>
    </div>
  )
}

export default HeroAuctionCard
