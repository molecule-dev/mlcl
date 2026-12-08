import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface QuizRow {
  id: string
  title: string
  description?: string | null
  category?: string | null
  status: string
  time_per_question_s?: number
  scoring_mode?: 'speed' | 'flat'
}

interface QuestionRow {
  id: string
  prompt: string
  type: string
  choices: string[] | string | null
  correct_answer: string
  points: number
  time_limit_s: number
  position: number
}

const KEYS = ['A', 'B', 'C', 'D'] as const
type AnswerKey = (typeof KEYS)[number]

const ANSWER_PALETTE: Record<AnswerKey, string> = {
  get A() {
    return getClassMap().cn(
      getClassMap().bgColor('rose-500', 10),
      getClassMap().borderColor('rose-300'),
      getClassMap().textColor('error'),
    )
  },
  get B() {
    return getClassMap().cn(
      getClassMap().bgColor('blue-500', 10),
      getClassMap().borderColor('blue-300'),
      getClassMap().textColor('blue-500'),
    )
  },
  get C() {
    return getClassMap().cn(
      getClassMap().bgColor('amber-500', 10),
      getClassMap().borderColor('amber-300'),
      getClassMap().textColor('warning'),
    )
  },
  get D() {
    return getClassMap().cn(
      getClassMap().bgColor('emerald-500', 10),
      getClassMap().borderColor('emerald-300'),
      getClassMap().textColor('success'),
    )
  },
}

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in (res as object)) {
    return (res as { data: T }).data
  }
  return res as T
}

function parseChoices(raw: QuestionRow['choices']): string[] {
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch (_error) {
      // Invalid JSON stored in DB; fall back to empty choices array
      return []
    }
  }
  return []
}

function blankChoices(): string[] {
  return ['', '', '', '']
}

