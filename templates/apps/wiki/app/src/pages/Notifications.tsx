import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

interface ApiNotification {
  id: string
  user_id: string
  kind: string
  title: string
  body: string | null
  page_id: string | null
  actor_id: string | null
  read_at: string | null
  created_at: string
}

const KIND_ICON: Record<string, string> = {
  mention: 'alternate_email',
  reply: 'forum',
  edit: 'edit_note',
  assignment: 'task_alt',
}

function formatRelative(dateStr: string): string {
  const d = new Date(dateStr)
  const diffMs = Date.now() - d.getTime()
  const min = Math.round(diffMs / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m ago`
  const hours = Math.round(min / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days}d ago`
  return d.toLocaleDateString()
}

// Returns a stable bucket key (translated at render); never a display string.
function bucketKey(dateStr: string): string {
  const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24))
  if (days < 1) return 'today'
  if (days < 2) return 'yesterday'
  if (days < 7) return 'thisWeek'
  if (days < 30) return 'thisMonth'
  return 'older'
}

const BUCKET_DEFAULTS: Record<string, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  thisWeek: 'This week',
  thisMonth: 'This month',
  older: 'Older',
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [items, setItems] = useState<ApiNotification[] | null>(null)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [error, setError] = useState<string | null>(null)
  const [marking, setMarking] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await http.get<ApiNotification[]>('/notifications')
      setItems(Array.isArray(res.data) ? res.data : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications')
    }
  }, [http])

  useEffect(() => {
    load()
  }, [load])

  const handleMarkAllRead = async () => {
    setMarking(true)
    try {
      await http.post('/notifications/mark-all-read')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark all read')
    } finally {
      setMarking(false)
    }
  }

  const handleMarkOne = async (id: string) => {
    try {
      await http.patch(`/notifications/${id}/read`)
      await load()
    } catch (_error) {
      // Recoverable: mark-read failure is non-fatal; user can refresh to retry.
    }
  }

  const visible = useMemo(() => {
    if (!items) return []
    return filter === 'all' ? items : items.filter((n) => !n.read_at)
  }, [items, filter])

  const grouped = useMemo(() => {
    const out = new Map<string, ApiNotification[]>()
    for (const n of visible) {
      const key = bucketKey(n.created_at)
      if (!out.has(key)) out.set(key, [])
      out.get(key)!.push(n)
    }
    return Array.from(out.entries())
  }, [visible])

  const unreadTotal = items ? items.filter((n) => !n.read_at).length : 0

  return (
    <div className={cm.stack(8)} data-testid="notifications-page">
      <div
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between', gap: 'md' }),
          cm.flexWrap('wrap'),
        )}
      >
        <div className={cm.stack(2)}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'notifications.eyebrow',
              { appName: APP_NAME },
              { defaultValue: 'Inbox · {{appName}}' },
            )}
          </span>
          <div className={cm.flex({ align: 'baseline', gap: 'sm' })}>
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
            {unreadTotal > 0 ? (
              <span
                data-testid="notifications-unread-badge"
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.fontWeight('black'),
                )}
              >
                {t(
                  'common.countUnread',
                  { count: unreadTotal },
                  { defaultValue: '{{count}} unread' },
                )}
              </span>
            ) : null}
          </div>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'notifications.subtitle',
              {},
              { defaultValue: 'Mentions, replies, and assignments — grouped by day.' },
            )}
          </p>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('p', 1),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container-low'),
            )}
          >
            {(['all', 'unread'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                data-testid={`notifications-filter-${f}`}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.textSize('xs'),
                  cm.h(8),
                  cm.cornerRadius('full'),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.transition('colors'),
                  filter === f
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                    : cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textColor('on-surface'),
                      ),
                )}
              >
                {f === 'all'
                  ? t('status.all', {}, { defaultValue: 'All' })
                  : t('status.unread', {}, { defaultValue: 'Unread' })}
              </button>
            ))}
          </div>
          {unreadTotal > 0 ? (
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={marking}
              data-testid="notifications-mark-all-read"
              className={cm.cn(
                cm.sp('px', 4),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.h(8),
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {marking
                ? t('common.markingEllipsis', {}, { defaultValue: 'Marking…' })
                : t('common.markAllRead', {}, { defaultValue: 'Mark all read' })}
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div
          className={cm.cn(
            cm.sp('p', 4),
            cm.accentCard({ tone: 'error' }),
            cm.cornerRadius('md'),
            cm.bgColor('error', 10),
            cm.textColor('on-surface'),
          )}
          role="alert"
        >
          {error}
        </div>
      ) : null}

      {items === null ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : grouped.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('p', 12),
            cm.stack(2),
            cm.textCenter,
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface-container-lowest'),
          )}
          data-testid="notifications-empty"
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 40 }),
              cm.textColor('on-surface-variant', 60),
            )}
            aria-hidden="true"
          >
            mark_email_read
          </span>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('notifications.empty.title', {}, { defaultValue: 'Inbox quiet — nothing waiting.' })}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
            {t(
              'notifications.empty.body',
              {},
              {
                defaultValue:
                  'You will see mentions, replies, and assignments here as they happen.',
              },
            )}
          </p>
        </div>
      ) : (
        grouped.map(([label, group]) => (
          <section key={label} className={cm.stack(4)}>
            <h2
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                `notifications.bucket.${label}`,
                {},
                { defaultValue: BUCKET_DEFAULTS[label] ?? label },
              )}
            </h2>
            <ul className={cm.stack(3)}>
              {group.map((n) => (
                <li key={n.id} data-testid={`notifications-item-${n.id}`}>
                  <Link
                    to={n.page_id ? `/page/${n.page_id}` : '/home'}
                    onClick={() => !n.read_at && handleMarkOne(n.id)}
                    className={cm.cn(
                      cm.flex({ align: 'start', gap: 'md' }),
                      cm.sp('p', 5),
                      'group',
                      cm.cornerRadius('xl'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.bgColor('surface-container-lowest'),
                      cm.when({ on: 'hover' }).translateY(-0.5),
                      cm.when({ on: 'hover' }).shadow('sm'),
                      cm.transition('all'),
                      !n.read_at ? cm.accentCard({ tone: 'primary' }) : '',
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.h(10),
                        cm.w(10),
                        cm.flexShrink(0),
                        cm.cornerRadius('full'),
                        cm.bgColor('secondary', 15),
                        cm.textColor('secondary'),
                      )}
                      aria-hidden="true"
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                        {KIND_ICON[n.kind] ?? 'circle_notifications'}
                      </span>
                    </span>
                    <div className={cm.cn(cm.stack(1), cm.minW(0), cm.flexFactor(1))}>
                      <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.textColor('on-surface'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                          )}
                        >
                          {n.kind}
                        </span>
                        <span
                          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                        >
                          {formatRelative(n.created_at)}
                        </span>
                        {!n.read_at ? (
                          <span
                            className={cm.cn(
                              cm.sp('px', 2),
                              cm.textSize('xs'),
                              cm.cornerRadius('full'),
                              cm.bgColor('primary', 15),
                              cm.textColor('primary'),
                              cm.fontWeight('black'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('widest'),
                              cm.textSize({ px: 10 }),
                            )}
                          >
                            {t('status.new', {}, { defaultValue: 'New' })}
                          </span>
                        ) : null}
                      </div>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                          cm.lineHeight('snug'),
                        )}
                      >
                        {n.title}
                      </p>
                      {n.body ? (
                        <p
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.textColor('on-surface-variant'),
                            cm.lineHeight('relaxed'),
                          )}
                        >
                          {n.body}
                        </p>
                      ) : null}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}
