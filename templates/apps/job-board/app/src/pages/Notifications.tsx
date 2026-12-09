import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import type { TranslateFunction } from '@molecule/app-i18n'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface NotificationRow {
  id: string
  /** Server canonical type tag — `kind` in the schema. */
  kind?: string
  /** Optional UI-friendly type override (older fixtures used `type`). */
  type?: string
  /** Optional title — backend may store the title inside `body` only. */
  title?: string
  body?: string
  read?: boolean
  link?: string
  occurred_at?: string
  created_at?: string
}

const ICON_BY_TYPE: Record<string, string> = {
  match: 'auto_awesome',
  application: 'send',
  interview: 'event',
  offer: 'celebration',
  rejected: 'cancel',
  job: 'work',
  default: 'notifications',
}

function iconFor(type?: string): string {
  if (!type) return ICON_BY_TYPE.default
  return ICON_BY_TYPE[type] ?? ICON_BY_TYPE.default
}

function relativeTime(t: TranslateFunction, iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const diffH = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60))
  if (diffH < 1) return t('timeAgo.justNow', {}, { defaultValue: 'just now' })
  if (diffH < 24) return t('timeAgo.hours', { count: diffH }, { defaultValue: '{{count}}h ago' })
  return t('timeAgo.days', { count: Math.floor(diffH / 24) }, { defaultValue: '{{count}}d ago' })
}

function deriveTitle(t: TranslateFunction, n: NotificationRow): string {
  if (n.title) return n.title
  const kind = n.kind ?? n.type
  if (!kind) return t('notifications.newActivity', {}, { defaultValue: 'New activity' })
  const pretty = kind
    .split(/[-_]/)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(' ')
  return pretty
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [items, setItems] = useState<NotificationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const unreadCount = useMemo(() => items.filter((n) => !n.read).length, [items])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/notifications?limit=50')
      .then((res) => {
        if (cancelled) return
        setItems(unwrapList<NotificationRow>(res))
      })
      .catch((err) => {
        if (cancelled) return
        const message =
          err instanceof Error
            ? err.message
            : t(
                'nav.couldNotLoadNotifications',
                {},
                { defaultValue: 'Could not load notifications.' },
              )
        setError(message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const markRead = useCallback(
    async (id: string) => {
      setBusy(true)
      setError(null)
      const previous = items
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
      try {
        await http.put(`/api/notifications/${id}/read`, {})
        track({ name: 'notification.read', properties: { notification_id: id } })
      } catch (err) {
        setItems(previous)
        const message =
          err instanceof Error
            ? err.message
            : t(
                'notifications.markReadError',
                {},
                { defaultValue: 'Could not mark notification as read.' },
              )
        setError(message)
      } finally {
        setBusy(false)
      }
    },
    [http, items, t],
  )

  const markAllRead = useCallback(async () => {
    if (unreadCount === 0) return
    setBusy(true)
    setError(null)
    const previous = items
    setItems((prev) => prev.map((n) => ({ ...n, read: true })))
    try {
      await http.put('/api/notifications/read-all', {})
      track({ name: 'notification.all_read', properties: { count: unreadCount } })
    } catch (err) {
      setItems(previous)
      const message =
        err instanceof Error
          ? err.message
          : t('notifications.markAllReadError', {}, { defaultValue: 'Could not mark all as read.' })
      setError(message)
    } finally {
      setBusy(false)
    }
  }, [http, items, t, unreadCount])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(8))}>
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('nav.activityFeed', {}, { defaultValue: 'Activity feed' })}
        </p>
        <div
          className={cm.cn(
            cm.sp('mt', 2),
            cm.flex({ align: 'center', justify: 'between', gap: 'md', wrap: 'wrap' }),
          )}
        >
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          </h1>
          <button
            type="button"
            onClick={markAllRead}
            disabled={busy || unreadCount === 0}
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('full'),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              unreadCount === 0
                ? cm.cn(
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.textColor('on-surface-variant'),
                    cm.cursor('not-allowed'),
                  )
                : cm.cn(
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary', 90),
                    cm.transition('colors'),
                  ),
              busy ? cm.cn(cm.opacity(60), cm.cursor('wait')) : '',
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
              done_all
            </span>
            {t(
              'notifications.markAllRead',
              { count: unreadCount },
              {
                defaultValue: unreadCount > 0 ? `Mark all read (${unreadCount})` : 'All caught up',
              },
            )}
          </button>
        </div>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'notifications.subheading',
            {},
            {
              defaultValue:
                'Application updates, interview invites, fresh matches \u2014 newest first.',
            },
          )}
        </p>
        {error ? (
          <p
            role="alert"
            className={cm.cn(
              cm.sp('mt', 3),
              cm.textSize('sm'),
              cm.textColor('error'),
              cm.fontWeight('medium'),
            )}
          >
            {error}
          </p>
        ) : null}
      </header>

      <section
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.overflow('hidden'),
        )}
      >
        {loading ? (
          <p
            className={cm.cn(
              cm.sp('py', 12),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('notifications.loading', {}, { defaultValue: 'Loading\u2026' })}
          </p>
        ) : items.length === 0 ? (
          <p
            className={cm.cn(
              cm.sp('py', 12),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'notifications.empty',
              {},
              { defaultValue: 'You\u2019re all caught up. Quiet day.' },
            )}
          </p>
        ) : (
          <ol className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
            {items.map((n) => {
              const ts = n.occurred_at ?? n.created_at
              const typeKey = n.kind ?? n.type
              const title = deriveTitle(t, n)
              return (
                <li
                  key={n.id}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 4),
                    cm.flex({ align: 'start', gap: 'md' }),
                    n.read
                      ? ''
                      : cm.cn(cm.accentCard({ tone: 'primary' }), cm.bgColor('primary', 3)),
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.display('grid'),
                      cm.h(10),
                      cm.w(10),
                      cm.flexShrink(0),
                      cm.placeItems('center'),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary', 10),
                      cm.textColor('primary'),
                      cm.iconGlyphFont,
                      cm.textSize({ px: 20 }),
                    )}
                  >
                    {iconFor(typeKey)}
                  </span>
                  <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                    {n.link ? (
                      <Link
                        to={n.link}
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.letterSpacing('tight'),
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).textColor('primary'),
                          cm.transition('colors'),
                        )}
                      >
                        {title}
                      </Link>
                    ) : (
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.letterSpacing('tight'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {title}
                      </p>
                    )}
                    {n.body ? (
                      <p
                        className={cm.cn(
                          cm.sp('mt', 1),
                          cm.textSize('sm'),
                          cm.lineHeight('relaxed'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {n.body}
                      </p>
                    ) : null}
                    <p
                      className={cm.cn(
                        cm.sp('mt', 2),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                      )}
                    >
                      {relativeTime(t, ts)}
                    </p>
                  </div>
                  {!n.read ? (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      disabled={busy}
                      className={cm.cn(
                        cm.flexShrink(0),
                        cm.alignSelf('center'),
                        cm.cornerRadius('full'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.when({ on: 'hover' }).borderColor('primary'),
                        cm.transition('colors'),
                        busy ? cm.cn(cm.opacity(60), cm.cursor('wait')) : '',
                      )}
                    >
                      {t('common.markRead', {}, { defaultValue: 'Mark read' })}
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </div>
  )
}
