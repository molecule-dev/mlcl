import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { unwrapList } from '../lib/unwrap.js'

interface NotificationEvent {
  id: string
  kind: string
  icon: string
  actor_name: string
  actor_initial: string
  title: string
  body: string
  occurred_at: string
  link: string
  unread: boolean
}

type Translate = ReturnType<typeof useTranslation>['t']

function fmtRelative(iso: string, t: Translate): string {
  const date = new Date(iso)
  const diffH = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60))
  if (diffH < 1) return t('time.justNow', {}, { defaultValue: 'just now' })
  if (diffH < 24) return t('time.hoursAgo', { hours: diffH }, { defaultValue: '{{hours}}h ago' })
  return t('time.daysAgo', { days: Math.floor(diffH / 24) }, { defaultValue: '{{days}}d ago' })
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [items, setItems] = useState<NotificationEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [marking, setMarking] = useState(false)

  const load = useCallback((): Promise<void> => {
    setLoading(true)
    return http
      .get('/api/notifications')
      .then((res) => {
        setItems(unwrapList<NotificationEvent>(res))
      })
      .catch(() => {
        setError(t('nav.failedToLoad', {}, { defaultValue: 'Failed to load.' }))
      })
      .finally(() => {
        setLoading(false)
      })
  }, [http, t])

  useEffect(() => {
    void load()
  }, [load])

  const unreadCount = items.filter((i) => i.unread).length

  async function markAllRead() {
    setMarking(true)
    setError(null)
    try {
      await http.post('/api/notifications/read-all', {})
      setItems((prev) => prev.map((n) => ({ ...n, unread: false })))
    } catch (_error) {
      // Error surfaced to the user via setError below; no additional logging needed.
      setError(
        t(
          'notifications.markFailed',
          {},
          { defaultValue: 'Failed to mark notifications as read.' },
        ),
      )
    } finally {
      setMarking(false)
    }
  }

  async function markOneRead(id: string) {
    try {
      await http.patch(`/api/notifications/${id}`, { read: true })
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)))
    } catch (_error) {
      // Silently no-op for individual click; the user can use mark-all
      // to recover if read-receipts fall behind.
    }
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(6))}>
      <header className={cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary-dark'),
            )}
          >
            {t('nav.activityFeed', {}, { defaultValue: 'Activity feed' })}
          </p>
          <h1
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'notifications.subheading',
              { count: unreadCount },
              { defaultValue: '{{count}} unread — PTO, documents, mentions, and anniversaries.' },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          disabled={marking || unreadCount === 0}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.textSize('xs'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
        >
          {marking
            ? t('common.markingEllipsis', {}, { defaultValue: 'Marking…' })
            : t('common.markAllAsRead', {}, { defaultValue: 'Mark all as read' })}
        </button>
      </header>

      <section
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
        )}
      >
        {loading ? (
          <p className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : error ? (
          <LoadErrorBanner message={error} onRetry={load} />
        ) : items.length === 0 ? (
          <p className={cm.cn(cm.sp('p', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('notifications.empty', {}, { defaultValue: 'You’re all caught up.' })}
          </p>
        ) : (
          <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
            {items.map((n) => (
              <li
                key={n.id}
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.flex({ align: 'start', gap: 'md' }),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.display('grid'),
                    cm.h(10),
                    cm.w(10),
                    cm.placeItems('center'),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary-dark'),
                    cm.iconGlyphFont,
                    cm.textSize({ px: 20 }),
                    cm.flexShrink(0),
                  )}
                  aria-hidden="true"
                >
                  {n.icon}
                </span>
                <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                  <Link
                    to={n.link || '/dashboard'}
                    onClick={() => n.unread && markOneRead(n.id)}
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {n.title}
                  </Link>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 1),
                      cm.textSize('xs'),
                      cm.lineHeight('relaxed'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {n.body}
                  </p>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 1),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {fmtRelative(n.occurred_at, t)} · {n.actor_name}
                  </p>
                </div>
                {n.unread ? (
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.sp('mt', 2),
                      cm.display('inline-block'),
                      cm.h(2),
                      cm.w(2),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                    )}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
