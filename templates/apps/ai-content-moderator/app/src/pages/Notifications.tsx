import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { SiftLayout } from '../components/SiftLayout.js'

type EventType = 'assignment' | 'escalation' | 'mention' | 'rule-fired' | 'system'

interface ApiNotification {
  id: string
  kind: EventType
  title: string
  body: string | null
  link: string | null
  read_at: string | null
  createdAt: string
}

const FILTERS: { id: EventType | 'all'; labelKey: string; defaultLabel: string }[] = [
  { id: 'all', labelKey: 'notifications.filter.all', defaultLabel: 'All' },
  { id: 'assignment', labelKey: 'notifications.filter.assigned', defaultLabel: 'Assignments' },
  { id: 'escalation', labelKey: 'notifications.filter.escalated', defaultLabel: 'Escalations' },
  { id: 'mention', labelKey: 'notifications.filter.mentions', defaultLabel: 'Mentions' },
  { id: 'rule-fired', labelKey: 'notifications.filter.rules', defaultLabel: 'Rule alerts' },
]

const EVENT_STYLES: Record<EventType, { icon: string; tint: string }> = {
  assignment: {
    icon: 'assignment',
    get tint() {
      return getClassMap().cn(getClassMap().textColor('sky-700'), getClassMap().bgColor('sky-50'))
    },
  },
  escalation: {
    icon: 'crisis_alert',
    get tint() {
      return getClassMap().cn(
        getClassMap().textColor('purple-700'),
        getClassMap().bgColor('purple-50'),
      )
    },
  },
  mention: {
    icon: 'alternate_email',
    get tint() {
      return getClassMap().cn(
        getClassMap().textColor('primary'),
        getClassMap().bgColor('primary', 10),
      )
    },
  },
  'rule-fired': {
    icon: 'rule',
    get tint() {
      return getClassMap().cn(
        getClassMap().textColor('warning'),
        getClassMap().bgColor('warning-light'),
      )
    },
  },
  system: {
    icon: 'campaign',
    get tint() {
      return getClassMap().cn(
        getClassMap().textColor('on-surface-variant'),
        getClassMap().bgColor('surface-container-low'),
      )
    },
  },
}

