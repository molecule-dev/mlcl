import type { ReactNode } from 'react'

import { getClassMap } from '@molecule/app-ui'

interface SiftStatsCardProps {
  label: string
  value: ReactNode
  /** Material symbol icon name. */
  icon: string
  /** Tone for the icon chip (defaults to primary). */
  tone?: 'primary' | 'amber' | 'emerald' | 'red' | 'purple' | 'cyan'
  /** Trend caption shown below the value (e.g. "+12% vs yesterday"). */
  trend?: { direction: 'up' | 'down' | 'neutral'; label: string }
  /** Optional secondary string after the value (e.g. "items"). */
  unit?: string
  /** Optional foot bar (used by Queue Volume) — fraction in [0, 1]. */
  bar?: number
  /** Highlight as the brand-accented card with a subtle gradient. */
  accented?: boolean
}

const TONE_CHIP: Record<NonNullable<SiftStatsCardProps['tone']>, { bg: string; text: string }> = {
  primary: {
    get bg() {
      return getClassMap().bgColor('primary', 10)
    },
    get text() {
      return getClassMap().textColor('primary')
    },
  },
  amber: {
    get bg() {
      return getClassMap().bgColor('amber-500', 10)
    },
    get text() {
      return getClassMap().textColor('warning')
    },
  },
  emerald: {
    get bg() {
      return getClassMap().bgColor('emerald-600', 10)
    },
    get text() {
      return getClassMap().textColor('success')
    },
  },
  red: {
    get bg() {
      return getClassMap().bgColor('red-600', 10)
    },
    get text() {
      return getClassMap().textColor('error')
    },
  },
  purple: {
    get bg() {
      return getClassMap().bgColor('purple-500', 10)
    },
    get text() {
      return getClassMap().textColor('purple-500')
    },
  },
  cyan: {
    get bg() {
      return getClassMap().bgColor('cyan-500', 10)
    },
    get text() {
      return getClassMap().textColor('cyan-500')
    },
  },
}

const TREND_TEXT: Record<'up' | 'down' | 'neutral', string> = {
  get up() {
    return getClassMap().textColor('success')
  },
  get down() {
    return getClassMap().textColor('error')
  },
  get neutral() {
    return getClassMap().textColor('on-surface-variant')
  },
}

const TREND_ICON: Record<'up' | 'down' | 'neutral', string> = {
  up: 'trending_up',
  down: 'trending_down',
  neutral: 'trending_flat',
}

/**
 * Branded KPI card — rounded surface, uppercase tracked label, bold numeric
 * value, tinted icon chip, optional trend indicator and progress bar.
 *
 * Used at the top of Dashboard, Analytics, and Queue.
 */
export function SiftStatsCard({
  label,
  value,
  icon,
  tone = 'primary',
  trend,
  unit,
  bar,
  accented,
}: SiftStatsCardProps) {
  const cm = getClassMap()
  const chip = TONE_CHIP[tone]
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
        cm.transition('transform'),
        cm.when({ on: 'hover' }).translateY(-0.5),
      )}
    >
      {accented && (
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary', 10),
            cm.gradientVia('transparent'),
            cm.gradientTo('transparent'),
            cm.zIndex(0),
          )}
        />
      )}
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.fontFamily('label'),
            )}
          >
            {label}
          </span>
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.iconGlyphFont,
              cm.sp('p', 2),
              cm.cornerRadius('full'),
              cm.textSize({ px: 20 }),
              chip.bg,
              chip.text,
            )}
            data-icon={icon}
          >
            {icon}
          </span>
        </div>
        <div className={cm.cn(cm.flex({ align: 'baseline' }), cm.gap(2))}>
          <span
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.textColor('on-surface'),
              cm.fontFamily('headline'),
              cm.letterSpacing('tight'),
              cm.tabularNumbers,
            )}
          >
            {value}
          </span>
          {unit && (
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {unit}
            </span>
          )}
        </div>
        {trend && (
          <p
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.sp('mt', 4),
              cm.gap(1),
              TREND_TEXT[trend.direction],
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
              {TREND_ICON[trend.direction]}
            </span>
            {trend.label}
          </p>
        )}
        {typeof bar === 'number' && (
          <div
            className={cm.cn(
              cm.sp('mt', 4),
              cm.h(1),
              cm.w('full'),
              cm.bgColor('surface-container-high'),
              cm.cornerRadius('full'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(cm.h('full'), cm.cornerRadius('full'))}
              style={{
                width: `${Math.max(0, Math.min(1, bar)) * 100}%`,
                backgroundColor: tone === 'amber' ? 'var(--color-warning)' : 'var(--color-primary)',
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
