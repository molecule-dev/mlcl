/**
 * InstructorDashboard — owner studio for the signed-in instructor.
 *
 * Reads:
 *   - /api/instructors/me        → profile (name + is_instructor flag)
 *   - /api/instructors/:id/courses → owner sees drafts + published
 *   - /api/instructors/:id/stats   → KPIs (totals)
 *   - /api/instructors/:id/earnings → revenue per course
 *
 * If the user hasn't become an instructor yet (is_instructor=false),
 * surfaces a primary CTA that POSTs /api/instructors/me/become and
 * reloads. Otherwise renders the courses table with quick links to
 * the per-course editor.
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { CourseHeroBanner } from '../components/CourseHeroBanner.js'
import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'
import { api, type CourseSummary, type Instructor } from '../lib/api.js'

interface InstructorStats {
  instructor_id: string
  totalCourses: number
  publishedCourses: number
  totalEnrollments: number
  totalReviews: number
  averageRating: number
  totalLessons: number
}

interface InstructorEarnings {
  instructor_id: string
  total_cents: number
  currency: string
  courses: Array<{
    course_id: string
    title: string
    enrollments: number
    price_cents: number
    total_cents: number
  }>
}

function dollars(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US', { maximumFractionDigits: 0 })}`
}

export function InstructorDashboard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth<UserProfile>()

  const [me, setMe] = useState<Instructor | null>(null)
  const [courses, setCourses] = useState<CourseSummary[]>([])
  const [stats, setStats] = useState<InstructorStats | null>(null)
  const [earnings, setEarnings] = useState<InstructorEarnings | null>(null)
  const [loading, setLoading] = useState(true)
  const [becoming, setBecoming] = useState(false)
  const [creatingCourse, setCreatingCourse] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const profile = await api<Instructor>('/instructors/me')
      setMe(profile)
      if (profile.is_instructor && profile.id) {
        const [c, s, e] = await Promise.all([
          api<CourseSummary[]>(`/instructors/${profile.id}/courses`).catch(() => []),
          api<InstructorStats>(`/instructors/${profile.id}/stats`).catch(() => null),
          api<InstructorEarnings>(`/instructors/${profile.id}/earnings`).catch(() => null),
        ])
        setCourses(Array.isArray(c) ? c : [])
        setStats(s ?? null)
        setEarnings(e ?? null)
      } else {
        setCourses([])
        setStats(null)
        setEarnings(null)
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not load instructor dashboard'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const becomeInstructor = async () => {
    if (becoming) return
    setBecoming(true)
    try {
      await api<Instructor>('/instructors/me/become', {
        method: 'POST',
        body: { bio: `New to teaching on ${APP_NAME}.` },
      })
      await load()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to become an instructor'
      setError(message)
    } finally {
      setBecoming(false)
    }
  }

  // Create a draft course server-side, then jump straight into the editor
  // for the new course id. Using a literal "new" id was scaffolded but the
  // editor validates uuid-only ids and 404'd, so the link was dead.
  const createCourseAndOpen = async () => {
    if (creatingCourse) return
    setCreatingCourse(true)
    setError(null)
    try {
      const draft = await api<CourseSummary>('/courses', {
        method: 'POST',
        body: {
          title: t('instructorDashboard.newCourseTitle', {}, { defaultValue: 'Untitled course' }),
          description: '',
          category: 'general',
          price_cents: 0,
        },
      })
      track({ name: 'course.created', properties: { courseId: String(draft.id) } })
      navigate(`/instructor/courses/${draft.id}/edit`)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create course'
      setError(message)
    } finally {
      setCreatingCourse(false)
    }
  }

  const earningsByCourse = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of earnings?.courses ?? []) {
      map.set(String(e.course_id), e.total_cents)
    }
    return map
  }, [earnings])

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.bgColor('background'),
        )}
      >
        <Header />
        <main
          className={cm.cn(
            cm.flexFactor(1),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
          )}
        >
          <p
            data-mol-id="instructor-dashboard-loading"
            className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}
          >
            {t('instructorDashboard.loading', {}, { defaultValue: 'Loading instructor studio…' })}
          </p>
        </main>
        <Footer />
      </div>
    )
  }

  if (!me?.is_instructor) {
    return (
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.bgColor('background'),
        )}
      >
        <Header />
        <main
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.maxW('3xl'),
            cm.sp('mx', 'auto'),
            cm.w('full'),
            cm.flexFactor(1),
          )}
        >
          <div
            data-mol-id="become-instructor-card"
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.sp('p', 12),
              cm.textAlign('center'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('5xl'),
                cm.textColor('primary'),
                cm.sp('mb', 3),
              )}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              workspace_premium
            </span>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.textColor('on-surface'),
                cm.sp('mb', 3),
              )}
            >
              {t('instructorDashboard.become.title', {}, { defaultValue: 'Become an instructor' })}
            </h1>
            <p
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
                cm.sp('mb', 6),
                cm.maxW('md'),
                cm.sp('mx', 'auto'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'instructorDashboard.become.body',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'Publish your first course on {{appName}}. Once you accept the instructor agreement we will set up your studio.',
                },
              )}
            </p>
            {error && (
              <p
                data-mol-id="become-error"
                className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.sp('mb', 3))}
              >
                {error}
              </p>
            )}
            <button
              type="button"
              data-mol-id="become-instructor-btn"
              onClick={becomeInstructor}
              disabled={becoming}
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.bgColor('primary-container'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary'),
                cm.when({ on: 'disabled' }).opacity(50),
                cm.transition('colors'),
              )}
            >
              {becoming
                ? t('instructorDashboard.becoming', {}, { defaultValue: 'Setting up your studio…' })
                : t('instructorDashboard.becomeCta', {}, { defaultValue: 'Become an instructor' })}
            </button>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  const KPIS = [
    {
      id: 'students',
      icon: 'group',
      label: 'Total students',
      value: stats?.totalEnrollments?.toLocaleString() ?? '0',
      accent: 'primary' as const,
    },
    {
      id: 'revenue',
      icon: 'paid',
      label: 'Lifetime revenue',
      value: dollars(Number(earnings?.total_cents ?? 0)),
      accent: 'gold' as const,
    },
    {
      id: 'rating',
      icon: 'star',
      label: 'Avg rating',
      value: stats?.averageRating ? stats.averageRating.toFixed(2) : '—',
      accent: 'green' as const,
    },
    {
      id: 'lessons',
      icon: 'play_circle',
      label: 'Lessons authored',
      value: stats?.totalLessons?.toLocaleString() ?? '0',
      accent: 'primary' as const,
    },
  ]

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.bgColor('background'),
      )}
    >
      <Header />
      <main
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.maxW('7xl'),
          cm.sp('mx', 'auto'),
          cm.w('full'),
          cm.flexFactor(1),
          cm.spaceBetween(12, 'vertical'),
        )}
      >
        <CourseHeroBanner
          eyebrow={t('instructorDashboard.eyebrow', {}, { defaultValue: 'Instructor studio' })}
          title={t(
            'instructorDashboard.title',
            {
              name:
                me.name ??
                user?.name ??
                t('instructorDashboard.fallbackName', {}, { defaultValue: 'instructor' }),
            },
            { defaultValue: 'Welcome back, {{name}}' },
          )}
          subtitle={t(
            'instructorDashboard.subtitle',
            { count: stats?.publishedCourses ?? 0, total: stats?.totalEnrollments ?? 0 },
            {
              defaultValue: 'You have {{count}} published courses reaching {{total}} students.',
            },
          )}
          ctaLabel={
            creatingCourse
              ? t('instructorDashboard.creating', {}, { defaultValue: 'Creating draft…' })
              : t('instructorDashboard.cta', {}, { defaultValue: 'Create new course' })
          }
          ctaOnClick={createCourseAndOpen}
          ctaDisabled={creatingCourse}
          icon="library_books"
        />

        <section
          data-mol-id="instructor-kpis"
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(4),
            cm.gap(6),
          )}
        >
          {KPIS.map((k) => (
            <div
              key={k.id}
              data-mol-id={`kpi-${k.id}`}
              className={cm.cn(
                cm.accentCard({ tone: k.accent === 'primary' ? 'primary' : 'custom' }),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.sp('p', 6),
              )}
              style={
                k.accent === 'gold'
                  ? { ['--mol-accent' as string]: 'var(--color-lectura-gold)' }
                  : k.accent === 'green'
                    ? { ['--mol-accent' as string]: 'var(--color-lectura-green)' }
                    : undefined
              }
            >
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                  cm.sp('mb', 3),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('full'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    k.accent === 'primary' &&
                      cm.cn(cm.bgColor('primary-fixed'), cm.textColor('primary')),
                    k.accent === 'gold' &&
                      cm.cn(
                        cm.bgColor({ var: '--color-lectura-gold-bg' }),
                        cm.textColor({ var: '--color-lectura-gold' }),
                      ),
                    k.accent === 'green' &&
                      cm.cn(
                        cm.bgColor({ var: '--color-lectura-green-bg' }),
                        cm.textColor({ var: '--color-lectura-green' }),
                      ),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                    aria-hidden="true"
                  >
                    {k.icon}
                  </span>
                </div>
              </div>
              <p
                className={cm.accentCardLabel({
                  tone: k.accent === 'primary' ? 'primary' : 'custom',
                })}
              >
                {t(`instructorDashboard.kpi.${k.id}`, {}, { defaultValue: k.label })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('on-surface'),
                  cm.sp('mt', 1),
                  cm.letterSpacing('tighter'),
                )}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {k.value}
              </p>
            </div>
          ))}
        </section>

        <section
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
              cm.sp('px', 8),
              cm.sp('py', 5),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 15),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('instructorDashboard.yourCourses', {}, { defaultValue: 'Your courses' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                  cm.sp('mt', 1),
                )}
              >
                {t(
                  'instructorDashboard.coursesCount',
                  { count: courses.length },
                  { defaultValue: '{{count}} active courses' },
                )}
              </h2>
            </div>
            <button
              type="button"
              onClick={createCourseAndOpen}
              disabled={creatingCourse}
              data-mol-id="instructor-new-course"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.bgColor('primary-container'),
                cm.textColor('on-primary'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.when({ on: 'hover' }).bgColor('primary'),
                cm.transition('colors'),
                cm.shadow('md'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>add</span>
              {creatingCourse
                ? t('instructorDashboard.creating', {}, { defaultValue: 'Creating draft…' })
                : t('instructorDashboard.newCourse', {}, { defaultValue: 'New course' })}
            </button>
          </div>
          {courses.length === 0 ? (
            <p
              data-mol-id="instructor-courses-empty"
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 12),
                cm.textAlign('center'),
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
              )}
            >
              {t(
                'instructorDashboard.coursesEmpty',
                {},
                { defaultValue: 'No courses yet — start with “New course”.' },
              )}
            </p>
          ) : (
            <div className={cm.cn(cm.overflow('auto', 'x'))}>
              <table
                data-mol-id="instructor-courses-table"
                className={cm.cn(cm.w('full'), cm.textSize('sm'), cm.minW({ px: 640 }))}
              >
                <thead className={cm.cn(cm.bgColor('surface-container-low', 40))}>
                  <tr
                    className={cm.cn(
                      cm.textAlign('left'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <th className={cm.cn(cm.sp('px', 8), cm.sp('py', 3))}>
                      {t('form.title', {}, { defaultValue: 'Title' })}
                    </th>
                    <th className={cm.cn(cm.sp('px', 3), cm.sp('py', 3), cm.textAlign('right'))}>
                      {t('instructorDashboard.col.students', {}, { defaultValue: 'Students' })}
                    </th>
                    <th className={cm.cn(cm.sp('px', 3), cm.sp('py', 3), cm.textAlign('right'))}>
                      {t('form.rating', {}, { defaultValue: 'Rating' })}
                    </th>
                    <th className={cm.cn(cm.sp('px', 3), cm.sp('py', 3), cm.textAlign('right'))}>
                      {t('instructorDashboard.col.revenue', {}, { defaultValue: 'Revenue' })}
                    </th>
                    <th className={cm.cn(cm.sp('px', 8), cm.sp('py', 3), cm.textAlign('right'))}>
                      {t('nav.status', {}, { defaultValue: 'Status' })}
                    </th>
                  </tr>
                </thead>
                <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 15))}>
                  {courses.map((c) => (
                    <tr
                      key={c.id}
                      data-mol-id={`instructor-course-row-${c.id}`}
                      className={cm.cn(
                        cm.when({ on: 'hover' }).bgColor('surface-container-low', 40),
                        cm.transition('colors'),
                      )}
                    >
                      <td className={cm.cn(cm.sp('px', 8), cm.sp('py', 4))}>
                        <Link
                          to={`/instructor/courses/${c.id}/edit`}
                          className={cm.cn(
                            cm.fontWeight('bold'),
                            cm.textColor('on-surface'),
                            cm.when({ on: 'hover' }).textColor('primary'),
                            cm.transition('colors'),
                          )}
                        >
                          {c.title}
                        </Link>
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 4),
                          cm.textAlign('right'),
                          cm.textColor('on-surface'),
                        )}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {(c.total_enrollments ?? 0).toLocaleString()}
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 4),
                          cm.textAlign('right'),
                          cm.textColor('on-surface'),
                        )}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {c.rating_avg && c.rating_avg > 0 ? c.rating_avg.toFixed(1) : '—'}
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 4),
                          cm.textAlign('right'),
                          cm.textColor('on-surface'),
                          cm.fontWeight('bold'),
                        )}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {dollars(earningsByCourse.get(String(c.id)) ?? 0)}
                      </td>
                      <td className={cm.cn(cm.sp('px', 8), cm.sp('py', 4), cm.textAlign('right'))}>
                        <span
                          className={cm.cn(
                            cm.display('inline-block'),
                            cm.sp('px', 3),
                            cm.sp('py', 1),
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.cornerRadius('full'),
                            c.status === 'published'
                              ? cm.cn(
                                  cm.bgColor({ var: '--color-lectura-green-bg' }),
                                  cm.textColor({ var: '--color-lectura-green' }),
                                )
                              : c.status === 'archived'
                                ? cm.cn(
                                    cm.bgColor('surface-container-high'),
                                    cm.textColor('on-surface-variant'),
                                  )
                                : cm.cn(
                                    cm.bgColor('secondary-container'),
                                    cm.textColor('on-secondary-container'),
                                  ),
                          )}
                        >
                          {c.status ?? 'draft'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default InstructorDashboard
