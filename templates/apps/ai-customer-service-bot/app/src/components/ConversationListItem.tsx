/**
 * Conversation thread row for the Conversations split-pane sidebar.
 * Avatar with status dot bottom-right, single-line preview, timestamp,
 * unread pip. Active state pulls a 3px primary left border.
 *
 * Pattern source: team-chat ChannelListItem + helpdesk-ticketing
 * TicketListItem (combined treatment).
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { StatusVariant } from './StatusBadge.js'

interface ConversationListItemProps {
  id: string
  customerName: string
  preview: string
  timestamp: string
  /** Unread message count; 0 hides the pip. */
  unread?: number
  status: StatusVariant
  /** Bottom-right status dot color — slightly redundant with status but
   * lets us decouple visual urgency from the textual badge. */
  active?: boolean
  avatarUrl?: string
  initials?: string
}

const DOT_COLOR: Record<StatusVariant, string> = {
  get resolved() {
    return getClassMap().bgColor({ var: '--color-status-resolved-accent' })
  },
  get pending() {
    return getClassMap().bgColor({ var: '--color-status-pending-accent' })
  },
  get escalated() {
    return getClassMap().bgColor('secondary-container')
  },
  get active() {
    return getClassMap().bgColor('primary')
  },
  get draft() {
    return getClassMap().bgColor('outline-variant')
  },
}

function ConversationListItem({
  id,
  customerName,
  preview,
  timestamp,
  unread = 0,
  status,
  active = false,
  avatarUrl,
  initials,
}: ConversationListItemProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const initialsFallback =
    initials ??
    customerName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
  return (
    <Link
      data-mol-id={`conversation-card-${id}`}
      to={`/conversations/${id}`}
      className={cm.cn(
        cm.flex({ gap: 3, align: 'center' }),
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.cornerRadius('lg'),
        cm.transition('colors'),
        cm.position('relative'),
        active
          ? cm.cn(
              cm.bgColor('surface-container'),
              cm.borderWidth({ px: 3 }, 'left'),
              cm.borderColor('primary'),
            )
          : cm.when({ on: 'hover' }).bgColor('surface-container-low'),
      )}
    >
      <div className={cm.cn(cm.position('relative'), cm.flexShrink(0))}>
        {avatarUrl ? (
          <img
            alt={t(
              'conversationListItem.avatarAlt',
              { name: customerName },
              { defaultValue: '{{name}} avatar' },
            )}
            src={avatarUrl}
            className={cm.cn(cm.w(10), cm.h(10), cm.roundedFull, cm.objectFit('cover'))}
          />
        ) : (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(10),
              cm.h(10),
              cm.roundedFull,
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.bgColor('primary-container'),
              cm.textColor('on-primary-container'),
            )}
          >
            {initialsFallback}
          </div>
        )}
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.w(2),
            cm.h(2),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('bottom', -0.5),
            cm.offset('right', -0.5),
            cm.ring(2),
            cm.ringColor('surface-container-lowest'),
            DOT_COLOR[status],
          )}
        />
      </div>
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 1 }), cm.flex1, cm.minW(0))}>
        <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }))}>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
              cm.textTruncate,
            )}
          >
            {customerName}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor({ var: '--color-text-muted' }),
              cm.flexShrink(0),
            )}
          >
            {timestamp}
          </span>
        </div>
        <p
          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.textTruncate)}
        >
          {preview}
        </p>
      </div>
      {unread > 0 && (
        <span
          aria-label={t(
            'common.countUnread',
            { count: unread },
            { defaultValue: '{{count}} unread' },
          )}
          className={cm.cn(
            cm.w(2),
            cm.h(2),
            cm.roundedFull,
            cm.bgColor('primary'),
            cm.flexShrink(0),
          )}
        />
      )}
    </Link>
  )
}

export default ConversationListItem
export { ConversationListItem }
