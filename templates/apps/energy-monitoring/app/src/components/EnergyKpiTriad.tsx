import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface EnergyKpi {
  /** Stable key for translation namespacing. */
  key: 'consumption' | 'production' | 'export' | 'import' | 'peak' | 'off-peak' | 'cost' | string
  /** Short user-facing label (translatable). */
  label: string
  /** Pre-formatted display value (e.g. "12.4 kWh", "$3.42"). */
  value: string
  /** Material symbol icon name. */
  icon: string
  /** Tailwind text-* token for the icon chip tint. */
  tint: string
  /** Optional trend arrow indicator. */
  delta?: { direction: 'up' | 'down'; pct: number; tone: 'good' | 'bad' | 'neutral' }
}

interface EnergyKpiTriadProps {
  kpis: ReadonlyArray<EnergyKpi>
}

/**
 * KPI strip — surface-container-lowest cards with a tinted material-symbol
 * chip in a white-shadow square, uppercase 10px label, 3xl-extrabold
 * mono value, and an optional ▲/▼ trend pill.
 *
 * Translated from smart-home-dashboard's RoomTriad and personal-finance's
 * AccountsTriad — group-hover scale on the icon chip + caps tracking-widest
 * label + tabular-nums value. Renders any 1–4 cards; defaults to a 4-up
 * grid that collapses to 1-col on mobile.
 */
export function EnergyKpiTriad({ kpis }: EnergyKpiTriadProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const featured = kpis.slice(0, 4)
  if (featured.length === 0) return null

  const colsClass =
    featured.length >= 4
      ? cm.cn(
          cm.gridColumns(1),
          cm.when({ from: 'sm' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(4),
        )
      : featured.length === 3
        ? cm.cn(cm.gridColumns(1), cm.when({ from: 'md' }).gridColumns(3))
        : featured.length === 2
          ? cm.cn(cm.gridColumns(1), cm.when({ from: 'md' }).gridColumns(2))
          : cm.gridColumns(1)

  return (
    <section className={cm.cn(cm.grid({ gap: 'lg' }), colsClass)}>
      {featured.map((kpi) => (
        <div
          key={kpi.key}
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.when({ on: 'hover' }).shadow('2xl'),
            cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
            cm.transition('all'),
            'group',
          )}
        >
          <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 6))}>
            <div
              className={cm.cn(
                cm.sp('p', 3),
                kpi.tint,
                cm.bgColor('surface'),
                cm.cornerRadius('xl'),
                cm.shadow('sm'),
                cm.when({ group: 'hover' }).scale(110),
                cm.transition('transform'),
              )}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                {kpi.icon}
              </span>
            </div>
            {kpi.delta ? (
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 2),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.textSize({ px: 10 }),
                  cm.sp('py', 0.5),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.tabularNumbers,
                  kpi.delta.tone === 'good'
                    ? cm.cn(cm.bgColor('success-container'), cm.textColor('on-success-container'))
                    : kpi.delta.tone === 'bad'
                      ? cm.cn(cm.bgColor('error-container'), cm.textColor('on-error-container'))
                      : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 10 }))}
                  aria-hidden="true"
                >
                  {kpi.delta.direction === 'up' ? 'trending_up' : 'trending_down'}
                </span>
                {t(
                  `energyKpiTriad.delta.${kpi.delta.direction}`,
                  { pct: kpi.delta.pct.toFixed(1) },
                  { defaultValue: '{{pct}}%' },
                )}
              </span>
            ) : null}
          </div>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.sp('mb', 1),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(`energyKpiTriad.label.${kpi.key}`, {}, { defaultValue: kpi.label })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontFamily('mono'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
            )}
          >
            {kpi.value}
          </p>
        </div>
      ))}
    </section>
  )
}
