import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AnnouncementsFeed } from '../components/AnnouncementsFeed.js'
import { AssignmentRow } from '../components/AssignmentRow.js'
import { GpaHeroCard } from '../components/GpaHeroCard.js'
import { SubjectStatsTriad } from '../components/SubjectStatsTriad.js'
import { TodayScheduleStrip } from '../components/TodayScheduleStrip.js'
import { type ApiAssignment, dueLabel, letterFor, statusFor, subjectFor } from '../lib/format.js'
import { unwrapList } from '../lib/unwrap.js'

export function Dashboard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<{ name?: string; email?: string }>()
  const [assignments, setAssignments] = useState<ApiAssignment[]>([])

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/assignments')
      .then((res) => {
        if (cancelled) return
        setAssignments(unwrapList<ApiAssignment>(res))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [http])

  const upcomingAssignments = assignments.slice(0, 4)
  const greetingName = user?.name?.split(/[\s@]/)[0] || user?.email?.split('@')[0] || 'friend'

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xl' }))} data-mol-id="page-dashboard">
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
            {t('status.today', {}, { defaultValue: 'Today' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t(
              'dashboard.greeting',
              { name: greetingName },
              { defaultValue: 'Hi {{name}}, ready for class?' },
            )}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 1))}
          >
            {t(
              'dashboard.subtitle',
              {},
              {
                defaultValue:
                  'Your week at a glance — schedule, grades, and assignments in one quiet view.',
              },
            )}
          </p>
        </div>
        <Link
          to="/grades/report-card"
          data-mol-id="dashboard-view-report-card"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
            cm.fontWeight('semibold'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            description
          </span>
          {t('dashboard.viewReportCard', {}, { defaultValue: 'View report card' })}
        </Link>
      </header>

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'xl' }), cm.alignItems('start'))}>
        <div className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(8))}>
          <GpaHeroCard />
        </div>
        <div
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(4),
            cm.alignSelf('stretch'),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.flex({ direction: 'col', gap: 'md' }),
              cm.h('full'),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('dashboard.weekFocusEyebrow', {}, { defaultValue: 'Week focus' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'dashboard.weekFocusTitle',
                {},
                { defaultValue: 'Bring up Algebra II by 4 points' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'dashboard.weekFocusBody',
                {},
                {
                  defaultValue:
                    'Submit Quadratics practice set 7 and the chapter quiz. Tutoring lab is open Tuesday & Thursday after period 7.',
                },
              )}
            </p>
            <Link
              to="/assignments"
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 'auto'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('dashboard.weekFocusCta', {}, { defaultValue: 'See full plan' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </div>
      </div>

      <SubjectStatsTriad />

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'xl' }))}>
        <div className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(7))}>
          <TodayScheduleStrip />
        </div>
        <div className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(5))}>
          <section
            data-mol-id="dashboard-upcoming"
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
            )}
          >
            <header
              className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}
            >
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('dashboard.assignmentsTitle', {}, { defaultValue: 'Up next this week' })}
              </h2>
              <Link
                to="/assignments"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('dashboard.assignmentsLink', {}, { defaultValue: 'See all' })}
              </Link>
            </header>
            <div className={cm.cn(cm.flex({ direction: 'col' }))}>
              {upcomingAssignments.length === 0 ? (
                <p
                  className={cm.cn(
                    cm.sp('py', 8),
                    cm.textCenter,
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'dashboard.assignmentsEmpty',
                    {},
                    { defaultValue: 'No upcoming assignments. Enjoy the break!' },
                  )}
                </p>
              ) : (
                upcomingAssignments.map((a) => {
                  const status = statusFor(a.status)
                  const grade =
                    status === 'graded' && a.points != null
                      ? letterFor(Number(a.points))
                      : undefined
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
                })
              )}
            </div>
          </section>
        </div>
      </div>

      <AnnouncementsFeed />
    </div>
  )
}

export default Dashboard
export { Dashboard as DashboardPage }
