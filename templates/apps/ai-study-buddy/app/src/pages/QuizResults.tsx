import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PageBody, PageHeader } from '../components/PageHeader.js'
import { StatCard } from '../components/StatCard.js'

interface QuestionRow {
  id: string
  position: number
  question: string
  options: string[] | string
  correct_index: number
  explanation?: string
}

interface QuizPayload {
  id: string
  title: string
  questions: QuestionRow[]
}

interface AttemptRow {
  id: string
  score: number
  correct_count: number
  total_count: number
  answers: number[] | string
  created_at: string
}

const parseList = <T,>(raw: T[] | string | null | undefined): T[] => {
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed as T[]
    } catch (_error) {
      /* ignore — raw string is not JSON, return [] */
    }
  }
  return []
}

export function QuizResults() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()

  const [quiz, setQuiz] = useState<QuizPayload | null>(null)
  const [attempts, setAttempts] = useState<AttemptRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    Promise.all([
      http.get<QuizPayload>(`/api/quizzes/${id}`),
      http.get<AttemptRow[]>(`/api/quizzes/${id}/attempts`),
    ])
      .then(([quizRes, attemptsRes]) => {
        if (cancelled) return
        setQuiz(quizRes.data ?? null)
        setAttempts(Array.isArray(attemptsRes.data) ? attemptsRes.data : [])
        setError(null)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(
          e instanceof Error
            ? e.message
            : t('quizResults.error', {}, { defaultValue: 'Could not load quiz results.' }),
        )
        setAttempts([])
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  const latest = (attempts ?? [])[0]
  const allAnswers = parseList<number>(latest?.answers)
  const total = quiz?.questions.length ?? 0
  const correct = latest?.correct_count ?? 0
  const score = latest?.score ?? 0
  const incorrectCount = (latest?.total_count ?? total) - correct
  // We don't track skipped separately in DB — treat answers === -1 as skipped.
  const skipped = allAnswers.filter((a) => a === -1).length
  const incorrect = Math.max(0, incorrectCount - skipped)

  return (
    <div
      data-mol-id="page-quiz-results"
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      <PageHeader
        eyebrow={t('quizResults.eyebrow', {}, { defaultValue: 'Results' })}
        title={t('quizResults.title', {}, { defaultValue: 'Quiz complete' })}
        subtitle={quiz?.title}
        actions={
          id ? (
            <Link
              to={`/quiz/${id}`}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              {t('quizResults.retry', {}, { defaultValue: 'Retry quiz' })}
            </Link>
          ) : null
        }
      />

      <PageBody>
        {error ? <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p> : null}

        {quiz === null && !error ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('quizResults.loading', {}, { defaultValue: 'Loading results…' })}
          </p>
        ) : !latest ? (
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
              history
            </span>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('semibold'),
                cm.sp('mb', 1),
                cm.textColor('on-surface'),
              )}
            >
              {t('quizResults.empty.title', {}, { defaultValue: 'No attempts yet' })}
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
                'quizResults.empty.body',
                {},
                { defaultValue: 'Take this quiz to see your score breakdown here.' },
              )}
            </p>
          </div>
        ) : (
          <>
            <section
              className={cm.cn(
                cm.sp('p', 10),
                cm.position('relative'),
                cm.overflow('hidden'),
                cm.cornerRadius({ rem: 2 }),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.textColor('white'),
              )}
            >
              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.zIndex(10),
                  cm.display('grid'),
                  cm.gridColumns(1),
                  cm.alignItems('center'),
                  cm.gap(8),
                  cm.when({ from: 'md' }).gridTemplate([{ px: 200 }, { fr: 1 }]),
                )}
              >
                <div
                  data-mol-id="results-score"
                  className={cm.cn(
                    cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
                    cm.h(40),
                    cm.w(40),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 15),
                    cm.backdropBlur('md'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('5xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tighter'),
                      cm.tabularNumbers,
                    )}
                  >
                    {score}
                    <span className={cm.cn(cm.textSize('2xl'), cm.textColor('primary-fixed'))}>
                      %
                    </span>
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.sp('mt', 1),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('primary-fixed'),
                    )}
                  >
                    {t('quizResults.score', {}, { defaultValue: 'Score' })}
                  </span>
                </div>
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('primary-fixed', 80),
                      cm.sp('mb', 2),
                    )}
                  >
                    {t('form.summary', {}, { defaultValue: 'Summary' })}
                  </p>
                  <h2
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.sp('mb', 2),
                    )}
                  >
                    {t(
                      'quizResults.tagline',
                      { score },
                      { defaultValue: '{{score}}% on this attempt' },
                    )}
                  </h2>
                  <p className={cm.cn('serif-text', cm.italic, cm.textColor('primary-fixed', 90))}>
                    {t(
                      'quizResults.encouragement',
                      {},
                      {
                        defaultValue: 'Review the explanations below for the questions you missed.',
                      },
                    )}
                  </p>
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.pointerEvents('none'),
                  cm.position('absolute'),
                  cm.offset('right', -20),
                  cm.offset('bottom', -20),
                  cm.w(80),
                  cm.h(80),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 10),
                  cm.blur('3xl'),
                )}
                aria-hidden="true"
              />
            </section>

            <section className={cm.cn(cm.display('grid'), cm.gridColumns(3), cm.gap(4))}>
              <StatCard
                tone="success"
                icon="check_circle"
                label={t('quizResults.kpi.correct', {}, { defaultValue: 'Correct' })}
                value={correct}
              />
              <StatCard
                tone="primary"
                icon="cancel"
                label={t('quizResults.kpi.incorrect', {}, { defaultValue: 'Incorrect' })}
                value={incorrect}
              />
              <StatCard
                tone="info"
                icon="remove_circle"
                label={t('quizResults.kpi.skipped', {}, { defaultValue: 'Skipped' })}
                value={skipped}
              />
            </section>

            <section className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
              <h3
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('quizResults.review', {}, { defaultValue: 'Per-question review' })}
              </h3>
              <ol className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
                {(quiz?.questions ?? []).map((q, i) => {
                  const userAnswer = allAnswers[i] ?? -1
                  const options = (() => {
                    if (Array.isArray(q.options)) return q.options.map(String)
                    if (typeof q.options === 'string') {
                      try {
                        const parsed = JSON.parse(q.options)
                        if (Array.isArray(parsed)) return parsed.map(String)
                      } catch (_error) {
                        /* ignore — options may be a plain string, fall back to [] */
                      }
                    }
                    return []
                  })()
                  const status: 'correct' | 'incorrect' | 'skipped' =
                    userAnswer === -1
                      ? 'skipped'
                      : userAnswer === q.correct_index
                        ? 'correct'
                        : 'incorrect'
                  const tone =
                    status === 'correct'
                      ? {
                          bg: cm.bgColor('success-light', 50),
                          fg: cm.textColor('success'),
                          icon: 'check_circle',
                          label: 'Correct',
                        }
                      : status === 'incorrect'
                        ? {
                            bg: cm.bgColor('error-container'),
                            fg: cm.textColor('on-error-container'),
                            icon: 'cancel',
                            label: 'Incorrect',
                          }
                        : {
                            bg: cm.bgColor('surface-container-high'),
                            fg: cm.textColor('on-surface-variant'),
                            icon: 'remove_circle',
                            label: 'Skipped',
                          }
                  return (
                    <li
                      key={q.id}
                      className={cm.cn(
                        cm.sp('p', 5),
                        cm.cornerRadius('2xl'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 20),
                        cm.bgColor('surface-container-lowest'),
                      )}
                    >
                      <div className={cm.cn(cm.flex({ align: 'start', gap: 'md' }))}>
                        <span
                          className={cm.cn(
                            cm.w(8),
                            cm.h(8),
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.cornerRadius('full'),
                            cm.fontWeight('bold'),
                            cm.tabularNumbers,
                            cm.textSize('sm'),
                            cm.bgColor('surface-container-high'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {i + 1}
                        </span>
                        <div className={cm.cn(cm.flex1, cm.flex({ direction: 'col', gap: 'xs' }))}>
                          <p
                            className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}
                          >
                            {q.question}
                          </p>
                          <p
                            className={cm.cn(
                              cm.textSize('sm'),
                              'serif-text',
                              cm.textColor('on-surface-variant'),
                            )}
                          >
                            <span className={cm.fontWeight('bold')}>
                              {t('quizResults.your', {}, { defaultValue: 'Your answer:' })}
                            </span>{' '}
                            {userAnswer === -1 ? '—' : (options[userAnswer] ?? '?')} ·{' '}
                            <span className={cm.fontWeight('bold')}>
                              {t('quizResults.actual', {}, { defaultValue: 'Correct:' })}
                            </span>{' '}
                            {options[q.correct_index] ?? '?'}
                          </p>
                          {q.explanation ? (
                            <p
                              className={cm.cn(
                                cm.textSize('sm'),
                                cm.sp('mt', 2),
                                'serif-text',
                                cm.italic,
                                cm.textColor('on-surface-variant', 80),
                              )}
                            >
                              {q.explanation}
                            </p>
                          ) : null}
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
                          {t(`quizResults.status.${status}`, {}, { defaultValue: tone.label })}
                        </span>
                      </div>
                    </li>
                  )
                })}
              </ol>
            </section>
          </>
        )}
      </PageBody>
    </div>
  )
}
