import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * KPI tile — left-edge accent border, uppercase 10px label, large
 * extrabold value, hover lift.
 *
 * Translated from lms/KpiCard.tsx — same icon-chip + value structure,
 * tightened to a single configurable component for the Aula dashboard.
 */
export type StatPillTone = 'primary' | 'secondary' | 'success' | 'tertiary' | 'error'

const TONE_VAR: Record<StatPillTone, string> = {
  primary: 'var(--color-primary)',
  secondary: 'var(--color-secondary)',
  success: 'var(--color-success)',
  tertiary: 'var(--color-tertiary)',
  error: 'var(--color-error)',
}

const TONE_ICON_BG: Record<StatPillTone, string> = {
  get primary() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-container'),
      getClassMap().textColor('on-primary-container'),
    )
  },
  get secondary() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary', 15),
      getClassMap().textColor('secondary-dark'),
    )
  },
  get success() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 15),
      getClassMap().textColor('success'),
    )
  },
  get tertiary() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary-container'),
      getClassMap().textColor('on-tertiary-container'),
    )
  },
  get error() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container'),
      getClassMap().textColor('on-error-container'),
    )
  },
}

const TONE_DELTA: Record<StatPillTone, string> = {
  get primary() {
    return getClassMap().textColor('primary')
  },
  get secondary() {
    return getClassMap().textColor('secondary-dark')
  },
  get success() {
    return getClassMap().textColor('success')
  },
  get tertiary() {
    return getClassMap().textColor('tertiary')
  },
  get error() {
    return getClassMap().textColor('error')
  },
}

export interface StatPillProps {
  icon?: string
  label?: string
  value?: string | number
  unit?: string
  delta?: string
  deltaTrend?: 'up' | 'down' | 'flat'
  tone?: StatPillTone
}

export function StatPill({
  icon = 'school',
  label,
  value = '5',
  unit,
  delta,
  deltaTrend = 'up',
  tone = 'primary',
}: StatPillProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const labelText = label ?? t('statPill.label', {}, { defaultValue: 'Active courses' })

  const trendIcon =
    deltaTrend === 'down'
      ? 'trending_down'
      : deltaTrend === 'flat'
        ? 'trending_flat'
        : 'trending_up'

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.accentCard({ tone: 'custom' }),
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('all'),
      )}
      style={{ ['--mol-accent' as string]: TONE_VAR[tone] }}
    >
      <div className={cm.cn(cm.flex({ align: 'start', justify: 'between' }), cm.sp('mb', 4))}>
        <div
          className={cm.cn(
            cm.h(11),
            cm.w(11),
            cm.cornerRadius('xl'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            TONE_ICON_BG[tone],
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))}>{icon}</span>
        </div>
        {delta ? (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 1 }),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              TONE_DELTA[tone],
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>{trendIcon}</span>
            {delta}
          </span>
        ) : null}
      </div>
      <p className={cm.accentCardLabel({ tone: 'custom' })}>{labelText}</p>
      <p
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.sp('mt', 1),
          cm.textSize('3xl'),
          cm.lineHeight('none'),
          cm.letterSpacing('tight'),
          cm.tabularNumbers,
          cm.textColor('on-surface'),
        )}
      >
        {value}
        {unit ? (
          <span
            className={cm.cn(
              cm.sp('ml', 1),
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {unit}
          </span>
        ) : null}
      </p>
    </div>
  )
}

export default StatPill
