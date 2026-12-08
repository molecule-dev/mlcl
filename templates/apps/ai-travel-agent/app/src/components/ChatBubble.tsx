import type { ReactNode } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type Speaker = 'user' | 'assistant'

interface ChatBubbleProps {
  speaker: Speaker
  children: ReactNode
  /** Optional source pill, e.g. "Voice" or "Text". */
  source?: 'voice' | 'text'
  /** Optional duration string (mm:ss) shown beneath the bubble. */
  duration?: string
}

/**
 * ChatBubble — Wayfarer user/assistant message bubble.
 *
 * Renders the brand-specific corner-radius pattern (top-rounded with one
 * mirrored 4px corner indicating the speaker) and the optional "Voice" /
 * "Text" source pill. ClassMap-driven; raw Tailwind only for the gradient,
 * frosted backing, and asymmetric radii that ClassMap can't express.
 */
export function ChatBubble({ speaker, children, source, duration }: ChatBubbleProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isUser = speaker === 'user'
  const align = isUser
    ? cm.cn(cm.alignSelf('end'), cm.sp('ml', 'auto'))
    : cm.cn(cm.alignSelf('start'), cm.sp('mr', 'auto'))
  const bubble = isUser
    ? cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-dark'),
        cm.textColor('white'),
        cm.shadow('lg'),
        cm.shadowColor('primary', 30),
        cm.cornerRadius({ px: 20 }),
        cm.cornerRadius({ px: 4 }, 'bottom-right'),
        cm.maxW({ percent: 75 }),
      )
    : cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.bgColor('surface-secondary'),
        cm.textColor('foreground'),
        cm.borderWidth(),
        cm.borderColor('border'),
        cm.cornerRadius({ px: 20 }),
        cm.cornerRadius({ px: 4 }, 'bottom-left'),
        cm.maxW({ percent: 85 }),
      )
  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), align, cm.w('full'))}>
      <div className={bubble}>
        <div className={cm.cn(cm.textSize('base'), cm.lineHeight('relaxed'))}>{children}</div>
        {source ? (
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.sp('mt', 2),
              isUser
                ? cm.cn(cm.bgColor('surface', 90), cm.textColor('foreground'))
                : cm.cn(cm.bgColor('primary', 15), cm.textColor('primary')),
              cm.display('inline-block'),
              cm.sp('px', 2),
              cm.sp('py', 0.5),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {source === 'voice'
              ? t('chatBubble.source.voice', {}, { defaultValue: 'voice' })
              : t('chatBubble.source.text', {}, { defaultValue: 'text' })}
          </span>
        ) : null}
      </div>
      {duration ? (
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.textMuted,
            cm.tabularNumbers,
            isUser ? cm.cn(cm.textAlign('right')) : cm.cn(cm.textCenter, cm.textAlign('left')),
          )}
        >
          {duration}
        </span>
      ) : null}
    </div>
  )
}
