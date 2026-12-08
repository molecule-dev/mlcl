import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface NotificationItem {
  id: string
  kind: 'comment' | 'view' | 'invite'
  actor: string
  actor_initials: string
  recording_id: string | null
  recording_title: string | null
  excerpt: string | null
  created_at: string
  unread: boolean
  link: string | null
}

const FILTERS: { id: 'all' | NotificationItem['kind']; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'comment', label: 'Comments' },
  { id: 'view', label: 'Views' },
  { id: 'invite', label: 'Invites' },
]

const KIND_ICON: Record<NotificationItem['kind'], string> = {
  comment: 'chat',
  view: 'visibility',
  invite: 'person_add',
}

const KIND_TINT: Record<NotificationItem['kind'], string> = {
  get comment() {
    return getClassMap().cn(getClassMap().bgColor('cyan-50'), getClassMap().textColor('cyan-600'))
  },
  get view() {
    return getClassMap().cn(
      getClassMap().bgColor('violet-50'),
      getClassMap().textColor('violet-600'),
    )
  },
  get invite() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
}

function unwrapList(payload: unknown): NotificationItem[] {
  if (Array.isArray(payload)) return payload as NotificationItem[]
  if (payload && typeof payload === 'object') {
    const data = (payload as { data?: unknown }).data
    if (Array.isArray(data)) return data as NotificationItem[]
  }
  return []
}

