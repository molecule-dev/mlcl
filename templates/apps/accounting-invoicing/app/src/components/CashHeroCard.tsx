/**
 * Gradient hero card — total cash on hand in 6xl-extrabold, frosted-glass
 * outstanding pill, decorative blurred orbs in brand navy + accent gold,
 * inline SVG sparkline of revenue history.
 *
 * Translated from personal-finance's NetWorthCard.tsx into the Ledger brand
 * (deep navy `--mol-color-primary` → `--mol-color-primary-dark`,
 * gold accent for the change pill).
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface CashHeroCardProps {
  cashOnHandCents: number
  outstandingCents: number
  overdueCents: number
  ytdRevenueCents: number
  ytdProfitCents: number
  revenueHistory: { month: string; amountCents: number }[]
}

function fmtUsd(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(cents) / 100
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`
  if (abs >= 10_000) return `${sign}$${(abs / 1000).toFixed(1)}K`
  return `${sign}$${abs.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function CashHeroCard({
  cashOnHandCents,
  outstandingCents,
  overdueCents,
  ytdRevenueCents,
  ytdProfitCents,
  revenueHistory,
}: CashHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const points = revenueHistory.length > 0 ? revenueHistory : [{ month: '-', amountCents: 0 }]
  const max = Math.max(...points.map((p) => p.amountCents), 1)
  const min = Math.min(...points.map((p) => p.amountCents), 0)
  const range = Math.max(1, max - min)
  const path = points
    .map((p, i) => {
      const x = (i / Math.max(1, points.length - 1)) * 400
      const y = 100 - ((p.amountCents - min) / range) * 90
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  const fill = `${path} L400,100 L0,100 Z`

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
        cm.minH({ px: 320 }),
        cm.when({ from: 'lg' }).columnSpan(8),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-dark'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
      data-mol-id="cash-hero-card"
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <p
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.2 }),
            cm.textColor('white', 70),
          )}
        >
          {t('cashHeroCard.eyebrow', {}, { defaultValue: 'Cash on hand' })}
        </p>
        <div className={cm.flex({ align: 'baseline', gap: 'md' })}>
          <span
            className={cm.cn(
              cm.textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.tabularNumbers,
            )}
          >
            {fmtUsd(cashOnHandCents)}
          </span>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
            )}
            style={{ color: 'var(--color-accent-gold)' }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>trending_up</span>
            {t(
              'cashHeroCard.ytdProfit',
              { amount: fmtUsd(ytdProfitCents) },
              { defaultValue: '{{amount}} YTD profit' },
            )}
          </span>
        </div>
        <div className={cm.cn(cm.flex({ gap: 'lg' }), cm.sp('mt', 6), cm.textColor('white', 80))}>
          <div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('white', 60),
              )}
            >
              {t('status.outstanding', {}, { defaultValue: 'Outstanding' })}
            </p>
            <p className={cm.cn(cm.textSize('xl'), cm.fontWeight('semibold'), cm.tabularNumbers)}>
              {fmtUsd(outstandingCents)}
            </p>
          </div>
          <div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('white', 60),
              )}
            >
              {t('status.overdue', {}, { defaultValue: 'Overdue' })}
            </p>
            <p
              className={cm.cn(cm.textSize('xl'), cm.fontWeight('semibold'), cm.tabularNumbers)}
              style={{ color: 'var(--color-accent-gold)' }}
            >
              {fmtUsd(overdueCents)}
            </p>
          </div>
          <div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('white', 60),
              )}
            >
              {t('cashHeroCard.ytdRevenueLabel', {}, { defaultValue: 'YTD revenue' })}
            </p>
            <p className={cm.cn(cm.textSize('xl'), cm.fontWeight('semibold'), cm.tabularNumbers)}>
              {fmtUsd(ytdRevenueCents)}
            </p>
          </div>
        </div>
      </div>

      <div
        className={cm.cn(
          cm.sp('mt', 8),
          cm.h(24),
          cm.w('full'),
          cm.position('relative'),
          cm.zIndex(10),
          cm.opacity(80),
        )}
      >
        <svg
          className={cm.cn(cm.w('full'), cm.h('full'))}
          viewBox="0 0 400 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={fill} fill="white" opacity="0.15" />
          <path
            d={path}
            fill="none"
            stroke="white"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div
        className={cm.cn(
          cm.w(80),
          cm.h(80),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.w(64),
          cm.h(64),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('left', -16),
          cm.offset('top', 10),
          cm.blur('3xl'),
        )}
        style={{ backgroundColor: 'var(--color-accent-gold-bg)' }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.w(20),
          cm.h(20),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 12),
          cm.bgColor('surface', 10),
          cm.blur('xl'),
        )}
        aria-hidden="true"
      />
    </div>
  )
}

export default CashHeroCard
