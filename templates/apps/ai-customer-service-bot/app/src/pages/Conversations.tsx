import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { get, post } from '@molecule/app-http'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { ConversationListItem } from '../components/ConversationListItem.js'
import { RapportLayout } from '../components/RapportLayout.js'
import { StatusBadge, type StatusVariant } from '../components/StatusBadge.js'

interface ConversationRow {
  id: string
  customer_name: string | null
  customer_email: string | null
  channel: string
  status: string
  escalated: boolean
  message_count: number
  last_message_at: string | null
  started_at: string
}

const FILTERS: Array<{
  id: 'all' | 'open' | 'escalated' | 'resolved'
  labelKey: string
  labelDefault: string
}> = [
  { id: 'all', labelKey: 'conversations.filters.all', labelDefault: 'All' },
  { id: 'open', labelKey: 'conversations.filters.open', labelDefault: 'Open' },
  { id: 'escalated', labelKey: 'conversations.filters.escalated', labelDefault: 'Escalated' },
  { id: 'resolved', labelKey: 'conversations.filters.resolved', labelDefault: 'Resolved' },
]

function statusVariant(status: string, escalated: boolean): StatusVariant {
  if (escalated) return 'escalated'
  if (status === 'resolved' || status === 'closed') return 'resolved'
  if (status === 'pending' || status === 'open') return 'active'
  return 'pending'
}

