import { useTranslation } from '@molecule/app-react'
import { type AccentTone, getClassMap } from '@molecule/app-ui'

/**
 * KPI card with the shared inset accent bar in a semantic tone, an uppercase label in the same tone,
 * extrabold value, and an optional micro-bar sparkline.
 *
 * Translated from crm/KpiCard.tsx — adapted to Vellum's status palette
 * (`primary` / `success` / `warning` / `error` derived from DESIGN.md).
 */
export interface VellumKpiCardProps {
  label: string
  value: string | number
  hint?: string
  tone?: 'primary' | 'success' | 'warning' | 'error' | 'neutral'
  trend?: number[]
}

const ACCENT_TONE: Record<NonNullable<VellumKpiCardProps['tone']>, AccentTone> = {
  primary: 'primary',
  success: 'success',
  warning: 'warning',
  error: 'error',
  neutral: 'default',
}

const ACCENT_BAR: Record<NonNullable<VellumKpiCardProps['tone']>, string> = {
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
  get neutral() {
    return getClassMap().bgColor('outline', 60)
  },
}

export function VellumKpiCard({ label, value, hint, tone = 'primary', trend }: VellumKpiCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const trendBars = trend && trend.length > 0 ? trend.slice(-8) : null
  const max = trendBars ? Math.max(...trendBars, 1) : 1

  return (
    <div
      className={cm.cn(
        cm.sp('p', 5),
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.minH({ rem: 7 }),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
        cm.transition('transform'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.accentCard({ tone: ACCENT_TONE[tone] }),
      )}
    >
      <p
        className={cm.cn(
          cm.accentCardLabel({ tone: ACCENT_TONE[tone] }),
          cm.fontWeight('extrabold'),
        )}
      >
        {label}
      </p>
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
            aria-label={t('vellumKpiCard.trend', {}, { defaultValue: 'Recent trend' })}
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
