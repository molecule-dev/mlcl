import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface MasteryHeroCardProps {
  /** Cards mastered to date. */
  cardsMastered: number
  /** Total cards across all decks. */
  cardsTotal: number
  /** Hours studied this week. */
  hoursThisWeek: number
  /** Optional weekly history series — drives the SVG sparkline. */
  history?: ReadonlyArray<{ date: string; hours: number }>
}

/**
 * Gradient hero card for the dashboard — big mastery percentage in
 * 6xl-extrabold, frosted-glass weekly-hours pill, inline SVG area
 * sparkline of hours studied, decorative blurred orbs.
 *
 * Translated from banking-dashboard's BalanceHeroCard.tsx pattern, in
 * Koan's teal+cream palette and study-domain copy.
 */
export function MasteryHeroCard({
  cardsMastered,
  cardsTotal,
  hoursThisWeek,
  history,
}: MasteryHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const pct = cardsTotal === 0 ? 0 : Math.round((cardsMastered / cardsTotal) * 100)

  const sparklinePaths = (() => {
    if (!history || history.length < 2) {
      return {
        fill: 'M0,80 Q40,70 80,55 T160,40 T240,28 T320,20 T400,12 L400,100 L0,100 Z',
        stroke: 'M0,80 Q40,70 80,55 T160,40 T240,28 T320,20 T400,12',
      }
    }
    const W = 400
    const H = 100
    const values = history.map((p) => p.hours)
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
  })()

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
        cm.minH({ px: 320 }),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.textColor('white'),
      )}
      data-mol-id="mastery-hero-card"
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary-fixed', 80),
          )}
        >
          {t('masteryHeroCard.title', {}, { defaultValue: 'Overall Mastery' })}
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
            {pct}
            <span
              className={cm.cn(cm.textSize('3xl'), cm.sp('ml', 1), cm.textColor('primary-fixed'))}
            >
              %
            </span>
          </span>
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
              schedule
            </span>
            {t(
              'masteryHeroCard.weeklyHours',
              { hours: hoursThisWeek.toFixed(1) },
              { defaultValue: '{{hours}} hrs this week' },
            )}
          </span>
        </div>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 4),
            'serif-text',
            cm.italic,
            cm.textColor('primary-fixed', 80),
          )}
        >
          {t(
            'masteryHeroCard.cardsMastered',
            { mastered: cardsMastered.toLocaleString(), total: cardsTotal.toLocaleString() },
            { defaultValue: '{{mastered}} of {{total}} cards mastered' },
          )}
        </p>
      </div>

      {/* Mock area-chart sparkline */}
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
          <path d={sparklinePaths.fill} fill="white" opacity="0.3" />
          <path d={sparklinePaths.stroke} fill="none" stroke="white" strokeWidth="3" />
        </svg>
      </div>

      {/* Decorative blurred orbs */}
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
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.w(20),
          cm.h(20),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', 10),
          cm.offset('top', 10),
          cm.bgColor('primary-fixed', 20),
          cm.blur('xl'),
        )}
        aria-hidden="true"
      />
    </div>
  )
}
