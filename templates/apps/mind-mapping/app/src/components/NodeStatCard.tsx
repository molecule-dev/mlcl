import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * KPI card for the Dendrite dashboard — an inset accent bar (`cm.accentCard`) in a
 * node-type color, an uppercase label in the same color, extrabold metric, and a
 * small change pill.
 *
 * Translated from project-management's KpiCard.tsx (uppercase 10px label,
 * extrabold metric, hover-lift). Adapted so the accent maps to a node
 * "type" (Idea / Task / Reference / Note) which mirrors the DESIGN.md
 * node-type palette.
 */

export type NodeStatType = 'default' | 'idea' | 'task' | 'reference' | 'note'

const ACCENT_BY_TYPE: Record<NodeStatType, { accent: string; iconBg: string; iconText: string }> = {
  default: {
    accent: 'var(--color-primary)',
    iconBg: 'bg-primary-fixed',
    iconText: 'text-primary',
  },
  idea: {
    accent: 'var(--color-tertiary)',
    get iconBg() {
      return getClassMap().bgColor('tertiary-fixed')
    },
    get iconText() {
      return getClassMap().textColor('tertiary')
    },
  },
  task: {
    accent: 'var(--color-secondary)',
    get iconBg() {
      return getClassMap().bgColor('secondary-fixed')
    },
    get iconText() {
      return getClassMap().textColor('secondary')
    },
  },
  reference: {
    accent: 'var(--color-primary-container)',
    get iconBg() {
      return getClassMap().bgColor('primary-container', 40)
    },
    get iconText() {
      return getClassMap().textColor('on-primary-container')
    },
  },
  note: {
    accent: 'var(--color-outline)',
    iconBg: 'bg-surface-container-high',
    iconText: 'text-on-surface-variant',
  },
}

export interface NodeStatCardProps {
  icon: string
  label: string
  value: string | number
  delta?: string
  deltaTone?: 'positive' | 'negative' | 'neutral'
  type?: NodeStatType
}

export function NodeStatCard({
  icon,
  label,
  value,
  delta,
  deltaTone = 'neutral',
  type = 'default',
}: NodeStatCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const accent = ACCENT_BY_TYPE[type]
  const deltaColor =
    deltaTone === 'positive'
      ? cm.textColor('success')
      : deltaTone === 'negative'
        ? cm.textColor('error')
        : cm.textColor('on-surface-variant')

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.stack(3),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
        cm.duration(300),
        cm.accentCard({ tone: 'custom' }),
      )}
      style={{ ['--mol-accent' as string]: accent.accent }}
    >
      <div className={cm.flex({ justify: 'between', align: 'start' })}>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(10),
            cm.h(10),
            cm.textSize('xl'),
            cm.cornerRadius('xl'),
            cm.iconGlyphFont,
            accent.iconBg,
            accent.iconText,
          )}
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          {icon}
        </span>
        {delta && (
          <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), deltaColor)}>
            {delta}
          </span>
        )}
      </div>
      <p
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.textSize({ px: 10 }),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.accentCardLabel({ tone: 'custom' }),
        )}
      >
        {label}
      </p>
      <p
        className={cm.cn(
          cm.textSize('4xl'),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tighter'),
          cm.textColor('on-surface'),
        )}
      >
        {typeof value === 'number'
          ? t('nodeStat.value', { value }, { defaultValue: '{{value}}' })
          : value}
      </p>
    </div>
  )
}

export default NodeStatCard
