import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface AssignmentCardData {
  id: string
  course_id: string
  title: string
  description?: string | null
  due_date?: string | null
  type?: string | null
  courseName?: string | null
  status?: 'overdue' | 'upcoming' | 'submitted' | 'graded'
  score?: number | null
  maxScore?: number | null
}

const STATUS_LABELS: Record<NonNullable<AssignmentCardData['status']>, string> = {
  overdue: 'Overdue',
  upcoming: 'Upcoming',
  submitted: 'Submitted',
  graded: 'Graded',
}

const STATUS_TONE: Record<NonNullable<AssignmentCardData['status']>, string> = {
  get overdue() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container', 40),
      getClassMap().textColor('on-error-container'),
    )
  },
  get upcoming() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-container', 40),
      getClassMap().textColor('on-primary-container'),
    )
  },
  get submitted() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary-container', 40),
      getClassMap().textColor('on-tertiary-container'),
    )
  },
  get graded() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary-container', 40),
      getClassMap().textColor('on-secondary-container'),
    )
  },
}

/** The status color the card's accent bar and status label take (`--mol-accent`). */
const STATUS_ACCENT: Record<NonNullable<AssignmentCardData['status']>, string> = {
  overdue: 'var(--color-error)',
  upcoming: 'var(--color-primary)',
  submitted: 'var(--color-tertiary)',
  graded: 'var(--color-secondary)',
}

function formatDue(due?: string | null): string {
  if (!due) return ''
  try {
    const d = new Date(due)
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    })
  } catch (_error) {
    // Invalid date string — return the raw value as a fallback
    return due
  }
}

export function AssignmentCard({ assignment }: { assignment?: AssignmentCardData } = {}) {
  const cm = getClassMap()
  const navigate = useNavigate()
  const { t } = useTranslation()

  if (!assignment) {
    return (
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', justify: 'between' }),
          cm.sp('p', 6),
          cm.accentCard({ tone: 'custom' }),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 10),
        )}
        style={{ ['--mol-accent' as string]: 'var(--color-outline-variant)' }}
        data-mol-id="assignment-card-empty"
      >
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('assignmentCard.placeholder', {}, { defaultValue: 'No assignment data' })}
        </p>
      </div>
    )
  }

  const status = assignment.status ?? 'upcoming'
  const tone = STATUS_TONE[status]
  const dueText = formatDue(assignment.due_date)
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 6),
        cm.accentCard({ tone: 'custom' }),
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        tone,
      )}
      style={{ ['--mol-accent' as string]: STATUS_ACCENT[status] }}
      data-mol-id="assignment-card"
    >
      <div>
        <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
          <span
            className={cm.cn(
              cm.accentCardLabel({ tone: 'custom' }),
              cm.sp('py', 1),
              cm.sp('px', 2),
              cm.cornerRadius('default'),
            )}
          >
            {t(`assignmentCard.status.${status}`, {}, { defaultValue: STATUS_LABELS[status] })}
          </span>
          {status === 'graded' && assignment.maxScore && assignment.score != null ? (
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
              data-mol-id="assignment-card-score"
            >
              {Math.round((assignment.score / assignment.maxScore) * 100)}%
            </span>
          ) : null}
        </div>
        <h3
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('bold'),
            cm.sp('mb', 1),
            cm.fontFamily('headline'),
            cm.lineHeight('tight'),
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          {assignment.title}
        </h3>
        {assignment.courseName ? (
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mb', 6), cm.textColor('on-surface-variant'))}
          >
            {assignment.courseName}
          </p>
        ) : null}
      </div>
      <div className={cm.stack(4)}>
        {dueText ? (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 3 }),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              status === 'overdue' ? cm.textColor('error') : cm.textColor('on-surface-variant'),
            )}
          >
            <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>schedule</span>
            {t('assignmentCard.dueDate', { date: dueText }, { defaultValue: 'Due: {{date}}' })}
          </div>
        ) : null}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('pt', 4),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 10),
          )}
        >
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {assignment.type ?? ''}
          </span>
          <button
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textPrimary,
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
            onClick={(e) => {
              e.stopPropagation()
              navigate(`/course/${assignment.course_id}`)
            }}
          >
            {t('assignmentCard.viewDetails', {}, { defaultValue: 'View Details' })}
          </button>
        </div>
      </div>
    </div>
  )
}
export default AssignmentCard
