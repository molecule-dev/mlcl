/**
 * Status pill for swap requests and open-shift claims —
 * pending / approved / denied with the shared semantic colors.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type RequestStatus = 'pending' | 'approved' | 'denied'

export function RequestStatusPill({ status }: { status: RequestStatus }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tone: Record<RequestStatus, string> = {
    approved: cm.cn(
      cm.bgColor({ var: '--color-req-approved-bg' }),
      cm.textColor({ var: '--color-req-approved' }),
    ),
    pending: cm.cn(
      cm.bgColor({ var: '--color-req-pending-bg' }),
      cm.textColor({ var: '--color-req-pending' }),
    ),
    denied: cm.cn(
      cm.bgColor({ var: '--color-req-denied-bg' }),
      cm.textColor({ var: '--color-req-denied' }),
    ),
  }
  const icon: Record<RequestStatus, string> = {
    approved: 'check_circle',
    pending: 'hourglass_top',
    denied: 'cancel',
  }
  const label: Record<RequestStatus, string> = {
    approved: t('requestStatus.approved', {}, { defaultValue: 'Approved' }),
    pending: t('requestStatus.pending', {}, { defaultValue: 'Pending' }),
    denied: t('requestStatus.denied', {}, { defaultValue: 'Denied' }),
  }
  return (
    <span
      data-mol-id={`request-status-${status}`}
      className={cm.cn(
        cm.sp('px', 2),
        cm.sp('py', 1),
        cm.textSize('xs'),
        cm.fontWeight('bold'),
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.gap(1),
        cm.cornerRadius('full'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('wider'),
        tone[status],
      )}
    >
      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 13 }))} aria-hidden="true">
        {icon[status]}
      </span>
      {label[status]}
    </span>
  )
}
