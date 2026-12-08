import type { ReactNode } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ConfidenceMeter } from './ConfidenceMeter.js'

interface AiVerdictPanelProps {
  decision: 'approve' | 'reject' | 'escalate'
  confidence: number
  reasoning?: string
  /** Detected categories (e.g. "harassment", "spam"). */
  categories?: string[]
  /** Concrete policy violations cited. */
  policyViolations?: string[]
  recommendedAction?: string
  /** Renderer for the reasoning markdown (caller supplies markdown bond). */
  renderReasoning?: (md: string) => ReactNode
  modelName?: string
  createdAt?: string
}

const DECISION_TONE: Record<
  AiVerdictPanelProps['decision'],
  { text: string; bg: string; accent: string; defaultLabel: string }
> = {
  approve: {
    get text() {
      return getClassMap().textColor('success')
    },
    get bg() {
      return getClassMap().bgColor('success-light')
    },
    accent: 'var(--color-emerald-500)',
    defaultLabel: 'Recommend approve',
  },
  reject: {
    get text() {
      return getClassMap().textColor('error')
    },
    get bg() {
      return getClassMap().bgColor('error-light')
    },
    accent: 'var(--color-red-500)',
    defaultLabel: 'Recommend reject',
  },
  escalate: {
    get text() {
      return getClassMap().textColor('purple-700')
    },
    get bg() {
      return getClassMap().bgColor('purple-50')
    },
    accent: 'var(--color-purple-500)',
    defaultLabel: 'Recommend escalate',
  },
}

/**
 * AI verdict + confidence + reasoning panel — anchors the right column of
 * ReviewDetail. Always shows confidence (DESIGN.md: "never hide uncertainty").
 */
export function AiVerdictPanel(props: AiVerdictPanelProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tone = DECISION_TONE[props.decision]
  return (
    <section
      className={cm.cn(
        cm.sp('p', 6),
        cm.stack(4),
        cm.accentCard({ tone: 'custom' }),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
      )}
      style={{ ['--mol-accent' as string]: tone.accent }}
      aria-labelledby="ai-verdict-heading"
    >
      <header className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.gap(3))}>
        <div>
          <p className={cm.cn(cm.accentCardLabel({ tone: 'custom' }), cm.fontFamily('label'))}>
            {t('aiVerdict.heading', {}, { defaultValue: 'AI Recommendation' })}
          </p>
          <h3
            id="ai-verdict-heading"
            className={cm.cn(
              cm.sp('mt', 1),
              cm.textSize('xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.fontFamily('headline'),
              tone.text,
            )}
          >
            {t(`aiVerdict.decision.${props.decision}`, {}, { defaultValue: tone.defaultLabel })}
          </h3>
        </div>
        <span
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.sp('px', 2.5),
            cm.sp('py', 1),
            cm.cornerRadius('full'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            tone.text,
            tone.bg,
          )}
        >
          {props.decision.toUpperCase()}
        </span>
      </header>

      <div>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.fontFamily('label'),
            cm.sp('mb', 2),
          )}
        >
          {t('aiVerdict.confidence', {}, { defaultValue: 'Confidence' })}
        </p>
        <ConfidenceMeter value={props.confidence} variant="detail" />
      </div>

      {props.categories && props.categories.length > 0 && (
        <div className={cm.cn(cm.display('flex'), cm.flexWrap('wrap'), cm.gap(2))}>
          {props.categories.map((cat) => (
            <span
              key={cat}
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.cornerRadius('full'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface-variant'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
              )}
            >
              {cat}
            </span>
          ))}
        </div>
      )}

      {props.reasoning && (
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.fontFamily('label'),
              cm.sp('mb', 2),
            )}
          >
            {t('aiVerdict.reasoning', {}, { defaultValue: 'Reasoning' })}
          </p>
          <div
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface'),
              cm.lineHeight('relaxed'),
            )}
          >
            {props.renderReasoning ? props.renderReasoning(props.reasoning) : props.reasoning}
          </div>
        </div>
      )}

      {props.policyViolations && props.policyViolations.length > 0 && (
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.fontFamily('label'),
              cm.sp('mb', 2),
            )}
          >
            {t('aiVerdict.policyViolations', {}, { defaultValue: 'Policy Violations' })}
          </p>
          <ul
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('error'),
              cm.listStyle('disc'),
              cm.sp('pl', 5),
              cm.spaceBetween(1, 'vertical'),
            )}
          >
            {props.policyViolations.map((v, i) => (
              <li key={i}>{v}</li>
            ))}
          </ul>
        </div>
      )}

      {props.recommendedAction && (
        <div
          className={cm.cn(
            cm.cornerRadius('md'),
            cm.bgColor('surface-container-low'),
            cm.sp('p', 3),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <strong className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('semibold'))}>
            {t('aiVerdict.action', {}, { defaultValue: 'Action:' })}
          </strong>{' '}
          {props.recommendedAction}
        </div>
      )}

      {(props.modelName || props.createdAt) && (
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.textColor('on-surface-variant'),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('surface-container'),
            cm.sp('pt', 3),
          )}
        >
          {props.modelName && (
            <span className={cm.cn(cm.fontFamily('mono'))}>{props.modelName}</span>
          )}
          {props.modelName && props.createdAt && <span className={cm.cn(cm.sp('mx', 2))}>·</span>}
          {props.createdAt && <span>{new Date(props.createdAt).toLocaleString()}</span>}
        </p>
      )}
    </section>
  )
}
