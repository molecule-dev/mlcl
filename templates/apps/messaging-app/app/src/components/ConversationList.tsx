import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AVATAR_BG } from '../lib/avatarColors.js'

interface Conversation {
  id: string
  type: 'direct' | 'group'
  name: string
  initials: string
  avatar_index: number
  last_message: string
  last_message_at: string
  last_message_self: boolean
  unread_count: number
  presence: 'online' | 'away' | 'offline'
  muted: boolean
  encrypted: boolean
  member_count: number | null
  safety_number_verified: boolean
  disappearing_seconds: number
}

interface ConversationListProps {
  conversations: Conversation[]
  /** Optional active id to highlight the selected row in split-pane mode. */
  activeId?: string | null
}

const PRESENCE_DOT: Record<Conversation['presence'], string> = {
  get online() {
    return getClassMap().bgColor('emerald-500')
  },
  get away() {
    return getClassMap().bgColor('amber-500')
  },
  get offline() {
    return getClassMap().bgColor('slate-400')
  },
}

function fmtTime(iso: string, yesterdayLabel: string): string {
  const d = new Date(iso)
  const now = new Date()
  const sameDay = d.toDateString() === now.toDateString()
  if (sameDay) return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (d.toDateString() === yesterday.toDateString()) return yesterdayLabel
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

/**
 * Editorial conversation list — avatar + bold name + presence dot + glyph chips
 * (lock, timer, mute) + preview + timestamp + unread bubble. Translated from
 * team-chat's SideNavBar with Hush's slate-glass aesthetic.
 */
export function ConversationList({ conversations, activeId }: ConversationListProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const yesterdayLabel = t('time.yesterday', {}, { defaultValue: 'Yesterday' })

  if (conversations.length === 0) {
    return (
      <p
        className={cm.cn(
          cm.sp('py', 12),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
          cm.textSize('sm'),
        )}
      >
        {t(
          'conversationList.empty',
          {},
          { defaultValue: 'No conversations yet — start a thread.' },
        )}
      </p>
    )
  }

  return (
    <ul className={cm.spaceBetween(1, 'vertical')}>
      {conversations.map((c) => {
        const active = activeId === c.id
        const ephemeral = c.disappearing_seconds > 0
        return (
          <li key={c.id}>
            <Link
              to={`/conversations/${c.id}`}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.transition('colors'),
                'group',
                active
                  ? cm.cn(cm.bgColor('primary', 10), cm.ring(1), cm.ringColor('primary', 20))
                  : cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              )}
            >
              <div className={cm.cn(cm.position('relative'), cm.flexShrink(0))}>
                <div
                  className={cm.cn(
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('full'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textColor('white'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.shadow('sm'),
                  )}
                  style={{ backgroundColor: AVATAR_BG[c.avatar_index % AVATAR_BG.length] }}
                  aria-hidden="true"
                >
                  {c.type === 'group' ? (
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>group</span>
                  ) : (
                    c.initials || c.name.charAt(0).toUpperCase()
                  )}
                </div>
                {c.type === 'direct' && (
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('bottom', -0.5),
                      cm.offset('right', -0.5),
                      cm.w(3.5),
                      cm.h(3.5),
                      cm.cornerRadius('full'),
                      cm.borderWidth(2),
                      cm.borderColor('surface-container-lowest'),
                      PRESENCE_DOT[c.presence],
                    )}
                    aria-hidden="true"
                  />
                )}
              </div>

              <div className={cm.cn(cm.flex1, cm.minW(0))}>
                <div className={cm.cn(cm.display('flex'), cm.alignItems('baseline'), cm.gap(2))}>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textTruncate,
                      active
                        ? cm.cn(cm.fontWeight('extrabold'), cm.textColor('primary'))
                        : cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface')),
                    )}
                  >
                    {c.name}
                  </p>
                  {c.encrypted && (
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor('success'),
                        cm.textSize({ px: 14 }),
                        cm.flexShrink(0),
                      )}
                      aria-label={t(
                        'common.endToEndEncrypted',
                        {},
                        { defaultValue: 'End-to-end encrypted' },
                      )}
                    >
                      lock
                    </span>
                  )}
                  {c.safety_number_verified && (
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor('success'),
                        cm.textSize({ px: 14 }),
                        cm.flexShrink(0),
                      )}
                      aria-label={t(
                        'conversationList.verifiedAria',
                        {},
                        { defaultValue: 'Verified safety number' },
                      )}
                    >
                      verified
                    </span>
                  )}
                  {ephemeral && (
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor('warning'),
                        cm.textSize({ px: 14 }),
                        cm.flexShrink(0),
                      )}
                      aria-label={t(
                        'conversationList.ephemeralAria',
                        {},
                        { defaultValue: 'Disappearing messages on' },
                      )}
                    >
                      timer
                    </span>
                  )}
                  {c.muted && (
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor('on-surface-variant'),
                        cm.textSize({ px: 14 }),
                        cm.flexShrink(0),
                      )}
                      aria-label={t('conversationList.mutedAria', {}, { defaultValue: 'Muted' })}
                    >
                      notifications_off
                    </span>
                  )}
                  <span
                    className={cm.cn(
                      cm.sp('ml', 'auto'),
                      cm.textSize({ px: 10 }),
                      cm.textColor('on-surface-variant'),
                      cm.flexShrink(0),
                      cm.tabularNumbers,
                    )}
                  >
                    {fmtTime(c.last_message_at, yesterdayLabel)}
                  </span>
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.textTruncate,
                    cm.sp('mt', 0.5),
                  )}
                >
                  {c.last_message_self
                    ? t('conversationList.youPrefix', {}, { defaultValue: 'You: ' })
                    : ''}
                  {c.last_message}
                </p>
              </div>

              {c.unread_count > 0 && (
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('white'),
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                    cm.flexShrink(0),
                    cm.minW({ px: 24 }),
                    cm.textAlign('center'),
                  )}
                  aria-label={t(
                    'common.countUnread',
                    { count: c.unread_count },
                    { defaultValue: '{{count}} unread' },
                  )}
                >
                  {c.unread_count}
                </span>
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
