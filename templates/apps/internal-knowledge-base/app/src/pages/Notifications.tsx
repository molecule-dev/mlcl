import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { t as translate } from '@molecule/app-i18n'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

type NotificationKind =
  | 'mention'
  | 'comment'
  | 'review_requested'
  | 'page_change'
  | 'shared'
  | 'article_published'
  | 'system'

interface NotificationRow {
  id: string
  user_id: string
  kind: string
  payload: {
    title?: string
    actor?: string
    description?: string
    href?: string
    [k: string]: unknown
  } | null
  read_at: string | null
  created_at: string
}

const ICON: Record<NotificationKind, string> = {
  mention: 'alternate_email',
  comment: 'chat_bubble',
  review_requested: 'task_alt',
  page_change: 'edit',
  shared: 'share',
  article_published: 'campaign',
  system: 'info',
}

const TONE: Record<NotificationKind, string> = {
  get mention() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 15),
      getClassMap().textColor('primary'),
    )
  },
  get comment() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 15),
      getClassMap().textColor('warning'),
    )
  },
  get review_requested() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 15),
      getClassMap().textColor('success'),
    )
  },
  get page_change() {
    return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
  },
  get shared() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary', 15),
      getClassMap().textColor('tertiary'),
    )
  },
  get article_published() {
    return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
  },
  get system() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

function fmtRelative(iso: string): string {
  const diffH = Math.floor((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60))
  if (diffH < 1) return translate('common.justNow', {}, { defaultValue: 'just now' })
  if (diffH < 24)
    return translate('time.hoursAgo', { count: diffH }, { defaultValue: '{{count}}h ago' })
  return translate(
    'time.daysAgo',
    { count: Math.floor(diffH / 24) },
    { defaultValue: '{{count}}d ago' },
  )
}

