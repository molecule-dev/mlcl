import type { ReactNode } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * KPI tile — uppercase 10px black-tracking-widest label, 4xl-extrabold value,
 * inset accent bar (label in its color), hover lift. Used in triads/quads above the activity feed.
 *
 * Translated from project-management's KpiCard.tsx and crm's StatsRow tile —
 * Driftboard re-tones the accent bar per metric (primary blue, emerald,
 * amber) instead of always primary.
 */
export type KpiAccent = 'primary' | 'success' | 'warning' | 'critical' | 'neutral'

interface KpiTileProps {
  icon: string
  label: string
  value: ReactNode
  delta?: string
  deltaTrend?: 'up' | 'down' | 'flat'
  accent?: KpiAccent
}

/** The accent bar's color (read by `cm.accentCard({ tone: 'custom' })` via `--mol-accent`). */
const ACCENT_VAR: Record<KpiAccent, string> = {
  primary: 'var(--color-primary)',
  success: 'var(--color-emerald-500)',
  warning: 'var(--color-amber-500)',
  critical: 'var(--color-error)',
  neutral: 'var(--color-outline-variant)',
}

const ACCENT_ICON: Record<KpiAccent, string> = {
  get primary() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 10),
      getClassMap().textColor('primary'),
    )
  },
  get success() {
    return getClassMap().cn(
      getClassMap().bgColor('emerald-500', 10),
      getClassMap().textColor('success'),
    )
  },
  get warning() {
    return getClassMap().cn(
      getClassMap().bgColor('amber-500', 10),
      getClassMap().textColor('warning'),
    )
  },
  get critical() {
    return getClassMap().cn(getClassMap().bgColor('error', 10), getClassMap().textColor('error'))
  },
  get neutral() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

export function KpiTile({
  icon,
  label,
  value,
  delta,
  deltaTrend = 'up',
  accent = 'primary',
}: KpiTileProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const trendColor =
    deltaTrend === 'down'
      ? cm.textColor('error')
      : deltaTrend === 'flat'
        ? cm.textColor('on-surface-variant')
        : cm.textColor('success')
  const trendIcon =
    deltaTrend === 'down' ? 'arrow_downward' : deltaTrend === 'flat' ? 'remove' : 'arrow_upward'

  return (
    <div
      className={cm.cn(
        cm.sp('p', 5),
        cm.flex({ direction: 'col' }),
        cm.stack(3),
        cm.accentCard({ tone: 'custom' }),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
        cm.transition('transform'),
        cm.when({ on: 'hover' }).translateY(-0.5),
      )}
      style={{ ['--mol-accent' as string]: ACCENT_VAR[accent] }}
    >
      <div className={cm.flex({ justify: 'between', align: 'center' })}>
        <span
          className={cm.cn(
            cm.w(10),
            cm.h(10),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.cornerRadius('lg'),
            ACCENT_ICON[accent],
          )}
        >
          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
            {icon}
          </span>
        </span>
        {delta ? (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.letterSpacing('widest'),
              cm.textTransform('uppercase'),
              trendColor,
            )}
          >
            <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
              {trendIcon}
            </span>
            {delta}
          </span>
        ) : null}
      </div>
      <div>
        <p className={cm.accentCardLabel({ tone: 'custom' })}>{label}</p>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {value}
        </p>
      </div>
      <span className={cm.srOnly}>
        {t('kpiTile.context', { label }, { defaultValue: '{{label}} metric' })}
      </span>
    </div>
  )
}

export default KpiTile
