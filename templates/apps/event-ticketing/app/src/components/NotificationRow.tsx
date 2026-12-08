import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

/**
 * Activity feed row — left-edge tinted icon chip, multi-line label with
 * verb + event name + timestamp, optional CTA. Used on Notifications and
 * Dashboard's "Recent activity" panel.
 *
 * Translated from auction-platform's NotificationRow.tsx — same anatomy,
 * Turnstile palette + ticketing verbs (purchase, transfer, check-in,
 * refund, announcement).
 */
export type NotificationKind =
  'purchase' | 'transfer' | 'check_in' | 'refund' | 'announcement' | 'reminder'

interface NotificationRowProps {
  kind: NotificationKind
  title: string
  body?: string
  timeAgo: string
  unread?: boolean
  to?: string
}

const KIND_META: Record<NotificationKind, { icon: string; tint: string; bg: string }> = {
  purchase: {
    icon: 'confirmation_number',
    tint: 'var(--color-notif-purchase)',
    bg: 'var(--color-notif-purchase-bg)',
  },
  transfer: {
    icon: 'swap_horiz',
    tint: 'var(--color-notif-transfer)',
    bg: 'var(--color-notif-transfer-bg)',
  },
  check_in: {
    icon: 'qr_code_2',
    tint: 'var(--color-notif-check-in)',
    bg: 'var(--color-notif-check-in-bg)',
  },
  refund: {
    icon: 'undo',
    tint: 'var(--color-notif-refund)',
    bg: 'var(--color-notif-refund-bg)',
  },
  announcement: {
    icon: 'campaign',
    tint: 'var(--color-notif-announcement)',
    bg: 'var(--color-notif-announcement-bg)',
  },
  reminder: {
    icon: 'schedule',
    tint: 'var(--color-notif-reminder)',
    bg: 'var(--color-notif-purchase-bg)',
  },
}

export function NotificationRow({ kind, title, body, timeAgo, unread, to }: NotificationRowProps) {
  const cm = getClassMap()
  const meta = KIND_META[kind]
  const Wrapper: React.ElementType = to ? Link : 'div'
  const wrapperProps = to ? { to } : {}

  return (
    <Wrapper
      {...wrapperProps}
      className={cm.cn(
        cm.flex({ align: 'start', gap: 'md' }),
        cm.sp('p', 4),
        cm.bgColor('surface'),
        cm.cornerRadius('xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
        cm.transition('all'),
        to
          ? cm.cn(
              cm.when({ on: 'hover' }).translateY(-0.5),
              cm.when({ on: 'hover' }).shadow('sm'),
              cm.cursor('pointer'),
            )
          : '',
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w(11),
          cm.h(11),
          cm.cornerRadius('xl'),
          cm.flexShrink(0),
        )}
        style={{ background: meta.bg, color: meta.tint }}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
          {meta.icon}
        </span>
      </div>
      <div className={cm.cn(cm.stack(1), cm.flexFactor(1), cm.minW(0))}>
        <div className={cm.flex({ align: 'baseline', justify: 'between', gap: 'sm' })}>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
              cm.lineClamp(1),
            )}
          >
            {title}
          </p>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.tabularNumbers,
              cm.textColor('on-surface-variant'),
              cm.flexShrink(0),
            )}
          >
            {timeAgo}
          </span>
        </div>
        {body ? (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('snug'),
              cm.lineClamp(2),
            )}
          >
            {body}
          </p>
        ) : null}
      </div>
      {unread ? (
        <span
          className={cm.cn(
            cm.w(2),
            cm.h(2),
            cm.cornerRadius('full'),
            cm.sp('mt', 2),
            cm.flexShrink(0),
          )}
          style={{ background: 'var(--color-accent)' }}
          aria-hidden="true"
        />
      ) : null}
    </Wrapper>
  )
}

export default NotificationRow
