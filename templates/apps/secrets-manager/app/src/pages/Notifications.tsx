import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SecretsManagerLayout } from '../components/SecretsManagerLayout.js'
import { SecretStatusPill, type SecretStatusTone } from '../components/SecretStatusPill.js'

interface NotificationApi {
  id: string
  kind: string
  title: string
  body?: string
  read_at?: string | null
  created_at: string
  meta?: Record<string, unknown> | null
}

const KIND_TONE: Record<string, SecretStatusTone> = {
  rotation: 'expiring',
  approval: 'pending',
  anomaly: 'inherited',
  compromise: 'revoked',
  info: 'masked',
  digest: 'masked',
}

const KIND_ICON: Record<string, string> = {
  rotation: 'autorenew',
  approval: 'how_to_reg',
  anomaly: 'wifi_tethering',
  compromise: 'gpp_bad',
  info: 'info',
  digest: 'mail',
}

const CHANNEL_LABELS = {
  slack: 'Slack',
  email: 'Email',
  webPush: 'Web Push',
} as const

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [items, setItems] = useState<NotificationApi[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')

  const reload = async () => {
    try {
      const res = await http.get<NotificationApi[]>('/api/notifications')
      setItems(Array.isArray(res.data) ? (res.data as NotificationApi[]) : [])
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'load failed')
    }
  }

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        await reload()
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http])

  const visible = useMemo(() => {
    if (filter === 'unread') return items.filter((n) => !n.read_at)
    return items
  }, [items, filter])

  const unreadCount = items.filter((n) => !n.read_at).length

  const markAllRead = async () => {
    try {
      await http.post('/api/notifications/read-all', {})
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'mark read failed')
    }
  }

  const markRead = async (id: string) => {
    try {
      await http.post(`/api/notifications/${id}/read`, {})
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'mark read failed')
    }
  }

  const remove = async (id: string) => {
    try {
      await http.delete(`/api/notifications/${id}`)
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'delete failed')
    }
  }

  const channels = [
    { key: 'slack', icon: 'tag', active: true },
    { key: 'email', icon: 'mail', active: true },
    { key: 'webPush', icon: 'notifications_active', active: false },
  ] as const

  return (
    <SecretsManagerLayout
      topAction={
        unreadCount > 0 ? (
          <button
            type="button"
            onClick={markAllRead}
            data-mol-id="notifications-mark-all-read"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.h(8),
              cm.alignItems('center'),
              cm.gap(1),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('px', 3),
              cm.fontFamily('headline'),
              cm.textSize({ px: 12 }),
              cm.fontWeight('semibold'),
              'text-text',
              cm.transition('colors'),
              cm.when({ on: 'hover' }).borderColor('primary'),
              cm.when({ on: 'hover' }).textColor('primary'),
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
              done_all
            </span>
            {t(
              'nav.inbox',
              { count: unreadCount },
              { defaultValue: `Mark all read (${unreadCount})` },
            )}
          </button>
        ) : undefined
      }
    >
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.gap(5),
          cm.sp('p', 6),
          cm.sp('pb', 12),
          cm.when({ from: 'md' }).sp('p', 8),
        )}
      >
        <header className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(2))}>
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              'text-muted',
            )}
          >
            {t(
              'notifications.kicker',
              { count: items.length, unread: unreadCount },
              { defaultValue: `${items.length} events · ${unreadCount} unread` },
            )}
          </span>
          <h1
            className={cm.cn(
              cm.fontFamily('headline'),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              'text-text',
            )}
          >
            {t('notifications.heading', {}, { defaultValue: 'Inbox' })}
          </h1>
          <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
            {t(
              'notifications.subheading',
              {},
              {
                defaultValue:
                  'Rotation status, anomaly alerts, and approval requests across every vault.',
              },
            )}
          </p>
        </header>

        <div
          className={cm.cn(
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(5),
            cm.when({ from: 'lg' }).display('grid'),
            cm.when({ from: 'lg' }).gridTemplate([{ min: 0, max: { fr: 1 } }, { px: 320 }]),
            cm.when({ from: 'lg' }).alignItems('start'),
            cm.when({ from: 'lg' }).gap(8),
          )}
        >
          <div
            className={cm.cn(cm.display('flex'), cm.minW(0), cm.flexDirection('col'), cm.gap(5))}
          >
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {(['all', 'unread'] as const).map((key) => (
                <button
                  type="button"
                  key={key}
                  onClick={() => setFilter(key)}
                  data-mol-id={`notifications-filter-${key}`}
                  aria-pressed={filter === key}
                  className={cm.cn(
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.transition('colors'),
                    filter === key
                      ? cm.cn(
                          cm.borderColor('primary', undefined, 30),
                          cm.bgColor('primary', 10),
                          cm.textColor('primary'),
                        )
                      : cm.cn(
                          cm.borderColor('border'),
                          'text-muted',
                          cm.when({ on: 'hover' }).borderColor('primary', undefined, 30),
                          'hover:text-text',
                        ),
                  )}
                >
                  {key === 'unread'
                    ? `${t('status.unread', {}, { defaultValue: 'Unread' })} ${unreadCount}`
                    : t('status.all', {}, { defaultValue: 'All' })}
                </button>
              ))}
            </div>

            {loading ? (
              <div
                data-mol-id="notifications-loading"
                className={cm.cn(
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.bgColor('surface'),
                  cm.sp('p', 6),
                  cm.textAlign('center'),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  'text-muted',
                )}
              >
                {t('nav.loadingNotifications', {}, { defaultValue: 'Loading notifications…' })}
              </div>
            ) : error ? (
              <div
                data-mol-id="notifications-error"
                className={cm.cn(
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('error', undefined, 40),
                  cm.bgColor('error', 10),
                  cm.sp('p', 4),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.textColor('error'),
                )}
              >
                {error}
              </div>
            ) : visible.length === 0 ? (
              <div
                data-mol-id="notifications-empty"
                className={cm.cn(
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderStyle('dashed'),
                  cm.borderColor('border'),
                  cm.bgColor('surface'),
                  cm.sp('p', 10),
                  cm.textAlign('center'),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 28 }), 'text-muted')}
                >
                  notifications_none
                </span>
                <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
                  {filter === 'unread'
                    ? t(
                        'notifications.unreadEmpty',
                        {},
                        { defaultValue: 'Inbox zero — all caught up.' },
                      )
                    : t('notifications.empty', {}, { defaultValue: 'No notifications yet.' })}
                </p>
              </div>
            ) : (
              <ol
                data-mol-id="notifications-list"
                className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(2))}
              >
                {visible.map((n) => {
                  const tone = KIND_TONE[n.kind] ?? 'masked'
                  const icon = KIND_ICON[n.kind] ?? 'circle_notifications'
                  return (
                    <li
                      key={n.id}
                      data-mol-id={`notification-${n.id}`}
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('start'),
                        cm.gap(3),
                        cm.cornerRadius('xl'),
                        cm.borderWidth(),
                        cm.bgColor('surface'),
                        cm.sp('p', 4),
                        n.read_at
                          ? cm.borderColor('border')
                          : cm.cn(
                              cm.borderColor('primary', undefined, 40),
                              cm.bgColor('primary', 5),
                            ),
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cm.cn(
                          cm.display('inline-flex'),
                          cm.h(9),
                          cm.w(9),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.cornerRadius('md'),
                          cm.bgColor('primary', 10),
                          cm.textColor('primary'),
                        )}
                      >
                        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                          {icon}
                        </span>
                      </span>
                      <div
                        className={cm.cn(
                          cm.display('flex'),
                          cm.flexFactor(1),
                          cm.flexDirection('col'),
                          cm.gap(1),
                        )}
                      >
                        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                          <h3
                            className={cm.cn(
                              cm.fontFamily('headline'),
                              cm.textSize('sm'),
                              cm.fontWeight('semibold'),
                              'text-text',
                            )}
                          >
                            {n.title}
                          </h3>
                          <SecretStatusPill tone={tone} label={n.kind} compact />
                        </div>
                        {n.body ? (
                          <p
                            className={cm.cn(
                              cm.fontFamily('body'),
                              cm.textSize('sm'),
                              'text-muted',
                            )}
                          >
                            {n.body}
                          </p>
                        ) : null}
                        <span
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize({ px: 11 }),
                            'text-muted',
                          )}
                        >
                          {new Date(n.created_at).toLocaleString()}
                        </span>
                      </div>
                      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                        {!n.read_at ? (
                          <button
                            type="button"
                            onClick={() => markRead(n.id)}
                            data-mol-id={`notification-read-${n.id}`}
                            aria-label={t(
                              'common.markAsRead',
                              {},
                              { defaultValue: 'Mark as read' },
                            )}
                            className={cm.cn(
                              cm.display('inline-flex'),
                              cm.h(7),
                              cm.w(7),
                              cm.alignItems('center'),
                              cm.justifyContent('center'),
                              cm.cornerRadius('default'),
                              cm.borderWidth(),
                              cm.borderColor('border'),
                              cm.bgColor('surface'),
                              'text-muted',
                              cm.transition('colors'),
                              cm.when({ on: 'hover' }).borderColor('primary'),
                              cm.when({ on: 'hover' }).textColor('primary'),
                            )}
                          >
                            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
                              mark_email_read
                            </span>
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => remove(n.id)}
                          data-mol-id={`notification-delete-${n.id}`}
                          aria-label={t(
                            'notifications.delete',
                            {},
                            { defaultValue: 'Delete notification' },
                          )}
                          className={cm.cn(
                            cm.display('inline-flex'),
                            cm.h(7),
                            cm.w(7),
                            cm.alignItems('center'),
                            cm.justifyContent('center'),
                            cm.cornerRadius('default'),
                            cm.borderWidth(),
                            cm.borderColor('border'),
                            cm.bgColor('surface'),
                            'text-muted',
                            cm.transition('colors'),
                            cm.when({ on: 'hover' }).borderColor('error'),
                            cm.when({ on: 'hover' }).textColor('error'),
                          )}
                        >
                          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
                            delete
                          </span>
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>

          <aside
            data-mol-id="notification-channels"
            aria-labelledby="notification-channels-heading"
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(4),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 5),
              cm.when({ from: 'lg' }).position('sticky'),
              cm.when({ from: 'lg' }).offset('top', 8),
            )}
          >
            <h2
              id="notification-channels-heading"
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.fontFamily('headline'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                'text-text',
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.h(6),
                  cm.w(6),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('default'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>campaign</span>
              </span>
              {t('notifications.channels.heading', {}, { defaultValue: 'Notification Channels' })}
            </h2>
            <ul
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
              )}
            >
              {channels.map((channel, idx) => (
                <li
                  key={channel.key}
                  data-mol-id={`notification-channel-${channel.key}`}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.sp('py', 2),
                    idx < channels.length - 1 &&
                      cm.cn(
                        cm.borderWidth(undefined, 'bottom'),
                        cm.borderColor('border', undefined, 60),
                      ),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      channel.active ? 'text-text' : 'text-muted',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                    >
                      {channel.icon}
                    </span>
                    {t(
                      `notifications.channels.${channel.key}`,
                      {},
                      { defaultValue: CHANNEL_LABELS[channel.key] },
                    )}
                  </span>
                  <span
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(1.5),
                      channel.active ? 'text-secret-active' : 'text-muted',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cm.cn(
                        cm.display('inline-block'),
                        cm.h(1.5),
                        cm.w(1.5),
                        cm.cornerRadius('full'),
                        channel.active ? 'bg-secret-active' : 'bg-muted',
                      )}
                      style={
                        channel.active
                          ? {
                              boxShadow:
                                '0 0 6px color-mix(in srgb, var(--color-secret-active) 55%, transparent)',
                            }
                          : undefined
                      }
                    />
                    {channel.active
                      ? t('notifications.channels.stateActive', {}, { defaultValue: 'Active' })
                      : t('notifications.channels.stateOff', {}, { defaultValue: 'Off' })}
                  </span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              data-mol-id="notifications-channels-configure"
              className={cm.cn(
                cm.sp('mt', 1),
                cm.w('full'),
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.bgColor('transparent'),
                cm.sp('py', 2),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                'text-muted',
                cm.transition('colors'),
                cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('notifications.channels.configure', {}, { defaultValue: 'Configure channels' })}
            </button>
          </aside>
        </div>
      </div>
    </SecretsManagerLayout>
  )
}

export default Notifications
