import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * KPI card with the shared inset accent bar, uppercase label in the accent color,
 * extrabold value, and an optional micro-bar sparkline. Used in the
 * Home and SpacesIndex summary rows.
 *
 * Translated from document-collaboration/QuillonKpiCard.tsx and the
 * editorial KPI treatment from contract-management — adapted to
 * Cairn's primary teal + amber palette.
 */
export interface CairnKpiCardProps {
  label: string
  value: string | number
  hint?: string
  tone?: 'primary' | 'success' | 'warning' | 'error' | 'info' | 'neutral'
  trend?: number[]
}

const ACCENT_VAR: Record<NonNullable<CairnKpiCardProps['tone']>, string> = {
  primary: 'var(--color-primary)',
  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  error: 'var(--color-error)',
  info: 'var(--color-info)',
  neutral: 'var(--color-outline)',
}

const ACCENT_BAR: Record<NonNullable<CairnKpiCardProps['tone']>, string> = {
  get primary() {
    return getClassMap().bgColor('primary', 70)
  },
  get success() {
    return getClassMap().bgColor('success', 70)
  },
  get warning() {
    return getClassMap().bgColor('warning', 70)
  },
  get error() {
    return getClassMap().bgColor('error', 70)
  },
  get info() {
    return getClassMap().bgColor('info', 70)
  },
  get neutral() {
    return getClassMap().bgColor('outline', 60)
  },
}

export function CairnKpiCard({ label, value, hint, tone = 'primary', trend }: CairnKpiCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const trendBars = trend && trend.length > 0 ? trend.slice(-8) : null
  const max = trendBars ? Math.max(...trendBars, 1) : 1

  return (
    <div
      className={cm.cn(
        cm.sp('p', 5),
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.accentCard({ tone: 'custom' }),
        cm.minH({ rem: 7 }),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
        cm.transition('transform'),
        cm.when({ on: 'hover' }).translateY(-0.5),
      )}
      style={{ ['--mol-accent' as string]: ACCENT_VAR[tone] }}
    >
      <p className={cm.accentCardLabel({ tone: 'custom' })}>{label}</p>
      <div
        className={cm.cn(
          cm.sp('mt', 2),
          cm.flex({ align: 'baseline', justify: 'between', gap: 'sm' }),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.tabularNumbers,
            cm.textColor('on-surface'),
          )}
        >
          {value}
        </span>
        {trendBars ? (
          <div
            className={cm.cn(cm.flex({ align: 'end' }), cm.h(8), cm.gap(0.5))}
            aria-label={t('cairnKpiCard.trend', {}, { defaultValue: 'Recent trend' })}
            role="img"
          >
            {trendBars.map((v, i) => (
              <span
                key={i}
                className={cm.cn(cm.w(1), cm.cornerRadius('sm', 'top'), ACCENT_BAR[tone])}
                style={{ height: `${Math.max(8, (v / max) * 100)}%` }}
              />
            ))}
          </div>
        ) : null}
      </div>
      {hint ? (
        <p className={cm.cn(cm.sp('mt', 2), cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {hint}
        </p>
      ) : null}
    </div>
  )
}
