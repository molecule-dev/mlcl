import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Course catalog/library tile — image header, course code chip,
 * progress bar, gradient continue/enroll button.
 *
 * Translated from lms/CourseCard.tsx — same shape, recolored to
 * Aula's lavender + warm-orange accent palette.
 */
export interface CourseTileCardProps {
  id?: string
  title?: string
  code?: string
  instructor?: string
  level?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
  imageSeed?: string
  progressPercent?: number
  lessonsRemaining?: number
  enrolled?: boolean
}

export function CourseTileCard({
  id = 'demo-course-1',
  title,
  code,
  instructor,
  level = 'INTERMEDIATE',
  imageSeed = 'aula-course-1',
  progressPercent = 65,
  lessonsRemaining = 4,
  enrolled = true,
}: CourseTileCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const courseTitle =
    title ?? t('courseTileCard.title', {}, { defaultValue: 'Modern Macroeconomics' })
  const courseCode = code ?? t('courseTileCard.code', {}, { defaultValue: 'ECN 312' })
  const teacher =
    instructor ?? t('courseTileCard.instructor', {}, { defaultValue: 'Dr. Idris Halloway' })

  const levelLabel =
    level === 'BEGINNER'
      ? t('courseTileCard.levelBeginner', {}, { defaultValue: 'Beginner' })
      : level === 'ADVANCED'
        ? t('courseTileCard.levelAdvanced', {}, { defaultValue: 'Advanced' })
        : t('courseTileCard.levelIntermediate', {}, { defaultValue: 'Intermediate' })

  return (
    <article
      className={cm.cn(
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.overflow('hidden'),
        cm.when({ on: 'hover' }).shadow('xl'),
        cm.transition('all'),
        cm.duration(300),
        cm.when({ on: 'hover' }).translateY(-0.5),
      )}
      data-mol-id={`course-tile-${id}`}
    >
      <div className={cm.cn(cm.h(40), cm.position('relative'), cm.overflow('hidden'))}>
        <img
          alt={t('courseTileCard.imageAlt', {}, { defaultValue: 'Course thumbnail' })}
          src={`https://picsum.photos/seed/${imageSeed}/1200/800`}
          className={cm.cn(
            cm.w('full'),
            cm.h('full'),
            cm.objectFit('cover'),
            cm.transition('transform'),
            cm.duration(500),
            cm.when({ group: 'hover' }).scale(110),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.gradientDirection('t'),
            cm.gradientFrom('black', 55),
            cm.gradientVia('black', 10),
            cm.gradientTo('transparent'),
          )}
        ></div>
        <div
          className={cm.cn(
            cm.flex({ justify: 'between', align: 'start' }),
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('left', 3),
            cm.offset('right', 3),
          )}
        >
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 95),
              cm.backdropBlur('md'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {courseCode}
          </span>
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.bgColor('secondary', 90),
              cm.backdropBlur('md'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-secondary'),
            )}
          >
            {levelLabel}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 2 }),
            cm.position('absolute'),
            cm.offset('bottom', 3),
            cm.offset('left', 3),
            cm.offset('right', 3),
            cm.textColor('white'),
          )}
        >
          <div
            className={cm.cn(
              cm.h(7),
              cm.w(7),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 30),
              cm.backdropBlur('md'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
            )}
          >
            {teacher
              .split(' ')
              .map((p) => p[0])
              .slice(0, 2)
              .join('')}
          </div>
          <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'), cm.dropShadow())}>
            {teacher}
          </span>
        </div>
      </div>
      <div className={cm.cn(cm.sp('p', 6), cm.stack(4))}>
        <h3
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('bold'),
            cm.lineHeight('tight'),
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          {courseTitle}
        </h3>
        {enrolled ? (
          <>
            <div
              className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.textSize('xs'))}
            >
              <span className={cm.cn(cm.fontWeight('bold'), cm.textColor('primary'))}>
                {t(
                  'courseTileCard.progressComplete',
                  { percent: progressPercent },
                  { defaultValue: '{{percent}}% complete' },
                )}
              </span>
              <span className={cm.cn(cm.textColor('on-surface-variant'))}>
                {t(
                  'courseTileCard.lessonsRemaining',
                  { count: lessonsRemaining },
                  { defaultValue: '{{count}} lessons left' },
                )}
              </span>
            </div>
            <div
              className={cm.cn(
                cm.w('full'),
                cm.h(1.5),
                cm.cornerRadius('full'),
                cm.bgColor('surface-container-high'),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(
                  cm.h('full'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientVia('primary-dark'),
                  cm.gradientTo('secondary'),
                )}
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>
          </>
        ) : (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('snug'),
            )}
          >
            {t(
              'courseTileCard.preview',
              {},
              { defaultValue: 'Preview the syllabus, browse lectures, and request enrollment.' },
            )}
          </p>
        )}
        <Link
          to={`/courses/${id}`}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 2 }),
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.w('full'),
            cm.sp('py', 2.5),
            cm.cornerRadius('xl'),
            cm.bgColor('primary-container'),
            cm.textColor('on-primary-container'),
            cm.when({ on: 'hover' }).bgColor('primary'),
            cm.when({ on: 'hover' }).textColor('on-primary'),
            cm.transition('colors'),
          )}
          data-mol-id={`course-tile-cta-${id}`}
        >
          {enrolled
            ? t('courseTileCard.continue', {}, { defaultValue: 'Continue course' })
            : t('courseTileCard.enroll', {}, { defaultValue: 'View course' })}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>arrow_forward</span>
        </Link>
      </div>
    </article>
  )
}

export default CourseTileCard
