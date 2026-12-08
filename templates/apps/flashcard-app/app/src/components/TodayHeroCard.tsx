/**
 * Gradient hero card — daily review status, streak flame, daily-goal progress
 * with inline SVG, decorative blurred orbs, frosted-glass streak pill.
 *
 * Translated from lms's WelcomeBanner.tsx and personal-finance's NetWorthCard.tsx.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface TodayHeroCardProps {
  date: string
  totalDue: number
  reviewedToday: number
  dailyGoal: number
  currentStreak: number
  motivationalMessage: string
  primaryDeckId?: string | null
}

export function TodayHeroCard({
  date,
  totalDue,
  reviewedToday,
  dailyGoal,
  currentStreak,
  motivationalMessage,
  primaryDeckId,
}: TodayHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const goalPct = dailyGoal > 0 ? Math.min(100, Math.round((reviewedToday / dailyGoal) * 100)) : 0
  const todayLabel = (() => {
    try {
      return new Date(date).toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      })
    } catch (_error) {
      // Date parsing failed — fall back to the raw date string as-is
      return date
    }
  })()
  const studyHref = primaryDeckId ? `/study/${primaryDeckId}` : '/decks'

  return (
    <section
      className={cm.cn(
        cm.sp('p', 10),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.shadow('xl'),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientVia('primary'),
        cm.gradientTo('primary-container'),
      )}
      data-mol-id="hero-today"
    >
      {/* Decorative blurred orbs */}
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -24),
          cm.offset('right', -16),
          cm.h(72),
          cm.w(72),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('3xl'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('left', -20),
          cm.h(80),
          cm.w(80),
          cm.cornerRadius('full'),
          cm.bgColor('tertiary', 40),
          cm.blur('3xl'),
        )}
      />
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.iconGlyphFont,
          cm.position('absolute'),
          cm.offset('bottom', -10),
          cm.offset('right', -8),
          cm.textSize({ px: 180 }),
          cm.textColor('white', 10),
          cm.userSelect('none'),
        )}
      >
        psychology
      </span>

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.flex({ direction: 'col', gap: 'lg' }),
        )}
      >
        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.3 }),
              cm.textColor('white', 80),
            )}
          >
            {t('todayHeroCard.eyebrow', { date: todayLabel }, { defaultValue: 'TODAY · {{date}}' })}
          </p>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              local_fire_department
            </span>
            {t(
              'todayHeroCard.streakBadge',
              { days: currentStreak },
              { defaultValue: '{{days}}-day streak' },
            )}
          </span>
        </div>

        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          <h1
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize('6xl'),
              cm.letterSpacing('tighter'),
              cm.lineHeight({ ratio: 1 }),
              cm.fontWeight('extrabold'),
            )}
          >
            {t(
              'todayHeroCard.dueValue',
              { count: totalDue },
              { defaultValue: '{{count}} cards due' },
            )}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.textColor('white', 85),
              cm.maxW('xl'),
              cm.italic,
            )}
          >
            {motivationalMessage}
          </p>
        </div>

        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
            cm.flexWrap('wrap'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xs' }),
              cm.minW({ px: 260 }),
              cm.flexFactor(1),
            )}
          >
            <div className={cm.flex({ align: 'center', justify: 'between' })}>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.25 }),
                  cm.textColor('white', 75),
                )}
              >
                {t('todayHeroCard.goalLabel', {}, { defaultValue: 'Daily goal' })}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('white', 90),
                )}
              >
                {t(
                  'todayHeroCard.goalProgress',
                  { reviewed: reviewedToday, goal: dailyGoal },
                  { defaultValue: '{{reviewed}} / {{goal}}' },
                )}
              </span>
            </div>
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.h(2),
                cm.w('full'),
                cm.overflow('hidden'),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 20),
              )}
            >
              <div
                className={cm.cn(
                  cm.h('full'),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 95),
                  cm.transition('all'),
                  cm.duration(500),
                )}
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </div>

          <Link
            to={studyHref}
            className={cm.cn(
              cm.sp('px', 8),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.textColor('primary'),
              cm.textSize('sm'),
              cm.shadow('lg'),
              cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
              cm.transition('transform'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
            data-mol-id="cta-study-now"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              play_arrow
            </span>
            {t('todayHeroCard.studyCta', {}, { defaultValue: 'Start studying' })}
          </Link>
        </div>
      </div>
    </section>
  )
}
