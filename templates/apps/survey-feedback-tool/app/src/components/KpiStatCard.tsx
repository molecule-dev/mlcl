/**
 * KPI card with the inset accent bar + uppercase label in its color, large value
 * font-extrabold, optional supporting trend pill. Used in 3-up triads
 * across Surveys, SurveyDetail, Analytics.
 *
 * Translated from customer-support-chat KpiStatCard, palette aligned
 * with DESIGN.md "Analytics Stat Card" + "Semantic" colors.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type KpiAccent = 'primary' | 'secondary' | 'success' | 'warning' | 'detractor'

interface KpiStatCardProps {
  label: string
  value: string
  /** Optional pre-formatted trend (e.g. "+8% vs last week"). */
  trend?: string
  /** Material symbol icon name. */
  icon: string
  /** Accent color used for the accent bar, its label and the icon. */
  accent?: KpiAccent
  /** Optional tone for the trend label. */
  trendTone?: 'up' | 'down' | 'neutral'
}

/** The accent bar's color (read by `cm.accentCard({ tone: 'custom' })` via `--mol-accent`). */
const ACCENT_VAR: Record<KpiAccent, string> = {
  primary: 'var(--color-primary)',
  secondary: 'var(--color-secondary)',
  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  detractor: 'var(--color-danger)',
}

const ACCENT_TEXT: Record<KpiAccent, string> = {
  get primary() {
    return getClassMap().textColor('primary')
  },
  get secondary() {
    return getClassMap().textColor('secondary')
  },
  get success() {
    return getClassMap().textColor('success')
  },
  get warning() {
    return getClassMap().textColor('warning')
  },
  get detractor() {
    return getClassMap().textColor('danger')
  },
}

const TREND_TEXT = {
  get up() {
    return getClassMap().textColor('success')
  },
  get down() {
    return getClassMap().textColor('danger')
  },
  get neutral() {
    return getClassMap().textColor('on-surface-variant')
  },
} as const

function KpiStatCard({
  label,
  value,
  trend,
  icon,
  accent = 'primary',
  trendTone = 'neutral',
}: KpiStatCardProps) {
  const cm = getClassMap()
  useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 5),
        cm.flex({ direction: 'col', gap: 3 }),
        cm.accentCard({ tone: 'custom' }),
        cm.bgColor('surface'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
        cm.duration(200),
      )}
      style={{ ['--mol-accent' as string]: ACCENT_VAR[accent] }}
    >
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
        <span className={cm.accentCardLabel({ tone: 'custom' })}>{label}</span>
        <span
          className={cm.cn('material-symbols-outlined', cm.textSize('xl'), ACCENT_TEXT[accent])}
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>
      <span
        className={cm.cn(
          cm.textSize('3xl'),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
          cm.tabularNumbers,
        )}
      >
        {value}
      </span>
      {trend && (
        <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('medium'), TREND_TEXT[trendTone])}>
          {trend}
        </span>
      )}
    </div>
  )
}

export default KpiStatCard
export { KpiStatCard }
