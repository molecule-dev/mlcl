/**
 * KPI card — icon badge top-left, optional trend pill top-right, uppercase
 * label, large numeric value, optional unit. Hover lift + the inset accent bar.
 *
 * Translated from lms's KpiCard.tsx and personal-finance's StatRow card.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type KpiAccent = 'primary' | 'streak' | 'success' | 'info'

export interface StudyKpiCardProps {
  icon: string
  labelKey: string
  labelDefault: string
  value: string | number
  unit?: string
  delta?: number
  accent?: KpiAccent
}

/** The accent bar's color (read by `cm.accentCard({ tone: 'custom' })` via `--mol-accent`). */
const ACCENT_VAR: Record<KpiAccent, string> = {
  primary: 'var(--color-primary)',
  streak: 'var(--color-warning)',
  success: 'var(--color-success)',
  info: 'var(--color-info)',
}

const ACCENT_ICON_BG: Record<KpiAccent, string> = {
  get primary() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-container', 60),
      getClassMap().textColor('primary'),
    )
  },
  get streak() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-container', 60),
      getClassMap().textColor('warning'),
    )
  },
  get success() {
    return getClassMap().cn(
      getClassMap().bgColor('success-container', 60),
      getClassMap().textColor('success'),
    )
  },
  get info() {
    return getClassMap().cn(
      getClassMap().bgColor('info-container', 60),
      getClassMap().textColor('info'),
    )
  },
}

export function StudyKpiCard({
  icon,
  labelKey,
  labelDefault,
  value,
  unit,
  delta,
  accent = 'primary',
}: StudyKpiCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.accentCard({ tone: 'custom' }),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 30),
        cm.shadow('sm'),
        cm.transition('transform'),
        cm.duration(200),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
      )}
      style={{ ['--mol-accent' as string]: ACCENT_VAR[accent] }}
      data-mol-id={`kpi-${labelKey}`}
    >
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 5))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h(10),
            cm.w(10),
            cm.cornerRadius('xl'),
            ACCENT_ICON_BG[accent],
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
            {icon}
          </span>
        </div>
        {typeof delta === 'number' && (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.sp('px', 2),
              cm.sp('py', 1),
              delta >= 0
                ? cm.cn(cm.bgColor('success-container', 60), cm.textColor('on-success-container'))
                : cm.cn(cm.bgColor('error-container', 60), cm.textColor('on-error-container')),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              {delta >= 0 ? 'trending_up' : 'trending_down'}
            </span>
            {t(
              'studyKpiCard.delta',
              { percent: Math.abs(delta).toFixed(1) },
              { defaultValue: '{{percent}}%' },
            )}
          </span>
        )}
      </div>
      <p className={cm.accentCardLabel({ tone: 'custom' })}>
        {t(labelKey, {}, { defaultValue: labelDefault })}
      </p>
      <p
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.sp('mt', 2),
          cm.textSize('4xl'),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
        )}
      >
        {value}
        {unit && (
          <span
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.sp('ml', 1),
            )}
          >
            {unit}
          </span>
        )}
      </p>
    </div>
  )
}
