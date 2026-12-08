/**
 * Asymmetric-radius chat bubble — bot/user/agent variants per
 * DESIGN.md Components > Chat Bubble. The asymmetric corners
 * (4px on the speaker side, 16px elsewhere) are this app's signature
 * micro-detail and the hardest thing to get right by accident, so it
 * lives in a single component.
 *
 * Pattern source: team-chat ChatBody bubble shape, with the asymmetric
 * radius DESIGN.md spec for ai-customer-service-bot.
 */
import type { ReactNode } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type BubbleSpeaker = 'bot' | 'user' | 'agent'

interface ChatBubbleProps {
  speaker: BubbleSpeaker
  /** Display name above the bubble (e.g. "Sarah J. — Senior Agent"). */
  name?: string
  /** Avatar URL (or initials fallback if absent). */
  avatarUrl?: string
  /** Initials shown in the avatar circle when avatarUrl is missing. */
  initials?: string
  /** Localized timestamp label (e.g. "2 minutes ago"). */
  timestamp?: string
  children: ReactNode
}

const SPEAKER_BG: Record<BubbleSpeaker, string> = {
  get bot() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface'),
    )
  },
  get user() {
    return getClassMap().cn(getClassMap().bgColor('primary'), getClassMap().textColor('on-primary'))
  },
  get agent() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('primary-hover'),
    )
  },
}

const SPEAKER_RADIUS: Record<BubbleSpeaker, string> = {
  get bot() {
    return getClassMap().cornerRadii({
      'top-left': { px: 4 },
      'top-right': { px: 16 },
      'bottom-right': { px: 16 },
      'bottom-left': { px: 16 },
    })
  },
  get user() {
    return getClassMap().cornerRadii({
      'top-left': { px: 16 },
      'top-right': { px: 4 },
      'bottom-right': { px: 16 },
      'bottom-left': { px: 16 },
    })
  },
  get agent() {
    return getClassMap().cornerRadii({
      'top-left': { px: 4 },
      'top-right': { px: 16 },
      'bottom-right': { px: 16 },
      'bottom-left': { px: 16 },
    })
  },
}

function ChatBubble({ speaker, name, avatarUrl, initials, timestamp, children }: ChatBubbleProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isUser = speaker === 'user'

  return (
    <div
      className={cm.cn(
        cm.flex({ gap: 3 }),
        cm.maxW('[75%]'),
        isUser
          ? cm.cn(cm.alignSelf('end'), cm.flexDirection('row-reverse'))
          : cm.alignSelf('start'),
      )}
    >
      {avatarUrl ? (
        <img
          alt={t('chatBubble.avatarAlt', { speaker }, { defaultValue: '{{speaker}} avatar' })}
          src={avatarUrl}
          className={cm.cn(
            cm.w(8),
            cm.h(8),
            cm.roundedFull,
            cm.objectFit('cover'),
            cm.flexShrink(0),
          )}
        />
      ) : (
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(8),
            cm.h(8),
            cm.roundedFull,
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.flexShrink(0),
            isUser
              ? cm.cn(cm.bgColor('primary-container'), cm.textColor('on-primary-container'))
              : cm.cn(cm.bgColor('surface-container-high'), cm.textColor('on-surface-variant')),
          )}
        >
          {initials ?? (speaker === 'bot' ? 'AI' : '?')}
        </div>
      )}
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 1 }), cm.minW(0))}>
        {(name || timestamp) && (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              isUser ? cm.justifyContent('end') : cm.justifyContent('start'),
            )}
          >
            {name && (
              <span
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  speaker === 'agent' ? cm.textColor('primary-hover') : cm.textColor('on-surface'),
                )}
              >
                {name}
              </span>
            )}
            {timestamp && (
              <span className={cm.textColor({ var: '--color-text-muted' })}>· {timestamp}</span>
            )}
          </div>
        )}
        <div
          className={cm.cn(
            // The agent bubble carries the info accent bar; its name above is
            // already in that color.
            speaker === 'agent'
              ? cm.cn(cm.sp('pr', 4), cm.accentCard({ tone: 'info' }))
              : cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.lineHeight('relaxed'),
            SPEAKER_BG[speaker],
            SPEAKER_RADIUS[speaker],
          )}
        >
          {children}
        </div>
      </div>
    </div>
  )
}

export default ChatBubble
export { ChatBubble }
