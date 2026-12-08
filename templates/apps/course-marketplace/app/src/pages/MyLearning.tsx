/**
 * MyLearning — authenticated dashboard listing the caller's enrollments.
 *
 * Reads /api/enrollments (decorated with progress + lesson counts).
 * The first-load triggers seedDemoForUser server-side so the page has
 * realistic content immediately. Stat triad is computed from the
 * fetched enrollments. Per-card "Continue" link resolves to the
 * first incomplete lesson (or the course detail page if there is no
 * curriculum yet).
 */
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { CourseHeroBanner } from '../components/CourseHeroBanner.js'
import { EnrolledCourseCard } from '../components/EnrolledCourseCard.js'
import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'
import { api, type EnrolledCourse, type Lesson } from '../lib/api.js'

const FILTERS = ['all', 'in-progress', 'completed', 'not-started'] as const

export function MyLearning() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<UserProfile>()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all')
  const [enrollments, setEnrollments] = useState<EnrolledCourse[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [continueHrefByCourse, setContinueHrefByCourse] = useState<Record<string, string>>({})

  const load = async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const rows = await api<EnrolledCourse[]>('/enrollments')
      const safe = Array.isArray(rows) ? rows : []
      setEnrollments(safe)
      // Pre-resolve "continue from" link for each course by finding the
      // first incomplete lesson. Done in parallel; falls back to course
      // detail page if /lessons/course/:id fails or the course is empty.
      const entries = await Promise.all(
        safe.map(async (e) => {
          const courseId = String(e.course_id)
          try {
            const lessons = await api<Lesson[]>(`/lessons/course/${courseId}`)
            const ordered = [...lessons].sort(
              (a, b) =>
                Number(a.sort_order ?? a.order_index ?? 0) -
                Number(b.sort_order ?? b.order_index ?? 0),
            )
            const next = ordered.find((l) => l.is_completed !== true) ?? ordered[0]
            if (next) return [courseId, `/lesson/${next.id}`] as const
            // intentional noop: lesson-fetch failure falls through to course detail URL
          } catch (_error) {
            // ignore; fall through to course detail
          }
          return [courseId, `/courses/${courseId}`] as const
        }),
      )
      const map: Record<string, string> = {}
      for (const [k, v] of entries) map[k] = v
      setContinueHrefByCourse(map)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load your library. Try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const filtered = useMemo(() => {
    return enrollments.filter((e) => {
      const total = Number(e.lessons_total ?? 0)
      const done = Number(e.lessons_completed ?? 0)
      if (filter === 'all') return true
      if (filter === 'completed') return total > 0 && done >= total
      if (filter === 'in-progress') return done > 0 && done < total
      if (filter === 'not-started') return done === 0
      return true
    })
  }, [enrollments, filter])

  const stats = useMemo(() => {
    const enrolled = enrollments.length
    const completed = enrollments.filter(
      (e) =>
        Number(e.lessons_completed ?? 0) >= Number(e.lessons_total ?? 0) &&
        (e.lessons_total ?? 0) > 0,
    ).length
    // Hours learned: sum duration_min × completion ratio across enrollments.
    const minutes = enrollments.reduce((sum, e) => {
      const duration = Number(e.duration_min ?? 0)
      const total = Number(e.lessons_total ?? 0)
      const done = Number(e.lessons_completed ?? 0)
      if (total === 0) return sum
      return sum + (duration * done) / total
    }, 0)
    return { enrolled, completed, hours: Math.max(0, Math.round(minutes / 60)) }
  }, [enrollments])

  const STATS_TRIAD = [
    {
      icon: 'menu_book',
      value: stats.enrolled,
      labelKey: 'myLearning.stats.enrolled',
      labelDefault: 'Enrolled',
      accent: 'primary' as const,
    },
    {
      icon: 'task_alt',
      value: stats.completed,
      labelKey: 'myLearning.stats.completed',
      labelDefault: 'Completed',
      accent: 'green' as const,
    },
    {
      icon: 'schedule',
      value: stats.hours,
      labelKey: 'myLearning.stats.hours',
      labelDefault: 'Hours learned',
      accent: 'gold' as const,
    },
  ]

  const filterLabels: Record<(typeof FILTERS)[number], string> = {
    all: t('status.all', {}, { defaultValue: 'All' }),
    'in-progress': t('status.inProgress', {}, { defaultValue: 'In progress' }),
    completed: t('common.completed', {}, { defaultValue: 'Completed' }),
    'not-started': t('myLearning.filter.notStarted', {}, { defaultValue: 'Not started' }),
  }

  const inProgress = enrollments.find(
    (e) =>
      Number(e.lessons_completed ?? 0) > 0 &&
      Number(e.lessons_completed ?? 0) < Number(e.lessons_total ?? 0),
  )
  const heroCta = inProgress
    ? (continueHrefByCourse[String(inProgress.course_id)] ?? `/courses/${inProgress.course_id}`)
    : enrollments[0]
      ? `/courses/${enrollments[0].course_id}`
      : '/browse'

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
          eyebrow={t(
            'myLearning.hero.eyebrow',
            { name: user?.name ?? t('myLearning.fallbackName', {}, { defaultValue: 'learner' }) },
            { defaultValue: 'Welcome back, {{name}}' },
          )}
          title={t('myLearning.hero.title', {}, { defaultValue: 'Pick up where you left off.' })}
          subtitle={t(
            'myLearning.hero.subtitle',
            { count: stats.enrolled },
            {
              defaultValue: '{{count}} courses in your library. Keep the momentum going.',
            },
          )}
          ctaLabel={t('myLearning.hero.cta', {}, { defaultValue: 'Continue learning' })}
          ctaTo={heroCta}
          icon="auto_stories"
        />

        <section data-mol-id="my-learning-stats">
          <div className={cm.cn(cm.display('flex'), cm.flexWrap('wrap'), cm.gap(4))}>
            {STATS_TRIAD.map((stat) => (
              <div
                key={stat.labelKey}
                data-mol-id={`stat-${stat.labelKey}`}
                className={cm.cn(
                  cm.accentCard({ tone: stat.accent === 'primary' ? 'primary' : 'custom' }),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(4),
                  cm.sp('pr', 6),
                  cm.sp('py', 5),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.shadow('sm'),
                  cm.flexFactor(1),
                  cm.minW({ px: 220 }),
                )}
                style={
                  stat.accent === 'green'
                    ? { ['--mol-accent' as string]: 'var(--color-lectura-green)' }
                    : stat.accent === 'gold'
                      ? { ['--mol-accent' as string]: 'var(--color-lectura-gold)' }
                      : undefined
                }
              >
                <div
                  className={cm.cn(
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('full'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    stat.accent === 'primary' &&
                      cm.cn(cm.bgColor('primary-fixed'), cm.textColor('primary')),
                    stat.accent === 'green' &&
                      cm.cn(
                        cm.bgColor({ var: '--color-lectura-green-bg' }),
                        cm.textColor({ var: '--color-lectura-green' }),
                      ),
                    stat.accent === 'gold' &&
                      cm.cn(
                        cm.bgColor({ var: '--color-lectura-gold-bg' }),
                        cm.textColor({ var: '--color-lectura-gold' }),
                      ),
                  )}
                >
                  <span
                    className={cm.cn('material-symbols-outlined')}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                    aria-hidden="true"
                  >
                    {stat.icon}
                  </span>
                </div>
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.textColor('on-surface'),
                      cm.letterSpacing('tighter'),
                    )}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {stat.value}
                  </p>
                  <p
                    className={cm.cn(
                      cm.accentCardLabel({
                        tone: stat.accent === 'primary' ? 'primary' : 'custom',
                      }),
                      cm.sp('mt', 1),
                    )}
                  >
                    {t(stat.labelKey, {}, { defaultValue: stat.labelDefault })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section data-mol-id="my-learning-list">
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.when({ from: 'md' }).alignItems('center'),
              cm.justifyContent('between'),
              cm.gap(6),
              cm.borderWidth(2, 'bottom'),
              cm.borderColor('surface-container-high'),
              cm.sp('pb', 4),
              cm.sp('mb', 8),
            )}
          >
            <div className={cm.cn(cm.display('flex'), cm.flexWrap('wrap'), cm.gap(2))}>
              {FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  data-mol-id={`filter-${f}`}
                  onClick={() => setFilter(f)}
                  className={cm.cn(
                    cm.whiteSpace('nowrap'),
                    cm.sp('px', 4),
                    cm.sp('py', 2.5),
                    cm.textSize('sm'),
                    cm.minH({ px: 40 }),
                    cm.transition('colors'),
                    filter === f
                      ? cm.cn(
                          cm.textColor('primary'),
                          cm.fontWeight('bold'),
                          cm.borderWidth(2, 'bottom'),
                          cm.borderColor('primary'),
                          cm.sp('mb', { px: -18 }),
                        )
                      : cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.fontWeight('medium'),
                          cm.when({ on: 'hover' }).textColor('primary'),
                        ),
                  )}
                  aria-pressed={filter === f}
                >
                  {filterLabels[f]}
                </button>
              ))}
            </div>
          </div>
          {loading ? (
            <p
              data-mol-id="my-learning-loading"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
                cm.sp('py', 12),
                cm.textAlign('center'),
              )}
            >
              {t('myLearning.loading', {}, { defaultValue: 'Loading your library…' })}
            </p>
          ) : loadError ? (
            <LoadErrorBanner
              data-mol-id="my-learning-error"
              message={t(
                'myLearning.error.title',
                {},
                { defaultValue: 'Could not load your library' },
              )}
              detail={loadError}
              onRetry={load}
              retryLabel={t('common.retry', {}, { defaultValue: 'Try again' })}
              retryMolId="my-learning-retry"
            />
          ) : filtered.length === 0 ? (
            <div
              data-mol-id="my-learning-empty"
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
                auto_stories
              </span>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.sp('mb', 2),
                )}
              >
                {t(
                  'myLearning.empty.title',
                  {},
                  { defaultValue: 'No courses match this filter yet' },
                )}
              </p>
              <p
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.textSize('sm'),
                  cm.sp('mb', 4),
                )}
              >
                {t(
                  'myLearning.empty.body',
                  {},
                  { defaultValue: 'Browse new courses to add to your archive.' },
                )}
              </p>
              <Link
                to="/browse"
                className={cm.cn(
                  cm.display('inline-block'),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary'),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('xl'),
                  cm.fontWeight('bold'),
                )}
              >
                {t('myLearning.empty.cta', {}, { defaultValue: 'Browse catalog' })}
              </Link>
            </div>
          ) : (
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(3),
                cm.gap(6),
              )}
            >
              {filtered.map((e) => (
                <EnrolledCourseCard
                  key={e.enrollment_id ?? e.course_id}
                  id={String(e.course_id)}
                  title={e.title ?? 'Course'}
                  instructor={e.instructor_name ?? `${APP_NAME} instructor`}
                  lessonsTotal={Number(e.lessons_total ?? 0)}
                  lessonsCompleted={Number(e.lessons_completed ?? 0)}
                  imageSeed={e.slug ?? String(e.course_id)}
                  continueHref={
                    continueHrefByCourse[String(e.course_id)] ?? `/courses/${e.course_id}`
                  }
                  certificateHref={`/my-learning/${e.course_id}/certificate`}
                />
              ))}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default MyLearning