function formatRelative(iso: string): string {
  const ts = new Date(iso).getTime()
  if (!Number.isFinite(ts)) return ''
  const diff = Date.now() - ts
  const seconds = Math.round(diff / 1000)
  if (seconds < 60) return 'Just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}d`
  return new Date(ts).toLocaleDateString()
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [items, setItems] = useState<NotificationItem[]>([])
  const [filter, setFilter] = useState<'all' | NotificationItem['kind']>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/notifications')
      .then((res) => {
        if (cancelled) return
        setItems(unwrapList(res?.data))
      })
      .catch(() => {
        if (cancelled) return
        setError(
          t('nav.failedToLoadNotifications', {}, { defaultValue: 'Failed to load notifications.' }),
        )
        setItems([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const visible = useMemo(() => {
    if (filter === 'all') return items
    return items.filter((item) => item.kind === filter)
  }, [items, filter])

  const unreadCount = useMemo(() => visible.filter((item) => item.unread).length, [visible])

  return (
    <div
      data-mol-id="notifications-page"
      className={cm.cn(cm.stack(8), cm.maxW('xl'), cm.sp('mx', 'auto'))}
    >
      <header className={cm.stack(2)}>
        <span
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.bgColor('surface-container-lowest'),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize({ px: 10 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.25 }),
            cm.textColor('on-surface-variant'),
            cm.w('fit'),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('base'),
              cm.textColor({ var: '--color-brand-gradient-from' }),
            )}
          >
            notifications_active
          </span>
          {t('nav.activityFeed', {}, { defaultValue: 'Activity feed' })}
        </span>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 3 }),
            cm.flexWrap('wrap'),
          )}
        >
          <h1
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
              cm.fontWeight('extrabold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('notifications.title', {}, { defaultValue: 'What is new for you' })}
          </h1>
          {unreadCount > 0 && (
            <span
              data-mol-id="notifications-unread-badge"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.cornerRadius('full'),
                cm.gradientDirection('r'),
                cm.gradientFrom({ var: '--color-brand-gradient-from' }),
                cm.gradientTo({ var: '--color-brand-gradient-to' }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.shadowColor({ var: '--color-brand-gradient-from' }, 20),
              )}
            >
              {t(
                'common.countUnread',
                { count: unreadCount },
                { defaultValue: '{{count}} unread' },
              )}
            </span>
          )}
        </div>
      </header>

      <nav className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.flexWrap('wrap'))}>
        {FILTERS.map((f) => {
          const active = f.id === filter
          return (
            <button
              key={f.id}
              type="button"
              data-mol-id={`notifications-filter-${f.id}`}
              onClick={() => setFilter(f.id)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.cornerRadius('full'),
                cm.transition('colors'),
                active
                  ? cm.cn(
                      cm.textColor('white'),
                      cm.gradientDirection('r'),
                      cm.gradientFrom({ var: '--color-brand-gradient-from' }),
                      cm.gradientTo({ var: '--color-brand-gradient-to' }),
                      cm.shadow('md'),
                      cm.shadowColor({ var: '--color-brand-gradient-from' }, 20),
                    )
                  : cm.cn(
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                    ),
              )}
            >
              {t(`notifications.filter.${f.id}`, {}, { defaultValue: f.label })}
            </button>
          )
        })}
      </nav>

      {error ? (
        <p
          data-mol-id="notifications-error"
          role="alert"
          className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('error'))}
        >
          {error}
        </p>
      ) : loading ? (
        <div data-mol-id="notifications-loading" className={cm.cn(cm.stack(3))}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              aria-hidden="true"
              className={cm.cn(
                cm.h(20),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.animation('pulse'),
              )}
            />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div
          data-mol-id="notifications-empty"
          className={cm.cn(
            cm.sp('p', 12),
            cm.textCenter,
            cm.stack(3),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant'),
            cm.bgColor('surface-container-lowest'),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('5xl'),
              cm.textColor('on-surface-variant'),
              cm.sp('mx', 'auto'),
            )}
          >
            notifications_off
          </span>
          <h3
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('xl'), cm.textColor('on-surface'))}
          >
            {t('notifications.empty.title', {}, { defaultValue: 'You are all caught up' })}
          </h3>
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted, cm.maxW('sm'), cm.sp('mx', 'auto'))}>
            {t(
              'notifications.empty.body',
              {},
              { defaultValue: 'New comments, views, and invites will land here as they happen.' },
            )}
          </p>
        </div>
      ) : (
        <ul data-mol-id="notifications-list" className={cm.cn(cm.stack(3))}>
          {visible.map((item) => (
            <li
              key={item.id}
              data-mol-id={`notifications-row-${item.id}`}
              className={cm.cn(
                cm.flex({ align: 'start', gap: 3 }),
                cm.sp('p', 4),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container-lowest'),
                cm.shadow('sm'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(11),
                  cm.h(11),
                  cm.cornerRadius('xl'),
                  cm.flexShrink(0),
                  KIND_TINT[item.kind],
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>
                  {KIND_ICON[item.kind]}
                </span>
              </div>
              <div className={cm.cn(cm.flex1, cm.stack(1), cm.minW(0))}>
                <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.textSize('xs'))}>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                      cm.textTruncate,
                    )}
                  >
                    {item.actor}
                  </span>
                  <span className={cm.cn(cm.textColor('on-surface-variant'))}>·</span>
                  <span
                    className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface-variant'))}
                  >
                    {t(`notifications.kind.${item.kind}`, {}, { defaultValue: item.kind })}
                  </span>
                </div>
                {item.recording_title ? (
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface'),
                      cm.textTruncate,
                      cm.fontWeight('semibold'),
                    )}
                  >
                    {item.recording_title}
                  </p>
                ) : null}
                {item.excerpt ? (
                  <p className={cm.cn(cm.textSize('xs'), cm.textMuted, cm.lineHeight('relaxed'))}>
                    {item.excerpt}
                  </p>
                ) : null}
              </div>
              <div className={cm.cn(cm.stack(2), cm.textRight, cm.flexShrink(0))}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.fontWeight('semibold'),
                  )}
                >
                  {formatRelative(item.created_at)}
                </span>
                {item.link ? (
                  <Link
                    to={item.link}
                    data-mol-id={`notifications-row-${item.id}-link`}
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textColor({ var: '--color-brand-gradient-from' }),
                      cm.when({ on: 'hover' }).textDecoration('underline'),
                    )}
                  >
                    {t('notifications.open', {}, { defaultValue: 'Open' })}
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
