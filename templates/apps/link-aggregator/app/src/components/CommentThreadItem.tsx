/**
 * Nested comment with depth-cycling indent border, collapse toggle,
 * tabular-nums karma, and per-comment vote cluster.
 *
 * Translated from blog/CommentItem*.tsx — adapted to support arbitrary
 * nesting depth and Cairn's color-cycling indent rule from DESIGN.md.
 */
import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { timeAgo } from './LinkPostCard.js'
import { VoteCluster, type VoteDirection } from './VoteCluster.js'

export interface CommentNode {
  id: string
  body: string
  author_id: string
  author_name?: string
  author_karma?: number
  parent_id: string | null
  points: number
  user_vote?: VoteDirection
  created_at: string
  children?: CommentNode[]
}

export interface CommentThreadItemProps {
  comment: CommentNode
  depth?: number
  onVote?: (id: string, next: VoteDirection) => void
  onReply?: (parentId: string) => void
}

const INDENT_COLORS = ['#6d28d9', '#ea580c', '#0d9488', '#d97706', '#6366f1']

export function CommentThreadItem({ comment, depth = 0, onVote, onReply }: CommentThreadItemProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [collapsed, setCollapsed] = useState(false)

  const indentColor = INDENT_COLORS[depth % INDENT_COLORS.length]
  const childCount = comment.children?.length ?? 0

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col' }))}
      style={{
        marginLeft: depth === 0 ? 0 : 24,
        borderLeft: depth === 0 ? 'none' : `2px solid ${indentColor}`,
        paddingLeft: depth === 0 ? 0 : 16,
      }}
    >
      <article
        className={cm.cn(
          cm.flex({ gap: 'sm' }),
          cm.sp('p', 3),
          cm.cornerRadius('lg'),
          cm.when({ on: 'hover' }).bgColor('primary', 5),
          cm.transition('colors'),
        )}
      >
        <VoteCluster
          score={comment.points}
          direction={comment.user_vote ?? null}
          size="sm"
          onVote={(next) => onVote?.(comment.id, next)}
        />
        <div
          className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.flexFactor(1), cm.minW(0))}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('xs'),
              cm.flexWrap('wrap'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.fontFamily('mono'),
                cm.textColor('outline'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              aria-label={
                collapsed
                  ? t('commentThreadItem.expand', {}, { defaultValue: 'Expand' })
                  : t('commentThreadItem.collapse', {}, { defaultValue: 'Collapse' })
              }
            >
              {collapsed ? '[+]' : '[–]'}
            </button>
            <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
              {comment.author_name || comment.author_id}
            </span>
            {typeof comment.author_karma === 'number' && (
              <span
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.roundedFull,
                  cm.fontWeight('semibold'),
                  cm.sp('py', 0.5),
                  cm.bgColor({ var: '--color-karma-light' }),
                  cm.textColor({ var: '--color-karma' }),
                  cm.tabularNumbers,
                )}
              >
                {t(
                  'commentThreadItem.karma',
                  { karma: comment.author_karma },
                  { defaultValue: '{{karma}} karma' },
                )}
              </span>
            )}
            <span className={cm.textColor('outline')}>·</span>
            <time dateTime={comment.created_at}>{timeAgo(comment.created_at)}</time>
            {collapsed && childCount > 0 && (
              <>
                <span className={cm.textColor('outline')}>·</span>
                <span className={cm.italic}>
                  {t(
                    'commentThreadItem.childCount',
                    { count: childCount },
                    { defaultValue: '{{count}} replies hidden' },
                  )}
                </span>
              </>
            )}
          </div>
          {!collapsed && (
            <>
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.textColor('on-surface'),
                  cm.lineHeight('relaxed'),
                  cm.whiteSpace('pre-wrap'),
                  cm.wordBreak('words'),
                )}
              >
                {comment.body}
              </p>
              {onReply && (
                <button
                  type="button"
                  onClick={() => onReply(comment.id)}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                    cm.w('fit'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>reply</span>
                  {t('common.reply', {}, { defaultValue: 'Reply' })}
                </button>
              )}
            </>
          )}
        </div>
      </article>
      {!collapsed &&
        comment.children?.map((child) => (
          <CommentThreadItem
            key={child.id}
            comment={child}
            depth={depth + 1}
            onVote={onVote}
            onReply={onReply}
          />
        ))}
    </div>
  )
}

export default CommentThreadItem
