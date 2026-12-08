/**
 * Asymmetric-radius chat bubble — agent / customer / bot / note variants
 * per DESIGN.md "Chat Bubble" specs. The asymmetric corner
 * (4px on the speaker side, 16px elsewhere) is the brand's signature
 * micro-detail.
 *
 * Translated from ai-customer-service-bot ChatBubble, retuned for the
 * Liaison violet palette + the additional "note" (internal) variant.
 */
import type { ReactNode } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type BubbleSpeaker = 'agent' | 'customer' | 'bot' | 'note'

interface ChatBubbleProps {
  speaker: BubbleSpeaker
  /** Display name above the bubble (e.g. "Sarah J. — Senior Agent"). */
  name?: string
  /** Localized timestamp label (e.g. "2 minutes ago"). */
  timestamp?: string
  /** Initials shown in the avatar circle (defaults to first two letters of name). */
  initials?: string
  children: ReactNode
}

const BUBBLE_BG: Record<BubbleSpeaker, string> = {
  get agent() {
    return getClassMap().cn(getClassMap().bgColor('surface-hover'), getClassMap().textColor('text'))
  },
  get customer() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-border-secondary' }),
      getClassMap().textColor('text'),
    )
  },
  get bot() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-bot-bubble-bg' }),
      getClassMap().textColor({ var: '--color-bot-bubble-text' }),
    )
  },
  get note() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-note-bg' }),
      getClassMap().textColor({ var: '--color-note-text' }),
      getClassMap().borderWidth(),
      getClassMap().borderStyle('dashed'),
      getClassMap().borderColor({ var: '--color-note-border' }),
      getClassMap().italic,
    )
  },
}

const BUBBLE_RADIUS: Record<BubbleSpeaker, string> = {
  get agent() {
    return getClassMap().cornerRadii({
      'top-left': { px: 4 },
      'top-right': { px: 16 },
      'bottom-right': { px: 16 },
      'bottom-left': { px: 16 },
    })
  },
  get customer() {
    return getClassMap().cornerRadii({
      'top-left': { px: 16 },
      'top-right': { px: 4 },
      'bottom-right': { px: 16 },
      'bottom-left': { px: 16 },
    })
  },
  get bot() {
    return getClassMap().cornerRadii({
      'top-left': { px: 4 },
      'top-right': { px: 16 },
      'bottom-right': { px: 16 },
      'bottom-left': { px: 16 },
    })
  },
  get note() {
    return getClassMap().cornerRadius('md')
  },
}

const AVATAR_BG: Record<BubbleSpeaker, string> = {
  get agent() {
    return getClassMap().cn(getClassMap().bgColor('primary'), getClassMap().textColor('white'))
  },
  get customer() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-border-secondary' }),
      getClassMap().textColor('text'),
    )
  },
  get bot() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-bot-accent' }),
      getClassMap().textColor('white'),
    )
  },
  get note() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-note-avatar-bg' }),
      getClassMap().textColor({ var: '--color-note-text' }),
    )
  },
}

function ChatBubble({ speaker, name, timestamp, initials, children }: ChatBubbleProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isCustomer = speaker === 'customer'
  const isNote = speaker === 'note'
  const initialsFallback =
    initials ??
    name
      ?.split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() ??
    (speaker === 'bot' ? 'AI' : '?')

  if (isNote) {
    return (
      <div
        className={cm.cn(
          cm.flex({ align: 'start', gap: 2 }),
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.maxW('xl'),
          cm.mxAuto,
          cm.textSize('xs'),
          BUBBLE_BG.note,
          BUBBLE_RADIUS.note,
        )}
      >
        <span aria-hidden="true" className="material-symbols-outlined" style={{ fontSize: 14 }}>
          lock
        </span>
        <span className={cm.cn(cm.fontWeight('medium'))}>
          {t('chatBubble.internalNoteLabel', {}, { defaultValue: 'Internal note' })}: {children}
        </span>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ gap: 3 }),
        cm.maxW('[75%]'),
        isCustomer
          ? cm.cn(cm.alignSelf('end'), cm.flexDirection('row-reverse'))
          : cm.alignSelf('start'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w(8),
          cm.h(8),
          cm.roundedFull,
          cm.fontWeight('bold'),
          cm.textSize('xs'),
          cm.flexShrink(0),
          AVATAR_BG[speaker],
        )}
      >
        {initialsFallback}
      </div>
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 1 }), cm.minW(0))}>
        {(name || timestamp) && (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              isCustomer ? cm.justifyContent('end') : cm.justifyContent('start'),
            )}
          >
            {name && (
              <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                {name}
              </span>
            )}
            {timestamp && <span>· {timestamp}</span>}
          </div>
        )}
        <div
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.lineHeight('relaxed'),
            BUBBLE_BG[speaker],
            BUBBLE_RADIUS[speaker],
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