function relativeAge(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const minutes = Math.max(1, Math.floor(diff / 60_000))
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [searchParams, setSearchParams] = useSearchParams()

  const listRoute = useListRoute({ filters: { filter: {} } })
  const filterParam = (listRoute.filters.filter ?? null) as EventType | 'all' | null
  const filter: EventType | 'all' = filterParam ?? 'all'
  const setFilter = (next: EventType | 'all') => {
    const params = new URLSearchParams(searchParams)
    params.set('filter', next)
    setSearchParams(params, { replace: false })
  }
  const [items, setItems] = useState<ApiNotification[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function loadItems() {
    http
      .get<ApiNotification[]>('/api/notifications')
      .then((res) => setItems(res.data ?? []))
      .catch(() => {
        setError(
          t('nav.couldNotLoadNotifications', {}, { defaultValue: 'Could not load notifications.' }),
        )
        setItems([])
      })
  }

  useEffect(() => {
    let cancelled = false
    http
      .get<ApiNotification[]>('/api/notifications')
      .then((res) => {
        if (cancelled) return
        setItems(res.data ?? [])
      })
      .catch(() => {
        if (cancelled) return
        setError(
          t('nav.couldNotLoadNotifications', {}, { defaultValue: 'Could not load notifications.' }),
        )
        setItems([])
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const visible = useMemo(() => {
    if (!items) return []
    if (filter === 'all') return items
    return items.filter((n) => n.kind === filter)
  }, [items, filter])

  const unread = (items ?? []).filter((i) => !i.read_at).length

  async function markAllRead() {
    setBusy(true)
    try {
      await http.post('/api/notifications/read-all', {})
      loadItems()
    } catch (error) {
      logError('notifications.markAllRead', error)
      setError(t('notifications.markError', {}, { defaultValue: 'Could not mark as read.' }))
    } finally {
      setBusy(false)
    }
  }

  async function markRead(id: string) {
    setBusy(true)
    try {
      await http.post(`/api/notifications/${id}/read`, {})
      loadItems()
    } catch (error) {
      logError('notifications.markRead', error)
      setError(t('notifications.markError', {}, { defaultValue: 'Could not mark as read.' }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SiftLayout
      actions={
        unread > 0 ? (
          <button
            type="button"
            onClick={markAllRead}
            disabled={busy}
            className={cm.cn(
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.textColor('on-surface'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wide'),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('lg'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            {t('common.markAllRead', {}, { defaultValue: 'Mark all read' })}
          </button>
        ) : null
      }
    >
      <header
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'start' }),
          cm.gap(4),
          cm.flexWrap('wrap'),
        )}
      >
        <div>
          <h1
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.textSize('4xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.fontFamily('headline'),
              cm.textColor('on-surface'),
              cm.sp('mb', 2),
              cm.gap(3),
            )}
          >
            {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
            {unread > 0 && (
              <span
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('primary'),
                  cm.textColor('white'),
                  cm.cornerRadius('full'),
                  cm.sp('px', 2.5),
                  cm.sp('py', 1),
                )}
              >
                {t(
                  'notifications.unreadCount',
                  { count: unread },
                  { defaultValue: `${unread} new` },
                )}
              </span>
            )}
          </h1>
          <p className={cm.cn(cm.textColor('on-surface-variant'))}>
            {t(
              'notifications.subheading',
              {},
              { defaultValue: 'Assignments, escalations, mentions and rule-trigger alerts.' },
            )}
          </p>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.accentCard({ tone: 'error' }),
            cm.cornerRadius('lg'),
            cm.bgColor('error-light'),
            cm.sp('pr', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.textColor('error'),
          )}
        >
          {error}
        </div>
      )}

      <section
        className={cm.cn(
          cm.cornerRadius('xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('surface-container'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.flexWrap('wrap'),
          )}
        >
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              aria-pressed={filter === f.id}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1.5),
                cm.cornerRadius('full'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
                cm.borderWidth(),
                cm.transition('colors'),
                filter === f.id
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('white'), cm.borderColor('primary'))
                  : cm.cn(
                      cm.bgColor('surface-container-low'),
                      cm.textColor('on-surface-variant'),
                      cm.borderColor('surface-container'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    ),
              )}
            >
              {t(f.labelKey, {}, { defaultValue: f.defaultLabel })}
            </button>
          ))}
        </div>
        <ul className={cm.cn(cm.divider('y'), cm.dividerColor('surface-container'))}>
          {items === null && (
            <li
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 12),
                cm.textAlign('center'),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('nav.loadingNotifications', {}, { defaultValue: 'Loading notifications…' })}
            </li>
          )}
          {visible.map((notification) => {
            const style = EVENT_STYLES[notification.kind] ?? EVENT_STYLES.system
            return (
              <li
                key={notification.id}
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 4),
                  cm.display('flex'),
                  cm.alignItems('start'),
                  cm.gap(4),
                  cm.transition('colors'),
                  notification.read_at ? '' : cm.bgColor('primary', 5),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.sp('p', 2),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 20 }),
                    style.tint,
                  )}
                >
                  {style.icon}
                </span>
                <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
                    <strong>{notification.title}</strong>
                    {notification.body ? (
                      <span className={cm.cn(cm.textColor('on-surface-variant'))}>
                        {' '}
                        {notification.body}
                      </span>
                    ) : null}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 1),
                    )}
                  >
                    {relativeAge(notification.createdAt)}
                  </p>
                </div>
                <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                  {notification.link && (
                    <Link
                      to={notification.link}
                      onClick={() => markRead(notification.id)}
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('primary'),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                      )}
                    >
                      {t('common.open', {}, { defaultValue: 'Open' })}
                    </Link>
                  )}
                  {!notification.read_at && (
                    <button
                      type="button"
                      onClick={() => markRead(notification.id)}
                      disabled={busy}
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                      aria-label={t('common.markAsRead', {}, { defaultValue: 'Mark as read' })}
                    >
                      <span
                        aria-hidden="true"
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                      >
                        mark_email_read
                      </span>
                    </button>
                  )}
                </div>
              </li>
            )
          })}
          {items !== null && visible.length === 0 && (
            <li
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 12),
                cm.textAlign('center'),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'notifications.empty',
                {},
                { defaultValue: 'No notifications match this filter.' },
              )}
            </li>
          )}
        </ul>
      </section>
    </SiftLayout>
  )
}

export default Notifications
