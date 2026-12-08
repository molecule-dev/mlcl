import { getClassMap } from '@molecule/app-ui'

export type EmailStatus =
  'sent' | 'draft' | 'scheduled' | 'bounced' | 'opened' | 'replied' | 'delivered' | 'ai-generated'

interface StatusPillProps {
  status: EmailStatus
  label: string
  icon?: string
}

const TONE_MAP: Record<EmailStatus, { bg: string; fg: string; defaultIcon: string }> = {
  sent: {
    get bg() {
      return getClassMap().bgColor('success', 15)
    },
    get fg() {
      return getClassMap().textColor('success')
    },
    defaultIcon: 'send',
  },
  draft: {
    get bg() {
      return getClassMap().bgColor('warning', 15)
    },
    get fg() {
      return getClassMap().textColor('warning')
    },
    defaultIcon: 'edit_note',
  },
  scheduled: {
    get bg() {
      return getClassMap().bgColor('info', 15)
    },
    get fg() {
      return getClassMap().textColor('info')
    },
    defaultIcon: 'schedule',
  },
  bounced: {
    get bg() {
      return getClassMap().bgColor('error', 15)
    },
    get fg() {
      return getClassMap().textColor('error')
    },
    defaultIcon: 'error',
  },
  opened: {
    get bg() {
      return getClassMap().bgColor('secondary', 20)
    },
    get fg() {
      return getClassMap().textColor('secondary-dark')
    },
    defaultIcon: 'visibility',
  },
  replied: {
    get bg() {
      return getClassMap().bgColor('primary', 15)
    },
    get fg() {
      return getClassMap().textColor('primary')
    },
    defaultIcon: 'reply',
  },
  delivered: {
    get bg() {
      return getClassMap().bgColor('surface-container')
    },
    get fg() {
      return getClassMap().textColor('on-surface-variant')
    },
    defaultIcon: 'done_all',
  },
  'ai-generated': {
    get bg() {
      return getClassMap().bgColor('primary', 10)
    },
    get fg() {
      return getClassMap().textColor('primary')
    },
    defaultIcon: 'auto_awesome',
  },
}

/**
 * Compact uppercase pill used everywhere status appears in Signet —
 * email rows, dashboard activity feed, billing receipts, profile chips.
 *
 * Pill geometry matches the Material 3 surface-tint guidance: tinted
 * background at 15% alpha, full-width foreground for the label, tracking
 * widest at 10px font-bold.
 */
export function StatusPill({ status, label, icon }: StatusPillProps) {
  const cm = getClassMap()
  const tone = TONE_MAP[status]
  return (
    <span
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'xs' }),
        cm.sp('px', 3),
        cm.sp('py', 1),
        cm.roundedFull,
        cm.textSize({ px: 10 }),
        cm.fontWeight('bold'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        cm.display('inline-flex'),
        tone.bg,
        tone.fg,
      )}
    >
      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden="true">
        {icon ?? tone.defaultIcon}
      </span>
      {label}
    </span>
  )
}
