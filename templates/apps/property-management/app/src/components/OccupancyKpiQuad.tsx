import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Quad of KPI cards summarising portfolio status — Occupied / Vacant
 * / Overdue / Lease Expiring. Each card has a colored left border
 * accent, uppercase 10px label, extrabold value, hover lift.
 *
 * Translated from property-listing/AgentDashboardKpiCard.tsx and
 * personal-finance/DashboardAccountOverview.tsx; status palette
 * sourced from Hearthstone DESIGN.md.
 */
export interface OccupancyKpiQuadProps {
  occupiedUnits: number
  totalUnits: number
  vacantUnits: number
  overdueCount: number
  leaseExpiringCount: number
}

interface CardSpec {
  to: string
  key: string
  defaultLabel: string
  value: string
  defaultSublabel: string
  icon: string
  /** The card's accent color (the inset bar and its label). */
  accentVar: string
  accentText: string
  iconBg: string
}

export function OccupancyKpiQuad({
  occupiedUnits,
  totalUnits,
  vacantUnits,
  overdueCount,
  leaseExpiringCount,
}: OccupancyKpiQuadProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const occupancyPct = totalUnits > 0 ? Math.round((occupiedUnits / totalUnits) * 100) : 0

  const cards: ReadonlyArray<CardSpec> = [
    {
      to: '/properties?filter=occupied',
      key: 'occupied',
      defaultLabel: 'Occupied',
      value: `${occupancyPct}%`,
      defaultSublabel: '{{occupied}} of {{total}} units',
      icon: 'home',
      accentVar: 'var(--color-emerald-500)',
      accentText: cm.textColor('success'),
      iconBg: cm.cn(cm.bgColor('success-light'), cm.textColor('success')),
    },
    {
      to: '/properties?filter=vacancies',
      key: 'vacant',
      defaultLabel: 'Vacant',
      value: String(vacantUnits),
      defaultSublabel: 'ready to list',
      icon: 'meeting_room',
      accentVar: 'var(--color-amber-500)',
      accentText: cm.textColor('warning'),
      iconBg: cm.cn(cm.bgColor('warning-light'), cm.textColor('warning')),
    },
    {
      to: '/finances?filter=overdue',
      key: 'overdue',
      defaultLabel: 'Overdue',
      value: String(overdueCount),
      defaultSublabel: 'rent payments late',
      icon: 'warning',
      accentVar: 'var(--color-red-500)',
      accentText: cm.textColor('error'),
      iconBg: cm.cn(cm.bgColor('error-light'), cm.textColor('error')),
    },
    {
      to: '/leases?filter=expiring',
      key: 'expiring',
      defaultLabel: 'Lease Expiring',
      value: String(leaseExpiringCount),
      defaultSublabel: 'within 60 days',
      icon: 'event',
      accentVar: 'var(--color-violet-500)',
      accentText: cm.textColor('tertiary'),
      iconBg: cm.cn(cm.bgColor('tertiary-container'), cm.textColor('on-tertiary-container')),
    },
  ]

  return (
    <section
      className={cm.cn(
        cm.grid({ gap: 'lg' }),
        cm.gridColumns(1),
        cm.when({ from: 'sm' }).gridColumns(2),
        cm.when({ from: 'lg' }).gridColumns(4),
      )}
      data-mol-id="occupancy-kpi-quad"
    >
      {cards.map((c) => (
        <Link
          key={c.key}
          to={c.to}
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'sm' }),
            cm.sp('p', 6),
            cm.accentCard({ tone: 'custom' }),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.when({ on: 'hover' }).shadow('md'),
            cm.transition('all'),
          )}
          style={{ ['--mol-accent' as string]: c.accentVar }}
        >
          <div className={cm.flex({ align: 'center', justify: 'between' })}>
            <span className={cm.accentCardLabel({ tone: 'custom' })}>
              {t(`occupancyKpiQuad.${c.key}.label`, {}, { defaultValue: c.defaultLabel })}
            </span>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(8),
                cm.h(8),
                cm.roundedFull,
                c.iconBg,
              )}
              aria-hidden="true"
            >
              <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
                {c.icon}
              </span>
            </span>
          </div>
          <span
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.letterSpacing('tight'),
              c.accentText,
            )}
          >
            {c.value}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              `occupancyKpiQuad.${c.key}.sublabel`,
              { occupied: occupiedUnits, total: totalUnits },
              { defaultValue: c.defaultSublabel },
            )}
          </span>
        </Link>
      ))}
    </section>
  )
}

export default OccupancyKpiQuad
