import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type NotificationKind, NotificationRow } from '../components/NotificationRow.js'

interface NotificationItem {
  id: string
  kind: NotificationKind
  title: string
  body: string
  time_ago: string
  unread: boolean
  to?: string
}

type Filter = 'all' | 'unread' | NotificationKind

const FILTERS: { key: Filter; defaultLabel: string; icon: string }[] = [
  { key: 'all', defaultLabel: 'All', icon: 'notifications' },
  { key: 'unread', defaultLabel: 'Unread', icon: 'fiber_manual_record' },
  { key: 'purchase', defaultLabel: 'Purchases', icon: 'confirmation_number' },
  { key: 'check_in', defaultLabel: 'Check-ins', icon: 'qr_code_2' },
  { key: 'transfer', defaultLabel: 'Transfers', icon: 'swap_horiz' },
  { key: 'refund', defaultLabel: 'Refunds', icon: 'undo' },
  { key: 'announcement', defaultLabel: 'Announcements', icon: 'campaign' },
]

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [filter, setFilter] = useState<Filter>('all')
  const [items, setItems] = useState<NotificationItem[]>([])
  const [readSet, setReadSet] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [marking, setMarking] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const res = await http.get('/api/notifications')
        if (cancelled) return
        setItems((res.data as NotificationItem[]) ?? [])
      } catch (e) {
        if (!cancelled) setError((e as Error).message ?? 'Failed to load notifications')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http])

  const all = items.map((n) => ({ ...n, unread: n.unread && !readSet.has(n.id) }))
  const visible = all.filter((n) => {
    if (filter === 'all') return true
    if (filter === 'unread') return n.unread
    return n.kind === filter
  })

  const unreadCount = all.filter((n) => n.unread).length

  /**
   * Persist the "all caught up" timestamp to the user's profile so
   * subsequent loads honor the marked-read state across reload. Notifications
   * derived from real DB rows (orders, transfers, check-ins) are flagged
   * `unread: false` server-side once the user's last_notifications_read_at
   * is set after their newest activity.
   */
  async function markAllRead() {
    setMarking(true)
    setReadSet(new Set(items.map((n) => n.id)))
    try {
      await http.post('/api/notifications/read-all', {})
    } catch (e) {
      setError((e as Error).message ?? 'Could not save read state')
    } finally {
      setMarking(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('p', 8),
        cm.stack(8),
        cm.maxW('4xl'),
        cm.w('full'),
        cm.sp('mx', 'auto'),
      )}
      data-mol-id="page-notifications"
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.gap(4),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
              cm.sp('mb', 2),
            )}
          >
            {t('nav.activity', {}, { defaultValue: 'Activity' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
            {unreadCount > 0 ? (
              <span
                className={cm.cn(
                  cm.sp('ml', 3),
                  cm.sp('px', 2.5),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 12 }),
                  cm.fontWeight('black'),
                  cm.tabularNumbers,
                  cm.textColor('white'),
                  cm.verticalAlign('middle'),
                )}
                style={{ background: 'var(--color-accent)' }}
              >
                {unreadCount}
              </span>
            ) : null}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 2),
              cm.textColor('on-surface-variant'),
              cm.maxW('xl'),
            )}
          >
            {t(
              'notifications.subtitle',
              {},
              {
                defaultValue:
                  'Sales, transfers, check-ins, and announcements — everything happening across your tickets and events.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          disabled={marking}
          data-mol-id="mark-all-read"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2.5),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.when({ on: 'disabled' }).opacity(40),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            done_all
          </span>
          {marking
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t('common.markAllRead', {}, { defaultValue: 'Mark all read' })}
        </button>
      </header>

      <div
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(2),
          cm.overflow('auto', 'x'),
          cm.sp('pb', 1),
        )}
      >
        {FILTERS.map((f) => {
          const active = filter === f.key
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.whiteSpace('nowrap'),
                cm.borderWidth(),
                cm.transition('colors'),
                active
                  ? cm.cn(
                      cm.borderColor('transparent'),
                      cm.textColor('white'),
                      cm.shadow('md'),
                      cm.shadowColor('primary', 30),
                    )
                  : cm.cn(
                      cm.borderColor('outline-variant'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                    ),
              )}
              style={
                active
                  ? {
                      background:
                        'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
                    }
                  : undefined
              }
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                {f.icon}
              </span>
              {t(`notifications.filter.${f.key}`, {}, { defaultValue: f.defaultLabel })}
            </button>
          )
        })}
      </div>

      {error ? (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 3),
            cm.cornerRadius('xl'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
          )}
        >
          {error}
        </div>
      ) : null}
      {loading ? (
        <p className={cm.cn(cm.textCenter, cm.sp('py', 8), cm.textMuted)}>
          {t('notifications.loading', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : null}

      <div className={cm.cn(cm.stack(2))}>
        {visible.map((n) => (
          <NotificationRow
            key={n.id}
            kind={n.kind}
            title={n.title}
            body={n.body}
            timeAgo={n.time_ago}
            unread={n.unread}
            to={n.to}
          />
        ))}
        {visible.length === 0 ? (
          <div
            className={cm.cn(
              cm.textCenter,
              cm.sp('py', 12),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant', undefined, 60),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.textColor('primary', 40))}
              aria-hidden="true"
            >
              notifications_off
            </span>
            <p className={cm.cn(cm.sp('mt', 3), cm.textSize('sm'), cm.textMuted)}>
              {t(
                'notifications.empty',
                {},
                { defaultValue: 'You’re caught up — nothing new in this view.' },
              )}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default Notifications
