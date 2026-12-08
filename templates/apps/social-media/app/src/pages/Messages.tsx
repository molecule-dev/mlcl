import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { useConversations, useThreadMessages } from '../lib/api.js'
import { fmtRelativeShort, vividGradient } from '../lib/sample-feed.js'

export function Messages() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [params] = useSearchParams()
  const initialThread = params.get('thread')
  const {
    data: conversations,
    loading: convosLoading,
    error: convosError,
    refetch: refetchConvos,
  } = useConversations()
  const [activeId, setActiveId] = useState<string | null>(initialThread)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [filter, setFilter] = useState('')

  useEffect(() => {
    if (!activeId && conversations && conversations.length > 0) {
      setActiveId(conversations[0].id)
    }
  }, [activeId, conversations])

  const active = useMemo(
    () => (conversations ?? []).find((c) => c.id === activeId) ?? null,
    [conversations, activeId],
  )
  const { data: messages, refetch: refetchMessages } = useThreadMessages(activeId)

  const sendMessage = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!activeId || !draft.trim()) return
      setSending(true)
      setSendError(null)
      try {
        await http.post(`/messages/threads/${activeId}/messages`, { content: draft.trim() })
        track({ name: 'message.sent', properties: { thread_id: activeId } })
        setDraft('')
        await Promise.all([refetchMessages(), refetchConvos()])
      } catch (err) {
        logError('messages.sendMessage', err)
        setSendError(err instanceof Error ? err.message : 'Message failed to send — try again.')
      } finally {
        setSending(false)
      }
    },
    [activeId, draft, http, refetchMessages, refetchConvos],
  )

  const filteredConvos = (conversations ?? []).filter((c) => {
    if (!filter.trim()) return true
    const q = filter.trim().toLowerCase()
    return c.with.display_name.toLowerCase().includes(q) || c.with.handle.toLowerCase().includes(q)
  })

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.sp('py', 8),
        cm.when({ from: 'lg' }).sp('px', 10),
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW('7xl'),
      )}
    >
      <header className={cm.cn(cm.sp('mb', 6))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('nav.inbox', {}, { defaultValue: 'Inbox' })}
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
          {t('nav.messages', {}, { defaultValue: 'Messages' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 1))}>
          {convosLoading
            ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
            : t(
                'messages.subheading',
                { count: (conversations ?? []).length },
                { defaultValue: '{{count}} conversations.' },
              )}
        </p>
      </header>

      {convosError && (
        <LoadErrorBanner
          data-testid="messages-error"
          className={cm.cn(cm.sp('mb', 4))}
          message={t('messages.error', {}, { defaultValue: 'Could not load conversations.' })}
          onRetry={refetchConvos}
          retryLabel={t('common.retry', {}, { defaultValue: 'Retry' })}
        />
      )}

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
          cm.overflow('hidden'),
          cm.minH({ px: 640 }),
        )}
      >
        <aside
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(4),
            cm.borderWidth(undefined, 'right'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 4),
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textColor('on-surface-variant'),
                cm.textSize({ px: 20 }),
              )}
            >
              search
            </span>
            <input
              type="search"
              data-testid="threads-search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={t(
                'messages.searchPlaceholder',
                {},
                { defaultValue: 'Search conversations…' },
              )}
              className={cm.cn(
                cm.flex1,
                cm.sp('p', 0),
                cm.textSize('sm'),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).ring(0),
                cm.outline('none'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              )}
            />
          </div>
          <ul
            data-testid="threads-list"
            className={cm.cn(
              cm.divider('y'),
              cm.dividerColor('outline-variant', 40),
              cm.maxH({ px: 640 }),
              cm.overflow('auto', 'y'),
            )}
          >
            {filteredConvos.length === 0 && (
              <li
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.textCenter,
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {convosLoading
                  ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
                  : t(
                      'messages.noConversations',
                      {},
                      { defaultValue: 'No conversations yet — visit a profile and message them.' },
                    )}
              </li>
            )}
            {filteredConvos.map((conv) => {
              const isActive = conv.id === activeId
              const cover = vividGradient(conv.with.cover_index)
              return (
                <li key={conv.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(conv.id)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.w('full'),
                      cm.textAlign('left'),
                      cm.transition('colors'),
                      isActive
                        ? cm.bgColor('primary', 10)
                        : cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.flexShrink(0),
                        cm.w(12),
                        cm.h(12),
                        cm.cornerRadius('full'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.textColor('white'),
                        cm.fontWeight('extrabold'),
                        cm.shadow('sm'),
                      )}
                      style={{ background: cover }}
                      aria-hidden="true"
                    >
                      {conv.with.display_name.charAt(0)}
                    </span>
                    <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                      <p className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                        <span
                          className={cm.cn(
                            cm.fontWeight('semibold'),
                            cm.textSize('sm'),
                            cm.textTruncate,
                          )}
                        >
                          @{conv.with.handle}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.tabularNumbers,
                          )}
                        >
                          {fmtRelativeShort(conv.last_message_at)}
                        </span>
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.textTruncate,
                        )}
                      >
                        {conv.last_message_by === 'me'
                          ? `${t('messages.youPrefix', {}, { defaultValue: 'You: ' })}${conv.last_message}`
                          : conv.last_message}
                      </p>
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        </aside>

        <section
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(8),
            cm.display('flex'),
            cm.flexDirection('col'),
          )}
        >
          {!active ? (
            <div
              className={cm.cn(
                cm.flexFactor(1),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
              )}
            >
              {t(
                'messages.empty',
                {},
                { defaultValue: 'Select a conversation to start chatting.' },
              )}
            </div>
          ) : (
            <>
              <header
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 4),
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 40),
                )}
              >
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('full'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textColor('white'),
                    cm.fontWeight('extrabold'),
                    cm.shadow('sm'),
                  )}
                  style={{ background: vividGradient(active.with.cover_index) }}
                  aria-hidden="true"
                >
                  {active.with.display_name.charAt(0)}
                </span>
                <div>
                  <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}>
                    {active.with.display_name}
                  </p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    @{active.with.handle}
                  </p>
                </div>
              </header>

              <ul
                data-testid="messages-list"
                className={cm.cn(
                  cm.flex1,
                  cm.sp('p', 5),
                  cm.flex({ direction: 'col', gap: 'sm' }),
                  cm.overflow('auto', 'y'),
                )}
              >
                {(messages ?? []).length === 0 && (
                  <li
                    className={cm.cn(
                      cm.textCenter,
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('messages.noMessages', {}, { defaultValue: 'No messages yet — say hi!' })}
                  </li>
                )}
                {(messages ?? []).map((m) => (
                  <li
                    key={m.id}
                    className={cm.cn(
                      cm.maxW({ percent: 70 }),
                      cm.cornerRadius('2xl'),
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.textSize('sm'),
                      cm.lineHeight('relaxed'),
                      m.from_me
                        ? cm.cn(
                            cm.alignSelf('end'),
                            cm.bgColor('primary'),
                            cm.textColor('on-primary'),
                          )
                        : cm.cn(
                            cm.alignSelf('start'),
                            cm.bgColor('surface-container'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant', undefined, 40),
                          ),
                    )}
                  >
                    {m.content}
                    <div
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.opacity(70),
                        cm.sp('mt', 1),
                        cm.tabularNumbers,
                      )}
                    >
                      {fmtRelativeShort(m.sent_at)}
                    </div>
                  </li>
                ))}
              </ul>

              {sendError && (
                <p
                  role="alert"
                  data-testid="message-send-error"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('pb', 2),
                    cm.textSize('xs'),
                    cm.textColor('error'),
                  )}
                >
                  {sendError}
                </p>
              )}
              <form
                onSubmit={sendMessage}
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant', undefined, 40),
                )}
              >
                <input
                  type="text"
                  value={draft}
                  data-testid="message-input"
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={t(
                    'messages.composePlaceholder',
                    {},
                    { defaultValue: 'Send a message…' },
                  )}
                  className={cm.cn(
                    cm.flex1,
                    cm.sp('p', 2),
                    cm.textSize('sm'),
                    cm.bgColor('surface-container'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.cornerRadius('full'),
                    cm.sp('px', 4),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary'),
                  )}
                />
                <button
                  type="submit"
                  data-testid="message-submit"
                  disabled={sending || !draft.trim() || !activeId}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.when({ on: 'disabled' }).bgColor('surface-container-high'),
                    cm.when({ on: 'disabled' }).textColor('on-surface-variant'),
                  )}
                >
                  {sending
                    ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                    : t('common.send', {}, { defaultValue: 'Send' })}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
