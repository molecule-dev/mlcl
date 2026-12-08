import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { usePostComments, usePostDetail } from '../lib/api.js'
import { fmtCount, fmtRelativeShort, vividGradient } from '../lib/sample-feed.js'

export function PostDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const safeId = id || ''
  const {
    data: post,
    loading: postLoading,
    error: postError,
    refetch: refetchPost,
  } = usePostDetail(safeId)
  const {
    data: comments,
    loading: commentsLoading,
    refetch: refetchComments,
  } = usePostComments(safeId)

  const [likeOverride, setLikeOverride] = useState<{ liked: boolean; like_count: number } | null>(
    null,
  )
  const [followError, setFollowError] = useState<string | null>(null)
  const [following, setFollowing] = useState(false)
  const [draft, setDraft] = useState('')
  const [posting, setPosting] = useState(false)
  const [composeError, setComposeError] = useState<string | null>(null)

  const liked = likeOverride?.liked ?? post?.liked ?? false
  const likeCount = likeOverride?.like_count ?? post?.like_count ?? 0

  const toggleLike = useCallback(async () => {
    if (!post) return
    const next = { liked: !liked, like_count: liked ? Math.max(0, likeCount - 1) : likeCount + 1 }
    setLikeOverride(next)
    try {
      const res = await http.post<{ liked: boolean; like_count: number }>(`/posts/${post.id}/like`)
      if (res.data) {
        setLikeOverride({ liked: res.data.liked, like_count: res.data.like_count })
        track({ name: 'post.liked', properties: { post_id: post.id, liked: res.data.liked } })
      }
    } catch (err) {
      logError('postDetail.toggleLike', err)
      setLikeOverride({ liked, like_count: likeCount })
    }
  }, [post, liked, likeCount, http])

  const submitComment = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!post || !draft.trim()) return
      setPosting(true)
      setComposeError(null)
      try {
        await http.post(`/posts/${post.id}/comments`, { body: draft.trim() })
        track({ name: 'comment.added', properties: { post_id: post.id } })
        setDraft('')
        await Promise.all([refetchComments(), refetchPost()])
      } catch (err) {
        setComposeError(err instanceof Error ? err.message : 'Could not post comment')
      } finally {
        setPosting(false)
      }
    },
    [draft, post, http, refetchComments, refetchPost],
  )

  const followAuthor = useCallback(async () => {
    if (!post || following) return
    setFollowing(true)
    setFollowError(null)
    try {
      await http.post(`/follows/users/${post.author.id}`)
      track({
        name: 'follow.toggled',
        properties: { target_id: post.author.id, following: true },
      })
    } catch (err) {
      setFollowError(err instanceof Error ? err.message : 'Could not follow user')
      setFollowing(false)
    }
  }, [post, following, http])

  if (postError) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 6),
          cm.sp('py', 8),
          cm.when({ from: 'lg' }).sp('px', 10),
          cm.sp('mx', 'auto'),
          cm.w('full'),
          cm.maxW('3xl'),
          cm.textAlign('center'),
        )}
      >
        <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('extrabold'))}>
          {t('postDetail.notFoundTitle', {}, { defaultValue: 'Post not found' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 2))}>
          {postError.message}
        </p>
        <Link
          to="/feed"
          className={cm.cn(
            cm.display('inline-block'),
            cm.sp('mt', 6),
            cm.textDecoration('underline'),
          )}
        >
          {t('postDetail.backCta', {}, { defaultValue: 'Back to feed' })}
        </Link>
      </div>
    )
  }

  if (postLoading || !post) {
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
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('postDetail.loading', {}, { defaultValue: 'Loading post…' })}
        </p>
      </div>
    )
  }

  const cover = vividGradient(post.cover_index)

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
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('mb', 4),
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <Link
          to="/feed"
          className={cm.cn(
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
            arrow_back
          </span>
          {t('postDetail.backCta', {}, { defaultValue: 'Back to feed' })}
        </Link>
        <span aria-hidden="true">·</span>
        <span>{t('postDetail.eyebrow', {}, { defaultValue: 'Post' })}</span>
      </div>

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(8),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius({ rem: 2 }),
          cm.overflow('hidden'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
        )}
      >
        <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}>
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.aspectRatio('square'),
              cm.when({ from: 'lg' }).aspectRatio('auto'),
              cm.when({ from: 'lg' }).h('full'),
              cm.minH({ px: 480 }),
            )}
            style={{ background: cover }}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.pointerEvents('none'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textColor('white', 30),
                  cm.textSize({ px: 200 }),
                )}
              >
                photo
              </span>
            </div>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', 6),
                cm.offset('top', 6),
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.gap(1.5),
                cm.maxW({ percent: 60 }),
                cm.justifyContent('end'),
              )}
            >
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className={cm.cn(
                    cm.sp('px', 2.5),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.bgColor('surface', 20),
                    cm.backdropBlur('md'),
                    cm.textColor('white'),
                  )}
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(5),
            cm.display('flex'),
            cm.flexDirection('col'),
          )}
        >
          <header
            className={cm.cn(
              cm.sp('p', 5),
              cm.flex({ align: 'center', justify: 'between' }),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <Link
              to={`/profile/${post.author.handle}`}
              className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), 'group')}
            >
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
                style={{ background: vividGradient(post.author.cover_index) }}
                aria-hidden="true"
              >
                {post.author.display_name.charAt(0)}
              </span>
              <span className={cm.cn(cm.flex({ direction: 'col' }))}>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.when({ group: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {post.author.display_name}
                </span>
                <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  @{post.author.handle}
                  {post.location ? ` · ${post.location}` : ''}
                </span>
              </span>
            </Link>
            <button
              type="button"
              onClick={followAuthor}
              disabled={following}
              data-testid="follow-author"
              className={cm.cn(
                cm.sp('px', 3),
                cm.h(8),
                cm.cornerRadius('full'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
                cm.when({ on: 'disabled' }).bgColor('surface-container-high'),
                cm.when({ on: 'disabled' }).textColor('on-surface-variant'),
                cm.transition('colors'),
              )}
            >
              {following
                ? t('common.following', {}, { defaultValue: 'Following' })
                : t('common.follow', {}, { defaultValue: 'Follow' })}
            </button>
          </header>
          {followError && (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.textColor('error'),
              )}
            >
              {followError}
            </p>
          )}

          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <p className={cm.cn(cm.textSize('sm'), cm.lineHeight('relaxed'))}>
              <span className={cm.cn(cm.fontWeight('semibold'), cm.sp('mr', 1))}>
                @{post.author.handle}
              </span>
              {post.caption}
            </p>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('mt', 3))}>
              <button
                type="button"
                onClick={toggleLike}
                data-testid="like-button"
                aria-pressed={liked}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  liked ? cm.textColor('error') : cm.textColor('on-surface'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).textColor('error'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}
                  style={liked ? { fontVariationSettings: "'FILL' 1" } : undefined}
                >
                  favorite
                </span>
                <span data-testid="like-count" className={cm.cn(cm.tabularNumbers)}>
                  {fmtCount(likeCount)}
                </span>
              </button>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.tabularNumbers,
                )}
              >
                {fmtRelativeShort(post.posted_at)}
              </span>
            </div>
          </div>

          <ul
            id="comments"
            data-testid="comments-list"
            className={cm.cn(
              cm.flex1,
              cm.overflow('auto', 'y'),
              cm.divider('y'),
              cm.dividerColor('outline-variant', 40),
            )}
          >
            {commentsLoading && (comments ?? []).length === 0 && (
              <li
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('postDetail.commentsLoading', {}, { defaultValue: 'Loading comments…' })}
              </li>
            )}
            {!commentsLoading && (comments ?? []).length === 0 && (
              <li
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'postDetail.commentsEmpty',
                  {},
                  { defaultValue: 'No comments yet — be the first.' },
                )}
              </li>
            )}
            {(comments ?? []).map((c) => (
              <li
                key={c.id}
                className={cm.cn(cm.sp('p', 5), cm.flex({ align: 'start', gap: 'sm' }))}
              >
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.flexShrink(0),
                    cm.w(9),
                    cm.h(9),
                    cm.cornerRadius('full'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textColor('white'),
                    cm.fontWeight('extrabold'),
                    cm.textSize('sm'),
                    cm.shadow('sm'),
                  )}
                  style={{ background: vividGradient(c.author.cover_index) }}
                  aria-hidden="true"
                >
                  {c.author.display_name.charAt(0)}
                </span>
                <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                  <p className={cm.cn(cm.textSize('sm'), cm.lineHeight('relaxed'))}>
                    <Link
                      to={`/profile/${c.author.handle}`}
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.sp('mr', 1),
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                      )}
                    >
                      @{c.author.handle}
                    </Link>
                    {c.body}
                  </p>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'md' }),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.sp('mt', 1),
                      cm.tabularNumbers,
                    )}
                  >
                    <span>{fmtRelativeShort(c.posted_at)}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <form
            onSubmit={submitComment}
            className={cm.cn(
              cm.sp('p', 4),
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textColor('on-surface-variant'),
                cm.textSize({ px: 24 }),
              )}
            >
              mood
            </span>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              data-testid="comment-input"
              placeholder={t(
                'postDetail.commentPlaceholder',
                {},
                { defaultValue: 'Add a comment…' },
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
            <button
              type="submit"
              data-testid="comment-submit"
              disabled={posting || !draft.trim()}
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textColor('primary', 80),
                cm.when({ on: 'disabled' }).textColor('on-surface-variant'),
                cm.transition('colors'),
              )}
            >
              {posting
                ? t('common.postingEllipsis', {}, { defaultValue: 'Posting…' })
                : t('postDetail.post', {}, { defaultValue: 'Post' })}
            </button>
          </form>
          {composeError && (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('px', 5),
                cm.sp('pb', 2),
                cm.textColor('error'),
              )}
            >
              {composeError}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
