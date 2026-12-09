import { getClassMap } from '@molecule/app-ui'

/**
 * Dashboard KPI / stat card — uppercase 10px tracking-widest eyebrow,
 * large mono-extrabold value, optional change pill, optional inline
 * sparkline placeholder, coloured `border-l-4` accent, hover lift.
 *
 * Translated from ci-cd-dashboard's MetricStatCard (same shape) and
 * personal-finance's DashboardAccountOverview triad. Recoloured to
 * Pennant's flag-on / rollout-partial / flag-killed / accent palette.
 */

export type KpiTone = 'flag-on' | 'rollout-partial' | 'flag-killed' | 'accent' | 'stale' | 'neutral'

const TONE: Record<
  KpiTone,
  { accent: string; pillBg: string; pillText: string; iconBg: string; iconText: string }
> = {
  'flag-on': {
    accent: 'var(--color-flag-on)',
    pillBg: 'var(--color-emerald-chip-bg)',
    pillText: 'var(--color-emerald-chip-text)',
    iconBg: 'var(--color-env-filter-active-bg)',
    iconText: 'var(--color-emerald-chip-text)',
  },
  'rollout-partial': {
    accent: 'var(--color-rollout-partial)',
    pillBg: 'color-mix(in srgb, var(--color-rollout-partial) 15%, transparent)',
    pillText: 'var(--color-rollout-partial)',
    iconBg: 'color-mix(in srgb, var(--color-rollout-partial) 18%, transparent)',
    iconText: 'var(--color-rollout-partial)',
  },
  'flag-killed': {
    accent: 'var(--color-flag-killed)',
    pillBg: 'var(--color-error-chip-bg)',
    pillText: 'var(--color-error-chip-text)',
    iconBg: 'var(--color-error-chip-bg)',
    iconText: 'var(--color-error-chip-text)',
  },
  accent: {
    accent: 'var(--color-accent)',
    pillBg: 'var(--color-accent-chip-bg)',
    pillText: 'var(--color-accent-chip-text)',
    iconBg: 'var(--color-accent-chip-bg)',
    iconText: 'var(--color-accent-chip-text)',
  },
  stale: {
    accent: 'var(--color-stale-flag)',
    pillBg: 'color-mix(in srgb, var(--color-stale-flag) 15%, transparent)',
    pillText: 'var(--color-stale-flag)',
    iconBg: 'color-mix(in srgb, var(--color-stale-flag) 18%, transparent)',
    iconText: 'var(--color-stale-flag)',
  },
  neutral: {
    accent: 'var(--color-flag-off)',
    pillBg: 'color-mix(in srgb, var(--color-flag-off) 15%, transparent)',
    pillText: 'var(--color-on-surface-variant, var(--color-text-secondary))',
    iconBg: 'color-mix(in srgb, var(--color-flag-off) 15%, transparent)',
    iconText: 'var(--color-on-surface-variant, var(--color-text-secondary))',
  },
}

interface KpiStatCardProps {
  eyebrow: string
  value: string
  unit?: string
  caption?: string
  /** Frosted-glass change pill (e.g. "+12%"). */
  changeLabel?: string
  changeTone?: KpiTone
  tone?: KpiTone
  /** Material Symbols name to render in the eyebrow row. */
  icon?: string
}

export function KpiStatCard({
  eyebrow,
  value,
  unit,
  caption,
  changeLabel,
  changeTone,
  tone = 'flag-on',
  icon,
}: KpiStatCardProps) {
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
        backgroundColor: 'rgba(30, 34, 53, 0.6)',
        border: '1px solid rgba(30, 41, 59, 0.8)',
        ['--mol-accent' as string]: palette.accent,
      }}
      data-mol-id="kpi-stat-card"
    >
      <div className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
        <span className={cm.accentCardLabel({ tone: 'custom' })}>{eyebrow}</span>
        {icon ? (
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.cornerRadius('md'),
              cm.sp('p', 1.5),
            )}
            style={{ backgroundColor: palette.iconBg, color: palette.iconText }}
            aria-hidden="true"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>{icon}</span>
          </span>
        ) : null}
      </div>

      <div
        className={cm.cn(
          cm.sp('mt', 3),
          cm.display('flex'),
          cm.alignItems('baseline'),
          cm.gap(1.5),
        )}
      >
        <span
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.textColor('on-surface'),
          )}
          style={{ fontVariantNumeric: 'tabular-nums' }}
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
          cm.flexWrap('wrap'),
          cm.alignItems('center'),
          cm.gap(2),
          cm.minH({ px: 20 }),
        )}
      >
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
    </div>
  )
}
