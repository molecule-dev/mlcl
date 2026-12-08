import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { GradeBadge, type GradeLetter } from './GradeBadge.js'

/**
 * Single assignment row — subject dot, title + due date, status pill,
 * optional grade badge. Hover lifts background to surface-container-low
 * for the editorial-list feel.
 *
 * Translated from personal-finance/ActivityRow.tsx (subject pill +
 * caption + right-aligned amount) with assignment-specific status
 * vocabulary from DESIGN.md (Due / Submitted / Graded / Missing).
 */
export type AssignmentStatus = 'due' | 'submitted' | 'graded' | 'missing'
export type AssignmentSubject =
  'math' | 'science' | 'english' | 'history' | 'art' | 'pe' | 'language' | 'other'

export interface AssignmentRowProps {
  id: string
  title: string
  course: string
  subject: AssignmentSubject
  dueLabel: string
  status: AssignmentStatus
  grade?: GradeLetter
  gradePercentage?: number
  href?: string
  overdue?: boolean
}

const SUBJECT_DOT: Record<AssignmentSubject, string> = {
  get math() {
    return getClassMap().bgColor('blue-500')
  },
  get science() {
    return getClassMap().bgColor('green-600')
  },
  get english() {
    return getClassMap().bgColor('violet-500')
  },
  get history() {
    return getClassMap().bgColor('amber-500')
  },
  get art() {
    return getClassMap().bgColor('pink-500')
  },
  get pe() {
    return getClassMap().bgColor('teal-500')
  },
  get language() {
    return getClassMap().bgColor('orange-500')
  },
  get other() {
    return getClassMap().bgColor('slate-400')
  },
}

const STATUS_TONE: Record<AssignmentStatus, string> = {
  get due() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get submitted() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get graded() {
    return getClassMap().cn(
      getClassMap().bgColor('violet-100'),
      getClassMap().textColor('violet-700'),
    )
  },
  get missing() {
    return getClassMap().cn(getClassMap().bgColor('rose-100'), getClassMap().textColor('error'))
  },
}

export function AssignmentRow(props: AssignmentRowProps) {
  const { id, href } = props
  const cm = getClassMap()
  const rowClass = cm.cn(
    cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.cornerRadius('xl'),
    cm.borderWidth(undefined, 'bottom'),
    cm.borderColor('outline-variant', undefined, 40),
    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
    cm.transition('colors'),
  )
  const dataMolId = `assignment-row-${id}`

  if (href) {
    return (
      <Link to={href} data-mol-id={dataMolId} className={rowClass}>
        <RowBody {...props} />
      </Link>
    )
  }
  return (
    <div data-mol-id={dataMolId} className={rowClass}>
      <RowBody {...props} />
    </div>
  )
}

function RowBody({
  title,
  course,
  subject,
  dueLabel,
  status,
  grade,
  gradePercentage,
  overdue,
}: AssignmentRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}>
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.w(2),
            cm.h(2),
            cm.roundedFull,
            cm.flexShrink(0),
            SUBJECT_DOT[subject],
          )}
        />
        <div className={cm.cn(cm.minW(0))}>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
              cm.textTruncate,
            )}
          >
            {title}
          </p>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.textTruncate,
            )}
          >
            {t(
              'assignmentRow.courseDue',
              { course, due: dueLabel },
              { defaultValue: '{{course}} · Due {{due}}' },
            )}
          </p>
        </div>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexShrink(0))}>
        {grade ? (
          <GradeBadge letter={grade} percentage={gradePercentage} size="sm" />
        ) : (
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              STATUS_TONE[status],
            )}
          >
            {overdue && status === 'due'
              ? t('status.overdue', {}, { defaultValue: 'Overdue' })
              : t(
                  `assignmentRow.status.${status}`,
                  {},
                  {
                    defaultValue:
                      status === 'due'
                        ? 'Due'
                        : status === 'submitted'
                          ? 'Submitted'
                          : status === 'graded'
                            ? 'Graded'
                            : 'Missing',
                  },
                )}
          </span>
        )}
      </div>
    </>
  )
}

export default AssignmentRow
