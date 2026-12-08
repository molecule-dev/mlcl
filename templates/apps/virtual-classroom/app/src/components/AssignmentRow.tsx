import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Editorial row for an assignment list/table — status pill, course code,
 * due date, action button. Drops into a `divide-y` parent.
 *
 * Translated from personal-finance/AccountRecentTransactions.tsx (table row
 * pattern) + lms/AssignmentCard.tsx (status pill colour mapping).
 */
export type AssignmentStatus = 'submitted' | 'graded' | 'in-progress' | 'upcoming' | 'overdue'

export interface AssignmentRowProps {
  id?: string
  title?: string
  course?: string
  courseCode?: string
  dueLabel?: string
  status?: AssignmentStatus
  scoreLabel?: string
  weight?: number
}

const STATUS_TONE: Record<
  AssignmentStatus,
  { bg: string; text: string; iconBg: string; icon: string }
> = {
  submitted: {
    get bg() {
      return getClassMap().bgColor('success', 15)
    },
    get text() {
      return getClassMap().textColor('success')
    },
    get iconBg() {
      return getClassMap().bgColor('success', 20)
    },
    icon: 'task_alt',
  },
  graded: {
    get bg() {
      return getClassMap().bgColor('primary-container')
    },
    get text() {
      return getClassMap().textColor('on-primary-container')
    },
    get iconBg() {
      return getClassMap().bgColor('primary', 20)
    },
    icon: 'grading',
  },
  'in-progress': {
    get bg() {
      return getClassMap().bgColor('secondary', 15)
    },
    get text() {
      return getClassMap().textColor('secondary-dark')
    },
    get iconBg() {
      return getClassMap().bgColor('secondary', 20)
    },
    icon: 'edit_note',
  },
  upcoming: {
    get bg() {
      return getClassMap().bgColor('surface-container-high')
    },
    get text() {
      return getClassMap().textColor('on-surface-variant')
    },
    get iconBg() {
      return getClassMap().bgColor('surface-container-highest')
    },
    icon: 'schedule',
  },
  overdue: {
    get bg() {
      return getClassMap().bgColor('error', 15)
    },
    get text() {
      return getClassMap().textColor('error')
    },
    get iconBg() {
      return getClassMap().bgColor('error', 20)
    },
    icon: 'warning',
  },
}

export function AssignmentRow({
  id = 'demo-assignment-1',
  title,
  course,
  courseCode,
  dueLabel,
  status = 'in-progress',
  scoreLabel,
  weight = 15,
}: AssignmentRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const heading =
    title ?? t('assignmentRow.title', {}, { defaultValue: 'Lab report — Mitochondrial DNA' })
  const courseName = course ?? t('assignmentRow.course', {}, { defaultValue: 'Cell Biology I' })
  const code = courseCode ?? t('assignmentRow.courseCode', {}, { defaultValue: 'BIO 211' })
  const due = dueLabel ?? t('assignmentRow.due', {}, { defaultValue: 'Due Thu Nov 7 · 11:59 PM' })

  const tone = STATUS_TONE[status]
  const statusLabel =
    status === 'submitted'
      ? t('assignmentRow.statusSubmitted', {}, { defaultValue: 'Submitted' })
      : status === 'graded'
        ? t('assignmentRow.statusGraded', {}, { defaultValue: 'Graded' })
        : status === 'in-progress'
          ? t('assignmentRow.statusInProgress', {}, { defaultValue: 'Drafting' })
          : status === 'overdue'
            ? t('status.overdue', {}, { defaultValue: 'Overdue' })
            : t('status.upcoming', {}, { defaultValue: 'Upcoming' })

  return (
    <Link
      to={`/assignments/${id}`}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 4 }),
        cm.sp('p', 5),
        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
        cm.transition('colors'),
        'group',
      )}
      data-mol-id={`assignment-row-${id}`}
    >
      <div
        className={cm.cn(
          cm.h(12),
          cm.w(12),
          cm.cornerRadius('xl'),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.flexShrink(0),
          tone.iconBg,
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }), tone.text)}>
          {tone.icon}
        </span>
      </div>
      <div className={cm.cn(cm.flex1, cm.stack(1), cm.minW(0))}>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.bgColor('primary-container'),
              cm.textColor('on-primary-container'),
            )}
          >
            {code}
          </span>
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {courseName}
          </span>
        </div>
        <h3
          className={cm.cn(
            cm.textSize('base'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.transition('colors'),
            cm.textTruncate,
          )}
        >
          {heading}
        </h3>
        <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>{due}</span>
      </div>
      <div
        className={cm.cn(
          cm.stack(1),
          cm.alignItems('end'),
          cm.flexShrink(0),
          cm.display('hidden'),
          cm.when({ from: 'sm' }).display('flex'),
        )}
      >
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.cornerRadius('full'),
            tone.bg,
            tone.text,
          )}
        >
          {statusLabel}
        </span>
        <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {scoreLabel ??
            t(
              'assignmentRow.weight',
              { percent: weight },
              { defaultValue: 'Worth {{percent}}% of grade' },
            )}
        </span>
      </div>
      <span
        className={cm.cn(
          cm.iconGlyphFont,
          cm.textColor('on-surface-variant', 60),
          cm.when({ group: 'hover' }).textColor('primary'),
          cm.transition('colors'),
        )}
      >
        chevron_right
      </span>
    </Link>
  )
}

export default AssignmentRow
