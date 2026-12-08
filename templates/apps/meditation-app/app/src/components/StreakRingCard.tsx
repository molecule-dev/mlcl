import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface StreakRingCardProps {
  /** Number of consecutive days the user meditated. */
  days: number
  /** Total minutes meditated this week. */
  minutesThisWeek: number
  /** Goal minutes for the week (renders ring fill). */
  weeklyGoalMinutes: number
  /** Translated streak headline ("12 day streak"). */
  headline: string
  /** Translated subline ("Keep your stillness going"). */
  subline: string
}

/**
 * Brand streak card — saffron ring SVG with the streak count centered,
 * weekly minutes goal pill below.
 *
 * Translated from calorie-counter's CalorieRingCard.tsx — same animated SVG
 * ring anatomy retuned to Stillpoint's saffron-on-cream palette.
 */
export function StreakRingCard({
  days,
  minutesThisWeek,
  weeklyGoalMinutes,
  headline,
  subline,
}: StreakRingCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const ratio = weeklyGoalMinutes > 0 ? Math.min(1, minutesThisWeek / weeklyGoalMinutes) : 0
  const circumference = 2 * Math.PI * 40
  const offset = circumference * (1 - ratio)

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
        cm.borderWidth(),
        cm.borderColor('outline', undefined, 30),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.gradientDirection('br'),
          'from-accent-container/40',
          cm.gradientVia('transparent'),
          cm.gradientTo('transparent'),
          cm.pointerEvents('none'),
        )}
      />
      <div className={cm.cn(cm.position('relative'))} style={{ width: 220, height: 220 }}>
        <svg
          className={cm.cn(cm.w('full'), cm.h('full'), cm.rotate(-90))}
          viewBox="0 0 100 100"
          aria-hidden="true"
        >
          <circle
            cx="50"
            cy="50"
            fill="transparent"
            r="40"
            strokeWidth="8"
            className={cm.cn('text-accent-container', cm.strokeColor('current'))}
          />
          <circle
            cx="50"
            cy="50"
            fill="transparent"
            r="40"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            strokeWidth="8"
            className={cm.cn(
              cm.textColor('accent'),
              cm.strokeColor('current'),
              cm.transition('stroke-dashoffset'),
              cm.duration(700),
              cm.ease('out'),
            )}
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
          <span
            aria-hidden="true"
            className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'), cm.textColor('accent'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            local_fire_department
          </span>
          <span
            className={cm.cn(
              cm.textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.textColor('on-surface'),
              cm.tabularNumbers,
              cm.lineHeight('none'),
              cm.sp('mt', 1),
            )}
          >
            {days}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mt', 2),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.fontWeight('bold'),
            )}
          >
            {headline}
          </span>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('mt', 6),
          cm.textAlign('center'),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface'),
            cm.fontWeight('semibold'),
          )}
        >
          {minutesThisWeek}
          <span className={cm.cn(cm.textColor('on-surface-variant'), cm.fontWeight('normal'))}>
            {' '}
            {t(
              'streakRingCard.ofWeeklyGoal',
              { goal: weeklyGoalMinutes },
              { defaultValue: '/ {{goal}} min this week' },
            )}
          </span>
        </p>
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.sp('mt', 1))}>
          {subline}
        </p>
      </div>
    </div>
  )
}
