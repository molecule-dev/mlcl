/**
 * Instructor avatar card — large round portrait, name, role/specialty,
 * stats triad (rating, students, courses). Used on Landing's "Learn from
 * the best" section, CourseDetail's instructor block, and InstructorProfile.
 *
 * Translated from lms's profile-style avatar treatment plus
 * personal-finance's editorial KPI rows into Lectura's purple palette.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type InstructorAvatarCardProps = {
  id: string
  name: string
  role: string
  bio?: string
  avgRating: number
  studentCount: number
  courseCount: number
  avatarSeed?: string
}

export function InstructorAvatarCard(props: InstructorAvatarCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const seed = props.avatarSeed ?? props.id
  const stats: Array<{ label: string; value: string }> = [
    {
      label: t('form.rating', {}, { defaultValue: 'Rating' }),
      value: props.avgRating.toFixed(1),
    },
    {
      label: t('instructorAvatarCard.students', {}, { defaultValue: 'Students' }),
      value:
        props.studentCount >= 1000
          ? `${(props.studentCount / 1000).toFixed(1)}K`
          : props.studentCount.toLocaleString(),
    },
    {
      label: t('instructorAvatarCard.courses', {}, { defaultValue: 'Courses' }),
      value: props.courseCount.toLocaleString(),
    },
  ]
  return (
    <Link
      to={`/instructors/${props.id}`}
      data-mol-id={`instructor-${props.id}`}
      className={cm.cn(
        cm.sp('p', 6),
        cm.flex({ direction: 'col', align: 'center' }),
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm
          .when({ on: 'hover' })
          .shadow({ x: 0, y: 12, blur: 32, color: { rgb: [75, 8, 201], alpha: 0.08 } }),
        cm.textAlign('center'),
        cm.transition('all'),
      )}
    >
      <div
        className={cm.cn(
          cm.w(32),
          cm.h(32),
          cm.cornerRadius('full'),
          cm.overflow('hidden'),
          cm.sp('mb', 5),
          cm.borderWidth(4),
          cm.borderColor('surface-container-lowest'),
          cm.shadow('sm'),
        )}
      >
        <img
          src={`https://i.pravatar.cc/256?u=${seed}`}
          alt={props.name}
          className={cm.cn(
            cm.w('full'),
            cm.h('full'),
            cm.objectFit('cover'),
            cm.when({ group: 'hover' }).scale(105),
            cm.transition('transform'),
            cm.duration(500),
          )}
        />
      </div>
      <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.textColor('on-surface'))}>
        {props.name}
      </h3>
      <p
        className={cm.cn(
          cm.textSize('sm'),
          cm.sp('mt', 1),
          cm.sp('mb', 4),
          cm.textColor('primary-container'),
          cm.fontWeight('medium'),
        )}
      >
        {props.role}
      </p>
      {props.bio && (
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mb', 5), cm.textColor('on-surface-variant'))}>
          {props.bio}
        </p>
      )}
      <div
        className={cm.cn(
          cm.flex({ justify: 'center' }),
          cm.w('full'),
          cm.sp('pt', 4),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 20),
          cm.gap(6),
        )}
      >
        {stats.map((s) => (
          <div key={s.label} className={cm.cn(cm.textAlign('center'))}>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {s.value}
            </p>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 1),
              )}
            >
              {s.label}
            </p>
          </div>
        ))}
      </div>
    </Link>
  )
}

export default InstructorAvatarCard
