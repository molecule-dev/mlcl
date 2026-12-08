import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Pill badge for the Vellum contract status taxonomy
 * (Draft / Pending / Active / Expiring / Expired / Voided).
 *
 * Translated from the editorial pill treatment used across crm /
 * helpdesk-ticketing — uppercase 10px font-black tracking-widest.
 */
export type ContractStatus = 'draft' | 'pending' | 'active' | 'expiring' | 'expired' | 'voided'

const STATUS_CLASS: Record<ContractStatus, string> = {
  get draft() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get pending() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 15),
      getClassMap().textColor('warning'),
    )
  },
  get active() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 15),
      getClassMap().textColor('success'),
    )
  },
  get expiring() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 20),
      getClassMap().textColor('warning'),
    )
  },
  get expired() {
    return getClassMap().cn(getClassMap().bgColor('error', 15), getClassMap().textColor('error'))
  },
  get voided() {
    return getClassMap().cn(
      getClassMap().bgColor('error', 10),
      getClassMap().textColor('error', 80),
      getClassMap().textDecoration('line-through'),
    )
  },
}

const DEFAULT_LABEL: Record<ContractStatus, string> = {
  draft: 'Draft',
  pending: 'Pending',
  active: 'Active',
  expiring: 'Expiring',
  expired: 'Expired',
  voided: 'Voided',
}

export interface ContractStatusPillProps {
  status: ContractStatus
  size?: 'sm' | 'md'
}

export function ContractStatusPill({ status, size = 'sm' }: ContractStatusPillProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const label = t(`contractStatusPill.${status}`, {}, { defaultValue: DEFAULT_LABEL[status] })

  return (
    <span
      className={cm.cn(
        cm.fontWeight('extrabold'),
        size === 'md'
          ? cm.cn(cm.sp('px', 3), cm.sp('py', 1), cm.textSize('xs'))
          : cm.cn(cm.sp('px', 2.5), cm.sp('py', 0.5), cm.textSize({ px: 10 })),
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.cornerRadius('full'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        cm.fontWeight('black'),
        STATUS_CLASS[status],
      )}
    >
      {label}
    </span>
  )
}
