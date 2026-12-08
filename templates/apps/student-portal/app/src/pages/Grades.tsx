import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { GpaHeroCard } from '../components/GpaHeroCard.js'
import { GradeBadge, type GradeLetter } from '../components/GradeBadge.js'
import {
  type ApiGrade,
  type ApiScheduleEntry,
  letterFor,
  subjectFor,
  weightedAverage,
} from '../lib/format.js'
import { unwrapList } from '../lib/unwrap.js'

interface CourseGrade {
  id: string
  course: string
  teacher: string
  letter: GradeLetter
  percentage: number
  trend: 'up' | 'flat' | 'down'
  delta?: string
  category: string
}

const TREND_ICON = { up: 'trending_up', flat: 'trending_flat', down: 'trending_down' } as const
const TREND_TONE = {
  get up() {
    return getClassMap().textColor('success')
  },
  get flat() {
    return getClassMap().textColor('on-surface-variant')
  },
  get down() {
    return getClassMap().textColor('error')
  },
} as const

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function Grades() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [grades, setGrades] = useState<ApiGrade[]>([])
  const [schedule, setSchedule] = useState<ApiScheduleEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  // Returns the promise so the shared LoadErrorBanner's retry button owns
  // the pending/disabled state while a refetch is in flight.
  const load = useCallback((): Promise<void> => {
    setLoading(true)
    setError(false)
    return Promise.all([
      http.get('/api/grades').then((r) => unwrapList<ApiGrade>(r)),
      http.get('/api/schedule').then((r) => unwrapList<ApiScheduleEntry>(r)),
    ])
      .then(([gs, sc]) => {
        setGrades(gs)
        setSchedule(sc)
      })
      .catch(() => {
        // Surface the failure — never a silent blank.
        setError(true)
      })
      .finally(() => {
        setLoading(false)
      })
  }, [http])

  useEffect(() => {
    void load()
  }, [load])

  const courses: CourseGrade[] = useMemo(() => {
    const groups = new Map<string, ApiGrade[]>()
    for (const g of grades) {
      const courseName = g.course_name ?? ''
      if (!courseName) continue
      const arr = groups.get(courseName) ?? []
      arr.push(g)
      groups.set(courseName, arr)
    }
    const result: CourseGrade[] = []
    for (const [courseName, list] of groups) {
      const sorted = [...list].sort(
        (a, b) => new Date(b.graded_at).getTime() - new Date(a.graded_at).getTime(),
      )
      const avg = weightedAverage(sorted)

      const recent = sorted.slice(0, Math.max(1, Math.floor(sorted.length / 2)))
      const older = sorted.slice(Math.max(1, Math.floor(sorted.length / 2)))
      const recentAvg =
        recent.length > 0
          ? recent.reduce((acc, g) => acc + Number(g.score ?? 0), 0) / recent.length
          : avg
      const olderAvg =
        older.length > 0
          ? older.reduce((acc, g) => acc + Number(g.score ?? 0), 0) / older.length
          : avg
      const diff = recentAvg - olderAvg
      let trend: 'up' | 'flat' | 'down' = 'flat'
      let delta: string | undefined
      if (diff > 0.5) {
        trend = 'up'
        delta = `+${diff.toFixed(1)}`
      } else if (diff < -0.5) {
        trend = 'down'
        delta = `${diff.toFixed(1)}`
      }

      const teacher = schedule.find((s) => s.course_name === courseName)?.teacher ?? ''
      const subject = subjectFor(courseName, sorted[0]?.subject)

      result.push({
        id: slugify(courseName),
        course: courseName,
        teacher,
        letter: letterFor(avg) as GradeLetter,
        percentage: Math.round(avg),
        trend,
        delta,
        category: subject.charAt(0).toUpperCase() + subject.slice(1),
      })
    }
    return result.sort((a, b) => a.course.localeCompare(b.course))
  }, [grades, schedule])

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xl' }))} data-mol-id="page-grades">
      <header
        className={cm.cn(cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }))}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('grades.eyebrow', {}, { defaultValue: 'Grade book' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('grades.title', {}, { defaultValue: 'Your grades, course by course' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 1))}
          >
            {t(
              'grades.subtitle',
              {},
              {
                defaultValue:
                  'Live letter and percentage grades. Trend arrows show whether you’re moving up, level, or slipping.',
              },
            )}
          </p>
        </div>
        <Link
          to="/grades/report-card"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.fontWeight('semibold'),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            description
          </span>
          {t('grades.viewReportCard', {}, { defaultValue: 'View formal report card' })}
        </Link>
      </header>

      <GpaHeroCard />

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
          cm.overflow('auto', 'x'),
        )}
      >
        {loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('grades.loading', {}, { defaultValue: 'Loading grades…' })}
          </p>
        ) : error ? (
          <LoadErrorBanner
            message={t('grades.loadError', {}, { defaultValue: 'Couldn’t load your grades.' })}
            onRetry={load}
            retryLabel={t('common.retry', {}, { defaultValue: 'Try again' })}
            retryMolId="grades-retry"
          />
        ) : courses.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('grades.empty', {}, { defaultValue: 'No grades posted yet.' })}
          </p>
        ) : (
          <table className={cm.cn(cm.w('full'), cm.textAlign('left'))}>
            <thead>
              <tr
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <th className={cm.sp('py', 3)}>
                  {t('nav.course', {}, { defaultValue: 'Course' })}
                </th>
                <th className={cm.sp('py', 3)}>
                  {t('grades.col.teacher', {}, { defaultValue: 'Teacher' })}
                </th>
                <th className={cm.sp('py', 3)}>
                  {t('grades.col.grade', {}, { defaultValue: 'Grade' })}
                </th>
                <th className={cm.cn(cm.sp('py', 3), cm.textRight)}>
                  {t('grades.col.trend', {}, { defaultValue: 'Trend' })}
                </th>
              </tr>
            </thead>
            <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
              {courses.map((c) => (
                <tr
                  key={c.id}
                  className={cm.cn(
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  <td className={cm.sp('py', 4)}>
                    <Link
                      to={`/courses/${c.id}`}
                      className={cm.cn(
                        cm.flex({ direction: 'col' }),
                        cm.when({ on: 'hover' }).textColor('primary'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}
                      >
                        {c.course}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {c.category}
                      </span>
                    </Link>
                  </td>
                  <td
                    className={cm.cn(
                      cm.sp('py', 4),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {c.teacher || '—'}
                  </td>
                  <td className={cm.sp('py', 4)}>
                    <GradeBadge letter={c.letter} percentage={c.percentage} />
                  </td>
                  <td className={cm.cn(cm.sp('py', 4), cm.textRight)}>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'end', gap: 'xs' }),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        TREND_TONE[c.trend],
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                        aria-hidden="true"
                      >
                        {TREND_ICON[c.trend]}
                      </span>
                      {c.delta ?? t('grades.trendStable', {}, { defaultValue: 'Stable' })}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}

export default Grades
export { Grades as GradesPage }
