import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Gradient hero card — today's tracked time in 6xl-extrabold mono with
 * tabular-nums, frosted-glass billable pill, decorative blurred orbs,
 * and an inline SVG sparkline of the last 7 days.
 *
 * Translated from personal-finance's NetWorthCard.tsx.
 */

export interface TimerHeroCardProps {
  trackedToday: string
  billableToday: string
  trendPct: number
  weekly?: ReadonlyArray<number>
}

export function TimerHeroCard({
  trackedToday,
  billableToday,
  trendPct,
  weekly,
}: TimerHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const series = weekly && weekly.length > 0 ? weekly : [0, 0, 0, 0, 0, 0, 0]
  const max = Math.max(...series, 1)
  const points = series
    .map((v, i) => `${(i / Math.max(series.length - 1, 1)) * 400},${100 - (v / max) * 80}`)
    .join(' ')
  const positive = trendPct >= 0

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.minH({ px: 320 }),
        cm.sp('p', 6),
        cm.when({ from: 'sm' }).sp('p', 10),
        cm.gradientDirection('br'),
        cm.gradientFrom('blue-600'),
        cm.gradientVia('blue-700'),
        cm.gradientTo('emerald-600'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('blue-100', 80),
          )}
        >
          {t('timerHeroCard.title', {}, { defaultValue: 'Tracked today' })}
        </h2>
        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'md' }), cm.flexWrap('wrap'))}>
          <span
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'sm' }).textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.fontFamily('mono'),
              cm.tabularNumbers,
            )}
          >
            {t('timerHeroCard.tracked', { time: trackedToday }, { defaultValue: '{{time}}' })}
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
            <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
              {positive ? 'trending_up' : 'trending_down'}
            </span>
            {t(
              positive ? 'timerHeroCard.trendUp' : 'timerHeroCard.trendDown',
              { value: Math.abs(trendPct).toFixed(1) },
              { defaultValue: `${positive ? '+' : '-'}{{value}}% vs last week` },
            )}
          </span>
        </div>
        <p className={cm.cn(cm.sp('mt', 4), cm.textSize('sm'), cm.textColor('blue-50', 90))}>
          {t(
            'timerHeroCard.billableSubtitle',
            { amount: billableToday },
            { defaultValue: '{{amount}} billable so far · keep going' },
          )}
        </p>
      </div>

      <div
        className={cm.cn(
          cm.sp('mt', 8),
          cm.h(24),
          cm.w('full'),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <svg
          className={cm.cn(cm.w('full'), cm.h('full'))}
          viewBox="0 0 400 100"
          preserveAspectRatio="none"
        >
          <path d={`M0,100 L${points} L400,100 Z`} fill="white" opacity="0.18" />
          <polyline
            points={points}
            fill="none"
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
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
      ></div>
      <div
        className={cm.cn(
          cm.w(20),
          cm.h(20),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', 10),
          cm.offset('top', 10),
          cm.bgColor('emerald-300', 30),
          cm.blur('xl'),
        )}
      ></div>
    </div>
  )
}

export default TimerHeroCard
