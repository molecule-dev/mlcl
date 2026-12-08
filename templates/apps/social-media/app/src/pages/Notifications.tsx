import { useCallback } from 'react'
import { Link } from 'react-router'

import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { useNotifications } from '../lib/api.js'
import { fmtRelativeShort, type SampleNotification, vividGradient } from '../lib/sample-feed.js'

const KIND_META: Record<string, { icon: string; tone: string }> = {
  like: {
    icon: 'favorite',
    get tone() {
      return getClassMap().textColor('error')
    },
  },
  comment: {
    icon: 'chat_bubble',
    get tone() {
      return getClassMap().textColor('blue-500')
    },
  },
  follow: {
    icon: 'person_add',
    get tone() {
      return getClassMap().textColor('success')
    },
  },
  mention: {
    icon: 'alternate_email',
    get tone() {
      return getClassMap().textColor('violet-500')
    },
  },
  live: {
    icon: 'sensors',
    get tone() {
      return getClassMap().textColor('error')
    },
  },
  tag: {
    icon: 'sell',
    get tone() {
      return getClassMap().textColor('warning')
    },
  },
}

function isWithinDays(iso: string, days: number, now: number = Date.now()): boolean {
  return now - new Date(iso).getTime() <= days * 86_400_000
}

function kindToSentence(kind: string, t: ReturnType<typeof useTranslation>['t']): string {
  switch (kind) {
    case 'like':
      return t('notifications.kind.like', {}, { defaultValue: 'liked your post' })
    case 'comment':
      return t('notifications.kind.comment', {}, { defaultValue: 'commented on your post' })
    case 'follow':
      return t('notifications.kind.follow', {}, { defaultValue: 'started following you' })
    case 'mention':
      return t('notifications.kind.mention', {}, { defaultValue: 'mentioned you in a post' })
    case 'live':
      return t('notifications.kind.live', {}, { defaultValue: 'is live now' })
    case 'tag':
      return t('notifications.kind.tag', {}, { defaultValue: 'tagged you in a post' })
    default:
      return kind
  }
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { data: items, loading, error, refetch } = useNotifications()

  const markAllRead = useCallback(async () => {
    try {
      await http.post('/notifications/mark-all-read')
      await refetch()
    } catch (err) {
      logError('notifications.markAllRead', err)
    }
  }, [http, refetch])

  const list = items ?? []
  const unreadCount = list.filter((n) => n.unread).length
  const today = list.filter((n) => isWithinDays(n.posted_at, 1))
  const week = list.filter((n) => !isWithinDays(n.posted_at, 1) && isWithinDays(n.posted_at, 7))
  const older = list.filter((n) => !isWithinDays(n.posted_at, 7))

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.sp('py', 8),
        cm.when({ from: 'lg' }).sp('px', 10),
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW('3xl'),
      )}
    >
      <header
        className={cm.cn(
          cm.sp('mb', 6),
          cm.flex({ align: 'center', justify: 'between' }),
          cm.gap(4),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('nav.activity', {}, { defaultValue: 'Activity' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.sp('mt', 1),
            )}
          >
            {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 1))}
            data-testid="notifications-unread"
          >
            {loading
              ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
              : t(
                  'notifications.subheading',
                  { count: unreadCount },
                  { defaultValue: '{{count}} unread.' },
                )}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            data-testid="mark-all-read"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            {t('common.markAllRead', {}, { defaultValue: 'Mark all read' })}
          </button>
        )}
      </header>

      {error && (
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('red-300'),
            cm.bgColor('error-light'),
            cm.textColor('error'),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.sp('mb', 4),
            cm.textSize('sm'),
          )}
        >
          {error.message}
        </div>
      )}

      {!loading && list.length === 0 && (
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant'),
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.textAlign('center'),
          )}
          data-testid="notifications-empty"
        >
          <p className={cm.cn(cm.fontWeight('semibold'), cm.textSize('lg'))}>
            {t('notifications.emptyTitle', {}, { defaultValue: "You're all caught up." })}
          </p>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 2))}
          >
            {t(
              'notifications.emptyBody',
              {},
              { defaultValue: 'New activity from people you follow will show up here.' },
            )}
          </p>
        </div>
      )}

      <Group label={t('status.today', {}, { defaultValue: 'Today' })} items={today} />
      <Group label={t('status.thisWeek', {}, { defaultValue: 'This week' })} items={week} />
      <Group label={t('notifications.earlier', {}, { defaultValue: 'Earlier' })} items={older} />
    </div>
  )
}

