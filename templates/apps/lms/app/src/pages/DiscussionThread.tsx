import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { DiscussionsAppShell } from '../components/AppShell.js'

interface ThreadRow {
  id: string
  course_id: string
  title: string
  content: string
  author_id?: string | null
  author_name?: string | null
  created_at?: string | null
}

interface ReplyRow {
  id: string
  discussion_id: string
  author_id?: string | null
  author_name?: string | null
  content: string
  created_at?: string | null
}

const unwrap = <T,>(res: unknown): T | null => {
  if (res && typeof res === 'object' && 'data' in res) return (res as { data: T }).data ?? null
  return (res as T) ?? null
}

const unwrapList = <T,>(res: unknown): T[] => {
  if (Array.isArray(res)) return res as T[]
  if (
    res &&
    typeof res === 'object' &&
    'data' in res &&
    Array.isArray((res as { data: unknown }).data)
  )
    return (res as { data: T[] }).data
  return []
}

/**
 * Single discussion thread: the opening post, its replies, and a reply
 * composer. Reached from the thread cards on `/discussions` — previously
 * those cards linked to a route that did not exist.
 */
function DiscussionThread() {
  const cm = getClassMap()
  const http = useHttpClient()
  const { t } = useTranslation()
  const { discussionId } = useParams<{ discussionId: string }>()
  const [thread, setThread] = useState<ThreadRow | null>(null)
  const [replies, setReplies] = useState<ReplyRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reply, setReply] = useState('')
  const [posting, setPosting] = useState(false)
  const [replyError, setReplyError] = useState<string | null>(null)

  useEffect(() => {
    if (!discussionId) return
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get(`/api/discussions/${discussionId}`).catch(() => null),
      http.get(`/api/discussions/${discussionId}/replies`).catch(() => null),
    ])
      .then(([threadRes, repliesRes]) => {
        if (cancelled) return
        const row = unwrap<ThreadRow>(threadRes)
        if (row?.id) {
          setThread(row)
          setReplies(unwrapList<ReplyRow>(repliesRes))
        } else {
          setError(t('discussions.notFound', {}, { defaultValue: 'Discussion not found' }))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [discussionId, http, t])

  const submitReply = async (): Promise<void> => {
    if (!discussionId || !reply.trim() || posting) return
    setPosting(true)
    setReplyError(null)
    try {
      const res: unknown = await http.post(`/api/discussions/${discussionId}/replies`, {
        content: reply.trim(),
      })
      const created = unwrap<ReplyRow>(res)
      if (created?.id) setReplies((prev) => [...prev, created])
      setReply('')
      track({ name: 'discussion.replied', properties: { discussionId } })
    } catch (err) {
      setReplyError(
        (err as Error)?.message ||
          t('discussions.createReplyError', {}, { defaultValue: 'Failed to create reply' }),
      )
    } finally {
      setPosting(false)
    }
  }

  const formatDate = (raw?: string | null): string => {
    if (!raw) return ''
    const d = new Date(raw)
    if (Number.isNaN(d.getTime())) return ''
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  }

  const authorLabel = (name?: string | null): string =>
    (name ?? '').trim() || t('discussions.classmate', {}, { defaultValue: 'Classmate' })

  return (
    <DiscussionsAppShell
      className={cm.cn(cm.bgColor('background'), cm.textColor('on-surface'))}
      contentClassName={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'))}
    >
      <div
        className={cm.cn(cm.sp('p', 8), cm.maxW('4xl'), cm.mxAuto, cm.w('full'), cm.stack(8))}
        data-mol-id="discussion-thread"
      >
        <Link
          to="/discussions"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 2 }),
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.textColor('foreground-secondary'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
            cm.alignSelf('start'),
          )}
          data-mol-id="thread-back"
        >
          <span className={cm.cn('material-symbols-outlined', cm.textSize('lg'))}>arrow_back</span>
          {t('discussions.backToDiscussions', {}, { defaultValue: 'Back to discussions' })}
        </Link>

        {loading ? (
          <div className={cm.cn(cm.flex({ justify: 'center' }), cm.sp('py', 12))}>
            <div
              className={cm.cn(
                cm.w(10),
                cm.h(10),
                cm.roundedFull,
                cm.borderWidth(4),
                cm.borderColor('primary'),
                cm.borderColor('transparent', 'top'),
                cm.animation('spin'),
              )}
              role="status"
              aria-label={t('common.loading', {}, { defaultValue: 'Loading' })}
            />
          </div>
        ) : error || !thread ? (
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('error-container', 30),
              cm.textColor('on-error-container'),
              cm.cornerRadius('2xl'),
            )}
            role="alert"
            data-mol-id="thread-error"
          >
            {error ?? t('discussions.notFound', {}, { defaultValue: 'Discussion not found' })}
          </div>
        ) : (
          <>
            <article
              className={cm.cn(
                cm.sp('p', 8),
                cm.stack(4),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 10),
              )}
              data-mol-id="thread-post"
            >
              <h1
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {thread.title}
              </h1>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'discussions.postedBy',
                  { name: authorLabel(thread.author_name), date: formatDate(thread.created_at) },
                  { defaultValue: 'Posted by {{name}} · {{date}}' },
                )}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface'),
                  cm.lineHeight('relaxed'),
                  cm.whiteSpace('pre-wrap'),
                )}
              >
                {thread.content}
              </p>
            </article>

            <section className={cm.stack(4)} data-mol-id="thread-replies">
              <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
                {t(
                  'discussions.repliesHeading',
                  { count: replies.length },
                  { defaultValue: 'Replies ({{count}})' },
                )}
              </h2>
              {replies.length === 0 ? (
                <p
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.bgColor('surface-container-lowest'),
                  )}
                  data-mol-id="thread-replies-empty"
                >
                  {t(
                    'discussions.noRepliesYet',
                    {},
                    { defaultValue: 'No replies yet — be the first to answer.' },
                  )}
                </p>
              ) : (
                <ul className={cm.stack(3)}>
                  {replies.map((r) => (
                    <li
                      key={r.id}
                      className={cm.cn(
                        cm.sp('p', 5),
                        cm.stack(2),
                        cm.bgColor('surface-container-lowest'),
                        cm.cornerRadius('2xl'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 10),
                      )}
                      data-mol-id="thread-reply"
                    >
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t(
                          'discussions.replyBy',
                          { name: authorLabel(r.author_name), date: formatDate(r.created_at) },
                          { defaultValue: '{{name}} · {{date}}' },
                        )}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.textColor('on-surface'),
                          cm.lineHeight('relaxed'),
                          cm.whiteSpace('pre-wrap'),
                        )}
                      >
                        {r.content}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.stack(3),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 10),
              )}
              data-mol-id="thread-reply-composer"
            >
              <label
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('foreground-secondary'),
                )}
                htmlFor="thread-reply-input"
              >
                {t('discussions.yourReply', {}, { defaultValue: 'Your reply' })}
              </label>
              <textarea
                id="thread-reply-input"
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('p', 3),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-low'),
                  cm.borderStyle('none'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 20),
                  cm.outline('none'),
                  cm.textColor('on-surface'),
                  cm.minH(24),
                  cm.resize('y'),
                )}
                maxLength={5000}
                placeholder={t(
                  'discussions.replyPlaceholder',
                  {},
                  { defaultValue: 'Share an answer or add to the conversation…' },
                )}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
              />
              {replyError ? (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))} role="alert">
                  {replyError}
                </p>
              ) : null}
              <div className={cm.flex({ justify: 'end' })}>
                <button
                  type="button"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary', 90),
                    cm.transition('colors'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                  data-mol-id="thread-reply-submit"
                  disabled={posting || !reply.trim() || !discussionId}
                  onClick={() => void submitReply()}
                >
                  {posting
                    ? t('discussions.composerPosting', {}, { defaultValue: 'Posting…' })
                    : t('discussions.postReply', {}, { defaultValue: 'Post reply' })}
                </button>
              </div>
            </section>
          </>
        )}
      </div>
    </DiscussionsAppShell>
  )
}

export default DiscussionThread
export { DiscussionThread, DiscussionThread as DiscussionThreadPage }
