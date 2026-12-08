import { Link, useParams } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AssignmentRow } from '../components/AssignmentRow.js'
import { ScheduleItem } from '../components/ScheduleItem.js'
import { StatPill } from '../components/StatPill.js'

export function CourseDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const params = useParams()
  const courseId = params.id ?? 'demo-course-1'

  return (
    <div className={cm.stack(8)}>
      <Link
        to="/courses"
        className={cm.cn(
          cm.flex({ align: 'center', gap: 1 }),
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.alignSelf('start'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>arrow_back</span>
        {t('courseDetail.back', {}, { defaultValue: 'All courses' })}
      </Link>

      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.sp('p', 10),
          cm.textColor('on-primary'),
          cm.shadow('xl'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientVia('primary-dark'),
          cm.gradientTo('tertiary'),
        )}
      >
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('top', -24),
            cm.h(72),
            cm.w(72),
            cm.cornerRadius('full'),
            cm.bgColor('secondary', 40),
            cm.blur('3xl'),
          )}
        ></div>
        <div
          className={cm.cn(
            cm.flex({ justify: 'between', align: 'start', gap: 8 }),
            cm.position('relative'),
            cm.zIndex(10),
            cm.flexWrap('wrap'),
          )}
        >
          <div className={cm.cn(cm.maxW('xl'), cm.stack(4))}>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('courseDetail.code', {}, { defaultValue: 'MTH 202' })}
              </span>
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.fontWeight('semibold'),
                  cm.textSize('xs'),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 15),
                  cm.backdropBlur('md'),
                )}
              >
                {t('courseDetail.term', {}, { defaultValue: 'Spring term · 2026' })}
              </span>
            </div>
            <h1
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
              )}
            >
              {t(
                'courseDetail.title',
                {},
                { defaultValue: 'Calculus II — multivariable & vector calculus' },
              )}
            </h1>
            <p className={cm.cn(cm.textSize('base'), cm.opacity(90), cm.lineHeight('relaxed'))}>
              {t(
                'courseDetail.body',
                {},
                {
                  defaultValue:
                    'A second-semester course building from line integrals through divergence and curl. Live every Tue/Thu, with a Friday lab and weekly office hours.',
                },
              )}
            </p>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }), cm.flexWrap('wrap'))}>
              <Link
                to={`/class/${courseId}`}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.fontWeight('bold'),
                  cm.bgColor('surface'),
                  cm.textColor('primary'),
                  cm.sp('px', 7),
                  cm.sp('py', 3),
                  cm.cornerRadius('2xl'),
                  cm.textSize('sm'),
                  cm.shadow('lg'),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                  cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
                  cm.transition('transform'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>video_call</span>
                {t('courseDetail.openClass', {}, { defaultValue: 'Open today’s class' })}
              </Link>
              <Link
                to={`/whiteboard/${courseId}`}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 30),
                  cm.bgColor('surface', 10),
                  cm.backdropBlur('md'),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.when({ on: 'hover' }).bgColor('surface', 20),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                  edit_square
                </span>
                {t('courseDetail.openWhiteboard', {}, { defaultValue: 'Course whiteboard' })}
              </Link>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.stack(2),
              cm.minW({ px: 200 }),
              cm.display('hidden'),
              cm.when({ from: 'lg' }).display('flex'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.opacity(90),
              )}
            >
              {t('courseDetail.progress', {}, { defaultValue: 'Term progress' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('5xl'),
                cm.fontWeight('bold'),
                cm.lineHeight('none'),
                cm.letterSpacing('tight'),
              )}
            >
              68
              <span
                className={cm.cn(cm.textSize('2xl'), cm.fontWeight('semibold'), cm.opacity(80))}
              >
                %
              </span>
            </p>
            <div
              className={cm.cn(
                cm.h(2),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 20),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(
                  cm.h('full'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('secondary'),
                  cm.gradientTo('white'),
                )}
                style={{ width: '68%' }}
              ></div>
            </div>
            <p className={cm.cn(cm.textSize('xs'), cm.opacity(90))}>
              {t(
                'courseDetail.progressBody',
                {},
                { defaultValue: '8 of 12 modules complete · A−' },
              )}
            </p>
          </div>
        </div>
      </section>

      <section
        className={cm.cn(
          cm.grid({ cols: 1, gap: 'lg' }),
          cm.when({ from: 'md' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(4),
        )}
      >
        <StatPill
          icon="event"
          tone="primary"
          label={t('courseDetail.statClassesLabel', {}, { defaultValue: 'Classes left' })}
          value="9"
          delta={t('courseDetail.statClassesDelta', {}, { defaultValue: 'next: Tue 9 AM' })}
          deltaTrend="flat"
        />
        <StatPill
          icon="task_alt"
          tone="success"
          label={t('courseDetail.statSubmittedLabel', {}, { defaultValue: 'Submitted' })}
          value="14"
          unit="/16"
          delta={t('courseDetail.statSubmittedDelta', {}, { defaultValue: '88% on-time' })}
        />
        <StatPill
          icon="grade"
          tone="secondary"
          label={t('courseDetail.statGradeLabel', {}, { defaultValue: 'Running grade' })}
          value="A−"
          delta={t('courseDetail.statGradeDelta', {}, { defaultValue: '+2.1 since midterm' })}
        />
        <StatPill
          icon="forum"
          tone="tertiary"
          label={t('courseDetail.statDiscussionLabel', {}, { defaultValue: 'Discussion posts' })}
          value="32"
          delta={t('courseDetail.statDiscussionDelta', {}, { defaultValue: 'top 12% of class' })}
        />
      </section>

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'xl' }), cm.alignItems('start'))}>
        <section
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(8), cm.stack(8))}
        >
          <div>
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.sp('mb', 4),
              )}
            >
              {t('courseDetail.upcomingTitle', {}, { defaultValue: 'Upcoming sessions' })}
            </h2>
            <div className={cm.stack(3)}>
              <ScheduleItem
                id="cls-1"
                title={t('courseDetail.cls1Title', {}, { defaultValue: 'Vector fields & flux' })}
                course={t('courseDetail.cls1Course', {}, { defaultValue: 'Calculus II · MTH 202' })}
                instructor={t(
                  'courseDetail.cls1Instructor',
                  {},
                  { defaultValue: 'Prof. Maya Okafor' },
                )}
                startTime="9:00 AM"
                endTime="10:30 AM"
                location={t(
                  'courseDetail.cls1Room',
                  { appName: APP_NAME },
                  { defaultValue: '{{appName}} room · Lavender' },
                )}
                status="live"
                tone="primary"
              />
              <ScheduleItem
                id="cls-2"
                title={t('courseDetail.cls2Title', {}, { defaultValue: 'Line integrals review' })}
                course={t('courseDetail.cls2Course', {}, { defaultValue: 'Calculus II · MTH 202' })}
                instructor={t(
                  'courseDetail.cls2Instructor',
                  {},
                  { defaultValue: 'Prof. Maya Okafor' },
                )}
                startTime="Thu 9:00 AM"
                endTime="10:30 AM"
                location={t(
                  'courseDetail.cls2Room',
                  { appName: APP_NAME },
                  { defaultValue: '{{appName}} room · Lavender' },
                )}
                tone="primary"
              />
              <ScheduleItem
                id="cls-3"
                title={t('courseDetail.cls3Title', {}, { defaultValue: 'Lab: Stokes problem set' })}
                course={t('courseDetail.cls3Course', {}, { defaultValue: 'Calculus II · MTH 202' })}
                instructor={t(
                  'courseDetail.cls3Instructor',
                  {},
                  { defaultValue: 'TA Felix Bauer' },
                )}
                startTime="Fri 1:00 PM"
                endTime="2:30 PM"
                location={t(
                  'courseDetail.cls3Room',
                  { appName: APP_NAME },
                  { defaultValue: '{{appName}} room · Petal' },
                )}
                tone="breakout-a"
              />
            </div>
          </div>

          <div>
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.sp('mb', 4),
              )}
            >
              {t('courseDetail.assignmentsTitle', {}, { defaultValue: 'Course assignments' })}
            </h2>
            <div
              className={cm.cn(
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 10),
                cm.divider('y'),
                cm.dividerColor('outline-variant', 15),
                cm.overflow('hidden'),
              )}
            >
              <AssignmentRow
                id="ca-1"
                title={t(
                  'courseDetail.ca1Title',
                  {},
                  { defaultValue: 'Vector field flux problem set' },
                )}
                course={t('courseDetail.ca1Course', {}, { defaultValue: 'Calculus II' })}
                courseCode="MTH 202"
                dueLabel={t('courseDetail.ca1Due', {}, { defaultValue: 'Due Thu · 5:00 PM' })}
                status="upcoming"
              />
              <AssignmentRow
                id="ca-2"
                title={t('courseDetail.ca2Title', {}, { defaultValue: 'Stokes theorem proofs' })}
                course={t('courseDetail.ca2Course', {}, { defaultValue: 'Calculus II' })}
                courseCode="MTH 202"
                dueLabel={t('courseDetail.ca2Due', {}, { defaultValue: 'Submitted Mon' })}
                status="submitted"
                scoreLabel={t('courseDetail.ca2Score', {}, { defaultValue: 'Awaiting feedback' })}
              />
              <AssignmentRow
                id="ca-3"
                title={t(
                  'courseDetail.ca3Title',
                  {},
                  { defaultValue: 'Line integral review quiz' },
                )}
                course={t('courseDetail.ca3Course', {}, { defaultValue: 'Calculus II' })}
                courseCode="MTH 202"
                dueLabel={t('courseDetail.ca3Due', {}, { defaultValue: 'Returned · 9 days ago' })}
                status="graded"
                scoreLabel={t('courseDetail.ca3Score', {}, { defaultValue: 'A · 94%' })}
              />
            </div>
          </div>
        </section>

        <aside
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(4), cm.stack(6))}
        >
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 10),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('base'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.sp('mb', 3),
              )}
            >
              {t('courseDetail.rosterTitle', {}, { defaultValue: 'Roster · 28' })}
            </h3>
            <ul className={cm.stack(2)}>
              {[
                'Prof. Maya Okafor',
                'TA Felix Bauer',
                'Aiyana Vega',
                'Kenji Park',
                'Priya Shah',
              ].map((name, idx) => (
                <li key={name} className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
                  <div
                    className={cm.cn(
                      cm.h(9),
                      cm.w(9),
                      cm.cornerRadius('full'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      idx === 0
                        ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                        : idx === 1
                          ? cm.cn(cm.bgColor('secondary'), cm.textColor('on-secondary'))
                          : cm.cn(
                              cm.bgColor('primary-container'),
                              cm.textColor('on-primary-container'),
                            ),
                    )}
                  >
                    {name
                      .split(' ')
                      .map((p) => p[0])
                      .slice(0, 2)
                      .join('')}
                  </div>
                  <div className={cm.flex1}>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {name}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                        cm.fontWeight('bold'),
                      )}
                    >
                      {idx === 0
                        ? t('courseDetail.rosterInstructor', {}, { defaultValue: 'Instructor' })
                        : idx === 1
                          ? t('courseDetail.rosterTa', {}, { defaultValue: 'Teaching assistant' })
                          : t('courseDetail.rosterStudent', {}, { defaultValue: 'Student' })}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <Link
              to={`/profile/${courseId}`}
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.sp('mt', 4),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.display('inline-block'),
              )}
            >
              {t('courseDetail.rosterViewAll', {}, { defaultValue: 'View full roster →' })}
            </Link>
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 10),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('base'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.sp('mb', 3),
              )}
            >
              {t('courseDetail.materialsTitle', {}, { defaultValue: 'Materials' })}
            </h3>
            <ul className={cm.stack(2)}>
              {[
                { icon: 'picture_as_pdf', label: 'Vector calc primer', size: '2.4 MB' },
                { icon: 'slideshow', label: 'Lecture 14 deck', size: '12 slides' },
                { icon: 'description', label: 'Problem set 7', size: 'PDF · 6 pages' },
              ].map((item) => (
                <li
                  key={item.label}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 3 }),
                    cm.sp('p', 3),
                    cm.cornerRadius('xl'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.h(9),
                      cm.w(9),
                      cm.cornerRadius('xl'),
                      cm.bgColor('primary-container'),
                      cm.textColor('on-primary-container'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                      {item.icon}
                    </span>
                  </span>
                  <div className={cm.flex1}>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {item.label}
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {item.size}
                    </p>
                  </div>
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize({ px: 20 }),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    download
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}

export default CourseDetail
