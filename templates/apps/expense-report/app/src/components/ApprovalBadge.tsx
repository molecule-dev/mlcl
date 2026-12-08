import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Status pill — `px-3 py-1 text-[10px] font-black uppercase tracking-widest`
 * with light/dark color pair per status.
 *
 * Translated from the §13 status-pill anatomy used on banking-dashboard /
 * crm. Status keys mirror DESIGN.md's "Approval Badge" variants so this
 * component is the canonical surface for any approval-state rendering.
 */
export type ApprovalStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'reimbursed'

interface ApprovalBadgeProps {
  status: ApprovalStatus
  className?: string
}

const STATUS_TONE: Record<ApprovalStatus, string> = {
  get draft() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get submitted() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-status-pending-bg' }),
      getClassMap().textColor({ var: '--color-status-pending' }),
    )
  },
  get approved() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-status-approved-bg' }),
      getClassMap().textColor({ var: '--color-status-approved' }),
    )
  },
  get rejected() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-status-rejected-bg' }),
      getClassMap().textColor({ var: '--color-status-rejected' }),
    )
  },
  get reimbursed() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-secondary-light' }),
      getClassMap().textColor({ var: '--color-status-reimbursed' }),
    )
  },
}

const STATUS_ICON: Record<ApprovalStatus, string> = {
  draft: 'edit_note',
  submitted: 'schedule',
  approved: 'check_circle',
  rejected: 'cancel',
  reimbursed: 'paid',
}

const STATUS_LABEL_KEY: Record<ApprovalStatus, string> = {
  draft: 'approvalBadge.draft',
  submitted: 'approvalBadge.submitted',
  approved: 'approvalBadge.approved',
  rejected: 'approvalBadge.rejected',
  reimbursed: 'approvalBadge.reimbursed',
}

const STATUS_LABEL_DEFAULT: Record<ApprovalStatus, string> = {
  draft: 'Draft',
  submitted: 'Pending review',
  approved: 'Approved',
  rejected: 'Rejected',
  reimbursed: 'Reimbursed',
}

export function ApprovalBadge({ status, className }: ApprovalBadgeProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <span
      data-mol-id={`badge-${status}`}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'xs' }),
        cm.sp('px', 3),
        cm.sp('py', 1),
        cm.cornerRadius('full'),
        cm.textSize({ px: 10 }),
        cm.fontWeight('black'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        cm.whiteSpace('nowrap'),
        STATUS_TONE[status],
        className ?? '',
      )}
    >
      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
        {STATUS_ICON[status]}
      </span>
      {t(STATUS_LABEL_KEY[status], {}, { defaultValue: STATUS_LABEL_DEFAULT[status] })}
    </span>
  )
}

export default ApprovalBadge
