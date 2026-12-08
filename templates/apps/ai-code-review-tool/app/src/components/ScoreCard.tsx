import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ScoreBreakdown {
  /** Display label (already localised). */
  label: string
  /** Score 0-10. */
  value: number
}

interface ScoreCardProps {
  /** Overall AI score, 0-10. */
  score: number
  /** Optional category breakdown — bars rendered below the ring. */
  breakdown?: ReadonlyArray<ScoreBreakdown>
  /** Headline label above the score (default: "AI Quality Score"). */
  label?: string
  /** Optional subtitle line. */
  subtitle?: string
  /** Tighter layout for grid placement. */
  compact?: boolean
}

/**
 * Circular SVG progress ring + tabular-nums score + horizontal stacked
 * breakdown bars — driven by Refract's DESIGN.md "Score Card" recipe
 * (80px circle, 6px stroke, score-high/medium/low color mapping, 4px
 * stacked bars).
 *
 * Translated from personal-finance's NetWorthCard ring + project-
 * management's ProgressBar pattern, recoloured to Refract's
 * green/yellow/red score scale.
 */
export function ScoreCard({
  score,
  breakdown = [],
  label,
  subtitle,
  compact = false,
}: ScoreCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const radius = compact ? 28 : 36
  const stroke = compact ? 5 : 6
  const dim = (radius + stroke) * 2
  const circumference = 2 * Math.PI * radius
  const pct = Math.max(0, Math.min(1, score / 10))
  const offset = circumference * (1 - pct)
  const ringColor =
    score >= 8
      ? 'var(--color-score-high)'
      : score >= 5
        ? 'var(--color-score-mid)'
        : 'var(--color-score-low)'

  return (
    <article
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'md' }),
        cm.sp('p', compact ? 4 : 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 30),
      )}
    >
      <div className={cm.flex({ align: 'center', justify: 'between' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {label || t('scoreCard.label', {}, { defaultValue: 'AI Quality Score' })}
          </p>
          {subtitle ? (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 1),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('mono'),
              )}
            >
              {subtitle}
            </p>
          ) : null}
        </div>
        <div className={cm.position('relative')} style={{ width: dim, height: dim }}>
          <svg width={dim} height={dim} viewBox={`0 0 ${dim} ${dim}`} className={cm.rotate(-90)}>
            <circle
              cx={dim / 2}
              cy={dim / 2}
              r={radius}
              fill="none"
              stroke="var(--color-surface-variant)"
              strokeWidth={stroke}
            />
            <circle
              cx={dim / 2}
              cy={dim / 2}
              r={radius}
              fill="none"
              stroke={ringColor}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
            />
          </svg>
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
          >
            <span
              className={cm.cn(
                compact ? cm.textSize('lg') : cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.tabularNumbers,
              )}
              style={{ color: ringColor }}
            >
              {score.toFixed(1)}
            </span>
          </div>
        </div>
      </div>

      {breakdown.length > 0 ? (
        <ul className={cm.cn(cm.stack(2), cm.sp('mt', 2))}>
          {breakdown.map((b) => {
            const v = Math.max(0, Math.min(1, b.value / 10))
            const tint =
              b.value >= 8
                ? 'var(--color-score-high)'
                : b.value >= 5
                  ? 'var(--color-score-mid)'
                  : 'var(--color-score-low)'
            return (
              <li key={b.label}>
                <div className={cm.flex({ align: 'center', justify: 'between' })}>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {b.label}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.tabularNumbers,
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {/* Callers pass both 0-10 subscores and plain counts — don't
                        render counts with a fake ".0" decimal. */}
                    {Number.isInteger(b.value) ? String(b.value) : b.value.toFixed(1)}
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.h(1),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-variant'),
                    cm.overflow('hidden'),
                    cm.sp('mt', 1),
                  )}
                >
                  <div
                    className={cm.cn(cm.h('full'), cm.cornerRadius('full'))}
                    style={{ width: `${v * 100}%`, backgroundColor: tint }}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      ) : null}
    </article>
  )
}
