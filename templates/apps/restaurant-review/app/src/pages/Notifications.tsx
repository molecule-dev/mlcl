import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface ApiNotification {
  id: string
  type: string
  title: string
  body: string
  href: string | null
  read: boolean
  created_at: string
}

const TYPE_META: Record<string, { icon: string; tint: string }> = {
  helpful: {
    icon: 'thumb_up',
    get tint() {
      return getClassMap().cn(
        getClassMap().textColor('accent-on-surface'),
        getClassMap().bgColor('accent', 10),
      )
    },
  },
  follow: {
    icon: 'group_add',
    get tint() {
      return getClassMap().cn(
        getClassMap().textColor('primary'),
        getClassMap().bgColor('primary', 10),
      )
    },
  },
  reply: {
    icon: 'forum',
    get tint() {
      return getClassMap().cn(getClassMap().textColor('info'), getClassMap().bgColor('info', 10))
    },
  },
  mention: {
    icon: 'alternate_email',
    get tint() {
      return getClassMap().cn(
        getClassMap().textColor('warning'),
        getClassMap().bgColor('warning', 10),
      )
    },
  },
  restaurant_update: {
    icon: 'restaurant_menu',
    get tint() {
      return getClassMap().cn(
        getClassMap().textColor('success'),
        getClassMap().bgColor('success-light'),
      )
    },
  },
}

function formatRelative(iso: string): string {
  const d = new Date(iso)
  const diffH = (Date.now() - d.getTime()) / 3_600_000
  if (diffH < 1) return 'just now'
  if (diffH < 24) return `${Math.round(diffH)}h ago`
  if (diffH < 24 * 7) return `${Math.round(diffH / 24)}d ago`
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [items, setItems] = useState<ApiNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [marking, setMarking] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/notifications?limit=100')
      .then((res) => {
        if (cancelled) return
        setItems(unwrapList<ApiNotification>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(
            t(
              'nav.failedToLoadNotifications',
              {},
              { defaultValue: 'Failed to load notifications.' },
            ),
          )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const unreadCount = items.filter((n) => !n.read).length

  async function markAllRead() {
    if (marking || unreadCount === 0) return
    setMarking(true)
    const previous = items
    // Optimistic flip — server returns the count, but the client already
    // knows what it expects (every unread → read). Rollback on failure.
    setItems((cur) => cur.map((n) => (n.read ? n : { ...n, read: true })))
    try {
      await http.patch('/api/notifications/mark-all-read', {})
    } catch (err) {
      console.error('[Notifications] markAllRead failed', err)
      setItems(previous)
    } finally {
      setMarking(false)
    }
  }

  return (
    <main className={cm.cn(cm.maxW('2xl'), cm.sp('px', 6), cm.sp('py', 10), cm.mxAuto)}>
      <header
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }),
          cm.sp('mb', 8),
        )}
      >
        <div>
          <p
            data-testid="notifications-eyebrow"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.3 }),
              cm.textColor('primary'),
            )}
          >
            {t('common.countNew', { count: unreadCount }, { defaultValue: '{{count}} new' })}
          </p>
          <h1
            className={cm.cn(cm.textSize('5xl'), cm.sp('mt', 2), cm.lineHeight('tight'))}
            style={{ fontFamily: '"DM Serif Display", Georgia, serif', fontWeight: 400 }}
          >
            {t('nav.activity', {}, { defaultValue: 'Activity' })}
          </h1>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          disabled={marking || unreadCount === 0}
          data-testid="notifications-mark-all"
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
            cm.when({ on: 'disabled' }).opacity(40),
            cm.when({ on: 'disabled' }).cursor('not-allowed'),
          )}
        >
          {marking
            ? t('common.markingEllipsis', {}, { defaultValue: 'Marking…' })
            : t('common.markAllAsRead', {}, { defaultValue: 'Mark all as read' })}
        </button>
      </header>

      {loading ? (
        <p className={cm.cn(cm.sp('p', 6), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('nav.loadingNotifications', {}, { defaultValue: 'Loading notifications…' })}
        </p>
      ) : error ? (
        <p className={cm.cn(cm.sp('p', 6), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : items.length === 0 ? (
        <p
          data-testid="notifications-empty"
          className={cm.cn(
            cm.sp('p', 8),
            cm.textCenter,
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('notifications.empty', {}, { defaultValue: 'You’re all caught up.' })}
        </p>
      ) : (
        <ul
          data-testid="notifications-list"
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.overflow('hidden'),
            cm.divider('y'),
            cm.dividerColor('outline-variant', 40),
          )}
        >
          {items.map((n) => {
            const meta = TYPE_META[n.type] ?? TYPE_META.restaurant_update!
            const node = (
              <span
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.flex({ align: 'start', gap: 'md' }),
                  cm.transition('colors'),
                  n.read ? cm.bgColor('surface') : cm.bgColor('primary', 5),
                  cm.display('block'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.roundedFull,
                    cm.flexShrink(0),
                    meta.tint,
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                    aria-hidden="true"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    {meta.icon}
                  </span>
                </span>
                <span
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'xs' }),
                    cm.flexFactor(1),
                    cm.minW(0),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.lineHeight('snug'),
                      cm.textColor('on-surface'),
                      cm.display('block'),
                    )}
                  >
                    {n.title}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('snug'),
                      cm.display('block'),
                    )}
                  >
                    {n.body}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.display('block'),
                    )}
                  >
                    {formatRelative(n.created_at)}
                  </span>
                </span>
                {!n.read ? (
                  <span
                    className={cm.cn(
                      cm.w(2),
                      cm.h(2),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                      cm.sp('mt', 2),
                      cm.flexShrink(0),
                    )}
                    aria-label={t('status.unread', {}, { defaultValue: 'Unread' })}
                  />
                ) : null}
              </span>
            )
            return (
              <li
                key={n.id}
                data-testid={`notification-${n.id}`}
                data-read={n.read ? 'true' : 'false'}
              >
                {n.href ? (
                  <Link to={n.href} className={cm.display('block')}>
                    {node}
                  </Link>
                ) : (
                  node
                )}
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
