/**
 * CourseDetail — public catalog view for a single course.
 *
 * Reads /api/courses/:id (decorated with instructor name + rating
 * counts), /api/lessons/course/:id (full curriculum, with locked
 * video URLs for non-enrolled visitors), and
 * /api/reviews/course/:id (public reviews list). The aside checks
 * whether the caller is already enrolled (`/api/enrollments`) — if
 * so, the CTA flips to "Continue learning" and links into the lesson
 * player. Otherwise it kicks off a Stripe Checkout session via
 * `/api/checkout/create-session` (or the free-enrollment fast-path
 * for `price_cents = 0`).
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import type { UserProfile } from '@molecule/app-auth'
import type { TranslateFunction } from '@molecule/app-i18n'
import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'
import { ReviewCard } from '../components/ReviewCard.js'
import {
  api,
  type CourseSummary,
  type EnrolledCourse,
  type Lesson,
  type Review,
} from '../lib/api.js'

function formatDollars(cents: number | null | undefined): string {
  return `$${(Number(cents ?? 0) / 100).toFixed(2)}`
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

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

export function CourseDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth<UserProfile>()
  const params = useParams<{ id: string }>()
  const courseId = params.id ?? ''

  const [course, setCourse] = useState<CourseSummary | null>(null)
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [enrollment, setEnrollment] = useState<EnrolledCourse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [enrollBusy, setEnrollBusy] = useState(false)
  const [enrollError, setEnrollError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setLoadError(null)
    Promise.all([
      api<CourseSummary>(`/courses/${courseId}`).catch((err) => {
        throw err
      }),
      api<Lesson[]>(`/lessons/course/${courseId}`).catch(() => [] as Lesson[]),
      api<Review[]>(`/reviews/course/${courseId}`).catch(() => [] as Review[]),
      user
        ? api<EnrolledCourse[]>('/enrollments').catch(() => [] as EnrolledCourse[])
        : Promise.resolve([] as EnrolledCourse[]),
    ])
      .then(([c, l, r, enrollments]) => {
        if (!alive) return
        setCourse(c)
        setLessons(Array.isArray(l) ? l : [])
        setReviews(Array.isArray(r) ? r : [])
        const matchEnrollment = Array.isArray(enrollments)
          ? (enrollments.find((e) => String(e.course_id) === courseId) ?? null)
          : null
        setEnrollment(matchEnrollment)
      })
      .catch((err: unknown) => {
        if (!alive) return
        const message = err instanceof Error ? err.message : 'Failed to load course'
        setLoadError(message)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [courseId, user])

  const totalLectures = lessons.length
  const totalSeconds = useMemo(
    () => lessons.reduce((s, l) => s + Number(l.duration_sec ?? 0), 0),
    [lessons],
  )
  const totalHours = Math.max(1, Math.round(totalSeconds / 3600))
  const firstFreePreview = useMemo(
    () => lessons.find((l) => l.free_preview === true) ?? null,
    [lessons],
  )

  // Group lessons into a single section for now (DB schema doesn't carry
  // section names; can be derived from a lesson `section_title` later).
  const grouped: { id: string; title: string; lessons: Lesson[]; duration: string }[] =
    useMemo(() => {
      if (lessons.length === 0) return []
      const totalDurationLabel = t(
        'courseDetail.minutes',
        { count: Math.floor(totalSeconds / 60) },
        { defaultValue: '{{count}} min' },
      )
      return [
        {
          id: 'curriculum',
          title: t('courseDetail.fullCurriculum', {}, { defaultValue: 'Full curriculum' }),
          lessons,
          duration: totalDurationLabel,
        },
      ]
    }, [lessons, totalSeconds, t])

  const [openSection, setOpenSection] = useState<string | null>('curriculum')

  const startCheckout = async () => {
    if (!course) return
    setEnrollError(null)
    if (!user) {
      // Same shape AuthGuard uses — Login restores `state.from` after sign-in.
      navigate('/login', { state: { from: { pathname: `/courses/${courseId}` } } })
      return
    }
    setEnrollBusy(true)
    try {
      const res = await api<{
        url?: string
        free?: boolean
        enrollmentId?: string
        error?: string
      }>('/checkout/create-session', {
        method: 'POST',
        body: { course_id: courseId },
      })
      if (res.free && res.enrollmentId) {
        track({
          name: 'course.enrolled',
          properties: { courseId: String(courseId), status: 'free' },
        })
        navigate(`/my-learning`)
        return
      }
      if (res.url) {
        track({
          name: 'course.checkout_started',
          properties: { courseId: String(courseId) },
        })
        window.location.href = res.url
        return
      }
      setEnrollError(
        res.error ??
          t('nav.couldNotStartCheckout', {}, { defaultValue: 'Could not start checkout.' }),
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Checkout failed'
      setEnrollError(message)
    } finally {
      setEnrollBusy(false)
    }
  }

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
            data-mol-id="course-detail-loading"
            className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}
          >
            {t('courseDetail.loading', {}, { defaultValue: 'Loading course…' })}
          </p>
        </main>
        <Footer />
      </div>
    )
  }

  if (loadError || !course) {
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
            data-mol-id="course-detail-error"
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('courseDetail.notFoundTitle', {}, { defaultValue: 'Course unavailable' })}
          </h1>
          <p className={cm.cn(cm.textColor('on-surface-variant'))}>
            {loadError ??
              t(
                'courseDetail.notFoundBody',
                {},
                { defaultValue: 'This course may have been removed or is not yet published.' },
              )}
          </p>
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
            {t('courseDetail.browseCatalog', {}, { defaultValue: 'Browse catalog' })}
          </Link>
        </main>
        <Footer />
      </div>
    )
  }

  const priceCents = Number(course.price_cents ?? 0)
  const originalCents = Number(course.original_price_cents ?? 0)
  const showOriginal = originalCents > priceCents
  const discountPct = showOriginal
    ? Math.round(((originalCents - priceCents) / originalCents) * 100)
    : 0

  const enrollLabel = enrollment
    ? t('courseDetail.continueLearning', {}, { defaultValue: 'Continue learning' })
    : priceCents === 0
      ? t('courseDetail.enrollFree', {}, { defaultValue: 'Enroll for free' })
      : t('courseDetail.enrollNow', {}, { defaultValue: 'Enroll now' })

  const onEnroll = () => {
    if (enrollment) {
      const firstLesson = lessons[0]
      if (firstLesson) navigate(`/lesson/${firstLesson.id}`)
      else navigate(`/my-learning`)
      return
    }
    void startCheckout()
  }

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
              cm.offset('bottom', -32),
              cm.offset('left', -20),
              cm.w(80),
              cm.h(80),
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
              cm.when({ from: 'lg' }).gridTemplate([{ fr: 1 }, { px: 400 }]),
              cm.gap(12),
              cm.alignItems('start'),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.opacity(80),
                  cm.sp('mb', 3),
                )}
              >
                {t(
                  'courseDetail.eyebrow',
                  { category: course.category ?? 'Course', appName: APP_NAME },
                  { defaultValue: '{{category}} · {{appName}}' },
                )}
              </p>
              <h1
                data-mol-id="course-title"
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.when({ from: 'lg' }).textSize('6xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                  cm.lineHeight({ ratio: 1.05 }),
                  cm.sp('mb', 4),
                )}
              >
                {course.title}
              </h1>
              {course.description && (
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.textColor('white', 85),
                    cm.sp('mb', 6),
                    cm.maxW('2xl'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {course.description}
                </p>
              )}
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.flexWrap('wrap'),
                  cm.alignItems('center'),
                  cm.columnGap(6),
                  cm.rowGap(2),
                  cm.textSize('sm'),
                )}
              >
                <span className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(1.5))}>
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('tertiary-fixed-dim'),
                      cm.textSize({ px: 18 }),
                      'filled-icon',
                    )}
                  >
                    star
                  </span>
                  <span className={cm.cn(cm.fontWeight('bold'))}>
                    {(course.rating_avg ?? 0).toFixed(1)}
                  </span>
                  <span className={cm.cn(cm.opacity(80))}>
                    {t(
                      'courseDetail.reviewCount',
                      { count: (course.rating_count ?? 0).toLocaleString() },
                      { defaultValue: '({{count}} reviews)' },
                    )}
                  </span>
                </span>
                <span className={cm.cn(cm.opacity(80))}>
                  {t(
                    'courseDetail.students',
                    { count: (course.total_enrollments ?? 0).toLocaleString() },
                    { defaultValue: '{{count}} students enrolled' },
                  )}
                </span>
                {course.published_at && (
                  <span className={cm.cn(cm.opacity(80))}>
                    {t(
                      'courseDetail.published',
                      { when: new Date(course.published_at).toLocaleDateString() },
                      { defaultValue: 'Published {{when}}' },
                    )}
                  </span>
                )}
              </div>
              {course.instructor_id && (
                <div
                  className={cm.cn(
                    cm.sp('mt', 6),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(3),
                  )}
                >
                  <img
                    src={
                      course.instructor_avatar_url ??
                      `https://i.pravatar.cc/96?u=${course.instructor_id}`
                    }
                    alt={course.instructor_name ?? 'Instructor'}
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.cornerRadius('full'),
                      cm.borderWidth(2),
                      cm.borderColor('surface', undefined, 30),
                      cm.objectFit('cover'),
                    )}
                  />
                  <div>
                    <Link
                      to={`/instructors/${course.instructor_id}`}
                      data-mol-id="course-instructor-link"
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                      )}
                    >
                      {course.instructor_name ?? `${APP_NAME} instructor`}
                    </Link>
                    <p className={cm.cn(cm.textSize('xs'), cm.opacity(80))}>
                      {t(
                        'courseDetail.instructorRole',
                        { appName: APP_NAME },
                        { defaultValue: 'Lead instructor on {{appName}}' },
                      )}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <aside
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.textColor('on-surface'),
                cm.cornerRadius('2xl'),
                cm.shadow('2xl'),
                cm.overflow('hidden'),
                cm.when({ from: 'lg' }).position('sticky'),
                cm.when({ from: 'lg' }).offset('top', 8),
              )}
            >
              <div className={cm.cn(cm.position('relative'), cm.aspectRatio('video'))}>
                <img
                  src={
                    course.thumbnail_url ??
                    `https://picsum.photos/seed/${course.slug ?? course.id}/640/360`
                  }
                  alt={course.title}
                  className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                />
                {firstFreePreview && (
                  <Link
                    to={`/lesson/${firstFreePreview.id}`}
                    data-mol-id="preview-video"
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.inset(0),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.bgColor('foreground', 30),
                      cm.when({ on: 'hover' }).bgColor('foreground', 40),
                      cm.transition('colors'),
                    )}
                    aria-label={t(
                      'courseDetail.previewVideo',
                      {},
                      { defaultValue: 'Preview video' },
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.w(16),
                        cm.h(16),
                        cm.bgColor('surface', 95),
                        cm.cornerRadius('full'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.shadow('lg'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('3xl'),
                          cm.textColor('primary'),
                          'filled-icon',
                        )}
                      >
                        play_arrow
                      </span>
                    </span>
                  </Link>
                )}
              </div>
              <div className={cm.cn(cm.sp('p', 6), cm.spaceBetween(4, 'vertical'))}>
                <div className={cm.cn(cm.display('flex'), cm.alignItems('baseline'), cm.gap(3))}>
                  <span
                    data-mol-id="course-price"
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.textColor('on-surface'),
                    )}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {priceCents === 0
                      ? t('nav.free', {}, { defaultValue: 'Free' })
                      : formatDollars(priceCents)}
                  </span>
                  {showOriginal && priceCents > 0 && (
                    <span
                      className={cm.cn(
                        cm.textSize('base'),
                        cm.textColor('on-surface-variant'),
                        cm.textDecoration('line-through'),
                      )}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {formatDollars(originalCents)}
                    </span>
                  )}
                  {showOriginal && priceCents > 0 && (
                    <span
                      className={cm.cn(
                        cm.sp('ml', 'auto'),
                        cm.bgColor({ var: '--color-lectura-green-bg' }),
                        cm.textColor({ var: '--color-lectura-green' }),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.cornerRadius('default'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                      )}
                    >
                      {t(
                        'courseDetail.percentOff',
                        { percent: discountPct },
                        { defaultValue: '{{percent}}% off' },
                      )}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onEnroll}
                  disabled={enrollBusy}
                  data-mol-id="enroll-now"
                  className={cm.cn(
                    cm.display('block'),
                    cm.w('full'),
                    cm.textAlign('center'),
                    cm.sp('py', 4),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary-container'),
                    cm.textColor('on-primary'),
                    cm.fontWeight('bold'),
                    cm.shadow({ x: 0, y: 8, blur: 24, color: { rgb: [99, 54, 224], alpha: 0.25 } }),
                    cm.when({ on: 'hover' }).bgColor('primary'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.transition('all'),
                    cm.when({ on: 'disabled' }).opacity(50),
                    cm.when({ on: 'disabled' }).cursor('not-allowed'),
                  )}
                >
                  {enrollBusy
                    ? t('courseDetail.checkoutPending', {}, { defaultValue: 'Starting checkout…' })
                    : enrollLabel}
                </button>
                {enrollError && (
                  <p
                    data-mol-id="enroll-error"
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('error'),
                      cm.textAlign('center'),
                    )}
                  >
                    {enrollError}
                  </p>
                )}
                {!enrollment && firstFreePreview && (
                  <Link
                    to={`/lesson/${firstFreePreview.id}`}
                    data-mol-id="preview-cta"
                    className={cm.cn(
                      cm.w('full'),
                      cm.display('block'),
                      cm.textAlign('center'),
                      cm.sp('py', 4),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container-low'),
                      cm.textColor('on-surface'),
                      cm.fontWeight('bold'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 20),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('courseDetail.watchFreePreview', {}, { defaultValue: 'Watch free preview' })}
                  </Link>
                )}
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.textAlign('center'),
                  )}
                >
                  {t('courseDetail.guarantee', {}, { defaultValue: '30-day money-back guarantee' })}
                </p>
                <ul
                  className={cm.cn(
                    cm.spaceBetween(2, 'vertical'),
                    cm.textSize('sm'),
                    cm.sp('pt', 4),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 20),
                  )}
                >
                  <li className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 18 }),
                        cm.textColor('primary'),
                      )}
                    >
                      play_circle
                    </span>
                    {t(
                      'courseDetail.includes.video',
                      { hours: totalHours },
                      { defaultValue: '{{hours}} hours of on-demand video' },
                    )}
                  </li>
                  <li className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 18 }),
                        cm.textColor('primary'),
                      )}
                    >
                      workspace_premium
                    </span>
                    {t(
                      'courseDetail.includes.cert',
                      {},
                      { defaultValue: 'Certificate of completion' },
                    )}
                  </li>
                  <li className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 18 }),
                        cm.textColor('primary'),
                      )}
                    >
                      all_inclusive
                    </span>
                    {t('courseDetail.includes.lifetime', {}, { defaultValue: 'Lifetime access' })}
                  </li>
                </ul>
              </div>
            </aside>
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
                cm.when({ from: 'lg' }).columnSpan(2),
                cm.spaceBetween(12, 'vertical'),
              )}
            >
              {course.description && (
                <div>
                  <h2
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                      cm.sp('mb', 4),
                    )}
                  >
                    {t('courseDetail.about', {}, { defaultValue: 'About this course' })}
                  </h2>
                  <p
                    data-mol-id="course-description"
                    className={cm.cn(cm.textColor('on-surface'), cm.lineHeight('relaxed'))}
                  >
                    {course.description}
                  </p>
                </div>
              )}

              <div>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('baseline'),
                    cm.justifyContent('between'),
                    cm.sp('mb', 5),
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
                    {t('courseDetail.curriculum', {}, { defaultValue: 'Curriculum' })}
                  </h2>
                  <p
                    data-mol-id="curriculum-stats"
                    className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
                  >
                    {t(
                      'courseDetail.curriculumStats',
                      { lectures: totalLectures, hours: totalHours },
                      { defaultValue: '{{lectures}} lectures · {{hours}}h total' },
                    )}
                  </p>
                </div>
                {grouped.length === 0 ? (
                  <p
                    data-mol-id="curriculum-empty"
                    className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}
                  >
                    {t(
                      'courseDetail.curriculumEmpty',
                      {},
                      {
                        defaultValue:
                          'Lessons will appear here once the instructor publishes them.',
                      },
                    )}
                  </p>
                ) : (
                  <div
                    className={cm.cn(
                      cm.bgColor('surface-container-lowest'),
                      cm.cornerRadius('2xl'),
                      cm.shadow('sm'),
                      cm.overflow('hidden'),
                    )}
                  >
                    {grouped.map((sec) => {
                      const open = openSection === sec.id
                      return (
                        <div
                          key={sec.id}
                          className={cm.cn(
                            cm.borderWidth(undefined, 'bottom'),
                            cm.borderColor('outline-variant', undefined, 15),
                            cm.when({ last: true }).borderWidth(0),
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => setOpenSection(open ? null : sec.id)}
                            className={cm.cn(
                              cm.w('full'),
                              cm.display('flex'),
                              cm.alignItems('center'),
                              cm.justifyContent('between'),
                              cm.gap(3),
                              cm.sp('px', 6),
                              cm.sp('py', 5),
                              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                              cm.transition('colors'),
                            )}
                            aria-expanded={open}
                          >
                            <span
                              className={cm.cn(
                                cm.display('flex'),
                                cm.alignItems('center'),
                                cm.gap(3),
                              )}
                            >
                              <span
                                className={cm.cn(
                                  cm.iconGlyphFont,
                                  cm.textColor('on-surface-variant'),
                                  cm.transition('transform'),
                                  open && cm.rotate(90),
                                )}
                                aria-hidden="true"
                              >
                                chevron_right
                              </span>
                              <span
                                className={cm.cn(
                                  cm.fontWeight('bold'),
                                  cm.textColor('on-surface'),
                                  cm.textAlign('left'),
                                )}
                              >
                                {sec.title}
                              </span>
                            </span>
                            <span
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.textColor('on-surface-variant'),
                                cm.fontWeight('medium'),
                                cm.textTransform('uppercase'),
                                cm.letterSpacing('widest'),
                              )}
                            >
                              {sec.lessons.length} · {sec.duration}
                            </span>
                          </button>
                          {open && (
                            <ul
                              className={cm.cn(
                                cm.bgColor('surface-container-low', 40),
                                cm.divider('y'),
                                cm.dividerColor('outline-variant', 15),
                              )}
                            >
                              {sec.lessons.map((lesson, i) => {
                                const canPlay = lesson.free_preview === true || !!enrollment
                                const inner = (
                                  <>
                                    <span
                                      className={cm.cn(
                                        cm.iconGlyphFont,
                                        cm.textSize({ px: 20 }),
                                        canPlay
                                          ? cm.textColor('primary')
                                          : cm.textColor('on-surface-variant'),
                                      )}
                                      aria-hidden="true"
                                    >
                                      {canPlay ? 'play_circle' : 'lock'}
                                    </span>
                                    <span
                                      className={cm.cn(
                                        cm.flexFactor(1),
                                        cm.textSize('sm'),
                                        cm.textColor('on-surface'),
                                      )}
                                    >
                                      {lesson.title}
                                      {lesson.free_preview === true && (
                                        <span
                                          className={cm.cn(
                                            cm.sp('ml', 2),
                                            cm.textSize({ px: 10 }),
                                            cm.textTransform('uppercase'),
                                            cm.letterSpacing('widest'),
                                            cm.fontWeight('bold'),
                                            cm.textColor('primary'),
                                          )}
                                        >
                                          {t(
                                            'courseDetail.freePreview',
                                            {},
                                            { defaultValue: 'Free preview' },
                                          )}
                                        </span>
                                      )}
                                    </span>
                                    <span
                                      className={cm.cn(
                                        cm.textSize('xs'),
                                        cm.textColor('on-surface-variant'),
                                      )}
                                      style={{ fontVariantNumeric: 'tabular-nums' }}
                                    >
                                      {formatDuration(Number(lesson.duration_sec ?? 0))}
                                    </span>
                                  </>
                                )
                                return (
                                  <li
                                    key={lesson.id ?? i}
                                    data-mol-id={`lesson-row-${lesson.id}`}
                                    className={cm.cn(
                                      cm.sp('px', 12),
                                      cm.sp('py', 3),
                                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                                      cm.transition('colors'),
                                    )}
                                  >
                                    {canPlay ? (
                                      <Link
                                        to={`/lesson/${lesson.id}`}
                                        className={cm.cn(
                                          cm.display('flex'),
                                          cm.alignItems('center'),
                                          cm.gap(3),
                                        )}
                                      >
                                        {inner}
                                      </Link>
                                    ) : (
                                      <div
                                        className={cm.cn(
                                          cm.display('flex'),
                                          cm.alignItems('center'),
                                          cm.gap(3),
                                        )}
                                      >
                                        {inner}
                                      </div>
                                    )}
                                  </li>
                                )
                              })}
                            </ul>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div>
                <h2
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                    cm.sp('mb', 5),
                  )}
                >
                  {t('courseDetail.reviews', {}, { defaultValue: 'Recent reviews' })}
                </h2>
                {reviews.length === 0 ? (
                  <p
                    data-mol-id="reviews-empty"
                    className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}
                  >
                    {t(
                      'courseDetail.reviewsEmpty',
                      {},
                      {
                        defaultValue:
                          'Be the first to leave a review after you complete the course.',
                      },
                    )}
                  </p>
                ) : (
                  <div
                    data-mol-id="course-reviews"
                    className={cm.cn(
                      cm.bgColor('surface-container-lowest'),
                      cm.cornerRadius('2xl'),
                      cm.shadow('sm'),
                      cm.sp('px', 8),
                    )}
                  >
                    {reviews.slice(0, 6).map((r) => (
                      <ReviewCard
                        key={r.id}
                        authorName={`Student ${String(r.userId).slice(0, 6)}`}
                        authorRole={t(
                          'courseDetail.studentRole',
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
              </div>
            </div>

            <aside
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.sp('p', 8),
                cm.spaceBetween(6, 'vertical'),
                cm.when({ from: 'lg' }).position('sticky'),
                cm.when({ from: 'lg' }).offset('top', 8),
              )}
            >
              <div>
                <h3
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 3),
                  )}
                >
                  {t('courseDetail.thisCourse', {}, { defaultValue: 'About this course' })}
                </h3>
                <dl className={cm.cn(cm.spaceBetween(3, 'vertical'), cm.textSize('sm'))}>
                  {[
                    {
                      k: t('courseDetail.level', {}, { defaultValue: 'Level' }),
                      v: course.level ?? 'beginner',
                    },
                    {
                      k: t('courseDetail.lectures', {}, { defaultValue: 'Lectures' }),
                      v: totalLectures.toString(),
                    },
                    {
                      k: t('form.duration', {}, { defaultValue: 'Duration' }),
                      v: `${totalHours}h`,
                    },
                    {
                      k: t('footer.language', {}, { defaultValue: 'Language' }),
                      v: t('courseDetail.languageEnglish', {}, { defaultValue: 'English' }),
                    },
                  ].map((row) => (
                    <div
                      key={row.k}
                      className={cm.cn(cm.display('flex'), cm.justifyContent('between'))}
                    >
                      <dt className={cm.cn(cm.textColor('on-surface-variant'))}>{row.k}</dt>
                      <dd className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                        {row.v}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
              {course.instructor_id && (
                <div
                  className={cm.cn(
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.sp('pt', 6),
                  )}
                >
                  <h3
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mb', 4),
                    )}
                  >
                    {t('courseDetail.instructor', {}, { defaultValue: 'Instructor' })}
                  </h3>
                  <Link
                    to={`/instructors/${course.instructor_id}`}
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(4),
                      'group',
                    )}
                  >
                    <img
                      src={
                        course.instructor_avatar_url ??
                        `https://i.pravatar.cc/128?u=${course.instructor_id}`
                      }
                      alt={course.instructor_name ?? 'Instructor'}
                      className={cm.cn(
                        cm.w(14),
                        cm.h(14),
                        cm.cornerRadius('full'),
                        cm.objectFit('cover'),
                      )}
                    />
                    <div>
                      <p
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.textColor('on-surface'),
                          cm.when({ group: 'hover' }).textColor('primary'),
                          cm.transition('colors'),
                        )}
                      >
                        {course.instructor_name ?? `${APP_NAME} instructor`}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {t('courseDetail.viewProfile', {}, { defaultValue: 'View profile →' })}
                      </p>
                    </div>
                  </Link>
                </div>
              )}
            </aside>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default CourseDetail
