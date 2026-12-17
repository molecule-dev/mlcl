import { useCallback, useEffect, useState } from 'react'

import { serverErrorMessage } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

/** How often the inbox re-reads `GET /api/inbox` for mail the webhook stored meanwhile. */
const POLL_MS = 30_000

/** One message as `api/handlers/inbox.ts` serves it (text only — never HTML). */
type Message = {
  id: string
  threadId: string
  direction: 'inbound' | 'outbound'
  from: string
  subject: string
  textBody: string
  attachments: { name: string; contentType: string; sizeBytes: number | null }[]
  receivedAt: string
}

const isMessage = (row: unknown): row is Message =>
  typeof row === 'object' &&
  row !== null &&
  typeof (row as Message).id === 'string' &&
  typeof (row as Message).threadId === 'string' &&
  typeof (row as Message).from === 'string' &&
  typeof (row as Message).subject === 'string' &&
  typeof (row as Message).textBody === 'string'

/** Newest message per thread, newest thread first (the list is already newest-first). */
function latestPerThread(messages: Message[]): Message[] {
  const seen = new Set<string>()
  return messages.filter((message) => {
    if (seen.has(message.threadId)) return false
    seen.add(message.threadId)
    return true
  })
}

/**
 * Staff support inbox: threads on the left, the selected conversation and a
 * reply box on the right. Mail arrives through the provider webhook
 * (`POST /api/inbound-email/webhook`); this page polls the stored rows.
 */
export function InboxPage() {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [thread, setThread] = useState<Message[]>([])
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [replyError, setReplyError] = useState<string | null>(null)

  const loadInbox = useCallback(async () => {
    try {
      const res = await http.get('/api/inbox')
      if (!Array.isArray(res.data) || !res.data.every(isMessage)) {
        setLoadError(
          t('inbox.loadFailed', undefined, { defaultValue: 'Could not load the inbox.' }),
        )
        return
      }
      setMessages(res.data)
      setLoadError(null)
    } catch (error) {
      setLoadError(
        serverErrorMessage(error) ??
          t('inbox.loadFailed', undefined, { defaultValue: 'Could not load the inbox.' }),
      )
    } finally {
      setLoading(false)
    }
  }, [http, t])

  const loadThread = useCallback(
    async (id: string) => {
      try {
        const res = await http.get(`/api/inbox/${id}/thread`)
        setThread(Array.isArray(res.data) ? res.data.filter(isMessage) : [])
      } catch (error) {
        setThread([])
        setLoadError(
          serverErrorMessage(error) ??
            t('inbox.threadFailed', undefined, {
              defaultValue: 'Could not load this conversation.',
            }),
        )
      }
    },
    [http, t],
  )

  useEffect(() => {
    void loadInbox()
    const timer = setInterval(() => void loadInbox(), POLL_MS)
    return () => clearInterval(timer)
  }, [loadInbox])

  useEffect(() => {
    if (selectedId) void loadThread(selectedId)
  }, [selectedId, loadThread, messages])

  async function sendReply(): Promise<void> {
    // Reply to the newest INBOUND message of the thread — the server refuses
    // replies to outbound rows, and AgentMail threads on the message replied to.
    const target = [...thread].reverse().find((message) => message.direction === 'inbound')
    if (!target || reply.trim().length === 0) return
    setSending(true)
    setReplyError(null)
    try {
      await http.post(`/api/inbox/${target.id}/reply`, { text: reply })
      setReply('')
      await loadInbox()
    } catch (error) {
      setReplyError(
        serverErrorMessage(error) ??
          t('inbox.replyFailed', undefined, {
            defaultValue: 'The reply was not sent — try again.',
          }),
      )
    } finally {
      setSending(false)
    }
  }

  const threads = latestPerThread(messages)

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }), cm.sp('p', 6))}>
      <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'))}>
        {t('inbox.title', undefined, { defaultValue: 'Support inbox' })}
      </h1>
      {loadError ? (
        <p role="alert" className={cm.textError}>
          {loadError}
        </p>
      ) : null}
      <div className={cm.flex({ direction: 'row', gap: 'md' })}>
        <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.maxW('sm'))}>
          {loading ? (
            <li className={cm.textMuted}>
              {t('inbox.loading', undefined, { defaultValue: 'Loading…' })}
            </li>
          ) : threads.length === 0 ? (
            <li className={cm.textMuted}>
              {t('inbox.empty', undefined, { defaultValue: 'No mail yet.' })}
            </li>
          ) : (
            threads.map((message) => (
              <li key={message.threadId}>
                <button
                  type="button"
                  onClick={() => setSelectedId(message.id)}
                  aria-pressed={selectedId === message.id}
                  className={cm.button({
                    variant: selectedId === message.id ? 'solid' : 'ghost',
                    size: 'sm',
                    fullWidth: true,
                  })}
                >
                  <span className={cm.flex({ direction: 'col', gap: 'xs' })}>
                    <span className={cm.fontWeight('semibold')}>
                      {message.subject ||
                        t('inbox.noSubject', undefined, { defaultValue: '(no subject)' })}
                    </span>
                    <span className={cm.cn(cm.textSize('sm'), cm.textMuted)}>{message.from}</span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>

        {selectedId ? (
          <section className={cm.cn(cm.card({ variant: 'outline' }), cm.sp('p', 6))}>
            <div className={cm.flex({ direction: 'col', gap: 'md' })}>
              {thread.map((message) => (
                <article key={message.id} className={cm.flex({ direction: 'col', gap: 'xs' })}>
                  <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
                    {message.direction === 'outbound'
                      ? t('inbox.youReplied', undefined, { defaultValue: 'You replied' })
                      : message.from}{' '}
                    · {new Date(message.receivedAt).toLocaleString()}
                  </p>
                  {/* Plain text in a JSX child: React escapes it, so a <script> in a
                      hostile email renders as text. Never dangerouslySetInnerHTML an
                      inbound body. */}
                  <p className={cm.lineHeight('normal')}>{message.textBody}</p>
                  {message.attachments.length > 0 ? (
                    <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
                      {t(
                        'inbox.attachments',
                        { names: message.attachments.map((a) => a.name).join(', ') },
                        { defaultValue: 'Attachments: {{names}}' },
                      )}
                    </p>
                  ) : null}
                </article>
              ))}
              <label className={cm.label({})} htmlFor="inbox-reply">
                {t('inbox.replyLabel', undefined, { defaultValue: 'Reply' })}
              </label>
              <textarea
                id="inbox-reply"
                className={cm.textarea({})}
                rows={5}
                value={reply}
                onChange={(event) => setReply(event.target.value)}
              />
              {replyError ? (
                <p role="alert" className={cm.textError}>
                  {replyError}
                </p>
              ) : null}
              <button
                type="button"
                onClick={() => void sendReply()}
                disabled={sending || reply.trim().length === 0}
                className={cm.button({ variant: 'solid' })}
              >
                {sending
                  ? t('inbox.sending', undefined, { defaultValue: 'Sending…' })
                  : t('inbox.send', undefined, { defaultValue: 'Send reply' })}
              </button>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  )
}
