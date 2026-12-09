import { getClassMap } from '@molecule/app-ui'

import { BuildSparkline } from './BuildSparkline.js'

/**
 * KPI / DORA stat card — uppercase 10px tracking-widest eyebrow, large
 * mono-extrabold value, optional change pill, optional inline sparkline,
 * coloured inset accent bar (`cm.accentCard`), hover lift.
 *
 * Translated from personal-finance's DashboardAccountOverview triad
 * (eyebrow + value + delta) and crm's StatsRow accent stripe.
 */

export type MetricTone = 'primary' | 'info' | 'success' | 'warning' | 'error' | 'neutral'

const TONE: Record<
  MetricTone,
  { accent: string; sparkStroke: string; pillBg: string; pillText: string }
> = {
  primary: {
    accent: 'var(--color-pill-success-dot)',
    sparkStroke: 'var(--color-pill-success-dot)',
    pillBg: 'var(--color-pill-success-bg)',
    pillText: 'var(--color-pill-success-text)',
  },
  info: {
    accent: 'var(--color-pill-running-dot)',
    sparkStroke: 'var(--color-pill-running-text)',
    pillBg: 'var(--color-pill-running-bg)',
    pillText: 'var(--color-pill-running-text)',
  },
  success: {
    accent: 'var(--color-pill-success-dot)',
    sparkStroke: 'var(--color-pill-success-dot)',
    pillBg: 'var(--color-pill-success-bg)',
    pillText: 'var(--color-pill-success-text)',
  },
  warning: {
    accent: 'var(--color-pill-degraded-dot)',
    sparkStroke: 'var(--color-pill-degraded-text)',
    pillBg: 'var(--color-pill-degraded-bg)',
    pillText: 'var(--color-pill-degraded-text)',
  },
  error: {
    accent: 'var(--color-pill-failed-dot)',
    sparkStroke: 'var(--color-pill-failed-text)',
    pillBg: 'var(--color-pill-failed-bg)',
    pillText: 'var(--color-pill-failed-text)',
  },
  neutral: {
    accent: 'var(--color-pill-cancelled-dot)',
    sparkStroke: 'var(--color-pill-cancelled-text)',
    pillBg: 'var(--color-pill-cancelled-bg)',
    pillText: 'var(--color-pill-cancelled-text)',
  },
}

interface MetricStatCardProps {
  eyebrow: string
  value: string
  unit?: string
  /** Optional small caption under the value (e.g. "vs last 7 days"). */
  caption?: string
  /** Small frosted-glass change pill (e.g. "+12%"). */
  changeLabel?: string
  changeTone?: MetricTone
  tone?: MetricTone
  /** Material Symbols name to render in the eyebrow row. */
  icon?: string
  /** Optional sparkline data to render at the bottom right. */
  sparkline?: number[]
}

export function MetricStatCard({
  eyebrow,
  value,
  unit,
  caption,
  changeLabel,
  changeTone,
  tone = 'primary',
  icon,
  sparkline,
}: MetricStatCardProps) {
  const cm = getClassMap()

  const palette = TONE[tone]
  const change = changeLabel ? TONE[changeTone ?? tone] : null

  return (
    <div
      className={cm.cn(
        cm.accentCard({ tone: 'custom' }),
        'group',
        cm.overflow('hidden'),
        cm.cornerRadius('xl'),
        cm.sp('p', 5),
        cm.transition('all'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('xl'),
      )}
      style={{
        backgroundColor: 'rgba(30, 34, 53, 0.6)',
        border: '1px solid rgba(30, 41, 59, 0.8)',
        // The tone's accent bar and eyebrow (DESIGN.md → "Accent bars").
        ['--mol-accent' as string]: palette.accent,
      }}
      data-mol-id="metric-stat-card"
    >
      <div className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
        <span className={cm.accentCardLabel({ tone: 'custom' })}>{eyebrow}</span>
        {icon ? (
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
            aria-hidden="true"
            style={{ color: palette.accent }}
          >
            {icon}
          </span>
        ) : null}
      </div>

      <div
        className={cm.cn(
          cm.sp('mt', 2),
          cm.display('flex'),
          cm.alignItems('baseline'),
          cm.gap(1.5),
        )}
      >
        <span
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.textColor('on-surface'),
          )}
        >
          {value}
        </span>
        {unit ? (
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {unit}
          </span>
        ) : null}
      </div>

      <div
        className={cm.cn(
          cm.sp('mt', 3),
          cm.display('flex'),
          cm.alignItems('end'),
          cm.justifyContent('between'),
          cm.gap(3),
          cm.minH({ px: 36 }),
        )}
      >
        <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(1))}>
          {change ? (
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.w('fit'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.cornerRadius('full'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('wider'),
              )}
              style={{ backgroundColor: change.pillBg, color: change.pillText }}
            >
              {changeLabel}
            </span>
          ) : null}
          {caption ? (
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {caption}
            </span>
          ) : null}
        </div>
        {sparkline && sparkline.length > 1 ? (
          <BuildSparkline
            values={sparkline}
            width={92}
            height={28}
            stroke={palette.sparkStroke}
            ariaLabel={eyebrow}
          />
        ) : null}
      </div>
    </div>
  )
}
