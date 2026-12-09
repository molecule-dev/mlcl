import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type Verdict =
  'approved' | 'rejected' | 'pending' | 'reviewing' | 'escalated' | 'auto_moderated'

interface VerdictBadgeProps {
  verdict: Verdict
  label?: string
  size?: 'sm' | 'md'
}

const VERDICT_STYLES: Record<
  Verdict,
  { text: string; bg: string; border: string; defaultLabel: string }
> = {
  approved: {
    get text() {
      return getClassMap().textColor('success')
    },
    get bg() {
      return getClassMap().bgColor('success-light')
    },
    get border() {
      return getClassMap().borderColor('emerald-500')
    },
    defaultLabel: 'Approved',
  },
  rejected: {
    get text() {
      return getClassMap().textColor('error')
    },
    get bg() {
      return getClassMap().bgColor('error-light')
    },
    get border() {
      return getClassMap().borderColor('red-500')
    },
    defaultLabel: 'Rejected',
  },
  pending: {
    get text() {
      return getClassMap().textColor('warning')
    },
    get bg() {
      return getClassMap().bgColor('warning-light')
    },
    get border() {
      return getClassMap().borderColor('amber-500')
    },
    defaultLabel: 'Pending',
  },
  reviewing: {
    get text() {
      return getClassMap().textColor('sky-700')
    },
    get bg() {
      return getClassMap().bgColor('sky-50')
    },
    get border() {
      return getClassMap().borderColor('sky-500')
    },
    defaultLabel: 'Reviewing',
  },
  escalated: {
    get text() {
      return getClassMap().textColor('purple-700')
    },
    get bg() {
      return getClassMap().bgColor('purple-50')
    },
    get border() {
      return getClassMap().borderColor('purple-500')
    },
    defaultLabel: 'Escalated',
  },
  auto_moderated: {
    get text() {
      return getClassMap().textColor('cyan-700')
    },
    get bg() {
      return getClassMap().bgColor('cyan-50')
    },
    get border() {
      return getClassMap().borderColor('cyan-500')
    },
    defaultLabel: 'Auto-moderated',
  },
}

/**
 * Verdict pill — colored left-border + tinted background. Used in the queue
 * table and review-detail header.
 */
export function VerdictBadge({ verdict, label, size = 'md' }: VerdictBadgeProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const style = VERDICT_STYLES[verdict]
  const sizeClasses =
    size === 'sm'
      ? cm.cn(cm.sp('px', 2), cm.sp('py', 0.5), cm.textSize({ px: 9 }))
      : cm.cn(cm.sp('px', 2.5), cm.sp('py', 1), cm.textSize({ px: 10 }))
  return (
    <span
      className={cm.cn(
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.cornerRadius('sm'),
        cm.fontWeight('bold'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('wider'),
        cm.borderWidth(2, 'left'),
        sizeClasses,
        style.text,
        style.bg,
        style.border,
      )}
    >
      {label ?? t(`verdict.${verdict}`, {}, { defaultValue: style.defaultLabel })}
    </span>
  )
}
