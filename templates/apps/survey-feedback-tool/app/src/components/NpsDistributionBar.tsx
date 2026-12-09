/**
 * 0-10 NPS distribution strip — one cell per score, colored along the
 * detractor → passive → promoter gradient (DESIGN.md "NPS scale").
 * Each cell shows the score and the response count; the underlying
 * proportion is rendered as a fill height inside the cell.
 *
 * Bespoke chart for Gauge — translated from blog/ChartCard's inline-SVG
 * habit but rendered as flex cells so accessibility text stays readable.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface NpsDistributionBarProps {
  /** Counts at each score 0..10 (must be length 11). */
  counts: number[]
}

function npsToneFor(score: number): { bg: string; text: string } {
  // Saturated fills (the pastel *-light containers washed out against the
  // cell background); the score/count labels sit on a small surface chip so
  // they stay readable over either the fill or the pale cell.
  const cm = getClassMap()
  if (score <= 6)
    return { bg: cm.bgColor('error'), text: cm.textColor({ var: '--color-on-error-container' }) }
  if (score <= 8)
    return { bg: cm.bgColor('warning'), text: cm.textColor({ var: '--color-on-warning' }) }
  return { bg: cm.bgColor('success'), text: cm.textColor({ var: '--color-on-success-container' }) }
}

function npsLabelFor(score: number): string {
  if (score <= 6) return 'Detractor'
  if (score <= 8) return 'Passive'
  return 'Promoter'
}

function NpsDistributionBar({ counts }: NpsDistributionBarProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const max = Math.max(1, ...counts)

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 3 }))}>
      <div
        className={cm.cn(cm.flex({ gap: 1 }), cm.w('full'), cm.alignItems('stretch'))}
        role="list"
        aria-label={t(
          'npsDistributionBar.aria',
          {},
          { defaultValue: 'NPS distribution from 0 to 10' },
        )}
      >
        {counts.map((count, score) => {
          const tone = npsToneFor(score)
          const fillHeight = `${Math.max(8, (count / max) * 100)}%`
          return (
            <div
              key={score}
              role="listitem"
              className={cm.cn(
                cm.flex({ direction: 'col', justify: 'end', align: 'center' }),
                cm.flex1,
                cm.h({ rem: 8 }),
                cm.cornerRadius('md'),
                cm.bgColor('surface-secondary'),
                cm.position('relative'),
                cm.overflow('hidden'),
                cm.borderWidth(),
                cm.borderColor({ var: '--color-border' }),
              )}
              aria-label={t(
                'npsDistributionBar.cellAria',
                { score, count, label: npsLabelFor(score) },
                { defaultValue: '{{label}} score {{score}}: {{count}} responses' },
              )}
            >
              <div
                aria-hidden="true"
                className={cm.cn(cm.w('full'), tone.bg, cm.transition('all'), cm.duration(500))}
                style={{ height: fillHeight }}
              />
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'center', gap: 0 }),
                  cm.sp('py', 2),
                  cm.position('absolute'),
                  cm.inset(0, 'x'),
                  cm.offset('bottom', 0),
                  cm.zIndex(10),
                )}
              >
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    tone.text,
                    cm.cornerRadius('default'),
                    cm.bgColor('surface', 90),
                    cm.sp('px', 1),
                    cm.tabularNumbers,
                  )}
                >
                  {score}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('medium'),
                    tone.text,
                    cm.cornerRadius('default'),
                    cm.bgColor('surface', 90),
                    cm.sp('px', 1),
                    cm.tabularNumbers,
                  )}
                >
                  {count}
                </span>
              </div>
            </div>
          )
        })}
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
        )}
      >
        <span className={cm.cn(cm.textColor({ var: '--color-on-error' }))}>
          {t('npsDistributionBar.detractor', {}, { defaultValue: 'Detractor 0–6' })}
        </span>
        <span className={cm.cn(cm.textColor({ var: '--color-on-warning' }))}>
          {t('npsDistributionBar.passive', {}, { defaultValue: 'Passive 7–8' })}
        </span>
        <span className={cm.cn(cm.textColor({ var: '--color-on-success' }))}>
          {t('npsDistributionBar.promoter', {}, { defaultValue: 'Promoter 9–10' })}
        </span>
      </div>
    </div>
  )
}

export default NpsDistributionBar
export { NpsDistributionBar }
