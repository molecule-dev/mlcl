import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface LessonRecommendation {
  id: string
  title: string
  language: string
  flag: string
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
  durationMin: number
  lessonsRemaining: number
  progressPercent: number
  /** Material symbol name representing the lesson topic. */
  icon: string
  /** Optional accent — `primary` (default), `secondary`, `tertiary`, `info`. */
  tone?: 'primary' | 'secondary' | 'tertiary' | 'info'
}

const TONE_CHIP: Record<NonNullable<LessonRecommendation['tone']>, string> = {
  get primary() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-container', 40),
      getClassMap().textColor('primary'),
    )
  },
  get secondary() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary-container', 40),
      getClassMap().textColor('secondary'),
    )
  },
  get tertiary() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary-container', 40),
      getClassMap().textColor('tertiary'),
    )
  },
  get info() {
    return getClassMap().cn(
      getClassMap().bgColor('info-container', 40),
      getClassMap().textColor('info'),
    )
  },
}

const TONE_BAR: Record<NonNullable<LessonRecommendation['tone']>, string> = {
  get primary() {
    return getClassMap().cn(
      getClassMap().gradientFrom('primary'),
      getClassMap().gradientTo('primary-light'),
    )
  },
  get secondary() {
    return getClassMap().cn(
      getClassMap().gradientFrom('secondary'),
      getClassMap().gradientTo('secondary-light'),
    )
  },
  get tertiary() {
    return getClassMap().cn(
      getClassMap().gradientFrom('tertiary'),
      getClassMap().gradientTo('tertiary-container'),
    )
  },
  get info() {
    return getClassMap().cn(getClassMap().gradientFrom('info'), getClassMap().gradientTo('primary'))
  },
}

/**
 * Lesson card — left-accent colored bar, language flag emoji + level chip,
 * lesson title, progress dots ladder, gradient progress bar, single
 * "Continue" CTA. Hover-lifts on its translate.
 *
 * Translated from lms's CourseCard.tsx — image swapped for an icon chip,
 * decorative gradient progress bar kept, level chip treatment retained.
 */
export function LessonRecommendationCard({ lesson }: { lesson: LessonRecommendation }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tone = lesson.tone ?? 'primary'
  const dots = Array.from({ length: 5 }, (_, i) => i < Math.round(lesson.progressPercent / 20))

  return (
    <Link
      to={`/lessons/${lesson.id}`}
      className={cm.cn(
        cm.sp('p', 6),
        cm.cursorPointer,
        cm.display('block'),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('xl'),
        cm.when({ on: 'hover' }).translateY(-1),
        cm.transition('all'),
        'group',
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
      )}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 5))}>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <div
            className={cm.cn(
              cm.w(12),
              cm.h(12),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container'),
              cm.shadow('sm'),
              cm.when({ group: 'hover' }).scale(110),
              cm.transition('transform'),
              TONE_CHIP[tone],
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
              {lesson.icon}
            </span>
          </div>
          <div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span className={cm.cn(cm.textSize('base'), cm.sp('mr', 1))} aria-hidden="true">
                {lesson.flag}
              </span>
              {lesson.language}
            </p>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textPrimary,
                cm.sp('mt', 0.5),
              )}
            >
              {t('lessonCard.level', { level: lesson.level }, { defaultValue: 'Level {{level}}' })}
            </p>
          </div>
        </div>
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textColor('on-surface-variant'),
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.when({ group: 'hover' }).translateX(1),
            cm.transition('all'),
          )}
          aria-hidden="true"
        >
          arrow_forward
        </span>
      </div>

      <h3
        className={cm.cn(
          cm.textSize('lg'),
          cm.fontWeight('bold'),
          cm.sp('mb', 2),
          cm.lineHeight('snug'),
        )}
      >
        {lesson.title}
      </h3>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('mb', 4),
          cm.textSize('xs'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
            schedule
          </span>
          {t('lessonCard.duration', { min: lesson.durationMin }, { defaultValue: '{{min}} min' })}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {t(
            'lessonCard.remaining',
            { count: lesson.lessonsRemaining },
            { defaultValue: '{{count}} lessons left' },
          )}
        </span>
      </div>

      {/* Progress dots ladder */}
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.sp('mb', 3))}>
        {dots.map((filled, i) => (
          <span
            key={i}
            className={cm.cn(
              cm.h(2),
              cm.flexFactor(1),
              cm.cornerRadius('full'),
              cm.transition('all'),
              filled
                ? [cm.gradientDirection('r'), TONE_BAR[tone]].join(' ')
                : cm.bgColor('surface-container-high'),
            )}
          />
        ))}
      </div>

      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textPrimary,
          )}
        >
          {t(
            'lessonCard.progressPercent',
            { percent: lesson.progressPercent },
            { defaultValue: '{{percent}}% complete' },
          )}
        </span>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textColor('on-surface-variant'),
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          {t('lessonCard.continue', {}, { defaultValue: 'Continue →' })}
        </span>
      </div>
    </Link>
  )
}

export default LessonRecommendationCard
