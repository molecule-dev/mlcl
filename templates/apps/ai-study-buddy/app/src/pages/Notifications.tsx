import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { PageBody, PageHeader } from '../components/PageHeader.js'

interface NotificationRow {
  id: string
  type: string
  title: string
  body: string
  href: string | null
  unread: boolean
  created_at: string
}

const TONE_BG: Record<string, string> = {
  get reminder() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light', 60),
      getClassMap().textColor('warning'),
    )
  },
  get due() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-container', 15),
      getClassMap().textColor('primary'),
    )
  },
  get mastery() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light', 60),
      getClassMap().textColor('success'),
    )
  },
  get digest() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get tip() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

const ICON_FOR_TYPE: Record<string, string> = {
  reminder: 'local_fire_department',
  due: 'schedule',
  mastery: 'auto_awesome',
  digest: 'campaign',
  tip: 'tips_and_updates',
}

const formatAge = (iso: string): string => {
  const d = new Date(iso)
  const now = Date.now()
  const ms = now - d.getTime()
  const minutes = Math.floor(ms / 60000)
  if (minutes < 60) return `${Math.max(1, minutes)}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d`
  const weeks = Math.floor(days / 7)
  return `${weeks}w`
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const listRoute = useListRoute({ filters: { filter: {} } })
  const filterRaw = listRoute.filters.filter ?? null
  const filter: 'all' | 'unread' = filterRaw === 'unread' ? 'unread' : 'all'
  const [items, setItems] = useState<NotificationRow[] | null>(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const refresh = (currentFilter: 'all' | 'unread' = filter) => {
    http
      .get<{ data: NotificationRow[]; unread_count: number }>(
        `/api/notifications${currentFilter === 'unread' ? '?filter=unread' : ''}`,
      )
      .then((res) => {
        setItems(res.data?.data ?? [])
        setUnreadCount(res.data?.unread_count ?? 0)
        setError(null)
      })
      .catch((e: unknown) => {
        setError(
          e instanceof Error
            ? e.message
            : t(
                'nav.couldNotLoadNotifications',
                {},
                { defaultValue: 'Could not load notifications.' },
              ),
        )
        setItems([])
      })
  }

  useEffect(() => {
    refresh(filter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http, filter])

  const handleMarkAllRead = async () => {
    setBusy(true)
    try {
      await http.post('/api/notifications/read-all', {})
      refresh(filter)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('notifications.markAllError', {}, { defaultValue: 'Could not mark all as read.' }),
      )
    } finally {
      setBusy(false)
    }
  }

  const handleMarkRead = async (id: string) => {
    setBusy(true)
    try {
      await http.post(`/api/notifications/${id}/read`, {})
      refresh(filter)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('notifications.markError', {}, { defaultValue: 'Could not mark as read.' }),
      )
    } finally {
      setBusy(false)
    }
  }

  const visible = items ?? []

  return (
    <div
      data-mol-id="page-notifications"
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      <PageHeader
        eyebrow={t('nav.inbox', {}, { defaultValue: 'Inbox' })}
        title={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
        subtitle={t(
          'notifications.subtitle',
          { count: unreadCount },
          { defaultValue: '{{count}} unread updates' },
        )}
        actions={
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            {unreadCount > 0 ? (
              <button
                type="button"
                data-mol-id="notifications-mark-all"
                onClick={handleMarkAllRead}
                disabled={busy}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.transition('colors'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {t('common.markAllRead', {}, { defaultValue: 'Mark all read' })}
              </button>
            ) : null}
            <div
              className={cm.cn(
                cm.flex({ gap: 'xs' }),
                cm.cornerRadius('full'),
                cm.bgColor('surface-container-high'),
                cm.sp('p', 1),
              )}
            >
              {(['all', 'unread'] as const).map((opt) => (
                <Link
                  key={opt}
                  to={{ pathname: '/notifications', search: `?filter=${opt}` }}
                  data-mol-id={`notifications-filter-${opt}`}
                  role="tab"
                  aria-selected={filter === opt}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('full'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    filter === opt
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                      : cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                        ),
                  )}
                >
                  {t(
                    `notifications.filter.${opt}`,
                    {},
                    { defaultValue: opt === 'all' ? 'All' : 'Unread' },
                  )}
                </Link>
              ))}
            </div>
          </div>
        }
      />

      <PageBody>
        {error ? <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p> : null}

        {items === null && !error ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('notifications.loading', {}, { defaultValue: 'Loading notifications…' })}
          </p>
        ) : (
          <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            {visible.map((n) => {
              const tone = TONE_BG[n.type] ?? TONE_BG.tip
              const icon = ICON_FOR_TYPE[n.type] ?? 'notifications'
              return (
                <li
                  key={n.id}
                  data-mol-id="notifications-item"
                  data-unread={n.unread ? 'true' : 'false'}
                  className={cm.cn(
                    cm.sp('p', 5),
                    cm.flex({ align: 'start', gap: 'md' }),
                    cm.accentCard({ tone: 'custom' }),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                    cm.bgColor('surface-container-lowest'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  )}
                  // Unread rows carry the accent bar; read rows keep the same
                  // layout with the bar invisible so the list does not shift.
                  style={{
                    ['--mol-accent' as string]: n.unread ? 'var(--color-primary)' : 'transparent',
                  }}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(12),
                      cm.w(12),
                      cm.flexShrink(0),
                      cm.cornerRadius('2xl'),
                      tone,
                    )}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">
                      {icon}
                    </span>
                  </div>
                  <div className={cm.cn(cm.flex1, cm.flex({ direction: 'col', gap: 'xs' }))}>
                    <div
                      className={cm.cn(cm.flex({ justify: 'between', align: 'center', gap: 'sm' }))}
                    >
                      <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                        {n.title}
                      </p>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                          cm.textColor('on-surface-variant', 70),
                        )}
                      >
                        {formatAge(n.created_at)}
                      </span>
                    </div>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        'serif-text',
                        cm.textColor('on-surface-variant'),
                        cm.lineHeight('relaxed'),
                      )}
                    >
                      {n.body}
                    </p>
                  </div>
                  {n.unread ? (
                    <button
                      type="button"
                      data-mol-id="notifications-mark-read"
                      onClick={() => handleMarkRead(n.id)}
                      disabled={busy}
                      aria-label={t('common.markAsRead', {}, { defaultValue: 'Mark as read' })}
                      className={cm.cn(
                        // 40px — icon-only controls need a reachable tap target.
                        cm.w(10),
                        cm.h(10),
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.cornerRadius('full'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                        cm.transition('colors'),
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                        aria-hidden="true"
                      >
                        done
                      </span>
                    </button>
                  ) : null}
                </li>
              )
            })}
            {visible.length === 0 && !error ? (
              <li
                data-mol-id="notifications-empty"
                className={cm.cn(
                  cm.sp('p', 12),
                  cm.textCenter,
                  cm.cornerRadius('3xl'),
                  cm.borderWidth(),
                  cm.borderStyle('dashed'),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize('5xl'),
                    cm.sp('mb', 3),
                    cm.opacity(50),
                  )}
                  aria-hidden="true"
                >
                  inbox
                </span>
                <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.sp('mb', 1))}>
                  {t('notifications.empty.title', {}, { defaultValue: "You're all caught up" })}
                </p>
                <p className={cm.cn('serif-text', cm.italic)}>
                  {t(
                    'notifications.empty.body',
                    {},
                    { defaultValue: 'New updates will land here.' },
                  )}
                </p>
              </li>
            ) : null}
          </ul>
        )}
      </PageBody>
    </div>
  )
}
