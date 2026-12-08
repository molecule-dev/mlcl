import { getClassMap } from '@molecule/app-ui'

interface StreakCardProps {
  /** Number of consecutive days the user has logged. */
  days: number
  /** Translated headline ("14-day streak!"). */
  headline: string
  /** Translated encouragement subtitle. */
  subtitle: string
}

/**
 * Decorative streak counter for the right-rail or dashboard.
 *
 * Warm orange gradient (DESIGN.md "Streak" recipe) with a flame symbol in a
 * white pill — designed to feel like a friendly nudge, not a guilt trip.
 */
export function StreakCard({ days, headline, subtitle }: StreakCardProps) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'sm' }),
        cm.sp('p', 5),
        cm.gradientDirection('br'),
        cm.gradientFrom('orange-50'),
        cm.gradientTo('orange-100'),
        cm.when({ dark: true }).gradientFrom('orange-900', 20),
        cm.when({ dark: true }).gradientTo('orange-900', 30),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('orange-200', undefined, 50),
        cm.shadow('sm'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w(12),
          cm.h(12),
          cm.bgColor('surface'),
          cm.cornerRadius('full'),
          cm.shadow('sm'),
          cm.flexShrink(0),
        )}
      >
        <span
          aria-hidden="true"
          className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'), cm.textColor('accent'))}
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          local_fire_department
        </span>
      </div>
      <div>
        <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>{headline}</p>
        <p
          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.sp('mt', 0.5))}
        >
          {subtitle}
        </p>
        <p className={cm.cn(cm.srOnly)}>{days}</p>
      </div>
    </div>
  )
}
