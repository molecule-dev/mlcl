/**
 * Pill-shaped status badge — uppercase 10px-black tracking-widest. Maps
 * Liaison status semantics (online / away / offline / urgent / resolved
 * / pending / bot) onto the catalog "Status pills" recipe.
 *
 * Translated from ai-customer-service-bot StatusBadge, palette aligned
 * with DESIGN.md "Semantic" colors.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type StatusVariant =
  'online' | 'away' | 'offline' | 'urgent' | 'pending' | 'resolved' | 'bot' | 'unread'

interface StatusPillProps {
  variant: StatusVariant
  /** Override the default localized label. */
  label?: string
}

const VARIANT_CLASSES: Record<StatusVariant, string> = {
  get online() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-status-success-bg' }),
      getClassMap().textColor({ var: '--color-status-success-text' }),
    )
  },
  get away() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-status-warning-bg' }),
      getClassMap().textColor({ var: '--color-status-warning-text' }),
    )
  },
  get offline() {
    return getClassMap().cn(
      getClassMap().bgColor('border-secondary'),
      getClassMap().textColor('text-secondary'),
    )
  },
  get urgent() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-status-error-bg' }),
      getClassMap().textColor({ var: '--color-status-error-text' }),
    )
  },
  get pending() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-status-warning-bg' }),
      getClassMap().textColor({ var: '--color-status-warning-text' }),
    )
  },
  get resolved() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-status-success-bg' }),
      getClassMap().textColor({ var: '--color-status-success-text' }),
    )
  },
  get bot() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-bot-bg' }),
      getClassMap().textColor({ var: '--color-bot-text' }),
    )
  },
  get unread() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 15),
      getClassMap().textColor('primary-dark'),
    )
  },
}

const DEFAULT_KEYS: Record<StatusVariant, { key: string; fallback: string }> = {
  online: { key: 'statusPill.online', fallback: 'Online' },
  away: { key: 'statusPill.away', fallback: 'Away' },
  offline: { key: 'statusPill.offline', fallback: 'Offline' },
  urgent: { key: 'statusPill.urgent', fallback: 'Urgent' },
  pending: { key: 'statusPill.pending', fallback: 'Pending' },
  resolved: { key: 'statusPill.resolved', fallback: 'Resolved' },
  bot: { key: 'statusPill.bot', fallback: 'Bot' },
  unread: { key: 'statusPill.unread', fallback: 'Unread' },
}

function StatusPill({ variant, label }: StatusPillProps) {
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

export default StatusPill
export { StatusPill }
