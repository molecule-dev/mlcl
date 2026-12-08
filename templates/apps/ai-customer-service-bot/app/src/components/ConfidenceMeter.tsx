/**
 * Horizontal confidence-score meter — 6px pill with low→high gradient
 * fill. Used by KnowledgeBase article cards and ConversationDetail
 * AI suggestion panels.
 *
 * Pattern source: personal-finance progress meter + ai-chatbot-builder
 * BotAnalyticsKPICard.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ConfidenceMeterProps {
  /** 0-1 normalized confidence. */
  value: number
  /** Optional label override. */
  label?: string
  /** Hide the numeric percentage label on the right. */
  hideValue?: boolean
}

function ConfidenceMeter({ value, label, hideValue = false }: ConfidenceMeterProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const pct = Math.max(0, Math.min(1, value))
  const display = label ?? t('confidenceMeter.label', {}, { defaultValue: 'Confidence' })
  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 2 }))}>
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'baseline' }))}>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.letterSpacing('wide'),
            cm.textTransform('uppercase'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {display}
        </span>
        {!hideValue && (
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface'),
              cm.tabularNumbers,
            )}
          >
            {Math.round(pct * 100)}%
          </span>
        )}
      </div>
      <div
        className={cm.cn(
          cm.h(2),
          cm.w('full'),
          cm.roundedFull,
          cm.bgColor('surface-container-high'),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.h('full'),
            cm.roundedFull,
            cm.gradientDirection('r'),
            cm.gradientFrom({ var: '--color-confidence-low' }),
            cm.gradientVia({ var: '--color-confidence-mid' }),
            cm.gradientTo({ var: '--color-confidence-high' }),
            cm.transition('width'),
            cm.duration(500),
            cm.ease('out'),
          )}
          style={{ width: `${pct * 100}%` }}
        />
      </div>
    </div>
  )
}

export default ConfidenceMeter
export { ConfidenceMeter }
