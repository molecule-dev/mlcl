import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface KpiStatCardProps {
  label: string
  value: string
  trend?: {
    direction: 'up' | 'down' | 'flat'
    label: string
  }
  /** Material Symbol icon name (e.g. 'rocket_launch'). */
  icon?: string
  accent?: 'primary' | 'accent' | 'warning' | 'tertiary'
  /** Optional 30-point sparkline series (rendered as inline SVG). */
  sparkline?: ReadonlyArray<number>
}

/** The accent bar's color (read by `cm.accentCard({ tone: 'custom' })` via `--mol-accent`). */
const ACCENT_VAR: Record<NonNullable<KpiStatCardProps['accent']>, string> = {
  primary: 'var(--color-primary)',
  accent: 'var(--color-accent)',
  warning: 'var(--color-warning)',
  tertiary: 'var(--color-tertiary)',
}

const ACCENT_BG: Record<NonNullable<KpiStatCardProps['accent']>, string> = {
  get primary() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 10),
      getClassMap().textColor('primary'),
    )
  },
  get accent() {
    return getClassMap().cn(
      getClassMap().bgColor('accent', 10),
      getClassMap().textColor('accent-700'),
    )
  },
  get warning() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 10),
      getClassMap().textColor('warning'),
    )
  },
  get tertiary() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary', 10),
      getClassMap().textColor('tertiary'),
    )
  },
}

/**
 * KPI tile — 4-column dashboard summary card with the inset accent bar,
 * uppercase 10px label, extrabold value, optional trend pill, optional
 * Material icon chip, optional inline-SVG sparkline.
 *
 * Translated from personal-finance/SavingsRateCard.tsx + crm/KpiCard.tsx.
 */
export function KpiStatCard({
  label,
  value,
  trend,
  icon,
  accent = 'primary',
  sparkline,
}: KpiStatCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const trendColor =
    trend?.direction === 'up'
      ? cm.textColor('success')
      : trend?.direction === 'down'
        ? cm.textColor('error')
        : cm.textColor('on-surface-variant')
  const trendIcon =
    trend?.direction === 'up'
      ? 'trending_up'
      : trend?.direction === 'down'
        ? 'trending_down'
        : 'trending_flat'

  const sparklinePath = (() => {
    if (!sparkline || sparkline.length < 2) return null
    const W = 100,
      H = 30
    const min = Math.min(...sparkline),
      max = Math.max(...sparkline)
    const range = max - min || 1
    const pts = sparkline.map((v, i) => {
      const x = (i / (sparkline.length - 1)) * W
      const y = H - ((v - min) / range) * (H - 4) - 2
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    return pts.join(' ')
  })()

  return (
    <article
      className={cm.cn(
        cm.sp('p', 5),
        cm.accentCard({ tone: 'custom' }),
        cm.cornerRadius('lg'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('transform'),
      )}
      style={{ ['--mol-accent' as string]: ACCENT_VAR[accent] }}
      data-mol-id={`kpi-${label.toLowerCase().replace(/\s+/g, '-')}`}
    >
      <div className={cm.cn(cm.flex({ align: 'start', justify: 'between' }), cm.sp('mb', 4))}>
        <span className={cm.accentCardLabel({ tone: 'custom' })}>{label}</span>
        {icon && (
          <span className={cm.cn(cm.sp('p', 2), cm.cornerRadius('lg'), ACCENT_BG[accent])}>
            <span
              className={cm.cn(cm.textSize('base'), 'material-symbols-outlined')}
              aria-hidden="true"
            >
              {icon}
            </span>
          </span>
        )}
      </div>
      <p
        className={cm.cn(
          cm.textSize('3xl'),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
        )}
      >
        {value}
      </p>
      {trend && (
        <p
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.sp('mt', 2),
            trendColor,
          )}
        >
          <span
            className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
            aria-hidden="true"
          >
            {trendIcon}
          </span>
          {t('kpiStatCard.trend', { label: trend.label }, { defaultValue: '{{label}}' })}
        </p>
      )}
      {sparklinePath && (
        <svg
          className={cm.cn(
            cm.w('full'),
            cm.sp('mt', 3),
            cm.strokeColor('current'),
            cm.opacity(70),
            cm.textColor(accent),
          )}
          viewBox="0 0 100 30"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={sparklinePath} fill="none" strokeWidth={2} strokeLinecap="round" />
        </svg>
      )}
    </article>
  )
}

export default KpiStatCard
