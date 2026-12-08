/**
 * Quorum / dashboard KPI card — left accent border, uppercase tracking-widest
 * eyebrow, extrabold tabular-num value, optional trend pill and contextual
 * hint. Used on the Dashboard (active polls, votes cast, quorum %, response
 * rate) and Analytics page header strip.
 *
 * Translated from applicant-tracking's KpiCard / personal-finance's KpiCard
 * — same anatomy (brand accent bar, hover lift, font-black uppercase
 * eyebrow), recoloured to the cyan + emerald civic palette from DESIGN.md.
 */
import type { ReactNode } from 'react'

import { getClassMap } from '@molecule/app-ui'

export type QuorumKpiTone = 'primary' | 'accent' | 'warning' | 'error' | 'navy'

export interface QuorumKpiTrend {
  delta: string
  direction: 'up' | 'down' | 'flat'
  tone?: 'good' | 'warn' | 'bad'
}

interface QuorumKpiCardProps {
  icon?: string
  label: string
  value: ReactNode
  trend?: QuorumKpiTrend
  hint?: string
  tone?: QuorumKpiTone
}

const TREND_TONE: Record<NonNullable<QuorumKpiTrend['tone']>, string> = {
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

const TREND_ARROW: Record<QuorumKpiTrend['direction'], string> = {
  up: 'arrow_upward',
  down: 'arrow_downward',
  flat: 'remove',
}

const TONE_ACCENT: Record<QuorumKpiTone, { border: string; iconBg: string; iconFg: string }> = {
  primary: {
    border: 'var(--mol-color-info)',
    iconBg: 'color-mix(in srgb, var(--mol-color-info) 10%, transparent)',
    iconFg: 'var(--mol-color-info)',
  },
  accent: {
    border: 'var(--mol-color-success)',
    iconBg: 'color-mix(in srgb, var(--mol-color-success) 10%, transparent)',
    iconFg: 'var(--mol-color-success)',
  },
  warning: {
    border: 'var(--mol-color-warning)',
    iconBg: 'color-mix(in srgb, var(--mol-color-warning) 10%, transparent)',
    iconFg: 'var(--mol-color-warning)',
  },
  error: {
    border: 'var(--mol-color-error)',
    iconBg: 'color-mix(in srgb, var(--mol-color-error) 10%, transparent)',
    iconFg: 'var(--mol-color-error)',
  },
  navy: {
    border: 'var(--color-on-surface)',
    iconBg: 'color-mix(in srgb, var(--color-on-surface) 8%, transparent)',
    iconFg: 'var(--color-on-surface)',
  },
}

export function QuorumKpiCard({
  icon,
  label,
  value,
  trend,
  hint,
  tone = 'primary',
}: QuorumKpiCardProps) {
  const cm = getClassMap()
  const palette = TONE_ACCENT[tone]
  return (
    <div
      className={cm.cn(
        cm.sp('p', 5),
        cm.flex({ direction: 'col', gap: 'sm' }),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('all'),
        cm.accentCard({ tone: 'custom' }),
      )}
      style={{ ['--mol-accent' as string]: palette.border }}
    >
      <div className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
        <p
          className={cm.cn(
            cm.accentCardLabel({ tone: 'custom' }),
            cm.fontWeight('black'),
            cm.letterSpacing('widest'),
          )}
        >
          {label}
        </p>
        {icon ? (
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.display('grid'),
              cm.h(9),
              cm.w(9),
              cm.placeItems('center'),
              cm.cornerRadius('full'),
              cm.iconGlyphFont,
              cm.textSize({ px: 18 }),
            )}
            style={{ backgroundColor: palette.iconBg, color: palette.iconFg }}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <div className={cm.flex({ align: 'baseline', gap: 'sm' })}>
        <span
          className={cm.cn(
            cm.fontWeight('extrabold'),
            cm.tabularNumbers,
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
            cm.textSize('3xl'),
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
