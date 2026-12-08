import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PostCard } from '../components/PostCard.js'
import { ReputationBadge } from '../components/ReputationBadge.js'

interface ThreadDetail {
  id: string
  slug?: string
  title: string
  category: { name: string; slug: string; color?: string }
  status: { pinned?: boolean; locked?: boolean; resolved?: boolean; hot?: boolean }
  posts: Array<{
    id: string
    body: string
    created_at: string
    edited_at?: string
    upvotes: number
    is_solution?: boolean
    has_upvoted?: boolean
    bookmarked?: boolean
    author: {
      username: string
      display_name?: string
      avatar_url?: string
      reputation: number
      role?: 'member' | 'moderator' | 'admin'
      joined_at?: string
      post_count?: number
    }
  }>
  reply_count: number
  view_count: number
  participant_count: number
  last_activity_at: string
}

const formatNumber = (n: number) => n.toLocaleString()

export function ThreadView() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const params = useParams<{ id: string }>()
  const [thread, setThread] = useState<ThreadDetail | null>(null)
  const [reply, setReply] = useState('')
  const [posting, setPosting] = useState(false)
  const [bookmarked, setBookmarked] = useState(false)
  const [flagged, setFlagged] = useState<Record<string, boolean>>({})
  const [error, setError] = useState<string | null>(null)
  const [postError, setPostError] = useState<string | null>(null)
  const replyRef = useRef<HTMLTextAreaElement>(null)

  const loadThread = useCallback(async () => {
    if (!params.id) return
    setError(null)
    try {
      const res = await http.get<{ data: ThreadDetail }>(`/api/threads/${params.id}`)
      setThread(res?.data?.data ?? null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load thread')
      setThread(null)
    }
  }, [http, params.id])

  useEffect(() => {
    loadThread()
  }, [loadThread])

  useEffect(() => {
    if (!params.id) return
    let cancelled = false
    http
      .get<{ bookmarked: boolean }>(`/api/threads/${params.id}/bookmark`)
      .then((res) => !cancelled && setBookmarked(!!res?.data?.bookmarked))
      .catch(() => {
        /* ignore */
      })
    return () => {
      cancelled = true
    }
  }, [http, params.id])

  const detail = thread
  const opAuthor = detail?.posts[0]?.author

  const statuses = useMemo(() => {
    const cm = getClassMap()
    if (!detail) return []
    const list: Array<{ key: string; icon: string; defaultLabel: string; tone: string }> = []
    if (detail.status.pinned)
      list.push({
        key: 'pinned',
        icon: 'push_pin',
        defaultLabel: 'Pinned',
        tone: cm.cn(cm.bgColor('warning-light'), cm.textColor('warning')),
      })
    if (detail.status.locked)
      list.push({
        key: 'locked',
        icon: 'lock',
        defaultLabel: 'Locked',
        tone: cm.cn(cm.bgColor('border'), cm.textColor('foreground-secondary')),
      })
    if (detail.status.resolved)
      list.push({
        key: 'resolved',
        icon: 'check_circle',
        defaultLabel: 'Resolved',
        tone: cm.cn(cm.bgColor('success-light'), cm.textColor('success')),
      })
    if (detail.status.hot)
      list.push({
        key: 'hot',
        icon: 'local_fire_department',
        defaultLabel: 'Hot',
        tone: cm.cn(cm.bgColor('error-light'), cm.textColor('error')),
      })
    return list
  }, [detail])

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reply.trim() || posting || !detail) return
    setPosting(true)
    setPostError(null)
    try {
      await http.post(`/api/threads/${detail.id}/posts`, { body: reply })
      track({
        name: 'reply.posted',
        properties: { thread_id: detail.id, category_id: detail.category.slug },
      })
      setReply('')
      await loadThread()
    } catch (err) {
      setPostError(
        err instanceof Error
          ? err.message
          : t('threadView.replyFailed', {}, { defaultValue: 'Could not post reply. Try again.' }),
      )
    } finally {
      setPosting(false)
    }
  }

  const handleToggleBookmark = async () => {
    if (!detail) return
    try {
      if (bookmarked) {
        await http.delete(`/api/threads/${detail.id}/bookmark`)
        setBookmarked(false)
        track({ name: 'thread.unbookmarked', properties: { thread_id: detail.id } })
      } else {
        await http.post(`/api/threads/${detail.id}/bookmark`)
        setBookmarked(true)
        track({ name: 'thread.bookmarked', properties: { thread_id: detail.id } })
      }
    } catch (_error) {
      /* surfaced via reload on next mount */
    }
  }

  const focusReply = () => {
    const el = replyRef.current
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.focus({ preventScroll: true })
  }

  const handleQuote = (postBody: string) => {
    const quoted = postBody
      .split('\n')
      .map((line) => `> ${line}`)
      .join('\n')
    setReply((current) => (current.trim() ? `${current}\n\n${quoted}\n\n` : `${quoted}\n\n`))
    focusReply()
  }

  // Flag a post for the moderation queue. The OP is a synthetic `op-<topicId>`
  // post built from the topic itself, so it reports as the topic.
  const handleFlag = async (postId: string) => {
    if (!detail || flagged[postId]) return
    const isOp = postId.startsWith('op-')
    try {
      await http.post('/api/moderation-reports', {
        target_type: isOp ? 'topic' : 'post',
        target_id: isOp ? detail.id : postId,
        reason: 'flagged-from-thread',
      })
      track({
        name: 'post.flagged',
        properties: {
          thread_id: detail.id,
          target_type: isOp ? 'topic' : 'post',
          target_id: isOp ? detail.id : postId,
        },
      })
      setFlagged((prev) => ({ ...prev, [postId]: true }))
    } catch (_error) {
      // Flagging is best-effort — the button stays enabled so the user can retry.
    }
  }

  if (!detail) {
    return (
      <div className={cm.cn(cm.stack(4), cm.sp('mx', 'auto'), cm.w('full'), cm.maxW({ px: 760 }))}>
        {error ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))} role="alert">
            {error}
          </p>
        ) : (
          <p className={cm.textMuted}>
            {t('threadView.loading', {}, { defaultValue: 'Loading thread…' })}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className={cm.cn(cm.stack(8), cm.sp('mx', 'auto'), cm.w('full'), cm.maxW({ px: 760 }))}>
      <header className={cm.cn(cm.stack(4))}>
        <nav
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <Link to="/c" className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'))}>
            {t('threadView.breadcrumb.categories', {}, { defaultValue: 'Categories' })}
          </Link>
          <span className={cm.cn(cm.sp('mx', 2), cm.textColor('on-surface-variant', 40))}>/</span>
          {detail.category.slug && (
            <Link
              to={`/c/${detail.category.slug}`}
              className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'))}
            >
              {detail.category.name}
            </Link>
          )}
        </nav>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
          {statuses.map((s) => (
            <span
              key={s.key}
              className={cm.cn(
                cm.sp('px', 2),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.sp('py', 0.5),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                s.tone,
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden>
                {s.icon}
              </span>
              {t(`threadView.status.${s.key}`, {}, { defaultValue: s.defaultLabel })}
            </span>
          ))}
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'md' }))}>
          <h1
            className={cm.cn(
              cm.minW(0),
              cm.wordBreak('words'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {detail.title}
          </h1>
          <button
            type="button"
            onClick={handleToggleBookmark}
            aria-pressed={bookmarked}
            aria-label={
              bookmarked
                ? t('threadView.unbookmark', {}, { defaultValue: 'Remove bookmark' })
                : t('threadView.bookmark', {}, { defaultValue: 'Bookmark thread' })
            }
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.flexShrink(0),
              cm.transition('colors'),
              bookmarked
                ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
                : cm.cn(
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                  ),
            )}
          >
            <span className="material-symbols-outlined" aria-hidden>
              {bookmarked ? 'bookmark' : 'bookmark_border'}
            </span>
          </button>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.textSize('xs'),
            cm.flexWrap('wrap'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {opAuthor && (
            <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
              <Link
                to={`/u/${opAuthor.username}`}
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                @{opAuthor.username}
              </Link>
              <ReputationBadge score={opAuthor.reputation} />
            </span>
          )}
          <span className={cm.textColor('on-surface-variant')}>·</span>
          <span>
            {t(
              'threadView.replies',
              { count: formatNumber(detail.reply_count) },
              { defaultValue: '{{count}} replies' },
            )}
          </span>
          <span className={cm.textColor('on-surface-variant')}>·</span>
          <span>
            {t(
              'common.countViews',
              { count: formatNumber(detail.view_count) },
              { defaultValue: '{{count}} views' },
            )}
          </span>
          <span className={cm.textColor('on-surface-variant')}>·</span>
          <span>
            {t(
              'threadView.participants',
              { count: detail.participant_count.toLocaleString() },
              { defaultValue: '{{count}} voices' },
            )}
          </span>
        </div>
      </header>

      <div className={cm.cn(cm.stack(4))}>
        {detail.posts.map((post, idx) => (
          <PostCard
            key={post.id}
            id={post.id}
            isOriginalPost={idx === 0}
            body={post.body}
            createdAt={post.created_at}
            editedAt={post.edited_at}
            upvotes={post.upvotes}
            hasUpvoted={post.has_upvoted}
            bookmarked={post.bookmarked}
            flagged={!!flagged[post.id]}
            isSolution={post.is_solution}
            onReply={detail.status.locked ? undefined : focusReply}
            onQuote={detail.status.locked ? undefined : () => handleQuote(post.body)}
            onFlag={() => handleFlag(post.id)}
            author={{
              username: post.author.username,
              displayName: post.author.display_name,
              avatarUrl: post.author.avatar_url,
              reputation: post.author.reputation,
              role: post.author.role,
              joinedAt: post.author.joined_at,
              postCount: post.author.post_count,
            }}
          />
        ))}
      </div>

      {detail.status.locked ? (
        <div
          className={cm.cn(
            cm.sp('p', 4),
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-secondary'),
            cm.textColor('foreground-secondary'),
            cm.borderWidth(),
            cm.borderColor('border'),
          )}
        >
          <span className="material-symbols-outlined" aria-hidden>
            lock
          </span>
          <p className={cm.textSize('sm')}>
            {t(
              'threadView.locked',
              {},
              { defaultValue: 'This thread is locked. New replies are disabled.' },
            )}
          </p>
        </div>
      ) : (
        <form
          onSubmit={handleReplySubmit}
          className={cm.cn(
            cm.sp('p', 4),
            cm.stack(3),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
          )}
        >
          <label
            htmlFor="thread-reply"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('threadView.reply.label', {}, { defaultValue: 'Add to the conversation' })}
          </label>
          <textarea
            id="thread-reply"
            ref={replyRef}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            rows={5}
            placeholder={t(
              'threadView.reply.placeholder',
              {},
              { defaultValue: 'Markdown supported. Quote with > and link with [text](url).' },
            )}
            className={cm.cn(
              cm.sp('p', 3),
              cm.w('full'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 40),
              cm.textSize('sm'),
              cm.lineHeight('relaxed'),
            )}
          />
          {postError && (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))} role="alert">
              {postError}
            </p>
          )}
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.flexWrap('wrap'),
              cm.gap(2),
            )}
          >
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'threadView.reply.hint',
                {},
                { defaultValue: 'Be considered. Quote sources. Lift the conversation.' },
              )}
            </p>
            <button
              type="submit"
              disabled={posting || !reply.trim()}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.textSize('sm'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-dark'),
                cm.transition('colors'),
                cm.shadow('sm'),
                cm.shadowColor('primary', 30),
                cm.when({ on: 'disabled' }).opacity(50),
                cm.when({ on: 'disabled' }).cursor('not-allowed'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden>
                send
              </span>
              {posting
                ? t('common.postingEllipsis', {}, { defaultValue: 'Posting…' })
                : t('threadView.reply.submit', {}, { defaultValue: 'Post reply' })}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

export default ThreadView
