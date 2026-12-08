import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Compact KPI card with the inset accent bar, uppercase label in its color, and
 * extrabold value. Hover lifts the card slightly. Used in the metric
 * triad/quad above the dashboard activity feed.
 *
 * Translated from personal-finance's DashboardAccountOverview pattern,
 * narrowed to a single-stat editorial card.
 */
export interface WritingStatCardProps {
  /** Translation key — the i18n key used for the label fallback. */
  labelKey: string
  /** English fallback shown if no translation exists. */
  labelDefault: string
  /** Pre-formatted display value (e.g. "12,400" or "92"). */
  value: string
  /** Optional secondary suffix (e.g. "/100"). */
  suffix?: string
  /** Material Symbols Outlined glyph. */
  icon: string
  /**
   * Accent color: `primary` for documents, `secondary` for SEO/score-related,
   * `success` for published, `info` for readability. Drives the accent bar,
   * the label and the icon tint.
   */
  tone?: 'primary' | 'secondary' | 'success' | 'info'
  /** Optional trend pill (e.g. "+12%"). Renders only when provided. */
  trend?: string
  /** Whether the trend is positive. Defaults to true. */
  trendPositive?: boolean
}

const TONE_CLASS: Record<
  NonNullable<WritingStatCardProps['tone']>,
  { accent: string; icon: string }
> = {
  primary: {
    accent: 'var(--color-primary)',
    get icon() {
      return getClassMap().textColor('primary')
    },
  },
  secondary: {
    accent: 'var(--color-secondary)',
    get icon() {
      return getClassMap().textColor('secondary')
    },
  },
  success: {
    accent: 'var(--color-success)',
    get icon() {
      return getClassMap().textColor('success')
    },
  },
  info: {
    accent: 'var(--color-info)',
    get icon() {
      return getClassMap().textColor('info')
    },
  },
}

export function WritingStatCard({
  labelKey,
  labelDefault,
  value,
  suffix,
  icon,
  tone = 'primary',
  trend,
  trendPositive = true,
}: WritingStatCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const toneClass = TONE_CLASS[tone]
  return (
    <div
      className={cm.cn(
        cm.sp('p', 5),
        cm.accentCard({ tone: 'custom' }),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.transition('transform'),
        cm.when({ on: 'hover' }).translateY(-0.5),
      )}
      style={{ ['--mol-accent' as string]: toneClass.accent }}
    >
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.accentCardLabel({ tone: 'custom' }),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), toneClass.icon)}
            aria-hidden="true"
          >
            {icon}
          </span>
          {t(labelKey, {}, { defaultValue: labelDefault })}
        </span>
        {trend ? (
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('px', 2),
              cm.roundedFull,
              cm.textSize({ px: 10 }),
              cm.sp('py', 0.5),
              trendPositive
                ? cm.cn(cm.bgColor('success-container'), cm.textColor('on-success-container'))
                : cm.cn(cm.bgColor('error-container'), cm.textColor('on-error-container')),
            )}
          >
            {trend}
          </span>
        ) : null}
      </div>
      <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'xs' }))}>
        <span
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {value}
        </span>
        {suffix ? <span className={cm.cn(cm.textSize('sm'), cm.textMuted)}>{suffix}</span> : null}
      </div>
    </div>
  )
}

export default WritingStatCard