export function QuizBuilder() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id: quizId } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const http = useHttpClient()
  const [quiz, setQuiz] = useState<QuizRow | null>(null)
  const [title, setTitle] = useState('')
  const [questions, setQuestions] = useState<QuestionRow[]>([])
  const [activeId, setActiveId] = useState<string>('')
  const [savingTitle, setSavingTitle] = useState(false)
  const [savingQuestion, setSavingQuestion] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!quizId) return
    setLoading(true)
    try {
      const [qRes, questionsRes] = await Promise.all([
        http.get(`/api/quizzes/${quizId}`),
        http.get(`/api/questions/quiz/${quizId}`),
      ])
      const loadedQuiz = unwrap<QuizRow>(qRes)
      const loadedQuestions = unwrap<QuestionRow[]>(questionsRes) ?? []
      if (!loadedQuiz) {
        setError(t('quizBuilder.notFound', {}, { defaultValue: 'Quiz not found.' }))
        return
      }
      setQuiz(loadedQuiz)
      setTitle(loadedQuiz.title)
      setQuestions(loadedQuestions)
      if (loadedQuestions.length > 0 && !activeId) {
        setActiveId(loadedQuestions[0]!.id)
      }
    } catch (err) {
      setError(t('quizBuilder.loadError', {}, { defaultValue: 'Could not load quiz.' }))
      console.error(err)
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http, quizId, t])

  useEffect(() => {
    void refresh()
  }, [refresh])

  if (loading) {
    return (
      <div className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('quizBuilder.loading', {}, { defaultValue: 'Loading editor…' })}
      </div>
    )
  }

  if (error || !quiz) {
    return (
      <div className={cm.cn(cm.sp('py', 12), cm.textCenter)}>
        <p className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'), cm.sp('mb', 4))}>{error}</p>
        <button
          type="button"
          onClick={() => navigate('/my-quizzes')}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.cornerRadius('xl'),
            cm.bgColor('primary'),
            cm.textColor('white'),
            cm.textSize('xs'),
            cm.fontWeight('extrabold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          {t('quizBuilder.back', {}, { defaultValue: 'Back to my quizzes' })}
        </button>
      </div>
    )
  }

  const active = questions.find((q) => q.id === activeId) ?? questions[0] ?? null

  async function saveTitle() {
    if (!quiz || title === quiz.title) return
    setSavingTitle(true)
    try {
      await http.put(`/api/quizzes/${quiz.id}`, { title })
      setQuiz({ ...quiz, title })
      track({ name: 'quiz.updated', properties: { quiz_id: quiz.id, field: 'title' } })
    } catch (_error) {
      setStatusMessage(
        t('quizBuilder.saveFailed', {}, { defaultValue: 'Could not save the title. Try again.' }),
      )
    } finally {
      setSavingTitle(false)
    }
  }

  async function patchQuestion(
    id: string,
    patch: Partial<QuestionRow> & { choicesArray?: string[] },
  ) {
    setSavingQuestion(id)
    try {
      const body: Record<string, unknown> = { ...patch }
      if (patch.choicesArray) {
        body.choices = patch.choicesArray
        delete body.choicesArray
      }
      const res = await http.put(`/api/questions/${id}`, body)
      const updated = unwrap<QuestionRow>(res)
      if (updated) {
        setQuestions((qs) =>
          qs.map((q) => {
            if (q.id !== id) return q
            // Keep the LOCAL choices: two blur-commit PUTs (choice A, then B)
            // race, and the earlier PUT's response can land last — trusting
            // the response's choices here would revert the sibling choice the
            // user just typed and re-disable its "mark correct" radio.
            return { ...updated, choices: q.choices }
          }),
        )
        track({ name: 'question.updated', properties: { question_id: id, quiz_id: quizId } })
      }
    } catch (_error) {
      setStatusMessage(
        t('quizBuilder.saveFailed', {}, { defaultValue: 'Could not save the title. Try again.' }),
      )
    } finally {
      setSavingQuestion(null)
    }
  }

  function updateChoice(id: string, idx: number, value: string) {
    setQuestions((qs) =>
      qs.map((q) => {
        if (q.id !== id) return q
        const choices = parseChoices(q.choices)
        while (choices.length < 4) choices.push('')
        choices[idx] = value
        return { ...q, choices }
      }),
    )
  }

  function commitChoices(id: string) {
    const target = questions.find((q) => q.id === id)
    if (!target) return
    const choices = parseChoices(target.choices)
    void patchQuestion(id, { choicesArray: choices })
  }

  function setCorrect(id: string, value: string) {
    setQuestions((qs) => qs.map((q) => (q.id === id ? { ...q, correct_answer: value } : q)))
    void patchQuestion(id, { correct_answer: value })
  }

  function setPrompt(id: string, value: string) {
    setQuestions((qs) => qs.map((q) => (q.id === id ? { ...q, prompt: value } : q)))
  }

  function commitPrompt(id: string) {
    const target = questions.find((q) => q.id === id)
    if (target) void patchQuestion(id, { prompt: target.prompt })
  }

  async function addQuestion() {
    if (!quiz) return
    const choices = blankChoices()
    try {
      const res = await http.post('/api/questions', {
        quiz_id: quiz.id,
        prompt: 'New question',
        type: 'multiple-choice',
        choices,
        correct_answer: '',
        points: 1000,
        time_limit_s: 20,
        position: questions.length,
      })
      const created = unwrap<QuestionRow>(res)
      if (created) {
        setQuestions((qs) => [...qs, created])
        setActiveId(created.id)
        track({
          name: 'question.created',
          properties: { question_id: created.id, quiz_id: quiz.id },
        })
      }
    } catch (_error) {
      setStatusMessage(
        t('quizBuilder.addFailed', {}, { defaultValue: 'Could not add the question. Try again.' }),
      )
    }
  }

  async function deleteQuestion(id: string) {
    try {
      await http.delete(`/api/questions/${id}`)
    } catch (_error) {
      setStatusMessage(
        t('quizBuilder.deleteFailed', {}, { defaultValue: 'Could not delete the question.' }),
      )
      return
    }
    track({ name: 'question.deleted', properties: { question_id: id, quiz_id: quizId } })
    setQuestions((qs) => qs.filter((q) => q.id !== id))
    if (activeId === id) {
      const remaining = questions.filter((q) => q.id !== id)
      setActiveId(remaining[0]?.id ?? '')
    }
  }

  async function publish() {
    if (!quiz) return
    setPublishing(true)
    setStatusMessage(null)
    try {
      const incomplete = questions.filter((q) => {
        const choices = parseChoices(q.choices).filter((c) => c.trim() !== '')
        return choices.length < 2 || !q.correct_answer || !choices.includes(q.correct_answer)
      })
      if (questions.length === 0 || incomplete.length > 0) {
        setStatusMessage(
          t(
            'quizBuilder.publishIncomplete',
            { count: incomplete.length },
            {
              defaultValue:
                'Add at least two answer choices and pick the correct one for {{count}} question(s) before publishing.',
            },
          ),
        )
        return
      }
      await http.post(`/api/quizzes/${quiz.id}/publish`, {})
      setQuiz({ ...quiz, status: 'published' })
      track({
        name: 'quiz.published',
        properties: { quiz_id: quiz.id, question_count: questions.length },
      })
      setStatusMessage(
        t('quizBuilder.published', {}, { defaultValue: 'Published — visible in Discover.' }),
      )
    } finally {
      setPublishing(false)
    }
  }

  return (
    <div className={cm.cn(cm.stack(6), cm.sp('py', 8))} data-testid="quiz-builder">
      <header
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.gap(4),
        )}
      >
        <div>
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('black'),
              cm.textColor('primary'),
            )}
          >
            {t('nav.editor', {}, { defaultValue: 'Editor' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mt', 1),
            )}
          >
            {t('quizBuilder.title', {}, { defaultValue: 'Build your quiz' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 2),
              cm.maxW('md'),
            )}
          >
            {t(
              'quizBuilder.subhead',
              {},
              {
                defaultValue:
                  'Edit the title, add questions, set choices and the correct answer. Changes save automatically.',
              },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              quiz.status === 'published'
                ? cm.cn(cm.bgColor('success-light'), cm.textColor('success'))
                : cm.cn(cm.bgColor('warning-light'), cm.textColor('warning')),
            )}
            data-testid="quiz-status"
          >
            {quiz.status === 'published'
              ? t('status.published', {}, { defaultValue: 'Published' })
              : t('quizBuilder.statusDraft', {}, { defaultValue: 'Draft' })}
          </span>
          {quiz.status === 'published' ? (
            <button
              type="button"
              onClick={() => navigate(`/quiz/${quiz.id}`)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface-variant'),
                cm.textSize('xs'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
              )}
            >
              {t('quizBuilder.preview', {}, { defaultValue: 'View' })}
            </button>
          ) : (
            <button
              type="button"
              onClick={publish}
              disabled={publishing}
              data-testid="publish-quiz"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.cornerRadius('xl'),
                cm.bgColor('primary'),
                cm.textColor('white'),
                cm.textSize('xs'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.shadow('md'),
                cm.shadowColor('primary', 20),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {publishing
                ? t('common.publishingEllipsis', {}, { defaultValue: 'Publishing…' })
                : t('quizBuilder.publish', {}, { defaultValue: 'Publish quiz' })}
            </button>
          )}
        </div>
      </header>

      {statusMessage ? (
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.cornerRadius('xl'),
            cm.bgColor('warning-light'),
            cm.textColor('warning'),
            cm.sp('px', 4),
            cm.sp('py', 2),
          )}
          data-testid="builder-status"
        >
          {statusMessage}
        </p>
      ) : null}

      <section
        className={cm.cn(
          cm.cornerRadius('3xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.sp('p', 6),
        )}
      >
        <label
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontWeight('black'),
            cm.textColor('on-surface-variant'),
            cm.sp('mb', 2),
            cm.display('block'),
          )}
        >
          {t('quizBuilder.titleLabel', {}, { defaultValue: 'Quiz title' })}
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => void saveTitle()}
          data-testid="quiz-title-input"
          className={cm.cn(
            cm.w('full'),
            cm.textSize('2xl'),
            cm.when({ from: 'md' }).textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.bgColor('transparent'),
            cm.borderWidth(2, 'bottom'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.sp('pb', 2),
            cm.transition('colors'),
          )}
        />
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.sp('mt', 3))}>
          {savingTitle
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t(
                'quizBuilder.idLabel',
                { id: quizId ?? 'new' },
                { defaultValue: 'Quiz id: {{id}}' },
              )}
        </p>
      </section>

      <section
        className={cm.cn(
          cm.grid({ cols: 1, gap: 'lg' }),
          cm.when({ from: 'lg' }).gridTemplate([{ px: 280 }, { fr: 1 }]),
        )}
      >
        <aside
          className={cm.cn(
            cm.cornerRadius('3xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
            cm.sp('p', 4),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 3))}>
            <h2
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('quizBuilder.questionsTitle', {}, { defaultValue: 'Questions' })}
            </h2>
            <button
              type="button"
              onClick={addQuestion}
              data-testid="add-question"
              className={cm.cn(
                cm.w(8),
                cm.h(8),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
                cm.textColor('white'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              aria-label={t('quizBuilder.addQuestion', {}, { defaultValue: 'Add question' })}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
                add
              </span>
            </button>
          </div>
          {questions.length === 0 ? (
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'quizBuilder.noQuestions',
                {},
                { defaultValue: 'No questions yet — add one to begin.' },
              )}
            </p>
          ) : (
            <ol className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
              {questions.map((q, i) => {
                const isActive = q.id === active?.id
                return (
                  <li key={q.id}>
                    <button
                      type="button"
                      onClick={() => setActiveId(q.id)}
                      data-testid={`question-tab-${i}`}
                      className={cm.cn(
                        cm.w('full'),
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.cornerRadius('xl'),
                        cm.textAlign('left'),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.transition('colors'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(2),
                        isActive
                          ? cm.cn(
                              cm.bgColor('primary'),
                              cm.textColor('white'),
                              cm.shadow('md'),
                              cm.shadowColor('primary', 20),
                            )
                          : cm.cn(
                              cm.bgColor('surface-container-low'),
                              cm.textColor('on-surface'),
                              cm.when({ on: 'hover' }).bgColor('surface-container'),
                            ),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.w(6),
                          cm.h(6),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 10 }),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.fontWeight('black'),
                          isActive
                            ? cm.cn(cm.bgColor('amber-400'), cm.textColor('amber-950'))
                            : cm.cn(cm.bgColor('primary', 20), cm.textColor('primary')),
                        )}
                      >
                        {i + 1}
                      </span>
                      <span className={cm.cn(cm.textTruncate, cm.flexFactor(1))}>
                        {q.prompt ||
                          t('quizBuilder.untitled', {}, { defaultValue: 'Untitled question' })}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          )}
        </aside>

        {active ? (
          <div
            className={cm.cn(
              cm.cornerRadius('3xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.shadow('sm'),
              cm.sp('p', 6),
            )}
            data-testid="question-editor"
          >
            <div
              className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}
            >
              <label
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('black'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('quizBuilder.promptLabel', {}, { defaultValue: 'Prompt' })}
              </label>
              <button
                type="button"
                onClick={() => void deleteQuestion(active.id)}
                data-testid="delete-question"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('error'),
                  cm.when({ on: 'hover' }).textColor('error'),
                )}
              >
                {t('quizBuilder.delete', {}, { defaultValue: 'Delete question' })}
              </button>
            </div>
            <textarea
              value={active.prompt}
              onChange={(e) => setPrompt(active.id, e.target.value)}
              onBlur={() => commitPrompt(active.id)}
              rows={3}
              data-testid="question-prompt"
              className={cm.cn(
                cm.w('full'),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('2xl'),
                cm.sp('p', 4),
                cm.textSize('base'),
                cm.fontWeight('bold'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 40),
              )}
            />

            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('mt', 5),
                cm.sp('mb', 3),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('black'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('quizBuilder.answersLabel', {}, { defaultValue: 'Answer choices' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('black'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {savingQuestion === active.id
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t(
                      'quizBuilder.timer',
                      { seconds: active.time_limit_s },
                      { defaultValue: '{{seconds}}s timer' },
                    )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.grid({ cols: 1, gap: 'sm' }),
                cm.when({ from: 'sm' }).gridColumns(2),
              )}
            >
              {KEYS.map((key, idx) => {
                const choices = parseChoices(active.choices)
                const value = choices[idx] ?? ''
                const isCorrect = value !== '' && value === active.correct_answer
                return (
                  <label
                    key={key}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 3 }),
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('2xl'),
                      cm.borderWidth(2),
                      cm.cursor('pointer'),
                      cm.transition('all'),
                      ANSWER_PALETTE[key],
                      isCorrect ? cm.cn(cm.ring(4), cm.ringColor('emerald-400', 40)) : '',
                    )}
                    data-testid={`choice-${key}`}
                  >
                    <span
                      className={cm.cn(
                        cm.w(9),
                        cm.h(9),
                        cm.cornerRadius('xl'),
                        cm.bgColor('surface'),
                        cm.textColor('on-surface'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.fontWeight('black'),
                        cm.shadow('sm'),
                        cm.flexShrink(0),
                      )}
                    >
                      {key}
                    </span>
                    <input
                      type="text"
                      value={value}
                      onChange={(e) => updateChoice(active.id, idx, e.target.value)}
                      onBlur={() => commitChoices(active.id)}
                      data-testid={`choice-input-${key}`}
                      placeholder={t(
                        'quizBuilder.answerPlaceholder',
                        {},
                        { defaultValue: 'Type an option…' },
                      )}
                      className={cm.cn(
                        cm.flexFactor(1),
                        cm.bgColor('transparent'),
                        cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                        cm.when({ on: 'focus' }).outline('none'),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                      )}
                    />
                    <input
                      type="radio"
                      name={`correct-${active.id}`}
                      checked={isCorrect}
                      onChange={() => value && setCorrect(active.id, value)}
                      disabled={!value}
                      data-testid={`mark-correct-${key}`}
                      className={cm.cn(cm.w(5), cm.h(5), cm.accentColor('emerald-500'))}
                      aria-label={t(
                        'quizBuilder.markCorrect',
                        { letter: key },
                        { defaultValue: 'Mark {{letter}} as correct' },
                      )}
                    />
                  </label>
                )
              })}
            </div>
          </div>
        ) : (
          <div
            className={cm.cn(
              cm.cornerRadius('3xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.shadow('sm'),
              cm.sp('p', 12),
              cm.textCenter,
            )}
          >
            <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.sp('mb', 3))}>
              {t(
                'quizBuilder.firstQuestion',
                {},
                { defaultValue: 'Add your first question to start.' },
              )}
            </p>
            <button
              type="button"
              onClick={addQuestion}
              data-testid="add-first-question"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.cornerRadius('xl'),
                cm.bgColor('primary'),
                cm.textColor('white'),
                cm.textSize('xs'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('quizBuilder.addQuestion', {}, { defaultValue: 'Add question' })}
            </button>
          </div>
        )}
      </section>
    </div>
  )
}

export default QuizBuilder