function relativeTime(iso: string | null): string {
  if (!iso) return ''
  const diff = Date.now() - new Date(iso).getTime()
  const min = Math.floor(diff / 60_000)
  if (min < 1) return 'now'
  if (min < 60) return `${min}m`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h`
  const day = Math.floor(hr / 24)
  return `${day}d`
}

function initialsOf(name: string | null): string {
  if (!name) return '?'
  return (
    name
      .split(/\s+/)
      .map((s) => s[0] ?? '')
      .join('')
      .slice(0, 2)
      .toUpperCase() || '?'
  )
}

function Conversations() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<'all' | 'open' | 'escalated' | 'resolved'>('all')
  const [search, setSearch] = useState('')
  const [conversations, setConversations] = useState<ConversationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [newName, setNewName] = useState('')
  const [newMessage, setNewMessage] = useState('')

  async function loadList() {
    setLoading(true)
    setError(null)
    try {
      const response = await get<ConversationRow[]>('/api/conversations')
      const rows = Array.isArray(response.data) ? response.data : []
      setConversations(rows)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('conversations.loadError', {}, { defaultValue: 'Failed to load conversations' }),
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadList()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filtered = useMemo(() => {
    return conversations.filter((c) => {
      if (filter === 'escalated' && !c.escalated) return false
      if (filter === 'open' && !(c.status === 'open' || c.status === 'pending')) return false
      if (filter === 'resolved' && !(c.status === 'resolved' || c.status === 'closed')) return false
      const haystack =
        `${c.customer_name ?? ''} ${c.customer_email ?? ''} ${c.channel}`.toLowerCase()
      if (search && !haystack.includes(search.toLowerCase())) return false
      return true
    })
  }, [conversations, filter, search])

  const counts = useMemo(() => {
    const acc = { active: 0, pending: 0, escalated: 0, resolved: 0 }
    for (const c of conversations) {
      const variant = statusVariant(c.status, c.escalated)
      if (variant === 'active') acc.active += 1
      else if (variant === 'pending') acc.pending += 1
      else if (variant === 'escalated') acc.escalated += 1
      else if (variant === 'resolved') acc.resolved += 1
    }
    return acc
  }, [conversations])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setCreating(true)
    try {
      const response = await post<{ id: string }>('/api/conversations', {
        customerName: newName || undefined,
        initialMessage: newMessage || undefined,
        channel: 'web',
      })
      const newId = response.data?.id
      track({
        name: 'conversation.started',
        properties: { conversation_id: newId, channel: 'web' },
      })
      setShowNew(false)
      setNewName('')
      setNewMessage('')
      await loadList()
      if (newId) navigate(`/conversations/${newId}`)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('conversations.createError', {}, { defaultValue: 'Failed to start conversation' }),
      )
    } finally {
      setCreating(false)
    }
  }

  return (
    <RapportLayout bare>
      <div
        data-mol-id="page-conversations"
        className={cm.cn(cm.flex(), cm.h('full'), cm.overflow('hidden'))}
      >
        <aside
          className={cm.cn(
            cm.flex({ direction: 'col' }),
            cm.w('full'),
            cm.when({ from: 'xl' }).w({ px: 360 }),
            cm.h('full'),
            cm.borderWidth(undefined, 'right'),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-lowest'),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.flex({ direction: 'col', gap: 4 }),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 30),
            )}
          >
            <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }))}>
              <h2
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('xl'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-background'),
                )}
              >
                {t('nav.inbox', {}, { defaultValue: 'Inbox' })}
              </h2>
              <button
                data-mol-id="conversations-new"
                type="button"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 1 }),
                  cm.fontWeight('semibold'),
                  cm.textSize('xs'),
                  cm.touchTargetCompact,
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.sp('px', 3),
                  cm.sp('py', 1.5),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                  cm.transition('transform'),
                )}
                onClick={() => setShowNew((s) => !s)}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>add</span>
                {t('status.new', {}, { defaultValue: 'New' })}
              </button>
            </div>
            <div className={cm.position('relative')}>
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.position('absolute'),
                  cm.offset('left', 3),
                  cm.offset('top', '1/2'),
                  cm.translateY('-1/2'),
                  cm.textColor('outline'),
                  cm.textSize('lg'),
                  cm.pointerEvents('none'),
                )}
              >
                search
              </span>
              <input
                data-mol-id="conversations-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(
                  'conversations.searchPlaceholder',
                  {},
                  { defaultValue: 'Search threads' },
                )}
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('pl', 10),
                  cm.sp('pr', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface-container-low'),
                  cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 30),
                  cm.outline('none'),
                  cm.transition('all'),
                )}
                type="search"
              />
            </div>
            <div
              className={cm.cn(cm.flex({ gap: 2 }), cm.flexWrap('wrap'))}
              data-mol-id="conversations-filters"
            >
              {FILTERS.map((f) => {
                const active = filter === f.id
                return (
                  <button
                    key={f.id}
                    data-mol-id={`filter-${f.id}`}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.textSize('xs'),
                      cm.touchTargetCompact,
                      cm.cornerRadius('full'),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.transition('colors'),
                      active
                        ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                        : cm.cn(
                            cm.bgColor('surface-container-low'),
                            cm.textColor('on-surface-variant'),
                            cm.when({ on: 'hover' }).bgColor('surface-container'),
                          ),
                    )}
                  >
                    {t(f.labelKey, {}, { defaultValue: f.labelDefault })}
                  </button>
                )
              })}
            </div>
          </div>
          {showNew && (
            <form
              data-mol-id="conversations-new-form"
              onSubmit={handleCreate}
              className={cm.cn(
                cm.sp('p', 4),
                cm.flex({ direction: 'col', gap: 3 }),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant', undefined, 30),
                cm.bgColor('surface-container-low'),
              )}
            >
              <input
                data-mol-id="conversations-new-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t(
                  'conversations.newCustomerPlaceholder',
                  {},
                  { defaultValue: 'Who are you helping?' },
                )}
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.outline('none'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                )}
              />
              <textarea
                data-mol-id="conversations-new-message"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={t(
                  'conversations.newMessagePlaceholder',
                  {},
                  { defaultValue: 'First message (optional)' },
                )}
                rows={3}
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.outline('none'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.resize('none'),
                )}
              />
              <div className={cm.cn(cm.flex({ gap: 2 }))}>
                <button
                  data-mol-id="conversations-new-submit"
                  type="submit"
                  disabled={creating}
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.textSize('xs'),
                    cm.touchTargetCompact,
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                  )}
                >
                  {creating
                    ? t('common.startingEllipsis', {}, { defaultValue: 'Starting…' })
                    : t('conversations.startCta', {}, { defaultValue: 'Start conversation' })}
                </button>
                <button
                  data-mol-id="conversations-new-cancel"
                  type="button"
                  onClick={() => setShowNew(false)}
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.textSize('xs'),
                    cm.touchTargetCompact,
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface'),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                  )}
                >
                  {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                </button>
              </div>
            </form>
          )}
          <div className={cm.cn(cm.flex1, cm.stack(1), cm.sp('p', 2), cm.overflow('auto', 'y'))}>
            {loading ? (
              <div
                data-mol-id="conversations-loading"
                className={cm.cn(cm.textCenter, cm.sp('p', 6), cm.textColor('on-surface-variant'))}
              >
                {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
              </div>
            ) : error ? (
              <div
                data-mol-id="conversations-error"
                role="alert"
                className={cm.cn(cm.textCenter, cm.sp('p', 6), cm.textColor('error'))}
              >
                {error}
              </div>
            ) : filtered.length === 0 ? (
              <div
                data-mol-id="conversations-empty"
                className={cm.cn(
                  cm.textCenter,
                  cm.sp('p', 8),
                  cm.flex({ direction: 'col', gap: 2 }),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span>
                  {t(
                    'conversations.empty',
                    {},
                    { defaultValue: 'No conversations yet — start your first one!' },
                  )}
                </span>
              </div>
            ) : (
              filtered.map((c) => (
                <ConversationListItem
                  key={c.id}
                  id={c.id}
                  customerName={
                    c.customer_name ??
                    t('conversations.anonymous', {}, { defaultValue: 'Anonymous' })
                  }
                  preview={c.customer_email ?? c.channel}
                  timestamp={relativeTime(c.last_message_at ?? c.started_at)}
                  unread={c.message_count}
                  status={statusVariant(c.status, c.escalated)}
                  active={false}
                  initials={initialsOf(c.customer_name)}
                />
              ))
            )}
          </div>
        </aside>

        <section
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
            cm.flex1,
            cm.sp('p', 12),
            cm.display('hidden'),
            cm.when({ from: 'xl' }).display('flex'),
            cm.bgColor({ var: '--color-bg-sidebar' }),
            cm.textAlign('center'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(20),
              cm.h(20),
              cm.roundedFull,
              cm.bgColor('primary', 10),
              cm.sp('mb', 6),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.textSize('4xl'))}>
              forum
            </span>
          </div>
          <h3
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('2xl'),
              cm.sp('mb', 2),
              cm.letterSpacing('tight'),
              cm.textColor('on-background'),
            )}
          >
            {t(
              'conversations.emptyHeadline',
              {},
              { defaultValue: 'Pick a conversation to dive in' },
            )}
          </h3>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.maxW('md'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'conversations.emptyBody',
              { appName: APP_NAME },
              {
                defaultValue:
                  '{{appName}} groups threads by status and recency. Customer context, AI suggestions, and quick actions appear here once you open one.',
              },
            )}
          </p>
        </section>

        <aside
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 6 }),
            cm.w('[300px]'),
            cm.h('full'),
            cm.sp('p', 5),
            cm.display('hidden'),
            cm.when({ from: 'xl' }).display('flex'),
            cm.borderWidth(undefined, 'left'),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-lowest'),
            cm.overflow('auto', 'y'),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 2 }))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.letterSpacing('widest'),
                cm.textTransform('uppercase'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('conversations.context.queue', {}, { defaultValue: 'Queue health' })}
            </span>
            <div className={cm.cn(cm.flex({ align: 'baseline', gap: 2 }))}>
              <span
                data-mol-id="conversations-total"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('4xl'),
                  cm.textColor('on-surface'),
                  cm.letterSpacing('tight'),
                )}
              >
                {counts.active + counts.pending + counts.escalated}
              </span>
              <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t('conversations.context.openThreads', {}, { defaultValue: 'open threads' })}
              </span>
            </div>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 3 }))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.letterSpacing('widest'),
                cm.textTransform('uppercase'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('conversations.context.byStatus', {}, { defaultValue: 'By status' })}
            </span>
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 2 }))}>
              {(['active', 'pending', 'escalated', 'resolved'] as const).map((s) => (
                <div key={s} className={cm.flex({ align: 'center', justify: 'between' })}>
                  <StatusBadge variant={s} />
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                      cm.tabularNumbers,
                    )}
                  >
                    {counts[s]}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <Link
            to="/knowledge"
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textColor('primary-container'),
              cm.transition('colors'),
            )}
          >
            {t('conversations.context.kbLink', {}, { defaultValue: 'Browse knowledge base →' })}
          </Link>
        </aside>
      </div>
    </RapportLayout>
  )
}

export default Conversations
export { Conversations, Conversations as ConversationsPage }
