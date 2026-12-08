import { getClassMap } from '@molecule/app-ui'

/**
 * KPI dashboard card — DESIGN.md "KPI Dashboard Card" component.
 *
 * 24px padding, sm shadow, hover-lift transition, 2rem metric value with
 * tabular numerals, uppercase tracked-out 10px label, an accent stripe
 * down the leading edge matching the metric's tone, and a tiny inline
 * trend indicator.
 *
 * Translated from property-listing/AgentDashboardKpiCard.tsx, retuned to
 * use the Locus design tokens (semi-transparent leading stripe in the
 * metric tone, tabular metric value, hover-lift instead of just a
 * shadow change).
 */

export type KpiTone = 'primary' | 'success' | 'warning' | 'error' | 'info' | 'overstock'

interface InventoryKpiCardProps {
  label: string
  value: string
  hint?: string
  trend?: { value: string; positive: boolean }
  icon?: string
  tone?: KpiTone
  dataTestId?: string
}

const TONES: Record<KpiTone, { border: string; iconBg: string; iconText: string }> = {
  primary: {
    border: 'var(--color-primary)',
    iconBg: 'color-mix(in srgb, var(--color-primary) 14%, transparent)',
    iconText: 'var(--color-primary)',
  },
  success: {
    border: 'var(--color-stock-in)',
    iconBg: 'var(--color-stock-in-bg)',
    iconText: 'var(--color-stock-in)',
  },
  warning: {
    border: 'var(--color-stock-low)',
    iconBg: 'var(--color-stock-low-bg)',
    iconText: 'var(--color-stock-low)',
  },
  error: {
    border: 'var(--color-stock-out)',
    iconBg: 'var(--color-stock-out-bg)',
    iconText: 'var(--color-stock-out)',
  },
  info: {
    border: 'var(--color-stock-incoming)',
    iconBg: 'var(--color-stock-incoming-bg)',
    iconText: 'var(--color-stock-incoming)',
  },
  overstock: {
    border: 'var(--color-stock-overstock)',
    iconBg: 'var(--color-stock-overstock-bg)',
    iconText: 'var(--color-stock-overstock)',
  },
}

export function InventoryKpiCard({
  label,
  value,
  hint,
  trend,
  icon,
  tone = 'primary',
  dataTestId,
}: InventoryKpiCardProps) {
  const cm = getClassMap()
  const palette = TONES[tone]

  return (
    <article
      data-testid={dataTestId}
      className={cm.cn(
        cm.sp('p', 6),
        cm.flex({ direction: 'col', gap: 'sm' }),
        cm.cornerRadius('xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 60),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('all'),
        cm.accentCard({ tone: 'custom' }),
      )}
      style={{ ['--mol-accent' as string]: palette.border }}
    >
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.2 }),
            cm.accentCardLabel({ tone: 'custom' }),
          )}
        >
          {label}
        </p>
        {icon && (
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.h(9),
              cm.w(9),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.cornerRadius('full'),
            )}
            style={{ backgroundColor: palette.iconBg, color: palette.iconText }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))} data-icon={icon}>
              {icon}
            </span>
          </span>
        )}
      </div>
      <p
        className={cm.cn(
          cm.textSize({ rem: 2 }),
          cm.fontWeight('extrabold'),
          cm.lineHeight('none'),
          cm.textColor('on-surface'),
          cm.tabularNumbers,
          cm.letterSpacing('tight'),
        )}
      >
        {value}
      </p>
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'sm' }))}>
        {hint && (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>{hint}</p>
        )}
        {trend && (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.cornerRadius('md'),
              cm.sp('px', 2),
              cm.sp('py', 0.5),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.tabularNumbers,
            )}
            style={{
              backgroundColor: trend.positive
                ? 'var(--color-stock-in-bg)'
                : 'var(--color-stock-out-bg)',
              color: trend.positive ? 'var(--color-stock-in)' : 'var(--color-stock-out)',
            }}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
              data-icon={trend.positive ? 'arrow_upward' : 'arrow_downward'}
            >
              {trend.positive ? 'arrow_upward' : 'arrow_downward'}
            </span>
            {trend.value}
          </span>
        )}
      </div>
    </article>
  )
}

export default InventoryKpiCard
