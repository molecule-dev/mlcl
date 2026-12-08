/**
 * Editorial KPI quad — uppercase 10px label, oversized value, accent
 * left border, hover-lift transform. The 4 cells are tuned to the
 * Snagr fixture vocabulary (lifetime savings, redeemed, saved, expiring).
 *
 * Translated from online-store's AdminDashboardKpiGrid.tsx — same
 * card-with-icon-pill anatomy, re-skinned with Snagr's accent palette
 * and DESIGN.md typography conventions (font-black tracking-widest labels).
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface SavingsKpiGridStats {
  total_savings_cents: number
  saved_count: number
  redeemed_count: number
  expiring_count: number
}

export interface SavingsKpiGridProps {
  stats: SavingsKpiGridStats
}

function fmtUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

interface KpiCellProps {
  label: string
  value: string
  glyph: string
  /** The accent bar's color, e.g. `var(--color-secondary)`. */
  accent: string
  /** Tailwind text + bg classes for the icon pill, e.g. `bg-secondary/15 text-secondary`. */
  iconTone: string
  trend?: { delta: string; positive: boolean }
}

function KpiCell({ label, value, glyph, accent, iconTone, trend }: KpiCellProps) {
  const cm = getClassMap()
  return (
    <div
      data-mol-id={`kpi-${label.toLowerCase().replace(/\s+/g, '-')}`}
      className={cm.cn(
        cm.sp('p', 5),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 30),
        cm.accentCard({ tone: 'custom' }),
        cm.transition('all'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
      )}
      style={{ ['--mol-accent' as string]: accent }}
    >
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 3))}>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h(9),
            cm.w(9),
            cm.cornerRadius('lg'),
            iconTone,
          )}
          aria-hidden="true"
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>{glyph}</span>
        </span>
        {trend && (
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              trend.positive
                ? cm.cn(cm.bgColor('secondary', 15), cm.textColor('secondary'))
                : cm.cn(cm.bgColor('primary', 15), cm.textColor('primary')),
            )}
          >
            {trend.delta}
          </span>
        )}
      </div>
      <p className={cm.cn(cm.accentCardLabel({ tone: 'custom' }))}>{label}</p>
      <p
        className={cm.cn(
          cm.sp('mt', 1),
          cm.textSize('3xl'),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
        )}
      >
        {value}
      </p>
    </div>
  )
}

export function SavingsKpiGrid({ stats }: SavingsKpiGridProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.grid({ gap: 'md' }),
        cm.gridColumns(1),
        cm.when({ from: 'sm' }).gridColumns(2),
        cm.when({ from: 'lg' }).gridColumns(4),
      )}
    >
      <KpiCell
        label={t('savingsKpiGrid.lifetime', {}, { defaultValue: 'Lifetime savings' })}
        value={fmtUsd(stats.total_savings_cents)}
        glyph="savings"
        accent="var(--color-secondary)"
        iconTone={cm.cn(cm.bgColor('secondary', 15), cm.textColor('secondary'))}
        trend={{ delta: '+12%', positive: true }}
      />
      <KpiCell
        label={t('savingsKpiGrid.redeemed', {}, { defaultValue: 'Redeemed' })}
        value={String(stats.redeemed_count)}
        glyph="check_circle"
        accent="var(--color-tertiary)"
        iconTone={cm.cn(cm.bgColor('tertiary', 15), cm.textColor('tertiary'))}
        trend={{ delta: '+3', positive: true }}
      />
      <KpiCell
        label={t('savingsKpiGrid.saved', {}, { defaultValue: 'Saved coupons' })}
        value={String(stats.saved_count)}
        glyph="bookmark"
        accent="var(--color-primary)"
        iconTone={cm.cn(cm.bgColor('primary', 15), cm.textColor('primary'))}
      />
      <KpiCell
        label={t('savingsKpiGrid.expiring', {}, { defaultValue: 'Expiring < 7d' })}
        value={String(stats.expiring_count)}
        glyph="alarm"
        accent="var(--color-error)"
        iconTone={cm.cn(cm.bgColor('error', 15), cm.textColor('error'))}
        trend={{
          delta: t('savingsKpiGrid.urgent', {}, { defaultValue: 'urgent' }),
          positive: false,
        }}
      />
    </div>
  )
}
