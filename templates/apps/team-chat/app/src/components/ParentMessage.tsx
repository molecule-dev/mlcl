import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import ReactionButton from './ReactionButton.js'

export interface ParentMessageProps {
  message?: Record<string, unknown> | null
  author?: {
    name: string
    avatar: string
    avatarAlt: string
  }
  timestamp?: string
  content?: string
  reactions?: Array<{
    emoji: string
    count: number
    variant?: 'secondary' | 'tertiary' | 'default'
  }>
}

export default function ParentMessage(props: ParentMessageProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const message = props.message ?? null
  const fallbackAuthorName =
    (message?.author_name as string | undefined) ??
    (message?.user_name as string | undefined) ??
    undefined
  const fallbackAvatar =
    (message?.avatar as string | undefined) ??
    (message?.user_avatar as string | undefined) ??
    undefined
  const author =
    props.author ??
    (fallbackAuthorName
      ? {
          name: fallbackAuthorName,
          // Only a REAL stored avatar URL becomes an <img>; without one the
          // initials tile renders (the old ui-avatars.com fallback was an
          // external network fetch that broke offline and lagged first paint).
          avatar: fallbackAvatar,
          avatarAlt: fallbackAuthorName,
        }
      : undefined)
  const timestamp =
    props.timestamp ??
    (message?.created_at
      ? new Date(String(message.created_at)).toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        })
      : undefined)
  const content =
    props.content ??
    (message ? String(message.content ?? message.text ?? message.body ?? '') : undefined)
  const reactions = props.reactions ?? (message?.reactions as ParentMessageProps['reactions']) ?? []
  const [displayReactions, setDisplayReactions] = useState(reactions ?? [])
  const [activeReactionIndices, setActiveReactionIndices] = useState<Set<number>>(new Set())
  return (
    <section className={cm.cn('group', cm.position('relative'))}>
      <div className={cm.cn(cm.flex({ gap: 4 }))}>
        <div className={cm.cn(cm.shrink0)}>
          {author?.avatar ? (
            <img
              className={cm.cn(
                cm.w(12),
                cm.h(12),
                cm.cornerRadius('xl'),
                cm.objectFit('cover'),
                cm.shadow('sm'),
              )}
              src={author.avatar}
              alt={
                author?.avatarAlt ??
                t('parentMessage.avatarAlt', {}, { defaultValue: 'Author avatar' })
              }
            />
          ) : (
            <div
              className={cm.cn(
                cm.w(12),
                cm.h(12),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.cornerRadius('xl'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary-container'),
                cm.gradientTo('primary'),
                cm.textSize('base'),
                cm.fontWeight('bold'),
                cm.textColor('on-primary'),
                cm.shadow('sm'),
              )}
              aria-hidden="true"
            >
              {String(author?.name || 'U')
                .charAt(0)
                .toUpperCase()}
            </div>
          )}
        </div>
        <div className={cm.cn(cm.flex1, cm.minW(0))}>
          <div className={cm.cn(cm.flex({ align: 'baseline', gap: 2 }), cm.sp('mb', 1))}>
            <span className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
              {author?.name ??
                t('parentMessage.sampleAuthorName', {}, { defaultValue: 'Alex Chen' })}
            </span>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {timestamp ?? t('parentMessage.sampleTimestamp', {}, { defaultValue: '10:23 AM' })}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.sp('p', 4),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 10),
              cm.shadow('sm'),
            )}
          >
            <p className={cm.cn(cm.textColor('on-surface'), 'body-md', cm.lineHeight('relaxed'))}>
              {content ??
                t(
                  'parentMessage.sampleContent',
                  {},
                  {
                    defaultValue:
                      'Anyone know why the staging deploy failed? The pipeline log shows a timeout on the DB migration step.',
                  },
                )}
            </p>
          </div>
          <div className={cm.cn(cm.flex({ gap: 2 }), cm.sp('mt', 3))}>
            {displayReactions.map((r, i) => (
              <ReactionButton
                key={i}
                emoji={r.emoji}
                count={r.count}
                onClick={() => {
                  const isActive = activeReactionIndices.has(i)
                  setActiveReactionIndices((prev) => {
                    const next = new Set(prev)
                    if (isActive) next.delete(i)
                    else next.add(i)
                    return next
                  })
                  setDisplayReactions((prev) =>
                    prev.map((item, idx) =>
                      idx === i ? { ...item, count: item.count + (isActive ? -1 : 1) } : item,
                    ),
                  )
                }}
              />
            ))}
          </div>
        </div>
      </div>
      {/* Thread Connector Line */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', 6),
          cm.offset('top', 16),
          cm.offset('bottom', { px: -40 }),
          cm.w(0.5),
          cm.gradientDirection('b'),
          cm.gradientFrom('surface-container-high'),
          cm.gradientTo('transparent'),
        )}
      ></div>
    </section>
  )
}
export { ParentMessage }
