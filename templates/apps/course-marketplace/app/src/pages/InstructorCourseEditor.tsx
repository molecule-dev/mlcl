/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
/**
 * InstructorCourseEditor — owner-only authoring view.
 *
 * Loads /api/courses/:id and /api/lessons/course/:id, then exposes:
 *   - reorder/edit/delete lectures (lessons table)
 *   - add new lecture (POST /api/lessons)
 *   - edit course details (PATCH /api/courses/:id)
 *   - publish updates (PATCH /api/courses/:id with status='published')
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'
import { api, type CourseSummary, type Lesson } from '../lib/api.js'

const TABS = ['curriculum', 'details', 'pricing'] as const
type Tab = (typeof TABS)[number]

function formatDuration(sec: number): string {
  const minutes = Math.floor(sec / 60)
  const seconds = sec % 60
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
}

export function InstructorCourseEditor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const params = useParams<{ id: string }>()
  const id = params.id ?? ''

  const [course, setCourse] = useState<CourseSummary | null>(null)
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('curriculum')

  const [draftTitle, setDraftTitle, fillDraftTitle] = useForm({
    defaultValues: { draftTitle: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: params.id,
  }).asState('draftTitle')
  const [draftDescription, setDraftDescription, fillDraftDescription] = useForm({
    defaultValues: { draftDescription: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: params.id,
  }).asState('draftDescription')
  const [draftCategory, setDraftCategory, fillDraftCategory] = useForm({
    defaultValues: { draftCategory: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: params.id,
  }).asState('draftCategory')
  const [draftPrice, setDraftPrice, fillDraftPrice] = useForm({
    defaultValues: { draftPrice: '0' },
    resetOptions: { keepDirtyValues: true },
    resetKey: params.id,
  }).asState('draftPrice')
  const [savingDetails, setSavingDetails] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const [newLessonTitle, setNewLessonTitle] = useState('')
  const [newLessonDuration, setNewLessonDuration] = useState('5')
  const [newLessonFreePreview, setNewLessonFreePreview] = useState(false)
  const [creatingLesson, setCreatingLesson] = useState(false)

  const totalLectures = lessons.length
  const totalSeconds = useMemo(
    () => lessons.reduce((acc, l) => acc + (l.duration_sec ?? 0), 0),
    [lessons],
  )
  const totalHours = (totalSeconds / 3600).toFixed(1)

  useEffect(() => {
    if (!id) return
    let alive = true
    setLoading(true)
    setError(null)
    Promise.all([
      api<CourseSummary>(`/courses/${id}`),
      api<Lesson[]>(`/lessons/course/${id}`).catch(() => []),
    ])
      .then(([c, l]) => {
        if (!alive) return
        setCourse(c)
        setLessons(Array.isArray(l) ? l : [])
        fillDraftTitle(c.title ?? '')
        fillDraftDescription(c.description ?? '')
        fillDraftCategory(c.category ?? '')
        fillDraftPrice(((c.price_cents ?? 0) / 100).toFixed(2))
      })
      .catch((err) => {
        if (!alive) return
        const message = err instanceof Error ? err.message : 'Course not found'
        setError(message)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [id, fillDraftTitle, fillDraftDescription, fillDraftCategory, fillDraftPrice])

  const reload = async () => {
    const [c, l] = await Promise.all([
      api<CourseSummary>(`/courses/${id}`),
      api<Lesson[]>(`/lessons/course/${id}`).catch(() => [] as Lesson[]),
    ])
    setCourse(c)
    setLessons(Array.isArray(l) ? l : [])
  }

  const saveDetails = async () => {
    setSavingDetails(true)
    setStatusMessage(null)
    try {
      const priceCents = Math.max(0, Math.round(Number(draftPrice) * 100))
      await api<CourseSummary>(`/courses/${id}`, {
        method: 'PATCH',
        body: {
          title: draftTitle,
          description: draftDescription,
          category: draftCategory,
          price_cents: priceCents,
        },
      })
      await reload()
      setStatusMessage(t('common.saved', {}, { defaultValue: 'Saved' }))
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save'
      setStatusMessage(message)
    } finally {
      setSavingDetails(false)
    }
  }

  const publish = async () => {
    setPublishing(true)
    setStatusMessage(null)
    try {
      await api<CourseSummary>(`/courses/${id}`, {
        method: 'PATCH',
        body: { status: 'published' },
      })
      track({ name: 'course.published', properties: { courseId: String(id) } })
      await reload()
      setStatusMessage(t('status.published', {}, { defaultValue: 'Published' }))
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to publish'
      setStatusMessage(message)
    } finally {
      setPublishing(false)
    }
  }

  const addLesson = async () => {
    if (!newLessonTitle.trim()) return
    setCreatingLesson(true)
    setStatusMessage(null)
    try {
      const durationSec = Math.max(0, Math.round(Number(newLessonDuration) * 60))
      await api<Lesson>('/lessons', {
        method: 'POST',
        body: {
          course_id: id,
          title: newLessonTitle.trim(),
          duration_sec: durationSec,
          sort_order: lessons.length,
          free_preview: newLessonFreePreview,
        },
      })
      setNewLessonTitle('')
      setNewLessonDuration('5')
      setNewLessonFreePreview(false)
      await reload()
      setStatusMessage(t('instructorEditor.addedLesson', {}, { defaultValue: 'Lesson added' }))
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to add lesson'
      setStatusMessage(message)
    } finally {
      setCreatingLesson(false)
    }
  }

  const removeLesson = async (lessonId: string) => {
    try {
      await api(`/lessons/${lessonId}`, { method: 'DELETE' })
      await reload()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete'
      setStatusMessage(message)
    }
  }

  const tabLabels: Record<Tab, string> = {
    curriculum: t('instructorEditor.tab.curriculum', {}, { defaultValue: 'Curriculum' }),
    details: t('nav.details', {}, { defaultValue: 'Details' }),
    pricing: t('nav.pricing', {}, { defaultValue: 'Pricing' }),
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
            data-mol-id="course-editor-loading"
            className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}
          >
            {t('instructorEditor.loading', {}, { defaultValue: 'Loading course…' })}
          </p>
        </main>
        <Footer />
      </div>
    )
  }

  if (!course || error) {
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
            data-mol-id="course-editor-error"
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('instructorEditor.notFound', {}, { defaultValue: 'Course not found or not yours' })}
          </h1>
          <button
            type="button"
            onClick={() => navigate('/instructor')}
            className={cm.cn(
              cm.bgColor('primary-container'),
              cm.textColor('on-primary'),
              cm.sp('px', 5),
              cm.sp('py', 2.5),
              cm.cornerRadius('xl'),
              cm.fontWeight('bold'),
            )}
          >
            {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
          </button>
        </main>
        <Footer />
      </div>
    )
  }

  const isPublished = course.status === 'published'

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
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 20),
          )}
        >
          <div
            className={cm.cn(cm.sp('px', 6), cm.sp('py', 8), cm.maxW('7xl'), cm.sp('mx', 'auto'))}
          >
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.justifyContent('between'),
                cm.alignItems('end'),
                cm.gap(6),
                cm.sp('mb', 8),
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
                    cm.sp('mb', 2),
                  )}
                >
                  {isPublished
                    ? t(
                        'instructorEditor.eyebrowPublished',
                        {},
                        { defaultValue: 'Course editor · Published' },
                      )
                    : t('instructorEditor.eyebrow', {}, { defaultValue: 'Course editor · Draft' })}
                </p>
                <h1
                  data-mol-id="course-editor-title"
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.when({ from: 'md' }).textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                    cm.sp('mb', 2),
                  )}
                >
                  {course.title}
                </h1>
                <p
                  data-mol-id="course-editor-totals"
                  className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}
                >
                  {t(
                    'instructorEditor.totals',
                    { sections: 1, lectures: totalLectures, hours: totalHours },
                    {
                      defaultValue:
                        '{{sections}} sections · {{lectures}} lectures · {{hours}}h total',
                    },
                  )}
                </p>
              </div>
              <div className={cm.cn(cm.display('flex'), cm.gap(3), cm.alignItems('center'))}>
                {statusMessage && (
                  <span
                    data-mol-id="course-editor-status"
                    className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
                  >
                    {statusMessage}
                  </span>
                )}
                <Link
                  to={`/courses/${course.id}`}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface'),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                    cm.transition('colors'),
                  )}
                  data-mol-id="preview-course"
                >
                  {t('instructorEditor.preview', {}, { defaultValue: 'Preview' })}
                </Link>
                <button
                  onClick={publish}
                  disabled={publishing}
                  type="button"
                  data-mol-id="publish-course"
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary-container'),
                    cm.textColor('on-primary'),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.shadow({ x: 0, y: 8, blur: 24, color: { rgb: [99, 54, 224], alpha: 0.2 } }),
                    cm.when({ on: 'hover' }).bgColor('primary'),
                    cm.transition('colors'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                >
                  {publishing
                    ? t('common.publishingEllipsis', {}, { defaultValue: 'Publishing…' })
                    : isPublished
                      ? t(
                          'instructorEditor.publishUpdates',
                          {},
                          { defaultValue: 'Publish updates' },
                        )
                      : t('instructorEditor.publish', {}, { defaultValue: 'Publish course' })}
                </button>
              </div>
            </div>
            <nav
              className={cm.cn(
                cm.display('flex'),
                cm.gap(2),
                cm.overflow('auto', 'x'),
                cm.sp('mb', { px: -1 }),
              )}
            >
              {TABS.map((tabId) => (
                <button
                  key={tabId}
                  type="button"
                  data-mol-id={`tab-${tabId}`}
                  onClick={() => setTab(tabId)}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.whiteSpace('nowrap'),
                    cm.borderWidth(2, 'bottom'),
                    cm.transition('colors'),
                    tab === tabId
                      ? cm.cn(cm.borderColor('primary'), cm.textColor('primary'))
                      : cm.cn(
                          cm.borderColor('transparent'),
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                        ),
                  )}
                  aria-pressed={tab === tabId}
                >
                  {tabLabels[tabId]}
                </button>
              ))}
            </nav>
          </div>
        </section>

        <section
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 12), cm.maxW('7xl'), cm.sp('mx', 'auto'))}
        >
          {tab === 'curriculum' && (
            <div className={cm.cn(cm.spaceBetween(5, 'vertical'))}>
              <article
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
                    cm.sp('px', 6),
                    cm.sp('py', 5),
                    cm.bgColor('surface-container-low'),
                  )}
                >
                  <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3))}>
                    <h3 className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                      {t('instructorEditor.allLessons', {}, { defaultValue: 'All lessons' })}
                    </h3>
                  </div>
                  <span
                    data-mol-id="course-editor-lecture-count"
                    className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                  >
                    {t(
                      'instructorEditor.lectureCount',
                      { count: lessons.length },
                      { defaultValue: '{{count}} lectures' },
                    )}
                  </span>
                </div>
                {lessons.length === 0 ? (
                  <p
                    data-mol-id="course-editor-empty"
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 8),
                      cm.textColor('on-surface-variant'),
                      cm.textSize('sm'),
                    )}
                  >
                    {t(
                      'instructorEditor.emptyLessons',
                      {},
                      { defaultValue: 'No lessons yet — add your first lecture below.' },
                    )}
                  </p>
                ) : (
                  <ul
                    data-mol-id="course-editor-lessons"
                    className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 15))}
                  >
                    {lessons.map((lesson, idx) => (
                      <li
                        key={lesson.id}
                        data-mol-id={`course-editor-lesson-${lesson.id}`}
                        className={cm.cn(
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.gap(3),
                          cm.sp('px', 6),
                          cm.sp('py', 3),
                          cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                          cm.transition('colors'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.textColor('on-surface-variant'),
                            cm.textSize('sm'),
                            cm.w(8),
                            cm.tabularNumbers,
                          )}
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textColor('primary'),
                            cm.textSize({ px: 20 }),
                          )}
                          aria-hidden="true"
                        >
                          play_circle
                        </span>
                        <span
                          className={cm.cn(
                            cm.flexFactor(1),
                            cm.textSize('sm'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {lesson.title}
                          {lesson.free_preview && (
                            <span
                              className={cm.cn(
                                cm.sp('ml', 2),
                                cm.textSize({ px: 10 }),
                                cm.fontWeight('black'),
                                cm.textTransform('uppercase'),
                                cm.letterSpacing('widest'),
                                cm.textColor('primary'),
                              )}
                            >
                              {t('instructorEditor.preview', {}, { defaultValue: 'Preview' })}
                            </span>
                          )}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.tabularNumbers,
                          )}
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {formatDuration(lesson.duration_sec ?? 0)}
                        </span>
                        <ConfirmButton
                          onConfirm={() => removeLesson(lesson.id)}
                          label={t(
                            'instructorEditor.deleteLecture',
                            {},
                            { defaultValue: 'Delete lecture' },
                          )}
                          confirmLabel={t(
                            'instructorEditor.confirmDelete',
                            {},
                            { defaultValue: 'Delete this lesson?' },
                          )}
                          disarmSeconds={6}
                          size="sm"
                          variant="ghost"
                          data-mol-id={`delete-lesson-${lesson.id}`}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </article>
              <article
                className={cm.cn(
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.sp('p', 6),
                )}
              >
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.textColor('on-surface'),
                    cm.sp('mb', 4),
                  )}
                >
                  {t('instructorEditor.addLesson', {}, { defaultValue: 'Add lesson' })}
                </h3>
                <div
                  className={cm.cn(
                    cm.display('grid'),
                    cm.when({ from: 'sm' }).gridTemplate([{ fr: 2 }, { fr: 1 }, 'auto', 'auto']),
                    cm.gap(3),
                    cm.alignItems('end'),
                  )}
                >
                  <label className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(1))}>
                    <span
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('form.title', {}, { defaultValue: 'Title' })}
                    </span>
                    <input
                      type="text"
                      value={newLessonTitle}
                      onChange={(e) => setNewLessonTitle(e.target.value)}
                      data-mol-id="new-lesson-title"
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.cornerRadius('lg'),
                        cm.bgColor('surface-container-low'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.textColor('on-surface'),
                      )}
                      placeholder={t(
                        'instructorEditor.lessonTitlePlaceholder',
                        {},
                        { defaultValue: 'e.g. Intro to systems' },
                      )}
                    />
                  </label>
                  <label className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(1))}>
                    <span
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('instructorEditor.durationMin', {}, { defaultValue: 'Duration (min)' })}
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={newLessonDuration}
                      onChange={(e) => setNewLessonDuration(e.target.value)}
                      data-mol-id="new-lesson-duration"
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.cornerRadius('lg'),
                        cm.bgColor('surface-container-low'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.textColor('on-surface'),
                      )}
                    />
                  </label>
                  <label
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.sp('mb', 2),
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={newLessonFreePreview}
                      onChange={(e) => setNewLessonFreePreview(e.target.checked)}
                      data-mol-id="new-lesson-preview"
                    />
                    <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
                      {t('instructorEditor.freePreview', {}, { defaultValue: 'Free preview' })}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={addLesson}
                    disabled={creatingLesson || !newLessonTitle.trim()}
                    data-mol-id="add-lesson"
                    className={cm.cn(
                      cm.sp('px', 5),
                      cm.sp('py', 2.5),
                      cm.cornerRadius('xl'),
                      cm.bgColor('primary-container'),
                      cm.textColor('on-primary'),
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.when({ on: 'hover' }).bgColor('primary'),
                      cm.transition('colors'),
                      cm.when({ on: 'disabled' }).opacity(60),
                    )}
                  >
                    {creatingLesson
                      ? t('common.addingEllipsis', {}, { defaultValue: 'Adding…' })
                      : t('instructorEditor.addLesson', {}, { defaultValue: 'Add lesson' })}
                  </button>
                </div>
              </article>
            </div>
          )}

          {tab === 'details' && (
            <div
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.sp('p', 6),
                cm.spaceBetween(4, 'vertical'),
                cm.maxW('3xl'),
              )}
            >
              <label className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(1))}>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('form.title', {}, { defaultValue: 'Title' })}
                </span>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  data-mol-id="course-edit-title"
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.textColor('on-surface'),
                  )}
                />
              </label>
              <label className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(1))}>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('form.description', {}, { defaultValue: 'Description' })}
                </span>
                <textarea
                  value={draftDescription}
                  onChange={(e) => setDraftDescription(e.target.value)}
                  rows={6}
                  data-mol-id="course-edit-description"
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.textColor('on-surface'),
                  )}
                />
              </label>
              <label className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(1))}>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('form.category', {}, { defaultValue: 'Category' })}
                </span>
                <input
                  type="text"
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value)}
                  data-mol-id="course-edit-category"
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.textColor('on-surface'),
                  )}
                />
              </label>
              <button
                type="button"
                onClick={saveDetails}
                disabled={savingDetails}
                data-mol-id="save-course-details"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary'),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.when({ on: 'hover' }).bgColor('primary'),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                {savingDetails
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('instructorEditor.saveDetails', {}, { defaultValue: 'Save details' })}
              </button>
            </div>
          )}

          {tab === 'pricing' && (
            <div
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.sp('p', 6),
                cm.spaceBetween(4, 'vertical'),
                cm.maxW('md'),
              )}
            >
              <label className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(1))}>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('instructorEditor.fieldPriceUsd', {}, { defaultValue: 'Price (USD)' })}
                </span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={draftPrice}
                  onChange={(e) => setDraftPrice(e.target.value)}
                  data-mol-id="course-edit-price"
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.textColor('on-surface'),
                  )}
                />
              </label>
              <button
                type="button"
                onClick={saveDetails}
                disabled={savingDetails}
                data-mol-id="save-course-pricing"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary'),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.when({ on: 'hover' }).bgColor('primary'),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                {savingDetails
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('instructorEditor.savePricing', {}, { defaultValue: 'Save pricing' })}
              </button>
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default InstructorCourseEditor
