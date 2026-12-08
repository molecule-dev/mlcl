import { useCallback, useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import type { AssignmentStatus } from '../components/AssignmentRow.js'
import { AssignmentRow } from '../components/AssignmentRow.js'
import { type ApiAssignment, dueLabel, letterFor, statusFor, subjectFor } from '../lib/format.js'
import { unwrapList } from '../lib/unwrap.js'

const FILTERS: readonly { id: 'all' | AssignmentStatus; label: string; tone: string }[] = [
  {
    id: 'all',
    label: 'All',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('primary'),
        getClassMap().textColor('on-primary'),
      )
    },
  },
  {
    id: 'due',
    label: 'Due',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-light'),
        getClassMap().textColor('warning'),
      )
    },
  },
  {
    id: 'submitted',
    label: 'Submitted',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('success-light'),
        getClassMap().textColor('success'),
      )
    },
  },
  {
    id: 'graded',
    label: 'Graded',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('violet-100'),
        getClassMap().textColor('violet-700'),
      )
    },
  },
  {
    id: 'missing',
    label: 'Missing',
    get tone() {
      return getClassMap().cn(getClassMap().bgColor('rose-100'), getClassMap().textColor('error'))
    },
  },
] as const

export function Assignments() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [assignments, setAssignments] = useState<ApiAssignment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [filter, setFilter] = useState<'all' | AssignmentStatus>('all')

  // Returns the promise so the shared LoadErrorBanner's retry button owns
  // the pending/disabled state while a refetch is in flight.
  const load = useCallback((): Promise<void> => {
    setLoading(true)
    setError(false)
    return http
      .get('/api/assignments')
      .then((res) => {
        setAssignments(unwrapList<ApiAssignment>(res))
      })
      .catch(() => {
        // A failed fetch must never render as a silent blank — the error
        // state below offers a retry.
        setError(true)
      })
      .finally(() => {
        setLoading(false)
      })
  }, [http])

  useEffect(() => {
    void load()
  }, [load])

  const visible = useMemo(() => {
    if (filter === 'all') return assignments
    return assignments.filter((a) => statusFor(a.status) === filter)
  }, [assignments, filter])

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xl' }))} data-mol-id="page-assignments">
      <header className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('assignments.eyebrow', {}, { defaultValue: 'All courses · This term' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('assignments.title', {}, { defaultValue: 'Assignments' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'assignments.subtitle',
            {},
            { defaultValue: 'Filter by status to see what’s due, submitted, graded, or missing.' },
          )}
        </p>
      </header>

      <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'sm' }))}>
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            data-mol-id={`assignments-filter-${f.id}`}
            onClick={() => setFilter(f.id)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.roundedFull,
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.transition('colors'),
              filter === f.id
                ? f.tone
                : cm.cn(
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  ),
            )}
          >
            {t(`assignments.filter.${f.id}`, {}, { defaultValue: f.label })}
          </button>
        ))}
      </div>

      <section
        className={cm.cn(
          cm.sp('p', 4),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
        )}
      >
        {loading ? (
          <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('assignments.loading', {}, { defaultValue: 'Loading assignments…' })}
          </p>
        ) : error ? (
          <LoadErrorBanner
            message={t('assignments.loadError', {}, { defaultValue: 'Couldn’t load assignments.' })}
            onRetry={load}
            retryLabel={t('common.retry', {}, { defaultValue: 'Try again' })}
            retryMolId="assignments-retry"
          />
        ) : visible.length === 0 ? (
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
              cm.sp('py', 12),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.opacity(50))}
              aria-hidden="true"
            >
              task_alt
            </span>
            <p className={cm.textSize('lg')}>
              {t('assignments.empty', {}, { defaultValue: 'Nothing here' })}
            </p>
            <p className={cm.cn(cm.textSize('sm'), cm.textCenter, cm.maxW('xs'))}>
              {t(
                'assignments.emptyBody',
                {},
                { defaultValue: 'Switch filters above to see assignments in a different state.' },
              )}
            </p>
          </div>
        ) : (
          <div className={cm.cn(cm.flex({ direction: 'col' }))}>
            {visible.map((a) => {
              const status = statusFor(a.status)
              const grade =
                status === 'graded' && a.points != null ? letterFor(Number(a.points)) : undefined
              return (
                <AssignmentRow
                  key={a.id}
                  id={a.id}
                  title={a.title}
                  course={a.course_name ?? ''}
                  subject={subjectFor(a.course_name)}
                  dueLabel={dueLabel(a.due_date)}
                  status={status}
                  grade={grade}
                  gradePercentage={
                    status === 'graded' && a.points != null ? Number(a.points) : undefined
                  }
                  overdue={a.status === 'overdue'}
                  href={`/assignments/${a.id}`}
                />
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

export default Assignments
export { Assignments as AssignmentsPage }
