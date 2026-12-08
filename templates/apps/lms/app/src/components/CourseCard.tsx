import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type CourseCardProps = {
  continueTo?: string
  imageSeed?: string
  title?: string
  lessonsRemaining?: number
  progressPercent?: number
  levelLabel?: string
}

export function CourseCard({
  continueTo = '/course/demo-1',
  imageSeed: _imageSeed = 'CourseCard-1',
  title,
  lessonsRemaining = 4,
  progressPercent = 65,
  levelLabel,
}: CourseCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const resolvedTitle =
    title ?? t('courseCard.title', {}, { defaultValue: 'Advanced React Patterns' })
  const level = levelLabel ?? t('courseCard.level', {}, { defaultValue: 'INTERMEDIATE' })
  return (
    <div
      className={cm.cn(
        cm.w('[320px]'),
        cm.flexFactor('none'),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.overflow('hidden'),
        'group',
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
      )}
    >
      <div
        className={cm.cn(
          cm.h(40),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientVia('primary-container'),
          cm.gradientTo('tertiary'),
        )}
        aria-label={t('courseCard.imageAlt', {}, { defaultValue: 'Course thumbnail' })}
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.position('absolute'),
            cm.inset(0),
            cm.sp('m', 'auto'),
            cm.textColor('white', 80),
            cm.textSize({ px: 88 }),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
          )}
          data-icon="menu_book"
        >
          menu_book
        </span>
        <div
          className={cm.cn(cm.position('absolute'), cm.inset(0), cm.bgColor('on-surface', 10))}
        ></div>
        <div
          className={cm.cn(
            cm.sp('px', 2),
            cm.sp('py', 1),
            cm.fontWeight('bold'),
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('left', 3),
            cm.bgColor('surface', 90),
            cm.backdropBlur('md'),
            cm.cornerRadius('default'),
            cm.textSize({ px: 10 }),
          )}
        >
          {level}
        </div>
      </div>
      <div className={cm.sp('p', 6)}>
        <h3
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('lg'),
            cm.sp('mb', 2),
            cm.fontFamily('headline'),
            cm.lineHeight('tight'),
          )}
        >
          {resolvedTitle}
        </h3>
        <p className={cm.cn(cm.textSize('xs'), cm.sp('mb', 4), cm.textColor('on-surface-variant'))}>
          {t(
            'courseCard.lessonsRemaining',
            { count: lessonsRemaining },
            { defaultValue: '{{count}} lessons remaining' },
          )}
        </p>
        <div className={cm.cn(cm.stack(2), cm.sp('mb', 6))}>
          <div
            className={cm.cn(
              cm.flex({ justify: 'between' }),
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
            )}
          >
            <span className={cm.textPrimary}>
              {t(
                'courseCard.progressComplete',
                { percent: progressPercent },
                { defaultValue: '{{percent}}% Complete' },
              )}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.roundedFull,
              cm.w('full'),
              cm.h(1.5),
              cm.bgColor('surface-container-highest'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.h('full'),
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
              )}
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate(continueTo)}
          className={cm.cn(
            cm.button(),
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.w('full'),
            cm.textPrimary,
            cm.sp('py', 2.5),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('xl'),
            cm.when({ on: 'hover' }).bgColor('primary'),
            cm.when({ on: 'hover' }).textColor('on-primary'),
            cm.transition('all'),
          )}
          data-mol-id="btn-continue-1"
        >
          {t('common.continue', {}, { defaultValue: 'Continue' })}
        </button>
      </div>
    </div>
  )
}
export default CourseCard
