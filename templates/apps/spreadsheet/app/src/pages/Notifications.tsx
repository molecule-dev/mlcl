import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { WorkbenchLayout } from '../components/WorkbenchLayout.js'

interface ApiNotification {
  id: string
  user_id: string
  type: string
  title: string
  body: string | null
  data: Record<string, unknown> | null
  read_at: string | null
  created_at: string
}

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'mentions', label: 'Mentions' },
  { id: 'alerts', label: 'Alerts' },
] as const

type FilterId = (typeof FILTERS)[number]['id']

function tintFor(type: string): { icon: string; bg: string; text: string } {
  const cm = getClassMap()
  switch (type) {
    case 'mention':
      return {
        icon: 'alternate_email',
        bg: cm.bgColor('primary-fixed'),
        text: cm.textColor('primary'),
      }
    case 'comment':
      return {
        icon: 'forum',
        bg: cm.cn(cm.bgColor('violet-100'), cm.when({ dark: true }).bgColor('violet-500', 15)),
        text: cm.cn(cm.textColor('violet-600'), cm.when({ dark: true }).textColor('violet-300')),
      }
    case 'share':
      return {
        icon: 'share',
        bg: cm.bgColor('success-light'),
        text: cm.textColor('success'),
      }
    case 'automation':
      return {
        icon: 'bolt',
        bg: cm.bgColor('success-light'),
        text: cm.textColor('success'),
      }
    case 'alert':
      return {
        icon: 'error',
        bg: cm.bgColor('rose-100'),
        text: cm.textColor('error'),
      }
    default:
      return {
        icon: 'notifications',
        bg: cm.bgColor('surface-container-high'),
        text: cm.textColor('on-surface-variant'),
      }
  }
}

function formatRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  if (ms < 60_000) return 'now'
  const min = Math.round(ms / 60_000)
  if (min < 60) return `${min}m`
  const hr = Math.round(min / 60)
  if (hr < 24) return `${hr}h`
  const d = Math.round(hr / 24)
  if (d < 30) return `${d}d`
  return new Date(iso).toLocaleDateString()
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [filter, setFilter] = useState<FilterId>('all')
  const [items, setItems] = useState<ApiNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const res = await http.get<ApiNotification[]>('/notifications')
        if (cancelled) return
        setItems(Array.isArray(res.data) ? res.data : [])
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http])

  async function markAllRead() {
    try {
      await http.post('/notifications/mark-all-read', {})
      setItems((prev) =>
        prev.map((n) => (n.read_at ? n : { ...n, read_at: new Date().toISOString() })),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  async function markRead(id: string) {
    try {
      await http.patch(`/notifications/${id}/read`, {})
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n)),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const visible = useMemo(
    () =>
      items.filter((n) => {
        if (filter === 'unread') return !n.read_at
        if (filter === 'mentions') return n.type === 'mention'
        if (filter === 'alerts') return n.type === 'alert'
        return true
      }),
    [items, filter],
  )

  return (
    <WorkbenchLayout>
      <div
        className={cm.cn(cm.flex({ justify: 'between', align: 'end', wrap: 'wrap', gap: 'md' }))}
      >
        <div>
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
          <p
            className={cm.cn(cm.sp('mt', 1), cm.textSize('lg'), cm.textColor('on-surface-variant'))}
          >
            {t(
              'notifications.subhead',
              {},
              {
                defaultValue:
                  'Mentions, share invites, automation alerts. Your inbox for everything that touches your workbooks.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          disabled={items.every((n) => n.read_at)}
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 5),
            cm.sp('py', 2.5),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textColor('on-surface-variant'),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.when({ on: 'hover' }).borderColor('primary'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(50),
            cm.when({ on: ['disabled', 'hover'] }).borderColor('outline-variant'),
            cm.when({ on: ['disabled', 'hover'] }).textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            done_all
          </span>
          {t('common.markAllRead', {}, { defaultValue: 'Mark all read' })}
        </button>
      </div>

      <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs', wrap: 'wrap' }))}>
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.transition('colors'),
              filter === f.id
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.shadow('sm'))
                : cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  ),
            )}
          >
            {t(`notifications.filter.${f.id}`, {}, { defaultValue: f.label })}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.textColor('error'),
            cm.bgColor('error-container', 40),
            cm.cornerRadius('2xl'),
          )}
        >
          {error}
        </div>
      )}

      <ul
        className={cm.cn(
          cm.stack(2),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.overflow('hidden'),
        )}
      >
        {loading ? (
          <li className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('notifications.loading', {}, { defaultValue: 'Loading notifications…' })}
          </li>
        ) : visible.length === 0 ? (
          <li className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {items.length === 0
              ? t('notifications.empty', {}, { defaultValue: 'You’re all caught up.' })
              : t(
                  'notifications.emptyFilter',
                  {},
                  { defaultValue: 'Nothing matches this filter.' },
                )}
          </li>
        ) : (
          visible.map((n) => {
            const tint = tintFor(n.type)
            const unread = !n.read_at
            return (
              <li
                key={n.id}
                className={cm.cn(
                  cm.flex({ align: 'start', gap: 'md' }),
                  cm.sp('px', 6),
                  cm.sp('py', 5),
                  'group',
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.when({ last: true }).borderWidth(0, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 40),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(11),
                    cm.h(11),
                    cm.cornerRadius('full'),
                    cm.borderWidth(2),
                    cm.borderColor('surface-container-lowest'),
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('extrabold'),
                    cm.flexShrink(0),
                    tint.bg,
                    tint.text,
                  )}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>{tint.icon}</span>
                </span>
                <div className={cm.cn(cm.flex1, cm.minW(0))}>
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.cornerRadius('full'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        tint.bg,
                        tint.text,
                      )}
                    >
                      {t(`notifications.type.${n.type}`, {}, { defaultValue: n.type })}
                    </span>
                    {unread && (
                      <span
                        className={cm.cn(
                          cm.w(2),
                          cm.h(2),
                          cm.cornerRadius('full'),
                          cm.bgColor('primary'),
                        )}
                        aria-label={t('notifications.unread', {}, { defaultValue: 'Unread' })}
                      />
                    )}
                  </div>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 1),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {n.title}
                  </p>
                  {n.body && (
                    <p
                      className={cm.cn(
                        cm.sp('mt', 1),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {n.body}
                    </p>
                  )}
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.sp('mt', 2),
                      cm.textSize({ px: 11 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span>{formatRelative(n.created_at)}</span>
                    {unread && (
                      <button
                        type="button"
                        onClick={() => markRead(n.id)}
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 2),
                          cm.sp('my', -2),
                          cm.textSize({ px: 11 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.fontWeight('bold'),
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                        )}
                      >
                        {t('common.markRead', {}, { defaultValue: 'Mark read' })}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            )
          })
        )}
      </ul>
    </WorkbenchLayout>
  )
}

export default Notifications
