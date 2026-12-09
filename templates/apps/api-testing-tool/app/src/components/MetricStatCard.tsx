import { getClassMap } from '@molecule/app-ui'

import { LatencySparkline } from './LatencySparkline.js'

/**
 * KPI / response-stat card — uppercase 10px tracking-widest eyebrow,
 * large mono-extrabold value, optional change pill, optional sparkline,
 * coloured inset accent bar (`cm.accentCard`), hover lift. Used on Workspace stats,
 * Monitors, TestRunner, History summary.
 *
 * Translated from ci-cd-dashboard's MetricStatCard with the latency
 * gradient palette mapped to Pylon's response-time semantics from
 * DESIGN.md (fast/normal/slow + 2xx/5xx tints).
 */

export type MetricTone = 'primary' | 'info' | 'success' | 'warning' | 'error' | 'neutral' | 'accent'

const TONE: Record<
  MetricTone,
  { accent: string; sparkStroke: string; pillBg: string; pillText: string }
> = {
  primary: {
    accent: 'var(--color-primary)',
    sparkStroke: 'var(--color-primary)',
    pillBg: 'color-mix(in srgb, var(--color-primary) 15%, transparent)',
    pillText: 'var(--color-primary)',
  },
  info: {
    accent: 'var(--color-info)',
    sparkStroke: 'var(--color-info)',
    pillBg: 'color-mix(in srgb, var(--color-info) 15%, transparent)',
    pillText: 'var(--color-info)',
  },
  success: {
    accent: 'var(--color-success)',
    sparkStroke: 'var(--color-success)',
    pillBg: 'color-mix(in srgb, var(--color-success) 15%, transparent)',
    pillText: 'var(--color-success)',
  },
  warning: {
    accent: 'var(--color-warning)',
    sparkStroke: 'var(--color-warning)',
    pillBg: 'color-mix(in srgb, var(--color-warning) 15%, transparent)',
    pillText: 'var(--color-warning)',
  },
  error: {
    accent: 'var(--color-error)',
    sparkStroke: 'var(--color-error)',
    pillBg: 'color-mix(in srgb, var(--color-error) 15%, transparent)',
    pillText: 'var(--color-error)',
  },
  neutral: {
    accent: 'var(--color-text-muted)',
    sparkStroke: 'var(--color-text-muted)',
    pillBg: 'color-mix(in srgb, var(--color-text-muted) 15%, transparent)',
    pillText: 'var(--color-text-muted)',
  },
  accent: {
    accent: 'var(--color-method-patch)',
    sparkStroke: 'var(--color-method-patch)',
    pillBg: 'color-mix(in srgb, var(--color-method-patch) 18%, transparent)',
    pillText: 'var(--color-method-patch)',
  },
}

interface MetricStatCardProps {
  eyebrow: string
  value: string
  unit?: string
  caption?: string
  changeLabel?: string
  changeTone?: MetricTone
  tone?: MetricTone
  /** Material Symbols name to render in the eyebrow row. */
  icon?: string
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
        'group',
        cm.overflow('hidden'),
        cm.cornerRadius('xl'),
        cm.sp('p', 5),
        cm.transition('all'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('xl'),
        cm.accentCard({ tone: 'custom' }),
      )}
      style={{
        backgroundColor: 'color-mix(in srgb, var(--color-surface-elevated) 60%, transparent)',
        border: '1px solid var(--color-border)',
        ['--mol-accent' as string]: palette.accent,
      }}
      data-mol-id="metric-stat-card"
    >
      <div className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.accentCardLabel({ tone: 'custom' }),
          )}
        >
          {eyebrow}
        </span>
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
          )}
          style={{ color: 'var(--color-text-primary)' }}
        >
          {value}
        </span>
        {unit ? (
          <span
            className={cm.cn(cm.fontFamily('mono'), cm.textSize('sm'), cm.fontWeight('medium'))}
            style={{ color: 'var(--color-text-secondary)' }}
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
            <span
              className={cm.cn(cm.textSize('xs'))}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {caption}
            </span>
          ) : null}
        </div>
        {sparkline && sparkline.length > 1 ? (
          <LatencySparkline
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
