import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface KpiSummaryCardProps {
  /** Material Symbols Outlined glyph name. */
  icon: string
  /** Localised label rendered as eyebrow caps. */
  label: string
  /** Big tabular-nums value. */
  value: string | number
  /** Optional trend caption + direction. */
  trend?: { label: string; direction: 'up' | 'down' | 'flat' }
  /** Drives left border accent + icon tint. */
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'neutral'
  className?: string
}

/** The tone's accent color: the inset bar and the label (DESIGN.md → "Accent bars"). */
const TONE_ACCENT: Record<NonNullable<KpiSummaryCardProps['tone']>, string> = {
  // 700/800/600 stops: the accent doubles as the 11px uppercase label's
  // text color (accentCardLabel tone custom), and the 500 stops fail the
  // 4.5:1 AA floor on the card background (axe serious on the a11y gate).
  primary: 'var(--color-primary)',
  success: 'var(--color-emerald-700)',
  warning: 'var(--color-amber-800)',
  danger: 'var(--color-red-700)',
  neutral: 'var(--color-slate-600)',
}

const TONE_ICON_BG: Record<NonNullable<KpiSummaryCardProps['tone']>, string> = {
  get primary() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-fixed'),
      getClassMap().textColor('primary'),
    )
  },
  get success() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success-text'),
    )
  },
  get warning() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get danger() {
    return getClassMap().cn(getClassMap().bgColor('error-light'), getClassMap().textColor('error'))
  },
  get neutral() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-secondary'),
      getClassMap().textColor('foreground-secondary'),
    )
  },
}

/**
 * Top-of-dashboard KPI tile — icon chip, eyebrow label, big value, trend
 * footer. Translated from project-management/KpiCard.tsx (left-edge
 * elevation pattern) and crm/KpiCard.tsx (tone palette), adapted to OKR
 * brand cadence (uppercase 10px caps, tabular-nums values).
 */
export function KpiSummaryCard({
  icon,
  label,
  value,
  trend,
  tone = 'primary',
  className,
}: KpiSummaryCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const trendColor =
    trend?.direction === 'up'
      ? cm.textColor('success-text')
      : trend?.direction === 'down'
        ? cm.textColor('error')
        : cm.textColor('on-surface-variant')
  const trendIcon =
    trend?.direction === 'up'
      ? 'trending_up'
      : trend?.direction === 'down'
        ? 'trending_down'
        : 'trending_flat'

  return (
    <div
      className={cm.cn(
        cm.sp('p', 5),
        cm.stack(3),
        cm.accentCard({ tone: 'custom' }),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
        cm.duration(200),
        className,
      )}
      style={{ ['--mol-accent' as string]: TONE_ACCENT[tone] }}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }))}>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.iconGlyphFont,
            cm.w(10),
            cm.h(10),
            cm.cornerRadius('lg'),
            cm.textSize({ px: 22 }),
            TONE_ICON_BG[tone],
          )}
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          {icon}
        </span>
        {trend && (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.fontWeight('bold'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.tabularNumbers,
              trendColor,
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>{trendIcon}</span>
            {trend.label}
          </span>
        )}
      </div>
      <span className={cm.accentCardLabel({ tone: 'custom' })}>{label}</span>
      <p
        className={cm.cn(
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
          cm.tabularNumbers,
          cm.textColor('on-surface'),
          cm.textSize('3xl'),
        )}
      >
        {value}
      </p>
      <span className={cm.srOnly}>
        {t('kpiSummaryCard.srLabel', { label, value }, { defaultValue: '{{label}}: {{value}}' })}
      </span>
    </div>
  )
}

export default KpiSummaryCard
