import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

interface NotificationRow {
  id: string
  type: string
  title: string
  body: string | null
  href: string | null
  read: boolean
  created_at: string
}

const KIND_TONE: Record<string, string> = {
  get invite() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 10),
      getClassMap().textColor('primary'),
    )
  },
  get leaderboard() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get achievement() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get mention() {
    return getClassMap().cn(
      getClassMap().bgColor('sky-500', 10),
      getClassMap().textColor('sky-500'),
    )
  },
  get challenge() {
    return getClassMap().cn(getClassMap().bgColor('rose-500', 10), getClassMap().textColor('error'))
  },
  get tip() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary-container', 40),
      getClassMap().textColor('tertiary'),
    )
  },
}

const KIND_GLYPH: Record<string, string> = {
  invite: 'celebration',
  leaderboard: 'leaderboard',
  achievement: 'workspace_premium',
  mention: 'alternate_email',
  challenge: 'bolt',
  tip: 'lightbulb',
}

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
] as const

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in (res as object)) {
    return (res as { data: T }).data
  }
  return res as T
}

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(diffMs)) return ''
  const minutes = Math.floor(diffMs / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  return `${days}d`
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('all')
  const [items, setItems] = useState<NotificationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const res = await http.get('/api/notifications')
      const list = unwrap<NotificationRow[]>(res) ?? []
      setItems(Array.isArray(list) ? list : [])
    } catch (_error) {
      // Failed fetch must not render as "No notifications." — surface a banner.
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [http])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const visible = useMemo(() => {
    if (filter === 'unread') return items.filter((n) => !n.read)
    return items
  }, [items, filter])

  const unreadCount = items.filter((n) => !n.read).length

  async function handleMarkAll() {
    if (unreadCount === 0) return
    setItems((prev) => prev.map((n) => ({ ...n, read: true })))
    try {
      await http.post('/api/notifications/read-all', {})
    } catch (_error) {
      // Mark-all failed; refresh reverts optimistic read state from server
      void refresh()
    }
  }

  async function handleMarkOne(id: string) {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
    try {
      await http.put(`/api/notifications/${id}/read`, {})
    } catch (_error) {
      // Mark-one failed; refresh reverts optimistic read state from server
      void refresh()
    }
  }

  return (
    <div className={cm.cn(cm.stack(8), cm.sp('py', 8))} data-testid="notifications">
      <header
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.gap(4),
        )}
      >
        <div>
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('black'),
              cm.textColor('primary'),
            )}
          >
            {t('nav.activity', {}, { defaultValue: 'Activity' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mt', 1),
            )}
          >
            {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 2),
              cm.maxW('md'),
            )}
            data-testid="notifications-summary"
          >
            {t(
              'notifications.subhead',
              { count: unreadCount },
              {
                defaultValue:
                  '{{count}} unread sparks. Invites, leaderboard moves, and achievements all in one stream.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={handleMarkAll}
          disabled={unreadCount === 0}
          data-testid="mark-all-read"
          className={cm.cn(
            cm.sp('px', 4),
            cm.minH({ px: 40 }),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-low'),
            cm.textColor('on-surface-variant'),
            cm.textSize('xs'),
            cm.fontWeight('extrabold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(50),
            cm.when({ on: 'disabled' }).cursor('not-allowed'),
          )}
        >
          {t('common.markAllAsRead', {}, { defaultValue: 'Mark all as read' })}
        </button>
      </header>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 1 }),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-low'),
          cm.sp('p', 1),
          cm.w('max'),
        )}
      >
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.minH({ px: 40 }),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.cornerRadius('xl'),
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.transition('colors'),
              filter === f.key
                ? cm.cn(
                    cm.bgColor('primary'),
                    cm.textColor('white'),
                    cm.shadow('md'),
                    cm.shadowColor('primary', 20),
                  )
                : cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  ),
            )}
          >
            {t(`notifications.filter.${f.key}`, {}, { defaultValue: f.label })}
          </button>
        ))}
      </div>

      <section
        className={cm.cn(
          cm.cornerRadius('3xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.overflow('hidden'),
        )}
      >
        <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 30))}>
          {loading ? (
            <li
              className={cm.cn(cm.sp('p', 12), cm.textCenter, cm.textColor('on-surface-variant'))}
            >
              {t('notifications.loading', {}, { defaultValue: 'Loading…' })}
            </li>
          ) : error ? (
            <li className={cm.cn(cm.sp('p', 5))}>
              <LoadErrorBanner
                onRetry={refresh}
                message={t(
                  'common.loadError',
                  {},
                  { defaultValue: 'Something went wrong loading this content.' },
                )}
              />
            </li>
          ) : visible.length === 0 ? (
            <li
              className={cm.cn(cm.sp('p', 12), cm.textCenter, cm.textColor('on-surface-variant'))}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('4xl'),
                  cm.textColor('primary'),
                  cm.sp('mb', 3),
                  cm.display('inline-block'),
                )}
              >
                inbox
              </span>
              <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('base'))}>
                {t('notifications.empty', {}, { defaultValue: 'No notifications.' })}
              </p>
            </li>
          ) : (
            visible.map((n) => {
              const tone = KIND_TONE[n.type] ?? KIND_TONE.tip
              const glyph = KIND_GLYPH[n.type] ?? 'notifications'
              const unread = !n.read
              return (
                <li
                  key={n.id}
                  data-testid={`notification-${unread ? 'unread' : 'read'}`}
                  className={cm.cn(
                    cm.flex({ align: 'start', gap: 4 }),
                    cm.sp('p', 5),
                    unread ? cm.bgColor('primary-container', 10) : '',
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.w(11),
                      cm.h(11),
                      cm.cornerRadius('2xl'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.flexShrink(0),
                      tone,
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">{glyph}</span>
                  </span>
                  <div className={cm.flex1}>
                    {n.href ? (
                      <Link
                        to={n.href}
                        onClick={() => unread && void handleMarkOne(n.id)}
                        className={cm.cn(
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.minH({ px: 40 }),
                          cm.fontWeight('bold'),
                          cm.textSize('sm'),
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                          unread ? cm.textColor('on-surface') : cm.textColor('on-surface-variant'),
                        )}
                      >
                        {n.title}
                      </Link>
                    ) : (
                      <button
                        disabled={!unread}
                        type="button"
                        onClick={() => unread && void handleMarkOne(n.id)}
                        className={cm.cn(
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.minH({ px: 40 }),
                          cm.textAlign('left'),
                          cm.fontWeight('bold'),
                          cm.textSize('sm'),
                          unread ? cm.textColor('on-surface') : cm.textColor('on-surface-variant'),
                        )}
                      >
                        {n.title}
                      </button>
                    )}
                    {n.body ? (
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.sp('mt', 0.5),
                        )}
                      >
                        {n.body}
                      </p>
                    ) : null}
                  </div>
                  <div className={cm.cn(cm.textAlign('right'), cm.flexShrink(0))}>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.fontFamily('mono'),
                      )}
                    >
                      {timeAgo(n.created_at)}
                    </p>
                    {unread ? (
                      <span
                        className={cm.cn(
                          cm.display('inline-block'),
                          cm.w(2),
                          cm.h(2),
                          cm.cornerRadius('full'),
                          cm.bgColor('primary'),
                          cm.sp('mt', 2),
                        )}
                        aria-label="unread"
                      />
                    ) : null}
                  </div>
                </li>
              )
            })
          )}
        </ul>
      </section>
    </div>
  )
}

export default Notifications
