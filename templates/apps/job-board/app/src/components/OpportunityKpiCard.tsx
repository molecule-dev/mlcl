/**
 * Dashboard KPI card — inset accent bar, uppercase label in its color,
 * extrabold tabular-num value, optional trend pill and contextual hint, hover
 * lift transition.
 *
 * Translated from applicant-tracking's KpiCard — same brand accent bar
 * + font-black uppercase eyebrow + 3xl extrabold value anatomy. Used 4× on
 * Placement's Dashboard for active jobs / applications / interviews / offers.
 */
import type { ReactNode } from 'react'

import { getClassMap } from '@molecule/app-ui'

export interface KpiTrend {
  delta: string
  direction: 'up' | 'down' | 'flat'
  tone?: 'good' | 'warn' | 'bad'
}

interface OpportunityKpiCardProps {
  icon?: string
  label: string
  value: ReactNode
  trend?: KpiTrend
  hint?: string
}

const TREND_TONE: Record<NonNullable<KpiTrend['tone']>, string> = {
  get good() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 10),
      getClassMap().textColor('success'),
    )
  },
  get warn() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 15),
      getClassMap().textColor('warning'),
    )
  },
  get bad() {
    return getClassMap().cn(getClassMap().bgColor('error', 10), getClassMap().textColor('error'))
  },
}

const TREND_ARROW: Record<KpiTrend['direction'], string> = {
  up: 'arrow_upward',
  down: 'arrow_downward',
  flat: 'remove',
}

export function OpportunityKpiCard({ icon, label, value, trend, hint }: OpportunityKpiCardProps) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 5),
        cm.flex({ direction: 'col', gap: 'sm' }),
        cm.accentCard({ tone: 'primary' }),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('all'),
      )}
    >
      <header className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
        <p className={cm.accentCardLabel({ tone: 'primary' })}>{label}</p>
        {icon ? (
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.display('grid'),
              cm.h(9),
              cm.w(9),
              cm.placeItems('center'),
              cm.cornerRadius('full'),
              cm.bgColor('primary', 10),
              cm.textColor('primary'),
              cm.iconGlyphFont,
              cm.textSize({ px: 18 }),
            )}
          >
            {icon}
          </span>
        ) : null}
      </header>
      <div className={cm.flex({ align: 'baseline', gap: 'sm' })}>
        <span
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.tabularNumbers,
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {value}
        </span>
        {trend ? (
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 0.5),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              TREND_TONE[trend.tone ?? 'good'],
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden="true">
              {TREND_ARROW[trend.direction]}
            </span>
            {trend.delta}
          </span>
        ) : null}
      </div>
      {hint ? (
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>{hint}</p>
      ) : null}
    </div>
  )
}
