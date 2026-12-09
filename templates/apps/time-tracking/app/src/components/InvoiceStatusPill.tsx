import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Status pill — uppercase 10px font-black tracking-widest rounded-full,
 * tinted by status. Used on Invoices/InvoiceDetail and project headers.
 *
 * Treatment translated from helpdesk-ticketing's status badge + crm's
 * DealCard pipeline pill.
 */

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'void'

const STATUS_TONE: Record<InvoiceStatus, { bg: string; text: string; icon: string }> = {
  draft: {
    get bg() {
      return getClassMap().bgColor('surface-secondary')
    },
    get text() {
      return getClassMap().textColor('foreground')
    },
    icon: 'edit_note',
  },
  sent: {
    get bg() {
      return getClassMap().bgColor('blue-100')
    },
    get text() {
      return getClassMap().textColor('blue-700')
    },
    icon: 'send',
  },
  paid: {
    get bg() {
      return getClassMap().bgColor('success-light')
    },
    get text() {
      return getClassMap().textColor('success')
    },
    icon: 'check_circle',
  },
  overdue: {
    get bg() {
      return getClassMap().bgColor('rose-100')
    },
    get text() {
      return getClassMap().textColor('error')
    },
    icon: 'priority_high',
  },
  void: {
    get bg() {
      return getClassMap().bgColor('surface-secondary')
    },
    get text() {
      return getClassMap().cn(
        getClassMap().textColor('foreground-secondary'),
        getClassMap().textDecoration('line-through'),
      )
    },
    icon: 'block',
  },
}

export interface InvoiceStatusPillProps {
  status: InvoiceStatus
}

export function InvoiceStatusPill({ status }: InvoiceStatusPillProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tone = STATUS_TONE[status]

  return (
    <span
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'xs' }),
        cm.sp('px', 3),
        cm.h(6),
        cm.cornerRadius('full'),
        cm.textSize({ px: 10 }),
        cm.fontWeight('black'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        tone.bg,
        tone.text,
      )}
    >
      <span className={cm.cn(cm.textSize('xs'), 'material-symbols-outlined')}>{tone.icon}</span>
      {t(
        `invoiceStatusPill.${status}`,
        {},
        {
          defaultValue:
            status === 'paid'
              ? 'Paid'
              : status === 'sent'
                ? 'Sent'
                : status === 'overdue'
                  ? 'Overdue'
                  : status === 'void'
                    ? 'Void'
                    : 'Draft',
        },
      )}
    </span>
  )
}

export default InvoiceStatusPill
