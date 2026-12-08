import { useEffect, useMemo, useState } from 'react'

import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { QuillonActivityRow, type QuillonActivityType } from '../components/QuillonActivityRow.js'
import { unwrapList } from '../lib/unwrap.js'

interface NotificationRow {
  id: string
  type: string
  actor: string
  description: string
  href: string | null
  unread: boolean
  created_at: string
}

const KNOWN_TYPES: ReadonlySet<QuillonActivityType> = new Set([
  'comment_added',
  'comment_resolved',
  'mention',
  'shared',
  'edited',
  'suggestion',
  'restored',
  'system_message',
])

function asActivityType(t: string): QuillonActivityType {
  return KNOWN_TYPES.has(t as QuillonActivityType) ? (t as QuillonActivityType) : 'system_message'
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [filter, setFilter] = useState<'all' | 'unread' | 'mentions'>('all')
  const [items, setItems] = useState<NotificationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = async (): Promise<void> => {
    setLoading(true)
    try {
      const res = await http.get('/api/notifications')
      setItems(unwrapList<NotificationRow>(res))
    } catch (error) {
      logError('notifications.load', error)
      setError(
        t('nav.couldNotLoadNotifications', {}, { defaultValue: 'Could not load notifications.' }),
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filtered = useMemo(() => {
    return items.filter((n) => {
      if (filter === 'unread') return n.unread
      if (filter === 'mentions') return n.type === 'mention'
      return true
    })
  }, [items, filter])

  const unreadCount = useMemo(() => items.filter((n) => n.unread).length, [items])

  const markAllRead = async (): Promise<void> => {
    setBusy(true)
    try {
      await http.post('/api/notifications/read-all', {})
      setItems((prev) => prev.map((n) => ({ ...n, unread: false })))
    } catch (error) {
      logError('notifications.markAllRead', error)
      setError(
        t('notifications.markAllFailed', {}, { defaultValue: 'Could not mark all as read.' }),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW('3xl'),
        cm.spaceBetween(6, 'vertical'),
      )}
      data-testid="notifications-root"
    >
      <header className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('secondary'),
            )}
          >
            {t('notifications.eyebrow', {}, { defaultValue: 'Studio activity' })}
          </p>
          <h1
            className={cm.cn(
              cm.sp('mt', 1),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          </h1>
          <p
            className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
            data-testid="notifications-unread-count"
          >
            {t(
              'notifications.subtitle',
              { count: unreadCount },
              {
                defaultValue:
                  '{{count}} unread · comments, mentions, share invites, and suggestion requests.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          disabled={busy || unreadCount === 0}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline'),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
          data-testid="notifications-mark-all-read"
        >
          {t('common.markAllAsRead', {}, { defaultValue: 'Mark all as read' })}
        </button>
      </header>

      {error ? (
        <div
          className={cm.cn(
            cm.sp('p', 4),
            cm.accentCard({ tone: 'error' }),
            cm.cornerRadius('xl'),
            cm.bgColor('error', 5),
            cm.textSize('sm'),
            cm.textColor('error'),
          )}
        >
          {error}
        </div>
      ) : null}

      <nav className={cm.flex({ align: 'center', gap: 'sm' })}>
        {(['all', 'unread', 'mentions'] as const).map((opt) => {
          const isActive = filter === opt
          return (
            <button
              key={opt}
              type="button"
              onClick={() => setFilter(opt)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('full'),
                cm.transition('colors'),
                isActive
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('white'), cm.shadow('sm'))
                  : cm.cn(
                      cm.bgColor('surface-container'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                    ),
              )}
              data-testid={`notifications-filter-${opt}`}
            >
              {t(
                `notifications.filter.${opt}`,
                {},
                { defaultValue: opt === 'all' ? 'All' : opt === 'unread' ? 'Unread' : 'Mentions' },
              )}
            </button>
          )
        })}
      </nav>

      {loading ? (
        <p
          className={cm.cn(
            cm.sp('py', 16),
            cm.textAlign('center'),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('notifications.loading', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : filtered.length === 0 ? (
        <p
          className={cm.cn(
            cm.sp('py', 16),
            cm.textAlign('center'),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
          data-testid="notifications-empty"
        >
          {t('notifications.empty', {}, { defaultValue: 'You\u2019re all caught up.' })}
        </p>
      ) : (
        <ol
          className={cm.cn(
            cm.spaceBetween(1, 'vertical'),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.sp('p', 2),
            cm.ring(1),
            cm.ringColor('outline-variant'),
          )}
          data-testid="notifications-list"
        >
          {filtered.map((n) => (
            <li key={n.id} data-testid={`notification-item-${n.id}`}>
              <QuillonActivityRow
                id={n.id}
                type={asActivityType(n.type)}
                actor={n.actor}
                description={n.description}
                createdAt={n.created_at}
                href={n.href ?? undefined}
                unread={n.unread}
              />
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

export default Notifications
