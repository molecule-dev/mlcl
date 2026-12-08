import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface BiasIndicatorProps {
  /** -1 (far left) → 0 (center) → +1 (far right). */
  value: number
  /** "compact" → small badge with dot; "spectrum" → full horizontal scale. */
  variant?: 'compact' | 'spectrum'
  /** Render the spectrum without the trailing label text. */
  hideLabel?: boolean
}

const TONE_BG = [
  // -1.0 → -0.6 → ... → 1.0
  () => getClassMap().bgColor('blue-600'),
  () => getClassMap().bgColor('blue-400'),
  () => getClassMap().bgColor('slate-400'),
  () => getClassMap().bgColor('amber-400'),
  () => getClassMap().bgColor('red-500'),
] as const

function bucketFor(value: number): number {
  if (value <= -0.6) return 0
  if (value <= -0.2) return 1
  if (value < 0.2) return 2
  if (value < 0.6) return 3
  return 4
}

const BUCKET_LABELS = ['Left', 'Lean Left', 'Center', 'Lean Right', 'Right'] as const
const BUCKET_KEYS = ['left', 'leanLeft', 'center', 'leanRight', 'right'] as const

/**
 * Resolves a bias value to its bucket's i18n key + English fallback so
 * sibling surfaces (StoryDetail coverage pills, SourceDetail stat card)
 * share the exact same thresholds and translated labels as the indicator.
 * Render with `t(\`biasIndicator.\${key}\`, {}, { defaultValue: defaultLabel })`.
 */
export function biasBucket(value: number): {
  key: (typeof BUCKET_KEYS)[number]
  defaultLabel: (typeof BUCKET_LABELS)[number]
} {
  const bucket = bucketFor(Math.max(-1, Math.min(1, value)))
  return { key: BUCKET_KEYS[bucket], defaultLabel: BUCKET_LABELS[bucket] }
}

/**
 * Bias awareness indicator — Vantage's signature multi-source feature.
 * "compact" renders a labeled dot pill (used in story-list bylines), and
 * "spectrum" renders a horizontal scale with a triangular cursor (used on
 * story-detail and source-detail pages).
 *
 * No direct sibling translation — Vantage-specific to DESIGN.md's "Source
 * attribution and bias indicators" constraint. Visual treatment borrows
 * from the polished status-pill recipe (10px font-black uppercase, rounded
 * pill) used across crm/ActivityFeed and personal-finance status badges.
 */
export function BiasIndicator({ value, variant = 'compact', hideLabel }: BiasIndicatorProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const clamped = Math.max(-1, Math.min(1, value))
  const bucket = bucketFor(clamped)
  const label = t(
    `biasIndicator.${BUCKET_KEYS[bucket]}`,
    {},
    { defaultValue: BUCKET_LABELS[bucket] },
  )
  const cursorPct = ((clamped + 1) / 2) * 100

  if (variant === 'compact') {
    return (
      <span
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.sp('px', 2),
          cm.roundedFull,
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.bgColor('surface-container-low'),
          cm.textColor('on-surface-variant'),
        )}
        aria-label={t(
          'biasIndicator.ariaCompact',
          { label },
          { defaultValue: 'Average bias: {{label}}' },
        )}
      >
        <span
          className={cm.cn(cm.w(2), cm.h(2), cm.roundedFull, TONE_BG[bucket]())}
          aria-hidden="true"
        />
        {label}
      </span>
    )
  }

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.w('full'))}
      role="img"
      aria-label={t(
        'biasIndicator.ariaSpectrum',
        { label },
        { defaultValue: 'Source bias spectrum, average leans {{label}}' },
      )}
    >
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.h(2),
          cm.cornerRadius('full'),
          cm.overflow('hidden'),
          cm.gradientDirection('r'),
          cm.gradientFrom('blue-600'),
          cm.gradientVia('slate-300'),
          cm.gradientTo('red-500'),
        )}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', -1),
            cm.w(3),
            cm.h(4),
            cm.cornerRadius('sm'),
            cm.bgColor('on-surface'),
            cm.shadow('md'),
          )}
          style={{ left: `calc(${cursorPct}% - 6px)` }}
          aria-hidden="true"
        />
      </div>
      <div
        className={cm.cn(
          cm.flex({ justify: 'between' }),
          cm.textSize('xs'),
          cm.textColor('on-surface-variant'),
          cm.fontWeight('semibold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
        )}
      >
        <span>{t('biasIndicator.left', {}, { defaultValue: 'Left' })}</span>
        {!hideLabel && (
          <span className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('bold'))}>{label}</span>
        )}
        <span>{t('biasIndicator.right', {}, { defaultValue: 'Right' })}</span>
      </div>
    </div>
  )
}

export default BiasIndicator
