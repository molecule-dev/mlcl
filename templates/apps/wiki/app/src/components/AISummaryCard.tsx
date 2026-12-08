import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * AI summary card — DESIGN.md "AI Summary Card" anatomy: indigo→amber
 * 4%-opacity gradient background, primary 30%-opacity hairline border,
 * sparkle icon header, secondary body text. Sits inline at the top of
 * PageView so readers see the gist before the article body.
 *
 * Translated from ai-chatbot-builder/SuggestionCard.tsx + applicant-tracking
 * AI summary box — same anatomy (sparkle eyebrow, gradient backdrop,
 * regenerate button) with editorial typography.
 */

export interface AISummaryCardProps {
  summary: string
  onRegenerate?: () => void
  isRegenerating?: boolean
}

export function AISummaryCard({ summary, onRegenerate, isRegenerating }: AISummaryCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <aside
      className={cm.cn(
        cm.sp('p', 5),
        cm.cornerRadius('xl'),
        cm.borderWidth(),
        cm.borderColor('primary', undefined, 30),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary', 5),
        cm.gradientVia('transparent'),
        cm.gradientTo('secondary', 5),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 3))}>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(7),
              cm.w(7),
              cm.cornerRadius('md'),
              cm.bgColor('primary', 15),
              cm.textColor('primary'),
            )}
            aria-hidden="true"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>auto_awesome</span>
          </span>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('aiSummaryCard.heading', {}, { defaultValue: 'AI summary' })}
          </span>
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 0),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('primary', 10),
              cm.textColor('primary'),
            )}
          >
            {t('aiSummaryCard.beta', {}, { defaultValue: 'Beta' })}
          </span>
        </div>
        {onRegenerate ? (
          <button
            type="button"
            onClick={onRegenerate}
            disabled={isRegenerating}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 2),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.h(7),
              cm.cornerRadius('md'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).bgColor('primary', 10),
              cm.when({ on: 'disabled' }).opacity(60),
              cm.transition('colors'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 14 }),
                isRegenerating ? cm.animation('spin') : '',
              )}
              aria-hidden="true"
            >
              refresh
            </span>
            {isRegenerating
              ? t('aiSummaryCard.regenerating', {}, { defaultValue: 'Summarizing…' })
              : t('aiSummaryCard.regenerate', {}, { defaultValue: 'Regenerate' })}
          </button>
        ) : null}
      </div>
      <p
        className={cm.cn(
          cm.textSize('sm'),
          cm.lineHeight('relaxed'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {summary}
      </p>
    </aside>
  )
}
