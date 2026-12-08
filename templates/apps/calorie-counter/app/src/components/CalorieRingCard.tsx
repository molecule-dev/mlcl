import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface CalorieRingCardProps {
  /** Calories consumed so far today. */
  consumed: number
  /** Daily goal in kcal. */
  goal: number
  /** Optional title (e.g. "Today" or "Wednesday"). Falls back to the consumed/goal headline. */
  title?: string
  /** Subtitle below the value (e.g. "calories remaining"). */
  subtitle?: string
  /** Diameter in CSS units. Default 260. */
  size?: number
}

/**
 * Brand hero — animated SVG calorie ring with center value.
 *
 * Uses the DESIGN.md "Calorie Ring" recipe: 8px stroke, primary fill on
 * teal-50 track, large numeric center value. Auto-clamps so values that
 * exceed the goal show a full red ring instead of overflowing.
 */
export function CalorieRingCard({
  consumed,
  goal,
  title,
  subtitle = 'calories remaining',
  size = 260,
}: CalorieRingCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const remaining = Math.max(0, goal - consumed)
  const ratio = goal > 0 ? Math.min(1, consumed / goal) : 0
  const circumference = 2 * Math.PI * 40
  const offset = circumference * (1 - ratio)
  const strokeColor =
    ratio >= 1
      ? cm.textColor('over-goal')
      : ratio >= 0.85
        ? cm.textColor('near-goal')
        : cm.textColor('primary')

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 8),
        cm.bgColor('surface'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.position('relative'),
        cm.minH({ px: 320 }),
      )}
    >
      <div className={cm.cn(cm.position('relative'))} style={{ width: size, height: size }}>
        <svg
          className={cm.cn(cm.w('full'), cm.h('full'), cm.rotate(-90))}
          viewBox="0 0 100 100"
          aria-hidden="true"
        >
          <circle
            className={cm.cn(cm.textColor('primary-container'), cm.strokeColor('current'))}
            cx="50"
            cy="50"
            fill="transparent"
            r="40"
            strokeWidth="8"
          />
          <circle
            className={[
              strokeColor,
              cm.strokeColor('current'),
              cm.transition('stroke-dashoffset'),
              cm.duration(700),
              cm.ease('out'),
            ].join(' ')}
            cx="50"
            cy="50"
            fill="transparent"
            r="40"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            strokeWidth="8"
          />
        </svg>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
            cm.position('absolute'),
            cm.inset(0),
            cm.textAlign('center'),
          )}
        >
          {title ? (
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 2),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontWeight('bold'),
              )}
            >
              {title}
            </span>
          ) : null}
          <span
            className={cm.cn(
              cm.textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.textColor('on-surface'),
              cm.tabularNumbers,
              cm.lineHeight('none'),
            )}
          >
            {remaining.toLocaleString()}
          </span>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 2),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {subtitle}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant', 70),
              cm.sp('mt', 1),
            )}
          >
            {t(
              'nosh.today.ofDailyGoal',
              { goal: goal.toLocaleString() },
              { defaultValue: 'of {{goal}} daily goal' },
            )}
          </span>
        </div>
      </div>
    </div>
  )
}
