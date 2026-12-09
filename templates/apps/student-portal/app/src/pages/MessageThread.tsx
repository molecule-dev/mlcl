import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type ApiMessage, timeAgo } from '../lib/format.js'
import { unwrapList } from '../lib/unwrap.js'

const ROLE_TONE = {
  get me() {
    return getClassMap().cn(getClassMap().bgColor('primary'), getClassMap().textColor('on-primary'))
  },
  get teacher() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 10),
      getClassMap().textColor('primary'),
    )
  },
  get parent() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get school() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
} as const

function classify(senderName: string | null | undefined): keyof typeof ROLE_TONE {
  const name = (senderName ?? '').toLowerCase()
  if (/principal|office|admin/.test(name)) return 'school'
  if (/parent|carter/.test(name)) return 'parent'
  return 'teacher'
}

function initials(name: string | null | undefined): string {
  const parts = (name ?? 'Me').split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return ((parts[0][0] ?? '') + (parts[parts.length - 1][0] ?? '')).toUpperCase()
}

export function MessageThread() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<{ id?: string; name?: string; email?: string }>()
  const { id: threadId } = useParams<{ id: string }>()

  const [messages, setMessages] = useState<ApiMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)

  const refresh = async () => {
    if (!threadId) return
    const res = await http.get(`/api/messages/thread/${encodeURIComponent(threadId)}`)
    setMessages(unwrapList<ApiMessage>(res))
  }

  useEffect(() => {
    if (!threadId) return
    let cancelled = false
    setLoading(true)
    http
      .get(`/api/messages/thread/${encodeURIComponent(threadId)}`)
      .then((res) => {
        if (cancelled) return
        setMessages(unwrapList<ApiMessage>(res))
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, threadId])

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.trim() || !threadId) return
    setSending(true)
    try {
      // Reply: recipient is the original sender of the most-recent inbound
      // message in this thread; if none, fall back to a synthetic id so the
      // POST validates.
      const otherUserId =
        messages.find((m) => m.user_id !== user?.id)?.user_id ??
        '00000000-0000-4000-8000-000000000000'
      await http.post('/api/messages', {
        recipient_id: otherUserId,
        thread_id: threadId,
        sender_name: user?.name ?? user?.email ?? 'Me',
        content: draft.trim(),
      })
      setDraft('')
      void track({ name: 'message.sent', properties: { threadId } })
      await refresh()
    } finally {
      setSending(false)
    }
  }

  const headerSender = messages.find((m) => m.user_id !== user?.id)?.sender_name ?? 'Conversation'

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}
      data-mol-id="page-message-thread"
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <Link
          to="/messages"
          className={cm.cn(
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.fontWeight('semibold'),
          )}
        >
          {t('nav.inbox', {}, { defaultValue: 'Inbox' })}
        </Link>
        <span aria-hidden="true">/</span>
        <span className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('bold'))}>
          {headerSender}
        </span>
      </div>

      <header
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'md' }),
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
        )}
      >
        <span
          className={cm.cn(
            cm.w(12),
            cm.h(12),
            cm.roundedFull,
            cm.flex({ align: 'center', justify: 'center' }),
            cm.bgColor('primary', 10),
            cm.textColor('primary'),
            cm.fontWeight('bold'),
          )}
        >
          {initials(headerSender)}
        </span>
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
            {t('messageThread.eyebrow', {}, { defaultValue: 'Conversation' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('messageThread.with', { name: headerSender }, { defaultValue: 'With {{name}}' })}
          </h1>
        </div>
      </header>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.gap(6),
          cm.maxW('3xl'),
          cm.w('full'),
          cm.sp('mx', 'auto'),
          cm.minH({ px: 160 }),
        )}
      >
        {loading ? (
          <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : messages.length === 0 ? (
          <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('messageThread.empty', {}, { defaultValue: 'No messages in this thread yet.' })}
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.user_id === user?.id
            const role = mine ? 'me' : classify(m.sender_name)
            return (
              <article
                key={m.id}
                data-mol-id={`thread-message-${m.id}`}
                className={cm.cn(
                  cm.flex({ align: 'start', gap: 'sm' }),
                  mine ? cm.cn(cm.flexDirection('row-reverse'), cm.textAlign('right')) : '',
                )}
              >
                <span
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.roundedFull,
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.flexShrink(0),
                    cm.fontWeight('bold'),
                    ROLE_TONE[role],
                  )}
                  aria-hidden="true"
                >
                  {initials(m.sender_name ?? (mine ? user?.name : 'Sender'))}
                </span>
                <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'baseline', gap: 'sm' }),
                      mine ? cm.justifyContent('end') : '',
                    )}
                  >
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {m.sender_name ?? (mine ? (user?.name ?? 'Me') : 'Sender')}
                    </p>
                    <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {timeAgo(m.created_at)}
                    </span>
                  </div>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 1),
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('2xl'),
                      cm.textSize('sm'),
                      cm.lineHeight('relaxed'),
                      cm.display('inline-block'),
                      cm.maxW('prose'),
                      cm.whiteSpace('pre-line'),
                      mine
                        ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                        : cm.cn(cm.bgColor('surface-container-low'), cm.textColor('on-surface')),
                    )}
                  >
                    {m.content}
                  </p>
                </div>
              </article>
            )
          })
        )}
      </section>

      <form
        className={cm.cn(
          cm.sp('p', 4),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
          cm.maxW('3xl'),
          cm.w('full'),
          cm.sp('mx', 'auto'),
        )}
        onSubmit={send}
      >
        <label htmlFor="reply" className={cm.cn(cm.srOnly)}>
          {t('messageThread.replyLabel', {}, { defaultValue: 'Type a reply' })}
        </label>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <input
            id="reply"
            data-mol-id="thread-reply-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t(
              'messageThread.replyPlaceholder',
              {},
              { defaultValue: 'Write a friendly reply…' },
            )}
            className={cm.cn(
              cm.flex1,
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 40),
            )}
          />
          <button
            type="submit"
            data-mol-id="thread-reply-send"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.fontWeight('semibold'),
              cm.when({ on: 'hover' }).bgColor('primary', 90),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
            disabled={!draft.trim() || sending || !threadId}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              send
            </span>
            {sending
              ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
              : t('common.send', {}, { defaultValue: 'Send' })}
          </button>
        </div>
      </form>
    </div>
  )
}

export default MessageThread
export { MessageThread as MessageThreadPage }
