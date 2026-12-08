/**
 * Enrolled course card — image with status pill, title + instructor,
 * progress bar with lessons-completed count, and contextual CTA.
 *
 * Translated from lms's CourseCard.tsx (progress + CTA layout)
 * for MyLearning + InstructorDashboard usage.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type EnrollmentStatus = 'in-progress' | 'completed' | 'not-started'

export type EnrolledCourseCardProps = {
  id: string
  title: string
  instructor: string
  lessonsTotal: number
  lessonsCompleted: number
  imageSeed?: string
  continueHref?: string
  certificateHref?: string
}

function statusFor(props: EnrolledCourseCardProps): EnrollmentStatus {
  if (props.lessonsCompleted === 0) return 'not-started'
  if (props.lessonsCompleted >= props.lessonsTotal) return 'completed'
  return 'in-progress'
}

export function EnrolledCourseCard(props: EnrolledCourseCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const status = statusFor(props)
  const percent =
    props.lessonsTotal === 0 ? 0 : Math.round((props.lessonsCompleted / props.lessonsTotal) * 100)
  const seed = props.imageSeed ?? `enrolled-${props.id}`
  const statusMeta: Record<EnrollmentStatus, { label: string; cls: string }> = {
    'in-progress': {
      label: t('status.inProgress', {}, { defaultValue: 'In progress' }),
      cls: cm.cn(cm.bgColor('secondary-container'), cm.textColor('on-secondary-container')),
    },
    completed: {
      label: t('common.completed', {}, { defaultValue: 'Completed' }),
      cls: cm.cn(cm.bgColor('primary'), cm.textColor('white')),
    },
    'not-started': {
      label: t('enrolledCourseCard.status.notStarted', {}, { defaultValue: 'Not started' }),
      cls: cm.cn(cm.bgColor('surface-container-highest'), cm.textColor('on-surface-variant')),
    },
  }
  const meta = statusMeta[status]
  return (
    <article
      className={cm.cn(
        'group',
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.overflow('hidden'),
        cm.shadow('sm'),
        cm
          .when({ on: 'hover' })
          .shadow({ x: 0, y: 12, blur: 32, color: { rgb: [75, 8, 201], alpha: 0.08 } }),
        cm.transition('all'),
        cm.duration(300),
      )}
      data-mol-id={`enrolled-course-${props.id}`}
    >
      <div
        className={cm.cn(cm.position('relative'), cm.aspectRatio('video'), cm.overflow('hidden'))}
      >
        <img
          alt={props.title}
          className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
          src={`https://picsum.photos/seed/${seed}/640/360`}
        />
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('left', 3),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.cornerRadius('full'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.shadow('sm'),
            meta.cls,
          )}
        >
          {status === 'completed' && (
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              verified
            </span>
          )}
          {meta.label}
        </span>
      </div>
      <div
        className={cm.cn(cm.sp('p', 6), cm.display('flex'), cm.flexDirection('col'), cm.flexGrow())}
      >
        <h3
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('lg'),
            cm.sp('mb', 1),
            cm.lineHeight('tight'),
            cm.textColor('on-surface'),
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          {props.title}
        </h3>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mb', 5),
            cm.textColor('primary-container'),
            cm.fontWeight('medium'),
          )}
        >
          {props.instructor}
        </p>
        <div className={cm.cn(cm.sp('mt', 'auto'))}>
          <div
            className={cm.cn(
              cm.flex({ justify: 'between' }),
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span>
              {t(
                'enrolledCourseCard.lessons',
                { done: props.lessonsCompleted, total: props.lessonsTotal },
                { defaultValue: '{{done}} of {{total}} lessons' },
              )}
            </span>
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>{percent}%</span>
          </div>
          <div
            className={cm.cn(
              cm.h(1.5),
              cm.w('full'),
              cm.bgColor('surface-container-highest'),
              cm.cornerRadius('full'),
              cm.overflow('hidden'),
              cm.sp('mb', 5),
            )}
          >
            <div
              className={cm.cn(
                cm.h('full'),
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.cornerRadius('full'),
                cm.transition('all'),
                cm.duration(500),
              )}
              style={{ width: `${percent}%` }}
            ></div>
          </div>
          {status === 'completed' ? (
            <Link
              to={props.certificateHref ?? `/my-learning/${props.id}/certificate`}
              data-mol-id="btn-certificate"
              className={cm.cn(
                cm.w('full'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.gap(2),
                cm.sp('py', 3),
                cm.cornerRadius('lg'),
                cm.fontWeight('bold'),
                cm.transition('colors'),
                cm.bgColor('secondary-fixed'),
                cm.textColor('on-secondary-fixed'),
                cm.when({ on: 'hover' }).bgColor('secondary-container'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                workspace_premium
              </span>
              {t(
                'enrolledCourseCard.downloadCertificate',
                {},
                { defaultValue: 'View certificate' },
              )}
            </Link>
          ) : status === 'not-started' ? (
            <Link
              to={props.continueHref ?? `/courses/${props.id}`}
              data-mol-id="btn-start"
              className={cm.cn(
                cm.w('full'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.sp('py', 3),
                cm.cornerRadius('lg'),
                cm.fontWeight('bold'),
                cm.bgColor('surface-container-high'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                cm.transition('colors'),
              )}
            >
              {t('enrolledCourseCard.startLearning', {}, { defaultValue: 'Start learning' })}
            </Link>
          ) : (
            <Link
              to={props.continueHref ?? `/courses/${props.id}`}
              data-mol-id="btn-continue"
              className={cm.cn(
                cm.w('full'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.sp('py', 3),
                cm.cornerRadius('lg'),
                cm.fontWeight('bold'),
                cm.bgColor('primary-container'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('common.continue', {}, { defaultValue: 'Continue' })}
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}

export default EnrolledCourseCard
