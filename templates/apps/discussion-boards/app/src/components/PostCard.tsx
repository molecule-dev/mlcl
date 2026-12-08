/**
 * Post / reply card — author sidebar (avatar, username, reputation, role,
 * join date) on the left, body + action bar on the right. Body uses the
 * Georgia serif markdown family per DESIGN.md; action bar exposes reply,
 * quote, upvote, bookmark, flag, and (for moderators) pin/lock controls.
 *
 * Translated from personal-finance's AccountRecentTransactions row + the
 * DESIGN.md "Post / Reply" spec.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ReputationBadge, type ReputationTier } from './ReputationBadge.js'

interface PostCardProps {
  id: string
  isOriginalPost?: boolean
  body: string
  createdAt: string
  editedAt?: string
  author: {
    username: string
    displayName?: string
    avatarUrl?: string
    reputation: number
    tier?: ReputationTier
    role?: 'member' | 'moderator' | 'admin'
    joinedAt?: string
    postCount?: number
  }
  upvotes: number
  hasUpvoted?: boolean
  bookmarked?: boolean
  flagged?: boolean
  isSolution?: boolean
  onReply?: () => void
  onQuote?: () => void
  onUpvote?: () => void
  onBookmark?: () => void
  onFlag?: () => void
  onMarkSolution?: () => void
}

const formatJoinDate = (iso?: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
}

const formatPostedAt = (iso: string) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function PostCard({
  isOriginalPost = false,
  body,
  createdAt,
  editedAt,
  author,
  upvotes,
  hasUpvoted = false,
  bookmarked = false,
  flagged = false,
  isSolution = false,
  onReply,
  onQuote,
  onUpvote,
  onBookmark,
  onFlag,
  onMarkSolution,
}: PostCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const initials = (author.displayName ?? author.username).slice(0, 2).toUpperCase()
  return (
    <article
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'lg' }),
        cm.sp('p', 6),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.when({ from: 'md' }).flexDirection('row'),
        isSolution
          ? cm.cn(
              cm.borderColor('emerald-300', undefined, 60),
              cm.ring(1),
              cm.ringColor('emerald-200', 60),
              cm.bgColor('success-light', 40),
            )
          : isOriginalPost
            ? cm.cn(
                cm.borderColor('primary', undefined, 30),
                cm.shadow('sm'),
                cm.shadowColor('primary', 5),
              )
            : cm.borderColor('outline-variant', undefined, 30),
      )}
    >
      <aside
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
          cm.textCenter,
          cm.flexShrink(0),
          cm.when({ from: 'md' }).w(40),
        )}
      >
        <div
          className={cm.cn(
            cm.w(12),
            cm.h(12),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.fontWeight('bold'),
            cm.roundedFull,
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-dark'),
            cm.textColor('white'),
            cm.textSize('base'),
            cm.shadow('md'),
            cm.shadowColor('primary', 30),
          )}
        >
          {author.avatarUrl ? (
            <img
              src={author.avatarUrl}
              alt=""
              className={cm.cn(
                cm.h('full'),
                cm.w('full'),
                cm.cornerRadius('full'),
                cm.objectFit('cover'),
              )}
            />
          ) : (
            initials
          )}
        </div>
        <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'), cm.textColor('on-surface'))}>
          {`@${author.username}`}
        </p>
        {author.displayName && author.displayName !== author.username && (
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {author.displayName}
          </p>
        )}
        <ReputationBadge score={author.reputation} tier={author.tier} showScore />
        {author.role === 'moderator' || author.role === 'admin' ? (
          <span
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
              cm.bgColor({ var: '--color-moderator-light' }),
              cm.textColor({ var: '--color-moderator' }),
              cm.ring(1),
              cm.ringColor({ var: '--color-moderator' }, 30),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden>
              shield
            </span>
            {t(
              `postCard.role.${author.role}`,
              {},
              { defaultValue: author.role === 'admin' ? 'Admin' : 'Moderator' },
            )}
          </span>
        ) : null}
        {author.joinedAt && (
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'postCard.joinedAt',
              { date: formatJoinDate(author.joinedAt) },
              { defaultValue: 'Joined {{date}}' },
            )}
          </p>
        )}
        {typeof author.postCount === 'number' && (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.tabularNumbers,
            )}
          >
            {t(
              'postCard.postCount',
              { count: author.postCount.toLocaleString() },
              { defaultValue: '{{count}} posts' },
            )}
          </p>
        )}
      </aside>
      <div className={cm.cn(cm.flex1, cm.stack(4), cm.minW(0))}>
        <header
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
            cm.flexWrap('wrap'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
            {isOriginalPost && (
              <span
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.sp('py', 0.5),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary'),
                )}
              >
                {t('postCard.originalPost', {}, { defaultValue: 'Original Post' })}
              </span>
            )}
            {isSolution && (
              <span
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
                  cm.bgColor('success-light'),
                  cm.textColor('success'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden>
                  check_circle
                </span>
                {t('postCard.solution', {}, { defaultValue: 'Solution' })}
              </span>
            )}
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {formatPostedAt(createdAt)}
              {editedAt && (
                <span
                  className={cm.cn(cm.italic, cm.sp('ml', 1), cm.textColor('on-surface-variant'))}
                >
                  {t('postCard.edited', {}, { defaultValue: '(edited)' })}
                </span>
              )}
            </span>
          </div>
        </header>
        <div
          className={cm.cn(
            cm.appStyle('prose'),
            cm.maxW('none'),
            cm.textColor('on-surface'),
            cm.lineHeight({ ratio: 1.75 }),
          )}
          style={{ fontFamily: 'var(--mol-font-serif, Georgia, serif)' }}
        >
          {body.split('\n\n').map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <footer
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.flexWrap('wrap'),
            cm.sp('pt', 2),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 30),
          )}
        >
          {/* Action buttons render only when a handler is wired — an
              unclickable control is worse than no control. */}
          {onUpvote && (
            <button
              type="button"
              onClick={onUpvote}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textSize('xs'),
                cm.transition('colors'),
                cm.minH(10),
                cm.when({ from: 'md' }).minH(0),
                hasUpvoted
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.bgColor('surface-container'),
                      cm.when({ on: 'hover' }).bgColor('primary', 10),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                    ),
              )}
              aria-pressed={hasUpvoted}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden>
                arrow_upward
              </span>
              <span className={cm.tabularNumbers}>{upvotes}</span>
            </button>
          )}
          {onReply && (
            <button
              type="button"
              onClick={onReply}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.borderWidth(),
                cm.borderColor('transparent'),
                cm.transition('colors'),
                cm.minH(10),
                cm.when({ from: 'md' }).minH(0),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden>
                reply
              </span>
              {t('common.reply', {}, { defaultValue: 'Reply' })}
            </button>
          )}
          {onQuote && (
            <button
              type="button"
              onClick={onQuote}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.borderWidth(),
                cm.borderColor('transparent'),
                cm.transition('colors'),
                cm.minH(10),
                cm.when({ from: 'md' }).minH(0),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden>
                format_quote
              </span>
              {t('postCard.quote', {}, { defaultValue: 'Quote' })}
            </button>
          )}
          {onBookmark && (
            <button
              type="button"
              onClick={onBookmark}
              aria-pressed={bookmarked}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textSize('xs'),
                cm.transition('colors'),
                cm.borderWidth(),
                cm.borderColor('transparent'),
                cm.minH(10),
                cm.when({ from: 'md' }).minH(0),
                bookmarked
                  ? cm.cn(cm.textColor('warning'), cm.bgColor('warning-light'))
                  : cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                      cm.when({ on: 'hover' }).textColor('warning'),
                    ),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden>
                {bookmarked ? 'bookmark' : 'bookmark_border'}
              </span>
              {t('common.save', {}, { defaultValue: 'Save' })}
            </button>
          )}
          {onMarkSolution && (
            <button
              type="button"
              onClick={onMarkSolution}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textSize('xs'),
                cm.textColor('success'),
                cm.when({ on: 'hover' }).bgColor('success-light'),
                cm.borderWidth(),
                cm.borderColor('transparent'),
                cm.transition('colors'),
                cm.minH(10),
                cm.when({ from: 'md' }).minH(0),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden>
                task_alt
              </span>
              {t('postCard.markSolution', {}, { defaultValue: 'Mark solution' })}
            </button>
          )}
          <span className={cm.cn(cm.flex1)} />
          {onFlag && (
            <button
              type="button"
              onClick={onFlag}
              disabled={flagged}
              aria-pressed={flagged}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textSize('xs'),
                cm.borderWidth(),
                cm.borderColor('transparent'),
                cm.transition('colors'),
                cm.minH(10),
                cm.when({ from: 'md' }).minH(0),
                flagged
                  ? cm.cn(cm.textColor('error'), cm.bgColor('error-light'), cm.cursor('default'))
                  : cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('error'),
                      cm.when({ on: 'hover' }).bgColor('error-light'),
                    ),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden>
                flag
              </span>
              {flagged
                ? t('postCard.flagged', {}, { defaultValue: 'Flagged' })
                : t('postCard.flag', {}, { defaultValue: 'Flag' })}
            </button>
          )}
        </footer>
      </div>
    </article>
  )
}

export default PostCard
