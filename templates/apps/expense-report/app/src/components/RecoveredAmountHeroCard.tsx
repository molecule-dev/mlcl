import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Gradient hero card — total reimbursement recovered in 6xl-extrabold,
 * frosted-glass change pill, decorative blurred orbs, inline SVG sparkline.
 *
 * Translated from personal-finance's NetWorthCard.tsx — palette swapped to
 * Recoup teal (#0d7377), label changed to "Reimbursement Recovered" to match
 * Recoup's tagline "Every receipt, recovered".
 */
export interface RecoveredAmountHeroCardProps {
  amountCents: number
  changeCents: number
  pendingCount: number
}

const formatUsd = (cents: number): string =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(cents / 100)

const formatChange = (cents: number): string => {
  const prefix = cents >= 0 ? '+' : '-'
  return `${prefix}${formatUsd(Math.abs(cents))}`
}

export function RecoveredAmountHeroCard({
  amountCents,
  changeCents,
  pendingCount,
}: RecoveredAmountHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const trendIcon = changeCents >= 0 ? 'trending_up' : 'trending_down'

  return (
    <section
      data-mol-id="hero-recovered"
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
        cm.minH({ px: 280 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.shadow('xl'),
        cm.shadowColor('primary', 10),
        cm.when({ below: 'md' }).sp('p', 6),
      )}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('mb', 3),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('white', 80),
          )}
        >
          {t(
            'recoveredAmountHeroCard.label',
            {},
            { defaultValue: 'Reimbursement recovered · YTD' },
          )}
        </p>
        <div className={cm.flex({ align: 'baseline', gap: 'md', wrap: 'wrap' })}>
          <span
            className={cm.cn(
              cm.textSize('6xl'),
              cm.when({ below: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.tabularNumbers,
            )}
          >
            {formatUsd(amountCents)}
          </span>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              {trendIcon}
            </span>
            <span className={cm.cn(cm.tabularNumbers)}>{formatChange(changeCents)}</span>
          </span>
        </div>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 4),
            cm.fontWeight('medium'),
            cm.textColor('white', 85),
          )}
        >
          {t(
            'recoveredAmountHeroCard.pending',
            { count: pendingCount },
            {
              defaultValue: '{{count}} report(s) currently pending review across all approvers.',
            },
          )}
        </p>
      </div>

      <div
        className={cm.cn(
          cm.sp('mt', 8),
          cm.h(20),
          cm.w('full'),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <svg
          className={cm.cn(cm.w('full'), cm.h('full'))}
          viewBox="0 0 400 100"
          preserveAspectRatio="none"
        >
          <path
            d="M0,80 Q50,60 100,70 T200,30 T300,50 T400,10 L400,100 L0,100 Z"
            fill="white"
            opacity="0.3"
          />
          <path
            d="M0,80 Q50,60 100,70 T200,30 T300,50 T400,10"
            fill="none"
            stroke="white"
            strokeWidth="3"
          />
        </svg>
      </div>

      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 12),
          cm.w(20),
          cm.h(20),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('xl'),
        )}
      />
    </section>
  )
}

export default RecoveredAmountHeroCard
