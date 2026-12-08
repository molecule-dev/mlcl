/**
 * Gradient hero card — total responses + change pill, with a small
 * sparkline preview. Used at the top of Surveys + the Landing-page
 * sample card.
 *
 * Translated from customer-support-chat InboxHeroCard / personal-finance
 * NetWorthCard with the Gauge indigo→coral palette and a NPS-flavored
 * value (responses today + average NPS this week).
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ResponsesHeroCardProps {
  /** Responses captured this week. */
  responsesThisWeek: number
  /** Pre-formatted change vs. last week (e.g. "+18% vs last week"). */
  changeLabel: string
  /** Average NPS score across active surveys (-100..100). */
  npsAverage: number
  /** Pre-formatted average completion time (e.g. "2m 41s"). */
  avgCompletion: string
}

function ResponsesHeroCard({
  responsesThisWeek,
  changeLabel,
  npsAverage,
  avgCompletion,
}: ResponsesHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const formatted = responsesThisWeek.toLocaleString()
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
        cm.minH({ px: 280 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('secondary'),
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
            cm.textSize('xs'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('white', 80),
          )}
        >
          {t('responsesHeroCard.title', {}, { defaultValue: 'Responses captured this week' })}
        </h2>
        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 4 }), cm.flexWrap('wrap'))}>
          <span
            className={cm.cn(
              cm.textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
            )}
          >
            {formatted}
          </span>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 1 }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
            )}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 16 }} aria-hidden="true">
              trending_up
            </span>
            {changeLabel}
          </span>
        </div>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 2),
            cm.textColor('white', 85),
            cm.maxW('md'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'responsesHeroCard.subtitle',
            { time: avgCompletion },
            {
              defaultValue:
                'Average response takes {{time}} — keep questions tight to keep momentum.',
            },
          )}
        </p>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between' }),
          cm.sp('mt', 8),
          cm.position('relative'),
          cm.zIndex(10),
          cm.flexWrap('wrap'),
          cm.gap(6),
        )}
      >
        <div className={cm.cn(cm.flex({ direction: 'col' }))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 70),
            )}
          >
            {t('responsesHeroCard.npsLabel', {}, { defaultValue: 'Average NPS' })}
          </span>
          <div className={cm.cn(cm.flex({ align: 'baseline', gap: 1 }), cm.sp('mt', 1))}>
            <span
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {npsAverage}
            </span>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('white', 80),
              )}
            >
              /100
            </span>
          </div>
        </div>
        <div className={cm.cn(cm.flex1, cm.h(20), cm.minW({ px: 200 }), cm.opacity(50))}>
          <svg
            className={cm.cn(cm.w('full'), cm.h('full'))}
            viewBox="0 0 400 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0,80 Q40,72 80,55 T160,40 T240,48 T320,28 T400,18 L400,100 L0,100 Z"
              fill="white"
              fillOpacity="0.3"
            />
            <path
              d="M0,80 Q40,72 80,55 T160,40 T240,48 T320,28 T400,18"
              fill="none"
              stroke="white"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
      <div
        aria-hidden="true"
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
        aria-hidden="true"
        className={cm.cn(
          cm.w(20),
          cm.h(20),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 8),
          cm.bgColor('surface', 15),
          cm.blur('xl'),
        )}
      />
    </div>
  )
}

export default ResponsesHeroCard
export { ResponsesHeroCard }
