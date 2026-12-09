/**
 * InstructorProfile — public profile for an instructor.
 *
 * Reads /api/instructors/:id (decorated with stats), and
 * /api/instructors/:id/courses (only published courses for the public).
 * The "Recent reviews" section pulls the latest reviews across the
 * instructor's published courses.
 */
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import type { TranslateFunction } from '@molecule/app-i18n'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { CourseTile } from '../components/CourseTile.js'
import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'
import { ReviewCard } from '../components/ReviewCard.js'
import { api, type CourseSummary, type Instructor, type Review } from '../lib/api.js'

function timeAgo(t: TranslateFunction, iso?: string): string {
  if (!iso) return ''
  const ms = Date.now() - new Date(iso).getTime()
  const days = Math.floor(ms / (24 * 3600 * 1000))
  if (days < 1) return t('timeAgo.today', {}, { defaultValue: 'today' })
  if (days < 7) return t('timeAgo.days', { count: days }, { defaultValue: '{{count}} days ago' })
  const weeks = Math.floor(days / 7)
  if (weeks < 5)
    return t('timeAgo.weeks', { count: weeks }, { defaultValue: '{{count}} weeks ago' })
  const months = Math.floor(days / 30)
  return t('timeAgo.months', { count: months }, { defaultValue: '{{count}} months ago' })
}

