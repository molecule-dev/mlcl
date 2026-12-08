import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuctionStatusPill } from './AuctionStatusPill.js'
import { CountdownTimer } from './CountdownTimer.js'

/**
 * Bid panel — peach `bg-bid-panel` card with countdown bar, current bid in
 * 5xl extrabold orange, suggested bid increments, full-width Place Bid CTA,
 * optional Buy-Now in green.
 *
 * Translated from the Stitch Gavl auction-detail bid-panel + the polished
 * personal-finance hero card composition (gradient label / huge value
 * pattern). The signature on-screen feature for AuctionDetail.
 */
interface BidPanelCardProps {
  endsAtIso: string
  currentBidCents: number
  bidIncrementCents: number
  buyNowCents?: number
  bidCount: number
  status: 'live' | 'ending' | 'closed'
  onPlaceBid?: (amountCents: number) => void
  onBuyNow?: () => void
}

function fmt(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
}

export function BidPanelCard({
  endsAtIso,
  currentBidCents,
  bidIncrementCents,
  buyNowCents,
  bidCount,
  status,
  onPlaceBid,
  onBuyNow,
}: BidPanelCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [amountCents, setAmountCents] = useState(currentBidCents + bidIncrementCents)
  const closed = status === 'closed'

  const quickIncrements = [bidIncrementCents, bidIncrementCents * 2, bidIncrementCents * 5]

  return (
    <aside
      className={cm.cn(
        cm.sp('p', 6),
        cm.stack(5),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.shadow('md'),
      )}
      style={{ background: 'var(--color-bid-panel)', borderColor: 'var(--mol-color-border)' }}
    >
      <div className={cm.flex({ align: 'center', justify: 'between' })}>
        <AuctionStatusPill
          status={status === 'closed' ? 'closed' : status === 'ending' ? 'ending' : 'live'}
        />
        <CountdownTimer endsAtIso={endsAtIso} size="md" showLabel={false} />
      </div>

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
          {t('bidPanelCard.currentBid', {}, { defaultValue: 'Current bid' })}
        </p>
        <p
          className={cm.cn(
            cm.textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.tabularNumbers,
          )}
          style={{ color: 'var(--mol-color-primary)' }}
        >
          {fmt(currentBidCents)}
        </p>
        <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
          {t(
            'bidPanelCard.bidCount',
            { count: bidCount, inc: fmt(bidIncrementCents) },
            { defaultValue: '{{count}} bids · increment {{inc}}' },
          )}
        </p>
      </div>

      {!closed ? (
        <>
          <div className={cm.stack(2)}>
            <label
              htmlFor="bid-amount"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('bidPanelCard.amountLabel', {}, { defaultValue: 'Your bid' })}
            </label>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.cornerRadius('lg'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.when({ on: 'focus-within' }).borderColor('primary'),
              )}
            >
              <span className={cm.cn(cm.textColor('on-surface-variant'), cm.fontWeight('bold'))}>
                $
              </span>
              <input
                id="bid-amount"
                type="number"
                min={(currentBidCents + bidIncrementCents) / 100}
                value={Math.round(amountCents / 100)}
                onChange={(e) => setAmountCents(Math.round(Number(e.target.value) * 100))}
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.bgColor('transparent'),
                  cm.borderStyle('none'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.tabularNumbers,
                  cm.textColor('on-surface'),
                )}
              />
            </div>
            <div className={cm.flex({ align: 'center', gap: 'xs', wrap: 'wrap' })}>
              {quickIncrements.map((inc) => (
                <button
                  key={inc}
                  type="button"
                  onClick={() => setAmountCents(currentBidCents + inc)}
                  className={cm.cn(
                    cm.textSize('xs'),
                    // min-h-11 keeps the quick-increment chips tappable on phones.
                    cm.sp('px', 4),
                    cm.minH(11),
                    cm.cornerRadius('full'),
                    cm.fontWeight('semibold'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'hover' }).borderColor('primary'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  +{fmt(inc)}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onPlaceBid?.(amountCents)}
            className={cm.cn(
              cm.w('full'),
              cm.sp('py', 4),
              cm.fontWeight('bold'),
              cm.textSize('lg'),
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
            {t('bidPanelCard.placeBid', {}, { defaultValue: 'Place bid' })}
          </button>

          {buyNowCents ? (
            <button
              type="button"
              onClick={onBuyNow}
              className={cm.cn(
                cm.w('full'),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.textSize('base'),
                cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                cm.cornerRadius('lg'),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).brightness(105),
                cm.transition('all'),
              )}
              style={{ background: 'var(--color-accent)' }}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                bolt
              </span>
              {t(
                'bidPanelCard.buyNow',
                { price: fmt(buyNowCents) },
                { defaultValue: 'Buy now for {{price}}' },
              )}
            </button>
          ) : null}
        </>
      ) : (
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textCenter,
            cm.sp('py', 3),
            cm.cornerRadius('lg'),
            cm.bgColor('surface'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('bidPanelCard.auctionClosed', {}, { defaultValue: 'This auction has ended.' })}
        </p>
      )}
    </aside>
  )
}

export default BidPanelCard
