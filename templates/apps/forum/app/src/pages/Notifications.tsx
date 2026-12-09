/**
 * Notifications — /notifications activity feed for replies + mentions
 * derived from posts/replies the actor authored.
 *
 * Data: `GET /api/notifications` returns `{ items, unreadCount,
 * lastSeenAt }`. `POST /api/notifications/mark-all-read` resets the
 * unread bar.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { getClient as getHttpClient } from '@molecule/app-http'
import { error as logError } from '@molecule/app-logger'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatRelativeTime } from '../utils/threads.js'

const FILTERS = [
  { id: 'all', labelKey: 'notifications.filterAll', defaultLabel: 'All' },
  { id: 'mentions', labelKey: 'notifications.filterMentions', defaultLabel: 'Mentions' },
  { id: 'replies', labelKey: 'notifications.filterReplies', defaultLabel: 'Replies' },
] as const

type FilterId = (typeof FILTERS)[number]['id']

type NotificationKind = 'reply' | 'mention'

interface ApiNotification {
  id: string
  kind: NotificationKind
  actor: string
  actorId: string
  thread: string
  threadId: string
  context: string
  timestamp: string
  unread: boolean
}

const KIND_CONFIG: Record<NotificationKind, { icon: string; color: string }> = {
  reply: { icon: 'reply', color: 'var(--color-pinned, var(--mol-color-primary))' },
  mention: { icon: 'alternate_email', color: 'var(--color-moderator)' },
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [filter, setFilter] = useState<FilterId>('all')
  const [items, setItems] = useState<ApiNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const http = getHttpClient()
      const res = await http.get<{ items: ApiNotification[] }>('/api/notifications')
      setItems(res.data.items ?? [])
    } catch (error) {
      logError('notifications.load', error)
      setError(t('notifications.loadError', {}, { defaultValue: 'Could not load notifications.' }))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const handleMarkAllRead = useCallback(async () => {
    setItems((prev) => prev.map((n) => ({ ...n, unread: false })))
    try {
      const http = getHttpClient()
      await http.post('/api/notifications/mark-all-read', {})
    } catch (error) {
      logError('notifications.markAllRead', error)
      void load()
    }
  }, [load])

  const visible = useMemo(
    () =>
      items.filter((n) => {
        if (filter === 'all') return true
        if (filter === 'mentions') return n.kind === 'mention'
        if (filter === 'replies') return n.kind === 'reply'
        return true
      }),
    [items, filter],
  )
  const unreadCount = items.filter((n) => n.unread).length

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.flexWrap('wrap'),
        )}
      >
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('nav.inbox', {}, { defaultValue: 'Inbox' })}
          </span>
          <h1
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('3xl'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'notifications.subtitle',
              { count: unreadCount },
              { defaultValue: 'You have {{count}} unread notifications.' },
            )}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low', 60),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>done_all</span>
            {t('common.markAllRead', {}, { defaultValue: 'Mark all read' })}
          </button>
        )}
      </div>

      <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
        {FILTERS.map((current) => {
          const isActive = current.id === filter
          return (
            <button
              key={current.id}
              type="button"
              onClick={() => setFilter(current.id)}
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.transition('colors'),
                isActive
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low', 60),
                    ),
              )}
            >
              {t(current.labelKey, {}, { defaultValue: current.defaultLabel })}
            </button>
          )
        })}
      </div>

      <ul
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface'),
          cm.divider('y'),
          cm.dividerColor('outline-variant', 30),
        )}
      >
        {loading ? (
          <li
            className={cm.cn(
              cm.textSize('sm'),
              cm.textCenter,
              cm.sp('py', 12),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </li>
        ) : error ? (
          <li
            className={cm.cn(
              cm.textSize('sm'),
              cm.textCenter,
              cm.sp('py', 12),
              cm.textColor('error'),
            )}
          >
            {error}
          </li>
        ) : visible.length === 0 ? (
          <li
            className={cm.cn(
              cm.textSize('sm'),
              cm.textCenter,
              cm.sp('py', 12),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'notifications.empty',
              {},
              { defaultValue: 'Nothing new here. Quiet rooms are good rooms.' },
            )}
          </li>
        ) : (
          visible.map((n) => {
            const cfg = KIND_CONFIG[n.kind]
            return (
              <li key={n.id}>
                <Link
                  to={`/thread/${n.threadId}`}
                  onClick={() =>
                    setItems((prev) =>
                      prev.map((x) => (x.id === n.id ? { ...x, unread: false } : x)),
                    )
                  }
                  className={cm.cn(
                    cm.flex({ align: 'start', gap: 'md' }),
                    cm.sp('p', 4),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low', 40),
                    n.unread ? cm.bgColor('primary-container', 10) : '',
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(10),
                      cm.h(10),
                      cm.roundedFull,
                      cm.flexShrink(0),
                    )}
                    style={{ backgroundColor: `${cfg.color}1f`, color: cfg.color }}
                    aria-hidden="true"
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>{cfg.icon}</span>
                  </span>
                  <div
                    className={cm.cn(
                      cm.flex({ direction: 'col', gap: 'xs' }),
                      cm.flexFactor(1),
                      cm.minW(0),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'sm' }),
                        cm.flexWrap('wrap'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.fontWeight('semibold'),
                          cm.textSize('sm'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        <span style={{ color: 'var(--color-primary, var(--color-pinned))' }}>
                          {t('threadView.userPrefix', {}, { defaultValue: 'u/' })}
                          {n.actor}
                        </span>{' '}
                        {n.kind === 'reply'
                          ? t('notifications.repliedTo', {}, { defaultValue: 'replied to' })
                          : t(
                              'notifications.mentionedYouIn',
                              {},
                              { defaultValue: 'mentioned you in' },
                            )}{' '}
                        <span
                          className={cm.cn(
                            cm.textColor('on-surface-variant'),
                            cm.fontWeight('normal'),
                          )}
                        >
                          {n.thread}
                        </span>
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.sp('ml', 'auto'),
                        )}
                      >
                        {formatRelativeTime(n.timestamp)}
                      </span>
                    </div>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.lineHeight('relaxed'),
                        cm.lineClamp(2),
                      )}
                    >
                      {n.context}
                    </p>
                  </div>
                  {n.unread && (
                    <span
                      className={cm.cn(
                        cm.w(2),
                        cm.h(2),
                        cm.roundedFull,
                        cm.flexShrink(0),
                        cm.sp('mt', 2),
                      )}
                      style={{ backgroundColor: 'var(--color-primary, var(--color-pinned))' }}
                      aria-label={t('status.unread', {}, { defaultValue: 'Unread' })}
                    />
                  )}
                </Link>
              </li>
            )
          })
        )}
      </ul>
    </div>
  )
}

export default Notifications