export function InstructorProfile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const params = useParams<{ id: string }>()
  const id = params.id ?? ''
  const [instructor, setInstructor] = useState<Instructor | null>(null)
  const [courses, setCourses] = useState<CourseSummary[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let alive = true
    setLoading(true)
    setError(null)
    Promise.all([
      api<Instructor>(`/instructors/${id}`),
      api<CourseSummary[]>(`/instructors/${id}/courses`).catch(() => []),
    ])
      .then(async ([i, c]) => {
        if (!alive) return
        setInstructor(i)
        setCourses(Array.isArray(c) ? c : [])
        // Pull reviews for top 3 published courses to give the profile life.
        const topCourses = (Array.isArray(c) ? c : [])
          .filter((row) => row.status === 'published')
          .slice(0, 3)
        const reviewLists = await Promise.all(
          topCourses.map((row) => api<Review[]>(`/reviews/course/${row.id}`).catch(() => [])),
        )
        if (!alive) return
        setReviews(reviewLists.flat().slice(0, 6))
      })
      .catch((err) => {
        if (!alive) return
        const message = err instanceof Error ? err.message : 'Instructor not found'
        setError(message)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [id])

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
            data-mol-id="instructor-profile-loading"
            className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}
          >
            {t('instructorProfile.loading', {}, { defaultValue: 'Loading instructor…' })}
          </p>
        </main>
        <Footer />
      </div>
    )
  }

  if (!instructor || error) {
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
            cm.flexDirection('col'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.gap(4),
            cm.sp('px', 6),
          )}
        >
          <h1
            data-mol-id="instructor-profile-error"
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('instructorProfile.notFound', {}, { defaultValue: 'Instructor not found' })}
          </h1>
          <Link
            to="/browse"
            className={cm.cn(
              cm.bgColor('primary-container'),
              cm.textColor('on-primary'),
              cm.sp('px', 5),
              cm.sp('py', 2.5),
              cm.cornerRadius('xl'),
              cm.fontWeight('bold'),
            )}
          >
            {t('instructorProfile.backToCatalog', {}, { defaultValue: 'Back to catalog' })}
          </Link>
        </main>
        <Footer />
      </div>
    )
  }

  const avatar = instructor.avatar_url ?? `https://i.pravatar.cc/512?u=${instructor.id}`
  const stats = [
    {
      label: t('instructorProfile.rating', {}, { defaultValue: 'Avg rating' }),
      value: (instructor.average_rating ?? 0).toFixed(1),
    },
    {
      label: t('instructorProfile.students', {}, { defaultValue: 'Students' }),
      value:
        (instructor.total_students ?? 0) >= 1000
          ? `${((instructor.total_students ?? 0) / 1000).toFixed(1)}K`
          : (instructor.total_students ?? 0).toString(),
    },
    {
      label: t('instructorProfile.courses', {}, { defaultValue: 'Courses' }),
      value: (instructor.total_courses ?? 0).toString(),
    },
    {
      label: t('nav.reviews', {}, { defaultValue: 'Reviews' }),
      value: (instructor.total_reviews ?? 0).toLocaleString(),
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
      <main className={cm.cn(cm.flexFactor(1))}>
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('white'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -40),
              cm.offset('right', -40),
              cm.w(96),
              cm.h(96),
              cm.bgColor('surface', 10),
              cm.cornerRadius('full'),
              cm.blur('3xl'),
              cm.pointerEvents('none'),
            )}
          ></div>
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', -40),
              cm.offset('left', -40),
              cm.w(96),
              cm.h(96),
              cm.bgColor('secondary-container', 20),
              cm.cornerRadius('full'),
              cm.blur('3xl'),
              cm.pointerEvents('none'),
            )}
          ></div>
          <div
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 16),
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.position('relative'),
              cm.zIndex(10),
              cm.display('grid'),
              cm.when({ from: 'lg' }).gridTemplate([{ px: 180 }, { fr: 1 }]),
              cm.gap(10),
              cm.alignItems('center'),
            )}
          >
            <img
              src={avatar}
              alt={instructor.name}
              className={cm.cn(
                cm.w(44),
                cm.h(44),
                cm.cornerRadius('full'),
                cm.objectFit('cover'),
                cm.borderWidth({ px: 6 }),
                cm.borderColor('surface', undefined, 20),
                cm.shadow('2xl'),
              )}
            />
            <div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.opacity(80),
                  cm.sp('mb', 2),
                )}
              >
                {t('instructorProfile.eyebrow', {}, { defaultValue: 'Instructor' })}
              </p>
              <h1
                data-mol-id="instructor-profile-name"
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                  cm.lineHeight({ ratio: 1.05 }),
                  cm.sp('mb', 3),
                )}
              >
                {instructor.name}
              </h1>
              {instructor.bio && (
                <p
                  data-mol-id="instructor-profile-bio"
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.textColor('white', 85),
                    cm.maxW('xl'),
                    cm.sp('mb', 6),
                  )}
                >
                  {instructor.bio}
                </p>
              )}
              <div className={cm.cn(cm.display('flex'), cm.flexWrap('wrap'), cm.gap(8))}>
                {stats.map((s) => (
                  <div key={s.label} data-mol-id={`instructor-stat-${s.label.toLowerCase()}`}>
                    <p
                      className={cm.cn(
                        cm.textSize('3xl'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tighter'),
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
                        cm.opacity(80),
                        cm.sp('mt', 1),
                      )}
                    >
                      {s.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 16), cm.maxW('7xl'), cm.sp('mx', 'auto'))}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.when({ from: 'lg' }).gridColumns(3),
              cm.gap(10),
              cm.alignItems('start'),
            )}
          >
            <div
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.sp('p', 8),
                cm.when({ from: 'lg' }).position('sticky'),
                cm.when({ from: 'lg' }).offset('top', 8),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 3),
                )}
              >
                {t('nav.about', {}, { defaultValue: 'About' })}
              </h2>
              <p className={cm.cn(cm.textColor('on-surface'), cm.lineHeight('relaxed'))}>
                {instructor.bio ??
                  t(
                    'instructorProfile.bioEmpty',
                    {},
                    { defaultValue: 'This instructor has not written a bio yet.' },
                  )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.when({ from: 'lg' }).columnSpan(2),
                cm.spaceBetween(12, 'vertical'),
              )}
            >
              <section>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('baseline'),
                    cm.justifyContent('between'),
                    cm.sp('mb', 6),
                  )}
                >
                  <h2
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(
                      'instructorProfile.coursesByName',
                      { name: instructor.name },
                      { defaultValue: 'Courses by {{name}}' },
                    )}
                  </h2>
                  <span
                    data-mol-id="instructor-courses-count"
                    className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
                  >
                    {t(
                      'instructorProfile.coursesCount',
                      { count: courses.length },
                      { defaultValue: '{{count}} courses' },
                    )}
                  </span>
                </div>
                {courses.length === 0 ? (
                  <p
                    data-mol-id="instructor-courses-empty"
                    className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}
                  >
                    {t(
                      'instructorProfile.coursesEmpty',
                      {},
                      { defaultValue: 'No published courses from this instructor yet.' },
                    )}
                  </p>
                ) : (
                  <div
                    data-mol-id="instructor-courses-grid"
                    className={cm.cn(
                      cm.display('grid'),
                      cm.gridColumns(1),
                      cm.when({ from: 'sm' }).gridColumns(2),
                      cm.gap(6),
                    )}
                  >
                    {courses
                      .filter((c) => c.status === 'published')
                      .map((c) => (
                        <CourseTile
                          key={c.id}
                          id={c.id}
                          title={c.title}
                          instructor={instructor.name}
                          rating={c.rating_avg ?? 0}
                          reviewCount={c.rating_count ?? 0}
                          priceCents={(c.price_cents ?? 0) > 0 ? c.price_cents : undefined}
                          originalPriceCents={c.original_price_cents ?? undefined}
                          imageSeed={c.slug ?? c.id}
                        />
                      ))}
                  </div>
                )}
              </section>
              <section>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('baseline'),
                    cm.justifyContent('between'),
                    cm.sp('mb', 2),
                  )}
                >
                  <h2
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('instructorProfile.recentReviews', {}, { defaultValue: 'Recent reviews' })}
                  </h2>
                </div>
                {reviews.length === 0 ? (
                  <p
                    data-mol-id="instructor-reviews-empty"
                    className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}
                  >
                    {t('instructorProfile.reviewsEmpty', {}, { defaultValue: 'No reviews yet.' })}
                  </p>
                ) : (
                  <div
                    data-mol-id="instructor-reviews"
                    className={cm.cn(
                      cm.bgColor('surface-container-lowest'),
                      cm.cornerRadius('2xl'),
                      cm.shadow('sm'),
                      cm.sp('px', 8),
                    )}
                  >
                    {reviews.map((r) => (
                      <ReviewCard
                        key={r.id}
                        authorName={`Student ${String(r.userId).slice(0, 6)}`}
                        authorRole={t(
                          'instructorProfile.studentRole',
                          { appName: APP_NAME },
                          { defaultValue: '{{appName}} learner' },
                        )}
                        rating={r.rating}
                        postedAt={timeAgo(t, r.createdAt)}
                        body={r.body ?? r.title ?? ''}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default InstructorProfile
