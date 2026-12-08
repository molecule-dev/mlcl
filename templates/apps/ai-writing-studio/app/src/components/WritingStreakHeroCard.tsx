import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Gradient hero card surfacing the writer's weekly streak: words written,
 * day-streak counter, frosted-glass pill, decorative blurred orbs and a
 * mock area-chart silhouette. Sits at the top of the Dashboard.
 *
 * Translated from personal-finance's NetWorthCard.tsx with Plume's
 * literary purple gradient and serif tagline.
 */
export interface WritingStreakHeroCardProps {
  /** Total words drafted this week. */
  wordsThisWeek: number
  /** Consecutive days with at least one writing session. */
  dayStreak: number
  /** Word change vs the previous week (signed integer). */
  wordsChange: number
  /** Writer's display name (used in the greeting). */
  writerName: string
}

export function WritingStreakHeroCard({
  wordsThisWeek,
  dayStreak,
  wordsChange,
  writerName,
}: WritingStreakHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const positive = wordsChange >= 0
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
        cm.minH({ px: 320 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-dark'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <p
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('white', 70),
          )}
        >
          {t(
            'writingStreakHeroCard.greeting',
            { name: writerName },
            { defaultValue: 'Good day, {{name}}' },
          )}
        </p>
        <h2
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.sp('mb', 6),
            cm.fontFamily('serif'),
            cm.italic,
            cm.textSize('2xl'),
            cm.textColor('white', 90),
          )}
        >
          {t(
            'writingStreakHeroCard.tagline',
            {},
            { defaultValue: 'A page a day keeps the muse engaged.' },
          )}
        </h2>
        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'md' }))}>
          <span
            className={cm.cn(
              cm.textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
            )}
          >
            {wordsThisWeek.toLocaleString()}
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
              'writingStreakHeroCard.change',
              { sign: positive ? '+' : '', amount: wordsChange.toLocaleString() },
              { defaultValue: '{{sign}}{{amount}} words' },
            )}
          </span>
        </div>
        <p className={cm.cn(cm.sp('mt', 2), cm.textSize('sm'), cm.textColor('white', 70))}>
          {t(
            'writingStreakHeroCard.subtitle',
            { count: dayStreak },
            { defaultValue: 'Words written this week — {{count}}-day streak' },
          )}
        </p>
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
        <div className={cm.cn(cm.h('full'), cm.w('full'), cm.opacity(30))}>
          <svg
            className={cm.cn(cm.w('full'), cm.h('full'))}
            viewBox="0 0 400 100"
            preserveAspectRatio="none"
          >
            <path d="M0,80 Q50,60 100,70 T200,30 T300,50 T400,10 L400,100 L0,100 Z" fill="white" />
            <path
              d="M0,80 Q50,60 100,70 T200,30 T300,50 T400,10"
              fill="none"
              stroke="white"
              strokeWidth="3"
            />
          </svg>
        </div>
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
          cm.bgColor('secondary', 30),
          cm.blur('xl'),
        )}
      />
    </div>
  )
}

export default WritingStreakHeroCard
