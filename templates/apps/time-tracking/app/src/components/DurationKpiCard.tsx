import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * KPI tile — left-border-accent + uppercase-widest label + extrabold value
 * (mono tabular-nums for time/money) + small trend indicator. Hover lift.
 *
 * Translated from project-management's KpiCard.tsx and personal-finance's
 * SavingsCard treatment.
 */

export type DurationKpiAccent = 'primary' | 'emerald' | 'violet' | 'amber' | 'rose'

const ACCENT_CLASSES: Record<
  DurationKpiAccent,
  { accent: string; chip: string; icon: string; trend: string }
> = {
  primary: {
    accent: 'var(--color-blue-500)',
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('blue-100'),
        getClassMap().textColor('blue-700'),
      )
    },
    get icon() {
      return getClassMap().textColor('blue-600')
    },
    get trend() {
      return getClassMap().textColor('blue-700')
    },
  },
  emerald: {
    accent: 'var(--color-emerald-500)',
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('success-light'),
        getClassMap().textColor('success'),
      )
    },
    get icon() {
      return getClassMap().textColor('success')
    },
    get trend() {
      return getClassMap().textColor('success')
    },
  },
  violet: {
    accent: 'var(--color-violet-500)',
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('violet-100'),
        getClassMap().textColor('violet-700'),
      )
    },
    get icon() {
      return getClassMap().textColor('violet-600')
    },
    get trend() {
      return getClassMap().textColor('violet-700')
    },
  },
  amber: {
    accent: 'var(--color-amber-500)',
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-light'),
        getClassMap().textColor('warning'),
      )
    },
    get icon() {
      return getClassMap().textColor('warning')
    },
    get trend() {
      return getClassMap().textColor('warning')
    },
  },
  rose: {
    accent: 'var(--color-rose-500)',
    get chip() {
      return getClassMap().cn(getClassMap().bgColor('rose-100'), getClassMap().textColor('error'))
    },
    get icon() {
      return getClassMap().textColor('error')
    },
    get trend() {
      return getClassMap().textColor('error')
    },
  },
}

export interface DurationKpiCardProps {
  label: string
  value: string
  icon: string
  trend?: string
  trendDirection?: 'up' | 'down' | 'flat'
  accent?: DurationKpiAccent
  mono?: boolean
}

export function DurationKpiCard({
  label,
  value,
  icon,
  trend,
  trendDirection = 'up',
  accent = 'primary',
  mono = true,
}: DurationKpiCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tone = ACCENT_CLASSES[accent]
  const trendIcon =
    trendDirection === 'down'
      ? 'trending_down'
      : trendDirection === 'flat'
        ? 'trending_flat'
        : 'trending_up'

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.accentCard({ tone: 'custom' }),
        cm.bgColor('surface'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
        cm.duration(200),
      )}
      style={{ ['--mol-accent' as string]: tone.accent }}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
        <span
          className={cm.cn(
            cm.sp('p', 2),
            cm.iconGlyphFont,
            cm.cornerRadius('lg'),
            tone.chip,
            tone.icon,
          )}
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          {icon}
        </span>
        {trend && (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('black'),
              tone.trend,
            )}
          >
            <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
              {trendIcon}
            </span>
            {t('durationKpiCard.trend', { trend }, { defaultValue: '{{trend}}' })}
          </span>
        )}
      </div>
      <p className={cm.cn(cm.accentCardLabel({ tone: 'custom' }), cm.sp('mb', 1))}>
        {t('durationKpiCard.label', { label }, { defaultValue: '{{label}}' })}
      </p>
      <p
        className={cm.cn(
          cm.textSize('3xl'),
          cm.fontWeight('extrabold'),
          cm.textColor('foreground'),
          mono && cm.cn(cm.fontFamily('mono'), cm.tabularNumbers),
        )}
      >
        {t('durationKpiCard.value', { value }, { defaultValue: '{{value}}' })}
      </p>
    </div>
  )
}

export default DurationKpiCard
