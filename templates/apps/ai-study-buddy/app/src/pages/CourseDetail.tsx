import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { MasteryRing } from '../components/MasteryRing.js'
import { PageBody, PageHeader } from '../components/PageHeader.js'

interface TopicRow {
  id: string
  title: string
  description?: string
  subject?: string
  mastery_score?: number
  material_count?: number
}

interface MaterialRow {
  id: string
  title: string
  content?: string
  material_type?: string
  embedding_status?: string
  created_at?: string
}

const STATUS_TONE = (
  idx: number,
  total: number,
  mastery: number,
): { bg: string; fg: string; labelKey: string; labelDefault: string; icon: string } => {
  // Distribute lessons across statuses based on overall topic mastery.
  const cm = getClassMap()
  const ratio = total > 0 ? idx / total : 0
  const masteredThreshold = mastery / 100
  if (ratio < masteredThreshold * 0.6) {
    return {
      bg: cm.bgColor('success-light', 60),
      fg: cm.textColor('success'),
      labelKey: 'courseDetail.status.mastered',
      labelDefault: 'Mastered',
      icon: 'check_circle',
    }
  }
  if (ratio < masteredThreshold) {
    return {
      bg: cm.bgColor('primary-container', 15),
      fg: cm.textColor('primary'),
      labelKey: 'courseDetail.status.reviewing',
      labelDefault: 'Reviewing',
      icon: 'autorenew',
    }
  }
  if (ratio < masteredThreshold + 0.2) {
    return {
      bg: cm.bgColor('info-container', 30),
      fg: cm.textColor('info'),
      labelKey: 'courseDetail.status.learning',
      labelDefault: 'Learning',
      icon: 'bolt',
    }
  }
  return {
    bg: cm.bgColor('surface-container-high'),
    fg: cm.textColor('on-surface-variant'),
    labelKey: 'courseDetail.status.notStarted',
    labelDefault: 'Not started',
    icon: 'lock',
  }
}