function defaultDescription(n: NotificationRow): string {
  const p = n.payload ?? {}
  if (p.description && typeof p.description === 'string') return p.description
  const title = typeof p.title === 'string' ? p.title : ''
  switch (n.kind) {
    case 'article_published':
      return title
        ? translate(
            'notifications.desc.publishedTitled',
            { title },
            { defaultValue: 'published “{{title}}”' },
          )
        : translate('notifications.desc.published', {}, { defaultValue: 'published an article' })
    case 'mention':
      return title
        ? translate(
            'notifications.desc.mentionTitled',
            { title },
            { defaultValue: 'mentioned you in “{{title}}”' },
          )
        : translate('notifications.desc.mention', {}, { defaultValue: 'mentioned you' })
    case 'comment':
      return title
        ? translate(
            'notifications.desc.commentTitled',
            { title },
            { defaultValue: 'commented on “{{title}}”' },
          )
        : translate('notifications.desc.comment', {}, { defaultValue: 'commented' })
    case 'review_requested':
      return title
        ? translate(
            'notifications.desc.reviewTitled',
            { title },
            { defaultValue: 'asked you to review “{{title}}”' },
          )
        : translate(
            'notifications.desc.review',
            {},
            { defaultValue: 'asked you to review a draft' },
          )
    case 'page_change':
      return title
        ? translate(
            'notifications.desc.editedTitled',
            { title },
            { defaultValue: 'edited “{{title}}”' },
          )
        : translate('notifications.desc.edited', {}, { defaultValue: 'edited an article' })
    case 'shared':
      return title
        ? translate(
            'notifications.desc.sharedTitled',
            { title },
            { defaultValue: 'shared “{{title}}”' },
          )
        : translate('notifications.desc.shared', {}, { defaultValue: 'shared an article' })
    default:
      return translate(
        'notifications.desc.generic',
        {},
        { defaultValue: 'sent you a notification' },
      )
  }
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [items, setItems] = useState<NotificationRow[]>([])
  const [filter, setFilter] = useState<'all' | 'unread' | 'mentions'>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [bulkBusy, setBulkBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/notifications')
      .then((res) => {
        if (cancelled) return
        setItems(unwrapList<NotificationRow>(res))
      })
      .catch((err) => {
        if (cancelled) return
        setError(
          err instanceof Error
            ? err.message
            : translate(
                'notifications.loadFailed',
                {},
                { defaultValue: 'Could not load notifications' },
              ),
        )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const filtered = items.filter((n) => {
    if (filter === 'unread') return !n.read_at
    if (filter === 'mentions') return n.kind === 'mention'
    return true
  })
  const unreadCount = items.filter((n) => !n.read_at).length

  async function markAllRead() {
    const unread = items.filter((n) => !n.read_at)
    if (unread.length === 0 || bulkBusy) return
    setBulkBusy(true)
    try {
      await Promise.all(
        unread.map((n) => http.patch(`/notifications/${n.id}/read`, {}).catch(() => null)),
      )
      setItems((prev) =>
        prev.map((n) => (n.read_at ? n : { ...n, read_at: new Date().toISOString() })),
      )
    } finally {
      setBulkBusy(false)
    }
  }

  async function markRead(id: string) {
    try {
      await http.patch(`/notifications/${id}/read`, {})
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n)),
      )
    } catch (_error) {
      // Best-effort UI; reload to recover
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
            {t('notifications.eyebrow', {}, { defaultValue: 'Workspace activity' })}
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
          >
            {t(
              'notifications.subtitle',
              { count: unreadCount },
              {
                defaultValue:
                  '{{count}} unread \u2014 mentions, comments, page changes, and review requests.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          disabled={bulkBusy || unreadCount === 0}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline'),
            cm.textColor('on-surface'),
            cm.transition('colors'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
        >
          {t('common.markAllAsRead', {}, { defaultValue: 'Mark all as read' })}
        </button>
      </header>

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
          {t('notifications.loading', {}, { defaultValue: 'Loading\u2026' })}
        </p>
      ) : error ? (
        <p
          role="alert"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('lg'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
          )}
        >
          {error}
        </p>
      ) : filtered.length === 0 ? (
        <p
          className={cm.cn(
            cm.sp('py', 16),
            cm.textAlign('center'),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('notifications.empty', {}, { defaultValue: 'You are caught up.' })}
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
        >
          {filtered.map((n) => {
            const kind =
              (n.kind as NotificationKind) in ICON ? (n.kind as NotificationKind) : 'system'
            const actor = n.payload?.actor ?? ''
            const description = defaultDescription(n)
            const href = n.payload?.href
            const unread = !n.read_at
            const inner = (
              <>
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.h(9),
                    cm.w(9),
                    cm.flexShrink(0),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.cornerRadius('full'),
                    TONE[kind],
                  )}
                  aria-hidden="true"
                >
                  <span
                    className={cm.cn('material-symbols-outlined')}
                    style={{ fontSize: '1.125rem' }}
                  >
                    {ICON[kind]}
                  </span>
                </span>
                <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
                    {actor ? <span className={cm.fontWeight('extrabold')}>{actor} </span> : null}
                    {description}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.sp('mt', 1),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {fmtRelative(n.created_at)}
                  </p>
                </div>
                {unread ? (
                  <span
                    aria-label={t('status.unread', {}, { defaultValue: 'Unread' })}
                    className={cm.cn(
                      cm.sp('ml', 'auto'),
                      cm.display('inline-flex'),
                      cm.h(2),
                      cm.w(2),
                      cm.flexShrink(0),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                    )}
                  />
                ) : null}
              </>
            )
            const wrapperClass = cm.cn(
              cm.flex({ align: 'start', gap: 'sm' }),
              cm.sp('px', 3),
              cm.sp('py', 3),
              cm.cornerRadius('xl'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              unread ? cm.bgColor('primary', 5) : '',
            )
            return (
              <li key={n.id}>
                {href ? (
                  <Link to={href} className={wrapperClass} onClick={() => unread && markRead(n.id)}>
                    {inner}
                  </Link>
                ) : (
                  <div
                    aria-disabled={!unread}
                    className={wrapperClass}
                    role="button"
                    tabIndex={0}
                    onClick={() => unread && markRead(n.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && unread) markRead(n.id)
                    }}
                  >
                    {inner}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}

export default Notifications