function Group({ label, items }: { label: string; items: SampleNotification[] }) {
  const cm = getClassMap()
  if (items.length === 0) return null
  return (
    <section className={cm.cn(cm.sp('mb', 8))}>
      <h2
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('black'),
          cm.sp('mb', 3),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </h2>
      <ul
        className={cm.cn(
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
          cm.divider('y'),
          cm.dividerColor('outline-variant', 40),
          cm.overflow('hidden'),
        )}
      >
        {items.map((n) => (
          <Row key={n.id} n={n} />
        ))}
      </ul>
    </section>
  )
}

function Row({ n }: { n: SampleNotification }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const meta = KIND_META[n.kind] ?? KIND_META.like
  const actor = n.actor ?? {
    id: '',
    display_name: '?',
    handle: '',
    cover_index: 0,
    is_verified: false,
    bio: '',
  }

  const linkTarget = n.post_id ? `/posts/${n.post_id}` : `/profile/${actor.handle}`

  return (
    <li
      className={cm.cn(
        cm.sp('px', 5),
        cm.sp('py', 4),
        cm.flex({ align: 'center', gap: 'sm' }),
        n.unread ? cm.bgColor('primary', 5) : '',
      )}
    >
      <span className={cm.cn(cm.position('relative'), cm.flexShrink(0))}>
        <span
          className={cm.cn(
            cm.display('inline-flex'),
            cm.w(12),
            cm.h(12),
            cm.cornerRadius('full'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.textColor('white'),
            cm.fontWeight('extrabold'),
            cm.shadow('sm'),
          )}
          style={{ background: vividGradient(actor.cover_index) }}
          aria-hidden="true"
        >
          {actor.display_name.charAt(0)}
        </span>
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', -1),
            cm.offset('right', -1),
            cm.display('inline-flex'),
            cm.w(6),
            cm.h(6),
            cm.cornerRadius('full'),
            cm.bgColor('surface-container-lowest'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            meta.tone,
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            {meta.icon}
          </span>
        </span>
      </span>

      <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
        <p className={cm.cn(cm.textSize('sm'), cm.lineHeight('snug'))}>
          <Link
            to={`/profile/${actor.handle}`}
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {actor.display_name}
          </Link>
          <span className={cm.cn(cm.textColor('on-surface-variant'), cm.sp('ml', 1))}>
            {kindToSentence(n.kind, t)}
          </span>
        </p>
        {n.excerpt && (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mt', 1),
              cm.textColor('on-surface-variant'),
              cm.italic,
              cm.lineClamp(1),
            )}
          >
            "{n.excerpt}"
          </p>
        )}
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('mt', 1),
            cm.textColor('on-surface-variant'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.tabularNumbers,
          )}
        >
          {fmtRelativeShort(n.posted_at)}
        </p>
      </div>

      {n.post_id && (
        <Link
          to={linkTarget}
          className={cm.cn(
            cm.position('relative'),
            cm.flexShrink(0),
            cm.display('inline-flex'),
            cm.w(11),
            cm.h(11),
            cm.cornerRadius('md'),
            cm.overflow('hidden'),
            cm.when({ on: 'hover' }).ring(2),
            cm.when({ on: 'hover' }).ringColor('primary'),
            cm.transition('shadow'),
          )}
          style={{ background: vividGradient(n.post_cover_index ?? 0) }}
        >
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.textColor('white', 60),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>photo</span>
          </span>
        </Link>
      )}
    </li>
  )
}
