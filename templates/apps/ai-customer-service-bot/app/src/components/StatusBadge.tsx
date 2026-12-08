/**
 * Pill-shaped status badge — uppercase 10px label-black tracking-widest.
 * Variants align with DESIGN.md Status Badge spec (resolved / pending /
 * escalated / active).
 *
 * Pattern source: helpdesk-ticketing TicketStatusPill + crm StatusPill.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type StatusVariant = 'resolved' | 'pending' | 'escalated' | 'active' | 'draft'

interface StatusBadgeProps {
  variant: StatusVariant
  /** Override the default localized label (e.g. for custom microcopy). */
  label?: string
}

const VARIANT_CLASSES: Record<StatusVariant, string> = {
  get resolved() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-success-container' }),
      getClassMap().textColor({ var: '--color-on-success-container' }),
    )
  },
  get pending() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-warning-container' }),
      getClassMap().textColor({ var: '--color-on-warning-container' }),
    )
  },
  get escalated() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-status-escalated-bg' }),
      getClassMap().textColor({ var: '--color-status-escalated-text' }),
    )
  },
  get active() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 15),
      getClassMap().textColor('primary'),
    )
  },
  get draft() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

const DEFAULT_KEYS: Record<StatusVariant, { key: string; fallback: string }> = {
  resolved: { key: 'statusBadge.resolved', fallback: 'Resolved' },
  pending: { key: 'statusBadge.pending', fallback: 'Pending' },
  escalated: { key: 'statusBadge.escalated', fallback: 'Escalated' },
  active: { key: 'statusBadge.active', fallback: 'Active' },
  draft: { key: 'statusBadge.draft', fallback: 'Draft' },
}

function StatusBadge({ variant, label }: StatusBadgeProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { key, fallback } = DEFAULT_KEYS[variant]
  const text = label ?? t(key, {}, { defaultValue: fallback })
  return (
    <span
      className={cm.cn(
        cm.sp('px', 3),
        cm.fontWeight('bold'),
        cm.roundedFull,
        cm.sp('py', 1),
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.textSize({ px: 10 }),
        cm.letterSpacing('widest'),
        cm.textTransform('uppercase'),
        VARIANT_CLASSES[variant],
      )}
    >
      {text}
    </span>
  )
}

export default StatusBadge
export { StatusBadge }
