import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface RewardTier {
  id: string
  title: string
  description: string
  price_cents: number
  delivery_estimate?: string
  backer_count: number
  limit?: number | null
  remaining?: number | null
}

interface RewardTierCardProps {
  tier: RewardTier
  selected?: boolean
  onSelect?: (id: string) => void
  /** Render in 'preview' mode without a select button (used on detail page). */
  variant?: 'select' | 'preview'
}

function fmtUsd(cents: number) {
  return `$${Math.round(cents / 100).toLocaleString()}`
}

/**
 * Reward tier card — bordered surface that promotes to a 2px primary
 * border when selected. Includes price, title, description, delivery
 * estimate, and a backer count + remaining-slots row.
 *
 * Pattern from DESIGN.md "Reward Tier Card" spec; visual treatment
 * translated from crm/DealCard.tsx (selected state, hover lift).
 */
export function RewardTierCard({
  tier,
  selected = false,
  onSelect,
  variant = 'select',
}: RewardTierCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const soldOut = tier.remaining === 0
  const isLimited = typeof tier.limit === 'number' && tier.limit > 0

  const inner = (
    <div className={cm.stack(3)}>
      <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
        <span
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.textColor('primary-dark'),
            cm.tabularNumbers,
            soldOut ? cm.cn(cm.textDecoration('line-through'), cm.opacity(60)) : '',
          )}
        >
          {fmtUsd(tier.price_cents)}
        </span>
        {soldOut ? (
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('surface-container'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('rewardTierCard.soldOut', {}, { defaultValue: 'Sold out' })}
          </span>
        ) : isLimited ? (
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('accent-700'),
              cm.textColor('white'),
            )}
          >
            {t(
              'rewardTierCard.remaining',
              { count: tier.remaining ?? 0 },
              { defaultValue: (tier.remaining ?? 0) === 1 ? '1 left' : '{{count}} left' },
            )}
          </span>
        ) : null}
      </div>

      <h3
        className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.textColor('on-surface'))}
      >
        {tier.title}
      </h3>

      <p
        className={cm.cn(
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
          cm.lineHeight('relaxed'),
        )}
      >
        {tier.description}
      </p>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('pt', 3),
          cm.textSize('xs'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <span>
          {t(
            'rewardTierCard.backerCount',
            { count: tier.backer_count },
            {
              defaultValue: tier.backer_count === 1 ? '1 backer' : '{{count}} backers',
            },
          )}
        </span>
        {tier.delivery_estimate && (
          <span className={cm.italic}>
            {t(
              'rewardTierCard.delivery',
              { date: tier.delivery_estimate },
              { defaultValue: 'Est. {{date}}' },
            )}
          </span>
        )}
      </div>
    </div>
  )

  const baseClass = cm.cn(
    cm.sp('p', 5),
    cm.cornerRadius('lg'),
    cm.display('block'),
    cm.w('full'),
    cm.textAlign('left'),
    cm.bgColor('surface-container-lowest'),
    cm.borderWidth(),
    cm.transition('all'),
    cm.duration(200),
    selected
      ? cm.cn(cm.borderColor('primary'), cm.ring(2), cm.ringColor('primary', 30))
      : cm.cn(
          cm.borderColor('outline-variant'),
          cm.when({ on: 'hover' }).borderColor('primary'),
          cm.when({ on: 'hover' }).translateY(-0.5),
          cm.when({ on: 'hover' }).shadow('md'),
        ),
    soldOut ? cm.cn(cm.opacity(60), cm.cursor('not-allowed')) : '',
  )

  if (variant === 'preview' || !onSelect) {
    return (
      <article className={baseClass} data-mol-id={`reward-tier-${tier.id}`}>
        {inner}
      </article>
    )
  }

  return (
    <button
      type="button"
      disabled={soldOut}
      onClick={() => onSelect(tier.id)}
      className={baseClass}
      data-mol-id={`reward-tier-${tier.id}`}
      aria-pressed={selected}
    >
      {inner}
    </button>
  )
}

export default RewardTierCard
