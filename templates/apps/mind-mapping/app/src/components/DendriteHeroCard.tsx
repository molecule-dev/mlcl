import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Gradient hero card — large primary metric (active maps) in 6xl-extrabold,
 * frosted-glass change pill, decorative blurred orbs, inline SVG branching
 * sparkline. The signature visual element of the Dendrite dashboard.
 *
 * Translated from personal-finance's NetWorthCard.tsx — same gradient,
 * orbs, and pill, with the sparkline reshaped into a branching tree to
 * match the mind-map domain.
 */

export interface DendriteHeroCardProps {
  totalMaps: number
  weeklyDelta?: number
  greetingName?: string
  callToActionHref?: string
}

// Time-of-day greetings (design: "Good morning, Alex") — literal fallbacks so
// translations and the doc scanner can see each variant.
const TIME_GREETINGS = {
  morning: {
    key: 'dendriteHero.greeting.morning',
    fallback: 'Good morning, {{name}}',
  },
  afternoon: {
    key: 'dendriteHero.greeting.afternoon',
    fallback: 'Good afternoon, {{name}}',
  },
  evening: {
    key: 'dendriteHero.greeting.evening',
    fallback: 'Good evening, {{name}}',
  },
} as const

export function DendriteHeroCard({
  totalMaps,
  weeklyDelta = 0,
  greetingName,
  callToActionHref = '/maps',
}: DendriteHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const positive = weeklyDelta >= 0
  const sign = positive ? '+' : ''
  // Time-of-day for the personal greeting (design: "Good morning, Alex").
  const hour = new Date().getHours()
  const timeOfDay = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'

  return (
    <section
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.textColor('on-primary'),
        cm.shadow('xl'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('3xl'),
        )}
        aria-hidden
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -24),
          cm.offset('top', -24),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
        aria-hidden
      />
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'xl' }),
          cm.sp('p', 10),
          cm.position('relative'),
          cm.when({ from: 'md' }).flexDirection('row'),
          cm.when({ from: 'md' }).alignItems('end'),
          cm.when({ from: 'md' }).justifyContent('between'),
        )}
      >
        <div className={cm.cn(cm.stack(4), cm.maxW('xl'))}>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.fontWeight('bold'),
              cm.alignSelf('start'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
            )}
          >
            <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
              auto_awesome
            </span>
            {greetingName
              ? t(
                  TIME_GREETINGS[timeOfDay].key,
                  { name: greetingName },
                  { defaultValue: TIME_GREETINGS[timeOfDay].fallback },
                )
              : t('dendriteHero.eyebrow', {}, { defaultValue: 'Today on the canvas' })}
          </span>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.when({ from: 'lg' }).textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.lineHeight({ ratio: 0.95 }),
            )}
          >
            {greetingName
              ? t(
                  'dendriteHero.greeting',
                  { name: greetingName },
                  { defaultValue: 'Branch new ideas, {{name}}' },
                )
              : t('dendriteHero.greetingAnon', {}, { defaultValue: 'Branch new ideas' })}
          </h2>
          <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-primary', 85))}>
            {t(
              'dendriteHero.subtitle',
              {},
              {
                defaultValue:
                  'Drag, connect, and let your thinking grow. Every spark is one node away from the next.',
              },
            )}
          </p>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
            <div className={cm.stack(1)}>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-primary', 70),
                )}
              >
                {t('dendriteHero.activeMaps', {}, { defaultValue: 'Active maps' })}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('6xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                )}
              >
                {totalMaps}
              </span>
            </div>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.cornerRadius('full'),
              )}
            >
              <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
                {positive ? 'trending_up' : 'trending_down'}
              </span>
              {t(
                'dendriteHero.weeklyChange',
                { sign, count: Math.abs(weeklyDelta) },
                { defaultValue: '{{sign}}{{count}} this week' },
              )}
            </span>
          </div>
          <div className={cm.flex({ gap: 'sm' })}>
            <Link
              to={callToActionHref}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.cornerRadius('xl'),
                cm.bgColor('on-primary'),
                cm.textColor('primary'),
                cm.shadow('md'),
                cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                cm.transition('transform'),
              )}
            >
              {t('dendriteHero.openMaps', {}, { defaultValue: 'Open my maps' })}
            </Link>
            <Link
              to="/templates"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface', 15),
                cm.backdropBlur('md'),
                cm.textColor('on-primary'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 30),
                cm.when({ on: 'hover' }).bgColor('surface', 25),
                cm.transition('colors'),
              )}
            >
              {t('common.browseTemplates', {}, { defaultValue: 'Browse templates' })}
            </Link>
          </div>
        </div>
        <svg
          viewBox="0 0 320 220"
          className={cm.cn(
            cm.position('relative'),
            cm.w('full'),
            cm.maxW({ px: 360 }),
            cm.when({ from: 'md' }).w(80),
          )}
          aria-hidden
        >
          <g stroke="rgba(255,255,255,0.45)" strokeWidth="2" fill="none">
            <path d="M160 110 C 110 80, 80 60, 40 50" />
            <path d="M160 110 C 210 80, 240 60, 280 50" />
            <path d="M160 110 C 110 140, 80 160, 40 170" />
            <path d="M160 110 C 210 140, 240 160, 280 170" />
            <path d="M160 110 C 160 80, 165 60, 165 30" />
            <path d="M160 110 C 160 140, 155 160, 155 190" />
          </g>
          <g fill="rgba(255,255,255,0.92)">
            <circle cx="160" cy="110" r="22" />
            <circle cx="40" cy="50" r="11" />
            <circle cx="280" cy="50" r="11" />
            <circle cx="40" cy="170" r="11" />
            <circle cx="280" cy="170" r="11" />
            <circle cx="165" cy="30" r="9" />
            <circle cx="155" cy="190" r="9" />
          </g>
        </svg>
      </div>
    </section>
  )
}

export default DendriteHeroCard
