import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Pricing tier card with billing cadence (monthly / annual) toggle
 * support, "Most popular" overlap badge, and per-tier feature checklist.
 *
 * Translated from blog/PricingTierCard + ai-chatbot-builder/PlanCard
 * (centered tier-card pattern, §27 thumbnail-picker variants) and
 * DESIGN.md Subscription Tier Selector spec (2px primary border when
 * selected, primary-tinted background, savings badge attached right of
 * annual price).
 */
export interface TierPlan {
  id: string
  name: string
  tagline: string
  monthlyPriceLabel: string
  annualPriceLabel: string
  annualSavingsLabel?: string
  cadenceUnitLabel?: string
  features: string[]
  popular?: boolean
  ctaKey: string
  ctaDefault: string
}

export type TierPlanCardCadence = 'monthly' | 'annual'

export interface TierPlanCardProps {
  plan: TierPlan
  cadence: TierPlanCardCadence
  selected?: boolean
  onSelect?: (planId: string) => void
}

export function TierPlanCard({ plan, cadence, selected, onSelect }: TierPlanCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const priceLabel = cadence === 'monthly' ? plan.monthlyPriceLabel : plan.annualPriceLabel
  const cadenceLabel = t(
    cadence === 'monthly' ? 'tierPlanCard.perMonth' : 'tierPlanCard.perYear',
    {},
    { defaultValue: cadence === 'monthly' ? '/ month' : '/ year' },
  )

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'md' }),
        cm.sp('p', 8),
        cm.position('relative'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(2),
        cm.transition('all'),
        cm.duration(200),
        selected
          ? cm.cn(
              cm.borderColor('primary'),
              cm.bgColor('primary-fixed', 10),
              cm.shadow('lg'),
              cm.shadowColor('primary', 10),
            )
          : cm.cn(
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface-container-lowest'),
              cm.when({ on: 'hover' }).borderColor('outline-variant'),
            ),
        plan.popular ? cm.when({ from: 'lg' }).scale({ ratio: 1.02 }) : '',
      )}
    >
      {plan.popular && (
        <span
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 1),
            cm.fontWeight('bold'),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('top', -3),
            cm.offset('left', '1/2'),
            cm.translateX('-1/2'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.bgColor('secondary-container'),
            cm.textColor('on-secondary-container'),
            cm.shadow('sm'),
            cm.whiteSpace('nowrap'),
          )}
        >
          {t('status.mostPopular', {}, { defaultValue: 'Most popular' })}
        </span>
      )}

      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
        <h3
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
            cm.textTransform('uppercase'),
          )}
        >
          {plan.name}
        </h3>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {plan.tagline}
        </p>
      </div>

      <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'sm', wrap: 'wrap' }))}>
        <span
          className={cm.cn(
            cm.textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.textColor('on-surface'),
            cm.tabularNumbers,
          )}
        >
          {priceLabel}
        </span>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {cadenceLabel}
        </span>
        {cadence === 'annual' && plan.annualSavingsLabel && (
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('success-light'),
              cm.textColor('success'),
            )}
          >
            {t(
              'tierPlanCard.savingsBadge',
              { savings: plan.annualSavingsLabel },
              { defaultValue: 'Save {{savings}}' },
            )}
          </span>
        )}
      </div>

      <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.sp('mt', 2))}>
        {plan.features.map((feature) => (
          <li
            key={feature}
            className={cm.cn(
              cm.flex({ align: 'start', gap: 'sm' }),
              cm.textSize('sm'),
              cm.textColor('on-surface'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('base'),
                cm.flexShrink(0),
                cm.textColor('success'),
              )}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              check_circle
            </span>
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => onSelect?.(plan.id)}
        className={cm.cn(
          cm.sp('py', 3),
          cm.sp('px', 6),
          cm.fontWeight('bold'),
          cm.roundedFull,
          cm.sp('mt', 4),
          cm.transition('all'),
          cm.duration(200),
          cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
          selected
            ? cm.cn(
                cm.bgColor('on-surface'),
                cm.textColor('surface-container-lowest'),
                cm.when({ on: 'hover' }).bgColor('on-surface', 90),
              )
            : cm.cn(
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.when({ on: 'hover' }).shadow('md'),
              ),
        )}
      >
        {selected
          ? t('nav.currentPlan', {}, { defaultValue: 'Current plan' })
          : t(plan.ctaKey, {}, { defaultValue: plan.ctaDefault })}
      </button>
    </div>
  )
}

export default TierPlanCard
