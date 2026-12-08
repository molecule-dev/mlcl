import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_GRADIENT } from '../branding.js'

interface EngramHeroCardProps {
  /** Total questions answered today (or selected window). */
  questionsAnswered: number
  /** Optional change vs. prior period for the frosted-glass pill. */
  changePercent?: number
  /** Average top-1 relevance 0..100 — drives the inline accuracy line. */
  avgRelevance?: number
  /** Day-by-day series for the sparkline. Each value is a Q&A count. */
  history?: ReadonlyArray<{ date: string; count: number }>
}

function buildSparkline(history?: ReadonlyArray<{ date: string; count: number }>) {
  if (!history || history.length < 2) {
    return {
      fill: 'M0,80 L40,68 L80,72 L120,55 L160,60 L200,42 L240,50 L280,30 L320,38 L360,18 L400,28 L400,100 L0,100 Z',
      stroke: 'M0,80 L40,68 L80,72 L120,55 L160,60 L200,42 L240,50 L280,30 L320,38 L360,18 L400,28',
    }
  }
  const W = 400
  const H = 100
  const values = history.map((p) => p.count)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * W
    const y = H - ((v - min) / range) * (H * 0.85) - H * 0.1
    return [x, y]
  })
  const stroke = pts
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ')
  const fill = `${stroke} L${W},${H} L0,${H} Z`
  return { fill, stroke }
}

/**
 * Gradient hero card — large questions-answered number, frosted-glass change pill,
 * inline sparkline of daily query volume, decorative blurred orbs in the corners.
 *
 * Translated from ai-document-processor's ParcelaHeroCard (originally
 * personal-finance's NetWorthCard) — adapted for retrieval-volume framing
 * with relevance accuracy as the secondary metric.
 */
export function EngramHeroCard({
  questionsAnswered,
  changePercent,
  avgRelevance,
  history,
}: EngramHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const positive = (changePercent ?? 0) >= 0
  const paths = buildSparkline(history)

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
        cm.minH({ px: 320 }),
        cm.when({ from: 'lg' }).columnSpan(8),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
      style={{ background: BRAND_GRADIENT }}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('white', 75),
          )}
        >
          {t('engramHeroCard.title', {}, { defaultValue: 'Questions answered today' })}
        </h2>
        <div className={cm.flex({ align: 'baseline', gap: 'md' })}>
          <span
            className={cm.cn(
              cm.textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.tabularNumbers,
            )}
          >
            {questionsAnswered.toLocaleString()}
          </span>
          {typeof changePercent === 'number' ? (
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.roundedFull,
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                {positive ? 'trending_up' : 'trending_down'}
              </span>
              {t(
                'engramHeroCard.change',
                { sign: positive ? '+' : '', amount: Math.abs(changePercent).toFixed(1) },
                { defaultValue: '{{sign}}{{amount}}% vs yesterday' },
              )}
            </span>
          ) : null}
        </div>
        {typeof avgRelevance === 'number' ? (
          <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 4), cm.textColor('white', 80))}>
            {t(
              'engramHeroCard.relevance',
              { value: avgRelevance.toFixed(1) },
              { defaultValue: 'Avg top-1 relevance {{value}}% across cited answers' },
            )}
          </p>
        ) : null}
      </div>

      <div
        className={cm.cn(
          cm.sp('mt', 12),
          cm.h(24),
          cm.w('full'),
          cm.flex({ align: 'end' }),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <svg
          className={cm.cn(cm.w('full'), cm.h('full'))}
          viewBox="0 0 400 100"
          preserveAspectRatio="none"
        >
          <path d={paths.fill} fill="white" opacity="0.28" />
          <path d={paths.stroke} fill="none" stroke="white" strokeWidth="3" />
        </svg>
      </div>

      <div
        className={cm.cn(
          cm.w(80),
          cm.h(80),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
      />
      <div
        className={cm.cn(
          cm.w(20),
          cm.h(20),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', 10),
          cm.offset('top', 10),
          cm.bgColor('surface', 15),
          cm.blur('xl'),
        )}
      />
    </div>
  )
}
