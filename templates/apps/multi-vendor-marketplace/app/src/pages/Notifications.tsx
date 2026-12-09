import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'

import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ApiNotification {
  id: string
  type: string
  title: string
  body: string
  href: string | null
  unread: boolean
  created_at: string
}

interface ApiNotificationsResponse {
  data: ApiNotification[]
  total: number
  unread: number
}

const KIND_TONE: Record<string, { bg: string; text: string; icon: string }> = {
  order_status: {
    get bg() {
      return getClassMap().bgColor('primary', 10)
    },
    get text() {
      return getClassMap().textColor('primary')
    },
    icon: 'local_shipping',
  },
  review: {
    get bg() {
      return getClassMap().bgColor('warning', 15)
    },
    get text() {
      return getClassMap().textColor('warning')
    },
    icon: 'star',
  },
  payout: {
    get bg() {
      return getClassMap().bgColor('success', 10)
    },
    get text() {
      return getClassMap().textColor('success')
    },
    icon: 'payments',
  },
  message: {
    get bg() {
      return getClassMap().bgColor('info', 10)
    },
    get text() {
      return getClassMap().textColor('info')
    },
    icon: 'forum',
  },
  vendor_drop: {
    get bg() {
      return getClassMap().bgColor('tertiary', 10)
    },
    get text() {
      return getClassMap().textColor('info')
    },
    icon: 'storefront',
  },
  promo: {
    get bg() {
      return getClassMap().bgColor('tertiary', 10)
    },
    get text() {
      return getClassMap().textColor('info')
    },
    icon: 'campaign',
  },
  welcome: {
    get bg() {
      return getClassMap().bgColor('info', 10)
    },
    get text() {
      return getClassMap().textColor('info')
    },
    icon: 'celebration',
  },
  system_message: {
    get bg() {
      return getClassMap().bgColor('info', 10)
    },
    get text() {
      return getClassMap().textColor('info')
    },
    icon: 'notifications',
  },
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  function relativeTime(iso: string): string {
    const ts = new Date(iso).getTime()
    if (!Number.isFinite(ts)) return ''
    const diffMs = Date.now() - ts
    const minutes = Math.round(diffMs / 60_000)
    if (minutes < 1) return t('notifications.time.justNow', {}, { defaultValue: 'just now' })
    if (minutes < 60)
      return t(
        'notifications.time.minutesAgo',
        { count: minutes },
        { defaultValue: '{{count}} min ago' },
      )
    const hours = Math.round(minutes / 60)
    if (hours < 24)
      return hours === 1
        ? t('notifications.time.hourAgo', {}, { defaultValue: '1 hour ago' })
        : t(
            'notifications.time.hoursAgo',
            { count: hours },
            { defaultValue: '{{count}} hours ago' },
          )
    const days = Math.round(hours / 24)
    if (days === 1) return t('notifications.time.yesterday', {}, { defaultValue: 'Yesterday' })
    if (days < 7)
      return t(
        'notifications.time.daysAgo',
        { count: days },
        { defaultValue: '{{count}} days ago' },
      )
    return new Date(ts).toLocaleDateString()
  }

  const [items, setItems] = useState<ApiNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const res = await http.get<ApiNotificationsResponse | { data?: ApiNotificationsResponse }>(
        '/api/notifications',
      )
      const raw = (res as { data?: unknown })?.data ?? res
      const body = (
        raw &&
        typeof raw === 'object' &&
        'data' in (raw as Record<string, unknown>) &&
        Array.isArray((raw as { data?: unknown }).data) === false &&
        (raw as { data?: ApiNotificationsResponse }).data?.data !== undefined
          ? (raw as { data?: ApiNotificationsResponse }).data
          : (raw as ApiNotificationsResponse)
      ) as ApiNotificationsResponse | undefined
      const data = body && Array.isArray(body.data) ? body : { data: [], total: 0, unread: 0 }
      setItems(data.data ?? [])
      setUnreadCount(data.unread ?? data.data.filter((n) => n.unread).length)
      setError(null)
    } catch (error) {
      logError('notifications.refresh', error)
      setError(
        t('nav.couldNotLoadNotifications', {}, { defaultValue: 'Could not load notifications.' }),
      )
    } finally {
      setLoading(false)
    }
  }, [http, t])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function markAllRead() {
    setBusy(true)
    setError(null)
    try {
      await http.post('/api/notifications/read-all', {})
      await refresh()
    } catch (error) {
      logError('notifications.markAllRead', error)
      setError(t('notifications.markAllError', {}, { defaultValue: 'Could not mark all read.' }))
    } finally {
      setBusy(false)
    }
  }

  async function markRead(id: string) {
    setBusy(true)
    try {
      await http.post(`/api/notifications/${encodeURIComponent(id)}/read`, {})
      await refresh()
    } catch (_error) {
      // best-effort: read-marking is non-critical; UI will resync on next refresh
    } finally {
      setBusy(false)
    }
  }

  async function removeOne(id: string) {
    setBusy(true)
    try {
      await http.delete(`/api/notifications/${encodeURIComponent(id)}`)
      await refresh()
    } catch (_error) {
      // best-effort: deletion is non-critical; UI will resync on next refresh
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      data-testid="notifications-page"
      className={cm.cn(
        cm.maxW('full'),
        cm.mxAuto,
        cm.sp('p', 8),
        cm.maxW({ px: 1100 }),
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <div
        className={cm.cn(cm.flex({ justify: 'between', align: 'center', wrap: 'wrap', gap: 'md' }))}
      >
        <div className={cm.cn(cm.stack(2))}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('orange-700'),
              cm.when({ dark: true }).textColor('primary'),
            )}
          >
            {t('nav.activity', {}, { defaultValue: 'Activity' })}
          </p>
          <h1
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('4xl'),
              cm.letterSpacing('tight'),
              cm.fontWeight('extrabold'),
              cm.textColor('on-surface'),
            )}
          >
            {t(
              'notifications.title',
              { count: unreadCount },
              { defaultValue: 'Notifications · {{count}} new' },
            )}
          </h1>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          disabled={busy || unreadCount === 0}
          data-testid="notifications-mark-all"
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.roundedFull,
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(50),
            cm.when({ on: 'disabled' }).cursor('not-allowed'),
          )}
        >
          {t('common.markAllRead', {}, { defaultValue: 'Mark all read' })}
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className={cm.cn(
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
            cm.bgColor('error', 10),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textColor('error'),
          )}
        >
          {error}
        </p>
      )}

      {loading ? (
        <p className={cm.textColor('on-surface-variant')}>
          {t('nav.loadingNotifications', {}, { defaultValue: 'Loading notifications…' })}
        </p>
      ) : items.length === 0 ? (
        <div
          data-testid="notifications-empty"
          className={cm.cn(
            cm.sp('p', 10),
            cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
            cm.cornerRadius('3xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant'),
            cm.textAlign('center'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
            style={{ fontSize: '48px' }}
            aria-hidden
          >
            inbox
          </span>
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mt', 4),
              cm.textColor('on-surface'),
              cm.textSize('lg'),
            )}
          >
            {t('notifications.empty.title', {}, { defaultValue: 'You’re all caught up' })}
          </p>
          <p className={cm.cn(cm.sp('mt', 2), cm.textColor('on-surface-variant'))}>
            {t(
              'notifications.empty.body',
              {},
              { defaultValue: 'New shop drops, payouts, and order updates land here.' },
            )}
          </p>
        </div>
      ) : (
        <ul className={cm.cn(cm.stack(3))}>
          {items.map((row) => {
            const tone = KIND_TONE[row.type] ?? KIND_TONE.system_message
            return (
              <li key={row.id}>
                <article
                  data-testid="notification-row"
                  data-notification-id={row.id}
                  data-unread={row.unread ? 'true' : 'false'}
                  className={cm.cn(
                    cm.flex({ align: 'start', gap: 'md' }),
                    cm.sp('p', 5),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.bgColor('surface'),
                    cm.position('relative'),
                    row.unread &&
                      cm.cn(cm.bgColor('primary', 5), cm.borderColor('primary', undefined, 20)),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(12),
                      cm.w(12),
                      cm.cornerRadius('2xl'),
                      cm.flexShrink(0),
                      tone.bg,
                      tone.text,
                    )}
                  >
                    <span
                      className="material-symbols-outlined"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                      aria-hidden
                    >
                      {tone.icon}
                    </span>
                  </div>
                  <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                    {row.href ? (
                      <Link
                        to={row.href}
                        onClick={() => row.unread && void markRead(row.id)}
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).textColor('primary'),
                          cm.display('block'),
                        )}
                      >
                        {row.title}
                      </Link>
                    ) : (
                      <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                        {row.title}
                      </p>
                    )}
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.lineHeight('relaxed'),
                      )}
                    >
                      {row.body}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.sp('mt', 1),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {relativeTime(row.created_at)}
                    </p>
                  </div>
                  <div className={cm.cn(cm.flex({ direction: 'col', align: 'end', gap: 'xs' }))}>
                    {row.unread ? (
                      <button
                        type="button"
                        onClick={() => void markRead(row.id)}
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                        )}
                        data-testid="notification-mark-read"
                      >
                        {t('common.markRead', {}, { defaultValue: 'Mark read' })}
                      </button>
                    ) : (
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                        data-testid="notification-read-flag"
                      >
                        {t('notifications.read', {}, { defaultValue: 'Read' })}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void removeOne(row.id)}
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textColor('error'),
                      )}
                      data-testid="notification-remove"
                    >
                      {t('notifications.dismiss', {}, { defaultValue: 'Dismiss' })}
                    </button>
                  </div>
                  {row.unread && (
                    <span
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('right', 5),
                        cm.offset('top', 5),
                        cm.h(2.5),
                        cm.w(2.5),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary'),
                      )}
                      aria-label={t('status.unread', {}, { defaultValue: 'Unread' })}
                    />
                  )}
                </article>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export default Notifications
