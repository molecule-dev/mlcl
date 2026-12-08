import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Notification feed row — coloured left border (semantic by kind), icon
 * chip, title + body, relative timestamp, optional inline action button.
 *
 * Translated from the helpdesk-ticketing/notifications-feed pattern + the
 * crm/ActivityFeed activity-row composition.
 */
export type NotificationKind =
  'outbid' | 'ending' | 'won' | 'new_bid' | 'sold' | 'watchlist' | 'system'

interface NotificationRowProps {
  kind: NotificationKind
  title: string
  body: string
  whenIso: string
  actionTo?: string
  actionLabel?: string
  unread?: boolean
}

const KIND_STYLE: Record<
  NotificationKind,
  { color: string; bg: string; icon: string; defaultBadge: string }
> = {
  outbid: {
    color: 'var(--color-status-outbid-fg)',
    bg: 'var(--color-status-outbid-bg)',
    icon: 'gavel',
    defaultBadge: 'Outbid',
  },
  ending: {
    color: 'var(--color-status-ending-fg)',
    bg: 'var(--color-status-ending-bg)',
    icon: 'hourglass_top',
    defaultBadge: 'Ending',
  },
  won: {
    color: 'var(--color-status-won-fg)',
    bg: 'var(--color-status-won-bg)',
    icon: 'celebration',
    defaultBadge: 'Won',
  },
  new_bid: {
    color: 'var(--color-status-live-fg)',
    bg: 'var(--color-status-live-bg)',
    icon: 'campaign',
    defaultBadge: 'New bid',
  },
  sold: {
    color: 'var(--color-status-won-fg)',
    bg: 'var(--color-status-won-bg)',
    icon: 'sell',
    defaultBadge: 'Sold',
  },
  watchlist: {
    color: 'var(--color-status-watchlist-fg)',
    bg: 'var(--color-status-watchlist-bg)',
    icon: 'visibility',
    defaultBadge: 'Watchlist',
  },
  system: {
    color: 'var(--color-status-neutral-fg)',
    bg: 'var(--color-status-neutral-bg)',
    icon: 'info',
    defaultBadge: 'System',
  },
}

function relative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const m = Math.floor(ms / 60_000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  return `${d}d ago`
}

export function NotificationRow({
  kind,
  title,
  body,
  whenIso,
  actionTo,
  actionLabel,
  unread,
}: NotificationRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const v = KIND_STYLE[kind]
  return (
    <div
      className={cm.cn(
        cm.flex({ gap: 'md' }),
        cm.sp('p', 4),
        cm.cornerRadius('xl'),
        cm.bgColor('surface'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
        cm.when({ on: 'hover' }).shadow('sm'),
        cm.transition('all'),
        cm.accentCard({ tone: 'custom' }),
      )}
      style={{ ['--mol-accent' as string]: v.color }}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w(10),
          cm.h(10),
          cm.cornerRadius('full'),
          cm.flexShrink(0),
        )}
        style={{ backgroundColor: v.bg }}
        aria-hidden="true"
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} style={{ color: v.color }}>
          {v.icon}
        </span>
      </div>
      <div className={cm.cn(cm.stack(1), cm.flexFactor(1), cm.minW(0))}>
        <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 0.5),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{ backgroundColor: v.bg, color: v.color }}
          >
            {t(`notificationRow.kind.${kind}`, {}, { defaultValue: v.defaultBadge })}
          </span>
          {unread ? (
            <span
              className={cm.cn(cm.w(1.5), cm.h(1.5), cm.cornerRadius('full'))}
              style={{ backgroundColor: v.color }}
              aria-hidden="true"
            />
          ) : null}
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textColor('on-surface'))}>
          {title}
        </p>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.lineHeight('relaxed'),
          )}
        >
          {body}
        </p>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <span className={cm.cn(cm.textSize('xs'), cm.textMuted)}>{relative(whenIso)}</span>
          {actionTo ? (
            <Link
              to={actionTo}
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {actionLabel ?? t('notificationRow.view', {}, { defaultValue: 'View →' })}
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export default NotificationRow
