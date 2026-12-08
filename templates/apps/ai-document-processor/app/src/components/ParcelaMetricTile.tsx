import type { ReactNode } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ParcelaMetricTileProps {
  label: string
  value: ReactNode
  icon: string
  /** Tier — picks the icon-chip background tint and accent border color. */
  tone?: 'primary' | 'accent' | 'success' | 'warning' | 'info'
  /** Helper text or inline trend below the value. */
  caption?: ReactNode
  /** When set, shows a thin progress meter under the value. 0..100. */
  meter?: number
}

const TONE_HEX: Record<NonNullable<ParcelaMetricTileProps['tone']>, string> = {
  primary: 'var(--color-primary)',
  accent: 'var(--color-type-form)' /* Parcela brand amber — #c26e28 preserved via CSS var */,
  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  info: 'var(--color-info)',
}

/**
 * KPI tile — uppercase 10px label, large extrabold value, icon chip in the
 * top-right, optional left-edge accent rule + hover-lift.
 *
 * Translated from banking-dashboard's KpiCard / personal-finance dashboard
 * tile pattern. The accent color comes from DESIGN.md semantic palette so
 * each tile carries its own meaning at a glance.
 */
export function ParcelaMetricTile({
  label,
  value,
  icon,
  tone = 'primary',
  caption,
  meter,
}: ParcelaMetricTileProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const color = TONE_HEX[tone]

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 30),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('all'),
        cm.overflow('hidden'),
        cm.accentCard({ tone: 'custom' }),
      )}
      style={{ ['--mol-accent' as string]: color }}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.accentCardLabel({ tone: 'custom' }),
          )}
          style={{ fontSize: 10 }}
        >
          {label}
        </span>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(10),
            cm.h(10),
            cm.cornerRadius('lg'),
          )}
          style={{ background: `color-mix(in srgb, ${color} 12%, transparent)`, color }}
        >
          <span
            className={cm.cn('material-symbols-outlined')}
            style={{ fontSize: 20 }}
            aria-hidden="true"
          >
            {icon}
          </span>
        </span>
      </div>
      <div>
        <div
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.tabularNumbers,
            cm.textColor('on-surface'),
          )}
        >
          {value}
        </div>
        {typeof meter === 'number' ? (
          <div
            className={cm.cn(
              cm.sp('mt', 3),
              cm.w('full'),
              cm.h(1.5),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container'),
              cm.overflow('hidden'),
            )}
            role="progressbar"
            aria-valuenow={Math.round(meter)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t(
              'parcelaMetricTile.meterAria',
              { label },
              { defaultValue: `${label} progress` },
            )}
          >
            <div
              className={cm.cn(cm.h('full'), cm.cornerRadius('full'))}
              style={{ width: `${Math.max(0, Math.min(100, meter))}%`, background: color }}
            />
          </div>
        ) : null}
        {caption ? (
          <div
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mt', 3),
              cm.textColor('on-surface-variant'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(1),
            )}
          >
            {caption}
          </div>
        ) : null}
      </div>
    </div>
  )
}