export function CourseDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()

  const [topic, setTopic] = useState<TopicRow | null>(null)
  const [materials, setMaterials] = useState<MaterialRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    Promise.all([
      http.get<TopicRow>(`/api/topics/${id}`),
      http.get<MaterialRow[]>(`/api/topics/${id}/materials`),
    ])
      .then(([topicRes, matRes]) => {
        if (cancelled) return
        setTopic(topicRes.data ?? null)
        setMaterials(Array.isArray(matRes.data) ? matRes.data : [])
        setError(null)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(
          e instanceof Error
            ? e.message
            : t('courseDetail.error', {}, { defaultValue: 'Could not load course.' }),
        )
        setMaterials([])
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  const mastery = Number(topic?.mastery_score ?? 0)
  const totalLessons = (materials ?? []).length

  const segments = (() => {
    const masteredFrac = mastery / 100
    const masteredCount = Math.round(totalLessons * masteredFrac * 0.6)
    const reviewingCount = Math.round(totalLessons * masteredFrac * 0.4)
    const learningCount = Math.round(totalLessons * 0.2)
    const notStarted = Math.max(0, totalLessons - masteredCount - reviewingCount - learningCount)
    return {
      mastered: masteredCount,
      reviewing: reviewingCount,
      learning: learningCount,
      notStarted,
    }
  })()

  return (
    <div
      data-mol-id="page-course-detail"
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      <PageHeader
        eyebrow={t('nav.course', {}, { defaultValue: 'Course' })}
        title={topic?.title ?? t('nav.course', {}, { defaultValue: 'Course' })}
        subtitle={
          topic
            ? t(
                'courseDetail.summary',
                { count: totalLessons, mastery: mastery },
                { defaultValue: '{{count}} lessons · {{mastery}}% mastery' },
              )
            : undefined
        }
        actions={
          id ? (
            <Link
              to={`/study/${id}`}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.cornerRadius('xl'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                play_arrow
              </span>
              {t('common.continue', {}, { defaultValue: 'Continue' })}
            </Link>
          ) : null
        }
      />

      <PageBody>
        {error ? <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p> : null}

        {topic === null && !error ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('courseDetail.loading', {}, { defaultValue: 'Loading course…' })}
          </p>
        ) : topic ? (
          <>
            {topic.description ? (
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  'serif-text',
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {topic.description}
              </p>
            ) : null}

            <section
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.gap(6),
                cm.when({ from: 'lg' }).gridTemplate([{ px: 260 }, { fr: 1 }]),
              )}
            >
              <aside
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius({ rem: 2 }),
                  cm.bgColor('surface-container-lowest'),
                  'shadow-ambient',
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.alignItems('center'),
                )}
              >
                <MasteryRing size={180} segments={segments} />
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mt', 4),
                    'serif-text',
                    cm.italic,
                    cm.textAlign('center'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'courseDetail.masteryHint',
                    {},
                    {
                      defaultValue:
                        "Pace yourself — review what you know before learning what you don't.",
                    },
                  )}
                </p>
              </aside>

              {(materials ?? []).length === 0 ? (
                <div
                  className={cm.cn(
                    cm.sp('p', 12),
                    cm.textCenter,
                    cm.cornerRadius('3xl'),
                    cm.borderWidth(),
                    cm.borderStyle('dashed'),
                    cm.borderColor('outline-variant', undefined, 30),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('5xl'),
                      cm.sp('mb', 3),
                      cm.opacity(50),
                      cm.textColor('on-surface-variant'),
                    )}
                    aria-hidden="true"
                  >
                    collections_bookmark
                  </span>
                  <p
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('semibold'),
                      cm.sp('mb', 1),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('courseDetail.empty.title', {}, { defaultValue: 'No lessons yet' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      'serif-text',
                      cm.italic,
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'courseDetail.empty.body',
                      {},
                      { defaultValue: 'Add a study material to start mastering this topic.' },
                    )}
                  </p>
                </div>
              ) : (
                <ol className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
                  {(materials ?? []).map((lesson, i) => {
                    const tone = STATUS_TONE(i, totalLessons, mastery)
                    return (
                      <li key={lesson.id}>
                        <div
                          className={cm.cn(
                            cm.sp('p', 5),
                            cm.flex({ align: 'center', gap: 'md' }),
                            cm.cornerRadius('2xl'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant', undefined, 20),
                            cm.bgColor('surface-container-lowest'),
                            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                            cm.transition('colors'),
                          )}
                        >
                          <span
                            className={cm.cn(
                              cm.w(8),
                              cm.h(8),
                              cm.flex({ align: 'center', justify: 'center' }),
                              cm.fontWeight('bold'),
                              cm.textSize('sm'),
                              cm.cornerRadius('full'),
                              cm.bgColor('surface-container-high'),
                              cm.textColor('on-surface-variant'),
                              cm.tabularNumbers,
                            )}
                          >
                            {String(i + 1).padStart(2, '0')}
                          </span>
                          <div className={cm.flex1}>
                            <p
                              className={cm.cn(
                                cm.textSize('base'),
                                cm.fontWeight('semibold'),
                                cm.textColor('on-surface'),
                              )}
                            >
                              {lesson.title}
                            </p>
                            <p
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.sp('mt', 0.5),
                                cm.textColor('on-surface-variant'),
                                cm.tabularNumbers,
                              )}
                            >
                              {(lesson.material_type ?? 'notes').toUpperCase()}
                            </p>
                          </div>
                          <span
                            className={cm.cn(
                              cm.flex({ align: 'center', gap: 'xs' }),
                              cm.sp('px', 3),
                              cm.sp('py', 1),
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.cornerRadius('full'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('wider'),
                              tone.bg,
                              tone.fg,
                            )}
                          >
                            <span
                              className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                              aria-hidden="true"
                            >
                              {tone.icon}
                            </span>
                            {t(tone.labelKey, {}, { defaultValue: tone.labelDefault })}
                          </span>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </section>
          </>
        ) : null}
      </PageBody>
    </div>
  )
}
