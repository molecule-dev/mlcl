/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
/**
 * Lesson — single-lesson playback view.
 *
 * Reads the lesson via `/api/lessons/:id`, the parent course via
 * `/api/courses/:courseId`, and the full curriculum via
 * `/api/lessons/course/:courseId`. Mark-complete + watched-seconds
 * progress are POSTed to `/api/lessons/:id/progress`, which also
 * recomputes enrollment.progress on the server. Notes are persisted
 * per-lesson in localStorage (lesson_notes:<lessonId>) so they
 * survive reload without needing a notes table.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useForm, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { LessonRow } from '../components/LessonRow.js'
import { UserMenu } from '../components/UserMenu.js'
import { api, type CourseSummary, type Lesson as ApiLesson } from '../lib/api.js'

const TABS = ['overview', 'notes', 'transcript', 'discussion'] as const
type Tab = (typeof TABS)[number]

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function loadNotes(lessonId: string): string {
  if (typeof localStorage === 'undefined') return ''
  return localStorage.getItem(`lesson_notes:${lessonId}`) ?? ''
}

function saveNotes(lessonId: string, value: string): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(`lesson_notes:${lessonId}`, value)
}

export function Lesson() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const params = useParams<{ id?: string; lessonId?: string }>()
  const [search] = useSearchParams()
  const { user } = useAuth<UserProfile>()
  const lessonId = params.lessonId ?? params.id ?? search.get('lesson') ?? ''

  const [lesson, setLesson] = useState<ApiLesson | null>(null)
  const [course, setCourse] = useState<CourseSummary | null>(null)
  const [siblingLessons, setSiblingLessons] = useState<ApiLesson[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('overview')
  const [notes, setNotes, fillNotes] = useForm({
    defaultValues: { notes: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: lessonId,
  }).asState('notes')
  const [completing, setCompleting] = useState(false)
  const [completeError, setCompleteError] = useState<string | null>(null)
  const [watchedSec, setWatchedSec] = useState(0)
  const watchedRef = useRef(0)

  useEffect(() => {
    if (!lessonId) return
    let alive = true
    setLoading(true)
    setLoadError(null)
    api<ApiLesson>(`/lessons/${lessonId}`)
      .then(async (l) => {
        if (!alive) return
        setLesson(l)
        fillNotes(loadNotes(l.id))
        const courseId = String(l.course_id)
        const [c, siblings] = await Promise.all([
          api<CourseSummary>(`/courses/${courseId}`).catch(() => null),
          api<ApiLesson[]>(`/lessons/course/${courseId}`).catch(() => [] as ApiLesson[]),
        ])
        if (!alive) return
        setCourse(c)
        setSiblingLessons(Array.isArray(siblings) ? siblings : [])
      })
      .catch((err) => {
        if (!alive) return
        const message = err instanceof Error ? err.message : 'Lesson unavailable'
        setLoadError(message)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [lessonId, fillNotes])

  // Save notes to localStorage on every keystroke (debounced via React batching).
  useEffect(() => {
    if (lesson && String(lesson.id) === lessonId) saveNotes(lesson.id, notes)
  }, [lesson, lessonId, notes])

  const ordered = useMemo(
    () =>
      [...siblingLessons].sort(
        (a, b) =>
          Number(a.sort_order ?? a.order_index ?? 0) - Number(b.sort_order ?? b.order_index ?? 0),
      ),
    [siblingLessons],
  )
  const currentIdx = useMemo(() => ordered.findIndex((l) => l.id === lesson?.id), [ordered, lesson])
  const prev = currentIdx > 0 ? ordered[currentIdx - 1] : null
  const next = currentIdx >= 0 && currentIdx < ordered.length - 1 ? ordered[currentIdx + 1] : null

  const onMarkComplete = async () => {
    if (!lesson || completing) return
    setCompleting(true)
    setCompleteError(null)
    try {
      await api(`/lessons/${lesson.id}/progress`, {
        method: 'POST',
        body: {
          watched_seconds: Number(lesson.duration_sec ?? watchedRef.current ?? 0),
          progress_percent: 100,
          completed: true,
        },
      })
      // Optimistic local update, then push the user to the next lesson if any.
      setLesson((prevLesson) => (prevLesson ? { ...prevLesson, is_completed: true } : prevLesson))
      setSiblingLessons((prev) =>
        prev.map((l) => (l.id === lesson.id ? { ...l, is_completed: true } : l)),
      )
      track({
        name: 'lesson.completed',
        properties: {
          lessonId: String(lesson.id),
          courseId: String(lesson.course_id),
        },
      })
      if (next) navigate(`/lesson/${next.id}`)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to mark complete'
      setCompleteError(message)
    } finally {
      setCompleting(false)
    }
  }

  // Simulated playback timer: tick once per second while the player is "playing".
  // Real video integration would come from the HLS bond; until then this lets
  // the progress bar move so the UI is honest about playback state.
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (!playing || !lesson) return
    const interval = setInterval(() => {
      setWatchedSec((s) => {
        const next = Math.min(Number(lesson.duration_sec ?? 0), s + 1)
        watchedRef.current = next
        return next
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [playing, lesson])

  const tabLabels: Record<Tab, string> = {
    overview: t('lesson.tab.overview', {}, { defaultValue: 'Overview' }),
    notes: t('form.notes', {}, { defaultValue: 'Notes' }),
    transcript: t('lesson.tab.transcript', {}, { defaultValue: 'Transcript' }),
    discussion: t('lesson.tab.discussion', {}, { defaultValue: 'Discussion' }),
  }

  const completedCount = ordered.filter((l) => l.is_completed === true).length

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.bgColor('background'),
        )}
      >
        <p
          data-mol-id="lesson-loading"
          className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}
        >
          {t('lesson.loading', {}, { defaultValue: 'Loading lesson…' })}
        </p>
      </div>
    )
  }

  if (loadError || !lesson) {
    return (
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.gap(4),
          cm.bgColor('background'),
        )}
      >
        <p
          data-mol-id="lesson-error"
          className={cm.cn(cm.textColor('on-surface'), cm.textSize('base'))}
        >
          {loadError ?? t('lesson.notFound', {}, { defaultValue: 'Lesson not available.' })}
        </p>
        <Link to="/my-learning" className={cm.cn(cm.textColor('primary'), cm.fontWeight('bold'))}>
          {t('lesson.backToLearning', {}, { defaultValue: 'Back to My Learning' })}
        </Link>
      </div>
    )
  }

  const courseId = String(lesson.course_id)
  const totalSeconds = Number(lesson.duration_sec ?? 0)
  const progress = totalSeconds === 0 ? 0 : Math.round((watchedSec / totalSeconds) * 100)

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.display('flex'),
        cm.flexDirection('col'),
      )}
    >
      <header
        className={cm.cn(
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 20),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
        )}
      >
        <div
          className={cm.cn(
            cm.sp('px', 6),
            cm.h(16),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.maxW('screen-2xl'),
            cm.sp('mx', 'auto'),
          )}
        >
          <div
            className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(4), cm.minW(0))}
          >
            <Link
              to={`/courses/${courseId}`}
              data-mol-id="lesson-back"
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>arrow_back</span>
              {t('lesson.back', {}, { defaultValue: 'Course detail' })}
            </Link>
            <span
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('block'),
                cm.w('px'),
                cm.h(5),
                cm.bgColor('outline-variant', 30),
              )}
            ></span>
            <div
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('block'),
                cm.minW(0),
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
                {t('lesson.eyebrow', {}, { defaultValue: 'Now playing' })}
              </p>
              <p
                data-mol-id="lesson-title"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.textTruncate,
                )}
              >
                {lesson.title}
              </p>
            </div>
          </div>
          <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3))}>
            <span
              data-mol-id="lesson-progress-text"
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'lesson.progress',
                { done: completedCount, total: ordered.length },
                { defaultValue: '{{done}} / {{total}} lessons' },
              )}
            </span>
            {user && (
              <button
                onClick={onMarkComplete}
                type="button"
                disabled={completing || lesson.is_completed === true}
                data-mol-id="mark-complete"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(50),
                  cm.when({ on: 'disabled' }).cursor('not-allowed'),
                  lesson.is_completed
                    ? cm.cn(
                        cm.bgColor('secondary-container'),
                        cm.textColor('on-secondary-container'),
                      )
                    : cm.cn(
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.when({ on: 'hover' }).bgColor('primary-container'),
                      ),
                )}
              >
                {lesson.is_completed
                  ? t('common.completed', {}, { defaultValue: 'Completed' })
                  : completing
                    ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                    : t('lesson.markComplete', {}, { defaultValue: 'Mark complete' })}
              </button>
            )}
            <UserMenu />
          </div>
        </div>
      </header>

      {completeError && (
        <div
          className={cm.cn(
            cm.maxW('screen-2xl'),
            cm.sp('mx', 'auto'),
            cm.w('full'),
            cm.sp('px', 6),
            cm.sp('pt', 4),
          )}
        >
          <p
            role="alert"
            data-mol-id="lesson-complete-error"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
              cm.textSize('sm'),
            )}
          >
            {completeError}
          </p>
        </div>
      )}

      <div
        className={cm.cn(
          cm.flexFactor(1),
          cm.display('grid'),
          cm.when({ from: 'lg' }).gridTemplate([{ fr: 1 }, { px: 340 }]),
        )}
      >
        <main className={cm.cn(cm.sp('p', 6), cm.spaceBetween(6, 'vertical'))}>
          <div
            className={cm.cn(
              cm.cornerRadius('2xl'),
              cm.overflow('hidden'),
              cm.shadow('2xl'),
              cm.aspectRatio('video'),
              cm.position('relative'),
              cm.bgColor({ var: '--color-video-well' }),
            )}
          >
            <img
              src={
                lesson.thumbnail_url ?? `https://picsum.photos/seed/lesson-${lesson.id}/1280/720`
              }
              alt={lesson.title}
              className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'), cm.opacity(70))}
            />
            <button
              onClick={() => setPlaying((p) => !p)}
              type="button"
              data-mol-id="lesson-play"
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
              aria-label={
                playing
                  ? t('common.pause', {}, { defaultValue: 'Pause' })
                  : t('common.play', {}, { defaultValue: 'Play' })
              }
            >
              <span
                className={cm.cn(
                  cm.w(20),
                  cm.h(20),
                  cm.bgColor('surface', 95),
                  cm.cornerRadius('full'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.shadow('2xl'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize('4xl'),
                    cm.textColor('primary'),
                    'filled-icon',
                  )}
                >
                  {playing ? 'pause' : 'play_arrow'}
                </span>
              </span>
            </button>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', 0),
                cm.inset(0, 'x'),
                cm.gradientDirection('t'),
                cm.gradientFrom('black', 80),
                cm.gradientTo('transparent'),
                cm.sp('p', 4),
              )}
            >
              <div
                className={cm.cn(
                  cm.h(1),
                  cm.w('full'),
                  cm.bgColor('surface', 20),
                  cm.cornerRadius('full'),
                  cm.overflow('hidden'),
                )}
              >
                <div
                  data-mol-id="lesson-progressbar"
                  className={cm.cn(
                    cm.h('full'),
                    cm.bgColor('primary-container'),
                    cm.cornerRadius('full'),
                  )}
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.justifyContent('between'),
                  cm.textSize('xs'),
                  cm.textColor('white', 85),
                  cm.fontWeight('medium'),
                  cm.sp('mt', 2),
                  cm.tabularNumbers,
                )}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                <span data-mol-id="lesson-current-time">{formatDuration(watchedSec)}</span>
                <span data-mol-id="lesson-total-time">{formatDuration(totalSeconds)}</span>
              </div>
            </div>
          </div>

          <div
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
            )}
          >
            <nav
              className={cm.cn(
                cm.display('flex'),
                cm.gap(1),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant', undefined, 15),
                cm.sp('px', 6),
                cm.overflow('auto', 'x'),
              )}
            >
              {TABS.map((id) => (
                <button
                  key={id}
                  type="button"
                  data-mol-id={`lesson-tab-${id}`}
                  onClick={() => setTab(id)}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.whiteSpace('nowrap'),
                    cm.borderWidth(2, 'bottom'),
                    cm.transition('colors'),
                    tab === id
                      ? cm.cn(cm.borderColor('primary'), cm.textColor('primary'))
                      : cm.cn(
                          cm.borderColor('transparent'),
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                        ),
                  )}
                >
                  {tabLabels[id]}
                </button>
              ))}
            </nav>
            <div className={cm.cn(cm.sp('p', 6))}>
              {tab === 'overview' && (
                <article
                  className={cm.cn(
                    cm.appStyle('prose'),
                    cm.appStyle('prose-sm'),
                    cm.maxW('none'),
                    cm.textColor('on-surface'),
                  )}
                >
                  <p
                    data-mol-id="lesson-overview-body"
                    className={cm.cn(cm.textColor('on-surface'), cm.lineHeight('relaxed'))}
                  >
                    {lesson.description ??
                      t(
                        'lesson.overview.empty',
                        {},
                        { defaultValue: 'This lesson does not have a written summary yet.' },
                      )}
                  </p>
                </article>
              )}
              {tab === 'notes' && (
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  data-mol-id="lesson-notes"
                  placeholder={t(
                    'lesson.notes.placeholder',
                    {},
                    {
                      defaultValue:
                        'Capture your thoughts. Notes are private and saved per-lesson.',
                    },
                  )}
                  className={cm.cn(
                    cm.w('full'),
                    cm.minH({ px: 240 }),
                    cm.resize('y'),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('xl'),
                    cm.sp('px', 5),
                    cm.sp('py', 4),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('outline'),
                    cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).shadow({
                      inset: true,
                      x: 0,
                      y: 0,
                      blur: 0,
                      spread: 2,
                      color: { rgb: [75, 8, 201], alpha: 0.4 },
                    }),
                    cm.transition('all'),
                  )}
                />
              )}
              {tab === 'transcript' && (
                <p
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.textSize('sm'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'lesson.transcript.placeholder',
                    {},
                    { defaultValue: 'Auto-generated transcript appears here as the lesson plays.' },
                  )}
                </p>
              )}
              {tab === 'discussion' && (
                <p
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.textSize('sm'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'lesson.discussion.placeholder',
                    {},
                    {
                      defaultValue: 'Discussion threads load here. Be the first to ask a question.',
                    },
                  )}
                </p>
              )}
            </div>
          </div>

          <div className={cm.cn(cm.display('flex'), cm.justifyContent('between'), cm.gap(3))}>
            {prev ? (
              <Link
                to={`/lesson/${prev.id}`}
                data-mol-id="prev-lesson"
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.textColor('on-surface'),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>arrow_back</span>
                {t('lesson.previous', {}, { defaultValue: 'Previous lesson' })}
              </Link>
            ) : (
              <span></span>
            )}
            {next && (
              <Link
                to={`/lesson/${next.id}`}
                data-mol-id="next-lesson"
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary'),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.shadow('md'),
                  cm.when({ on: 'hover' }).bgColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('lesson.next', {}, { defaultValue: 'Next lesson' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                  arrow_forward
                </span>
              </Link>
            )}
          </div>
        </main>

        <aside
          className={cm.cn(
            cm.bgColor('background'),
            cm.borderWidth(undefined, 'left'),
            cm.borderColor('outline-variant', undefined, 20),
            cm.w('full'),
            cm.when({ from: 'lg' }).w({ px: 340 }),
            cm.when({ from: 'lg' }).maxH('screen'),
            cm.when({ from: 'lg' }).overflow('auto', 'y'),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 5),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 20),
              cm.position('sticky'),
              cm.offset('top', 16),
              cm.bgColor('background'),
              cm.zIndex(10),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 1),
              )}
            >
              {t('lesson.curriculum', {}, { defaultValue: 'Course curriculum' })}
            </p>
            <p
              data-mol-id="lesson-course-title"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.lineClamp(2),
              )}
            >
              {course?.title ?? '—'}
            </p>
          </div>
          <nav>
            {ordered.map((sib, i) => (
              <LessonRow
                key={sib.id}
                courseId={courseId}
                lessonId={sib.id}
                index={i + 1}
                title={sib.title}
                durationLabel={formatDuration(Number(sib.duration_sec ?? 0))}
                kind="video"
                completed={!!sib.is_completed}
                active={sib.id === lesson.id}
              />
            ))}
          </nav>
        </aside>
      </div>
    </div>
  )
}

export default Lesson
