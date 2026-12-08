import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface Conversation {
  id: string
  venue_id: string
  venue_name: string
  venue_thumbnail_url?: string | null
  host_id: string
  host_name: string
  host_avatar_url?: string | null
  last_message: string
  last_message_at_iso: string
  unread_count: number
  tags?: string[]
}

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'completed', label: 'Past' },
] as const

function fmtRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const m = Math.round(ms / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.round(h / 24)
  if (d < 7) return `${d}d ago`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function Messages() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['value']>('all')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/messages')
      .then((res) => {
        if (!cancelled) setConversations(unwrapList<Conversation>(res))
      })
      .catch(() => {
        /* noop */
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const visible = useMemo(() => {
    if (filter === 'all') return conversations
    if (filter === 'unread') return conversations.filter((c) => c.unread_count > 0)
    return conversations.filter((c) => c.tags?.includes(filter))
  }, [conversations, filter])

  const totalUnread = conversations.reduce((sum, c) => sum + c.unread_count, 0)

  return (
    <div className={cm.cn(cm.maxW('5xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      <div className={cm.sp('mb', 6)}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.25 }),
            cm.textColor('primary'),
          )}
        >
          {t('nav.inbox', {}, { defaultValue: 'Inbox' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.sp('mt', 2),
            cm.lineHeight('tight'),
          )}
          style={{ fontFamily: '"DM Sans", system-ui, sans-serif', letterSpacing: '-0.02em' }}
        >
          {t('messages.heading', {}, { defaultValue: 'Conversations' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}>
          {t(
            'messages.summary',
            { count: conversations.length, unread: totalUnread },
            { defaultValue: '{{count}} threads · {{unread}} unread' },
          )}
        </p>
      </div>

      <div className={cm.cn(cm.sp('mb', 5), cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.transition('colors'),
              filter === f.value
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                : cm.cn(
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).borderColor('primary'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                  ),
            )}
          >
            {t(`messages.filter.${f.value}`, {}, { defaultValue: f.label })}
          </button>
        ))}
      </div>

      {loading ? (
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className={cm.cn(
                cm.h(20),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container'),
                cm.animation('pulse'),
              )}
            />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('py', 16),
            cm.textCenter,
            cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('6xl'),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            forum
          </span>
          <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
            {t('messages.empty', {}, { defaultValue: 'No conversations to show.' })}
          </p>
        </div>
      ) : (
        <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          {visible.map((c) => (
            <li key={c.id}>
              <Link
                to={`/messages/${c.id}`}
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.flex({ align: 'center', gap: 'md' }),
                  'group',
                  cm.display('block'),
                  cm.bgColor('surface'),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('all'),
                )}
              >
                {c.host_avatar_url ? (
                  <img
                    src={c.host_avatar_url}
                    alt={c.host_name}
                    className={cm.cn(
                      cm.w(12),
                      cm.h(12),
                      cm.cornerRadius('full'),
                      cm.objectFit('cover'),
                      cm.flexShrink(0),
                    )}
                  />
                ) : (
                  <div
                    className={cm.cn(
                      cm.w(12),
                      cm.h(12),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary', 15),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textColor('primary'),
                      cm.fontWeight('bold'),
                      cm.flexShrink(0),
                    )}
                  >
                    {c.host_name.charAt(0)}
                  </div>
                )}
                <div
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'xs' }),
                    cm.flexFactor(1),
                    cm.minW(0),
                  )}
                >
                  <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                    <p className={cm.cn(cm.fontWeight('bold'), cm.textTruncate)}>{c.host_name}</p>
                    <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      ·
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.textTruncate,
                      )}
                    >
                      {c.venue_name}
                    </span>
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineClamp(1),
                      c.unread_count > 0 &&
                        cm.cn(cm.textColor('on-surface'), cm.fontWeight('semibold')),
                    )}
                  >
                    {c.last_message}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
                    cm.flexShrink(0),
                  )}
                >
                  <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {fmtRelative(c.last_message_at_iso)}
                  </span>
                  {c.unread_count > 0 ? (
                    <span
                      className={cm.cn(
                        cm.w(5),
                        cm.h(5),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                      )}
                    >
                      {c.unread_count}
                    </span>
                  ) : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
