import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SparqLogo } from '../components/SparqLogo.js'

interface QuestionRow {
  id: string
  prompt: string
  type: string
  choices: string[] | string | null
  // Withheld by the API for non-creators; the reveal comes from /answer instead.
  correct_answer?: string
  points: number
  time_limit_s: number
  position: number
}

interface QuizRow {
  id: string
  title: string
  time_per_question_s?: number
  scoring_mode?: 'speed' | 'flat'
}

const ANSWER_PALETTE = {
  A: {
    get bg() {
      return getClassMap().cn(
        getClassMap().gradientFrom('rose-500'),
        getClassMap().gradientTo('rose-600'),
      )
    },
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('rose-500', 15),
        getClassMap().textColor('rose-100'),
        getClassMap().borderColor('rose-400', undefined, 40),
      )
    },
  },
  B: {
    get bg() {
      return getClassMap().cn(
        getClassMap().gradientFrom('blue-500'),
        getClassMap().gradientTo('blue-600'),
      )
    },
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('blue-500', 15),
        getClassMap().textColor('blue-100'),
        getClassMap().borderColor('blue-400', undefined, 40),
      )
    },
  },
  C: {
    get bg() {
      return getClassMap().cn(
        getClassMap().gradientFrom('amber-500'),
        getClassMap().gradientTo('amber-600'),
      )
    },
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('amber-500', 15),
        getClassMap().textColor('amber-100'),
        getClassMap().borderColor('amber-400', undefined, 40),
      )
    },
  },
  D: {
    get bg() {
      return getClassMap().cn(
        getClassMap().gradientFrom('emerald-500'),
        getClassMap().gradientTo('emerald-600'),
      )
    },
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('emerald-500', 15),
        getClassMap().textColor('emerald-100'),
        getClassMap().borderColor('emerald-400', undefined, 40),
      )
    },
  },
} as const

type AnswerKey = keyof typeof ANSWER_PALETTE
const KEYS: AnswerKey[] = ['A', 'B', 'C', 'D']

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

export function QuizPlay() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const { id: quizId } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const existingSessionId = searchParams.get('sessionId')
  const [questions, setQuestions] = useState<QuestionRow[]>([])
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(20)
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastAnswerCorrect, setLastAnswerCorrect] = useState<boolean | null>(null)
  // The questions endpoint withholds correct_answer from non-creators, so the
  // post-answer reveal is sourced from the /answer response instead.
  const [revealedCorrect, setRevealedCorrect] = useState<string | null>(null)
  const startedAtRef = useRef<number>(0)

  const total = questions.length
  const question = questions[questionIndex]
  const choices = useMemo(() => (question ? parseChoices(question.choices) : []), [question])
  const showResult = selectedAnswer !== null

  const setupSession = useCallback(async () => {
    if (!quizId) return
    setLoading(true)
    setError(null)
    try {
      const [quizRes, qRes] = await Promise.all([
        http.get(`/api/quizzes/${quizId}`),
        http.get(`/api/questions/quiz/${quizId}`),
      ])
      const loadedQuiz = unwrap<QuizRow>(quizRes)
      const loadedQuestions = unwrap<QuestionRow[]>(qRes) ?? []
      if (!loadedQuiz || loadedQuestions.length === 0) {
        setError(t('quizPlay.empty', {}, { defaultValue: 'This quiz has no questions yet.' }))
        return
      }
      setQuestions(loadedQuestions)
      setSecondsLeft(loadedQuestions[0]?.time_limit_s ?? 20)

      let sessionToUse = existingSessionId
      if (sessionToUse) {
        // Caller (e.g. HostLobby) already created + started the session.
        // Make sure we are a participant; if join 409s we are already in.
        try {
          await http.post(`/api/sessions/${sessionToUse}/join`, { nickname: 'Host' })
        } catch (_error) {
          // 409 means already joined as Host — safe to ignore
        }
      } else {
        const sessionRes = await http.post('/api/sessions', { quiz_id: quizId })
        const newSession = unwrap<{ id: string }>(sessionRes)
        if (!newSession?.id) {
          setError(t('quizPlay.sessionFailed', {}, { defaultValue: 'Could not start a session.' }))
          return
        }
        await http.post(`/api/sessions/${newSession.id}/join`, { nickname: 'You' })
        await http.post(`/api/sessions/${newSession.id}/start`, {})
        sessionToUse = newSession.id
      }
      setSessionId(sessionToUse)
      startedAtRef.current = Date.now()
      track({ name: 'quiz.taken', properties: { quiz_id: quizId, session_id: sessionToUse } })
    } catch (err) {
      setError(
        t('quizPlay.error', {}, { defaultValue: 'Could not load this quiz. Please try again.' }),
      )
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [http, quizId, t, existingSessionId])

  useEffect(() => {
    void setupSession()
  }, [setupSession])

  useEffect(() => {
    if (showResult || loading || !question) return
    const timer = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(timer)
          handleSubmit('')
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showResult, loading, questionIndex, question])

  const handleSubmit = useCallback(
    async (answer: string) => {
      if (showResult || !sessionId || !question) return
      setSelectedAnswer(answer)
      const timeTakenMs = Math.max(0, Date.now() - startedAtRef.current)
      try {
        const res = await http.post(`/api/sessions/${sessionId}/answer`, {
          question_id: question.id,
          answer,
          time_taken_ms: timeTakenMs,
        })
        const resp = unwrap<{
          is_correct: boolean
          points_earned: number
          correct_answer?: string | null
        }>(res)
        setRevealedCorrect(resp?.correct_answer ?? null)
        track({
          name: 'answer.submitted',
          properties: {
            session_id: sessionId,
            question_id: question.id,
            is_correct: Boolean(resp?.is_correct),
          },
        })
        if (resp?.is_correct) {
          setScore((s) => s + Number(resp.points_earned ?? 0))
          setStreak((s) => s + 1)
          setLastAnswerCorrect(true)
        } else {
          setStreak(0)
          setLastAnswerCorrect(false)
        }
      } catch (err) {
        console.error(err)
        setStreak(0)
        setLastAnswerCorrect(false)
      }
    },
    [http, question, sessionId, showResult],
  )

  function handleNext() {
    if (!sessionId) return
    if (questionIndex + 1 >= total) {
      // Best-effort: ask server to finish the session.
      void http.post(`/api/sessions/${sessionId}/next-question`, {}).catch(() => undefined)
      track({
        name: 'quiz.completed',
        properties: { quiz_id: quizId, session_id: sessionId, score },
      })
      navigate(`/quiz/${quizId}/results?sessionId=${sessionId}`)
      return
    }
    const next = questions[questionIndex + 1]
    setQuestionIndex((i) => i + 1)
    setSecondsLeft(next?.time_limit_s ?? 20)
    setSelectedAnswer(null)
    setLastAnswerCorrect(null)
    setRevealedCorrect(null)
    startedAtRef.current = Date.now()
  }

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.gradientDirection('br'),
          cm.gradientFrom({ var: '--quiz-gradient-from' }),
          cm.gradientVia('primary'),
          cm.gradientTo({ var: '--quiz-gradient-to' }),
          cm.textColor('white'),
        )}
      >
        <div className={cm.cn(cm.textCenter)} data-testid="quiz-loading">
          <div
            className={cm.cn(
              cm.w(12),
              cm.h(12),
              cm.borderWidth(4),
              cm.borderColor('amber-300'),
              cm.borderColor('transparent', 'top'),
              cm.cornerRadius('full'),
              cm.animation('spin'),
              cm.sp('mx', 'auto'),
              cm.sp('mb', 4),
            )}
          />
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.opacity(80),
            )}
          >
            {t('quizPlay.loading', {}, { defaultValue: 'Loading quiz…' })}
          </p>
        </div>
      </div>
    )
  }

  if (error || !question) {
    return (
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.gradientDirection('br'),
          cm.gradientFrom({ var: '--quiz-gradient-from' }),
          cm.gradientVia('primary'),
          cm.gradientTo({ var: '--quiz-gradient-to' }),
          cm.textColor('white'),
        )}
      >
        <div className={cm.cn(cm.textCenter, cm.maxW('md'), cm.sp('p', 8))}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textColor('amber-300'),
              cm.textSize('6xl'),
              cm.sp('mb', 4),
              cm.display('inline-block'),
            )}
          >
            error
          </span>
          <p className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'), cm.sp('mb', 6))}>
            {error}
          </p>
          <button
            type="button"
            onClick={() => navigate(`/quiz/${quizId}`)}
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.cornerRadius('2xl'),
              cm.bgColor('amber-400'),
              cm.textColor('amber-950'),
              cm.fontWeight('extrabold'),
              cm.textSize('sm'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('quizPlay.back', {}, { defaultValue: 'Back to quiz' })}
          </button>
        </div>
      </div>
    )
  }

  const timerPct = Math.max(
    0,
    Math.min(100, (secondsLeft / Math.max(1, question.time_limit_s)) * 100),
  )
  const isLow = timerPct <= 25
  const isMid = timerPct > 25 && timerPct <= 50

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.gradientDirection('br'),
        cm.gradientFrom({ var: '--quiz-gradient-from' }),
        cm.gradientVia('primary'),
        cm.gradientTo({ var: '--quiz-gradient-to' }),
        cm.textColor('white'),
        cm.overflow('hidden'),
        cm.position('relative'),
      )}
      data-testid="quiz-play"
    >
      <span
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -32),
          cm.offset('right', -32),
          cm.w({ px: 480 }),
          cm.h({ px: 480 }),
          cm.cornerRadius('full'),
          cm.bgColor('amber-400', 20),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />
      <span
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -40),
          cm.offset('left', -32),
          cm.w({ px: 520 }),
          cm.h({ px: 520 }),
          cm.cornerRadius('full'),
          cm.bgColor('tertiary', 30),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />

      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 2 }),
          cm.sp('px', 4),
          cm.when({ from: 'md' }).sp('px', 8),
          cm.sp('py', 5),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <SparqLogo size="sm" variant="onPrimary" />
        <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            data-testid="streak"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
              local_fire_department
            </span>
            {t('quizPlay.streak', { count: streak }, { defaultValue: '{{count}} streak' })}
          </span>
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
              cm.bgColor('amber-400', 25),
              cm.backdropBlur('md'),
              cm.textColor('amber-100'),
              cm.borderWidth(),
              cm.borderColor('amber-300', undefined, 30),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            data-testid="score"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
              stars
            </span>
            {t(
              'quizPlay.score',
              { score: score.toLocaleString() },
              { defaultValue: '{{score}} pts' },
            )}
          </span>
          <button
            type="button"
            onClick={() => navigate(`/quiz/${quizId}`)}
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.minH({ px: 40 }),
              cm.sp('px', 2),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textColor('white', 80),
              cm.when({ on: 'hover' }).textColor('white'),
              cm.transition('colors'),
            )}
          >
            {t('quizPlay.exit', {}, { defaultValue: 'Exit' })}
          </button>
        </div>
      </header>

      <main
        className={cm.cn(
          cm.maxW('2xl'),
          cm.sp('mx', 'auto'),
          cm.sp('px', 8),
          cm.sp('py', 6),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 1 }), cm.sp('mb', 4))}>
          {Array.from({ length: total }).map((_, i) => {
            let segCls = cm.bgColor('surface', 15)
            if (i < questionIndex) segCls = cm.bgColor('emerald-400')
            else if (i === questionIndex)
              segCls = cm.cn(cm.bgColor('amber-400'), cm.animation('pulse'))
            return (
              <span
                key={i}
                className={cm.cn(cm.flexFactor(1), cm.h(1.5), cm.cornerRadius('full'), segCls)}
              />
            )
          })}
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('mb', 6),
            cm.textSize('xs'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontWeight('black'),
            cm.opacity(80),
          )}
        >
          <span data-testid="question-counter">
            {t(
              'quizPlay.questionCounter',
              { current: questionIndex + 1, total },
              { defaultValue: 'Question {{current}} of {{total}}' },
            )}
          </span>
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('2xl'),
              cm.tabularNumbers,
              isLow
                ? cm.textColor('rose-300')
                : isMid
                  ? cm.textColor('amber-300')
                  : cm.textColor('emerald-300'),
            )}
            data-testid="timer"
          >
            {secondsLeft.toFixed(0).padStart(2, '0')}s
          </span>
        </div>

        <div
          className={cm.cn(
            cm.h(2),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.overflow('hidden'),
            cm.sp('mb', 10),
          )}
        >
          <div
            className={cm.cn(
              cm.h('full'),
              cm.transition('width'),
              cm.duration(1000),
              cm.ease('linear'),
              cm.cornerRadius('full'),
              isLow
                ? cm.cn(
                    cm.gradientDirection('r'),
                    cm.gradientFrom('rose-500'),
                    cm.gradientTo('rose-300'),
                  )
                : isMid
                  ? cm.cn(
                      cm.gradientDirection('r'),
                      cm.gradientFrom('amber-500'),
                      cm.gradientTo('amber-300'),
                    )
                  : cm.cn(
                      cm.gradientDirection('r'),
                      cm.gradientFrom('emerald-500'),
                      cm.gradientTo('emerald-300'),
                    ),
            )}
            style={{ width: `${timerPct}%` }}
          />
        </div>

        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.cornerRadius({ rem: 2 }),
            cm.bgColor('surface', 10),
            cm.backdropBlur('md'),
            cm.borderWidth(),
            cm.borderColor('surface', undefined, 20),
            cm.shadow('2xl'),
            cm.sp('p', 10),
            cm.sp('mb', 8),
          )}
        >
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', -12),
              cm.offset('top', -12),
              cm.w(40),
              cm.h(40),
              cm.cornerRadius('full'),
              cm.bgColor('amber-400', 20),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <p
            className={cm.cn(
              cm.textSize('2xl'),
              cm.when({ from: 'md' }).textSize('3xl'),
              cm.when({ from: 'lg' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight('snug'),
              cm.textAlign('center'),
              cm.position('relative'),
              cm.zIndex(10),
            )}
            data-testid="question-prompt"
          >
            {question.prompt}
          </p>
        </section>

        <div
          className={cm.cn(cm.grid({ cols: 1, gap: 'md' }), cm.when({ from: 'md' }).gridColumns(2))}
          data-testid="answer-grid"
        >
          {choices.map((choice, idx) => {
            const key = KEYS[idx] ?? 'A'
            const palette = ANSWER_PALETTE[key]
            const isSelected = showResult && selectedAnswer === choice
            const isWinner = showResult && revealedCorrect !== null && choice === revealedCorrect
            const isLoser = isSelected && !isWinner
            const isMuted = showResult && !isWinner && !isSelected
            return (
              <button
                key={`${question.id}-${idx}`}
                type="button"
                onClick={() => handleSubmit(choice)}
                disabled={showResult || !sessionId}
                data-testid={`answer-${key}`}
                data-correct={isWinner ? 'true' : 'false'}
                className={cm.cn(
                  'group',
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(2),
                  cm.sp('px', 6),
                  cm.sp('py', 5),
                  cm.textAlign('left'),
                  cm.transition('all'),
                  isWinner
                    ? cm.cn(
                        cm.borderColor('emerald-400'),
                        cm.bgColor('emerald-500', 30),
                        cm.shadow('lg'),
                        cm.shadowColor('emerald-500', 20),
                      )
                    : isLoser
                      ? cm.cn(
                          cm.borderColor('rose-400'),
                          cm.bgColor('rose-500', 30),
                          cm.shadow('lg'),
                          cm.shadowColor('rose-500', 20),
                        )
                      : isMuted
                        ? cm.cn(
                            cm.borderColor('surface', undefined, 10),
                            cm.bgColor('surface', 5),
                            cm.opacity(60),
                          )
                        : palette.tile + ' ' + cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
                  <span
                    className={cm.cn(
                      cm.w(12),
                      cm.h(12),
                      cm.cornerRadius('xl'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.fontWeight('extrabold'),
                      cm.textSize('lg'),
                      cm.shadow('md'),
                      cm.textColor('white'),
                      cm.gradientDirection('br'),
                      palette.bg,
                    )}
                  >
                    {key}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.when({ from: 'md' }).textSize('lg'),
                      cm.fontWeight('bold'),
                      cm.flexFactor(1),
                    )}
                  >
                    {choice}
                  </span>
                  {isWinner ? (
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor('emerald-300'),
                        cm.textSize('3xl'),
                      )}
                      aria-hidden="true"
                    >
                      check_circle
                    </span>
                  ) : isLoser ? (
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor('rose-300'),
                        cm.textSize('3xl'),
                      )}
                      aria-hidden="true"
                    >
                      cancel
                    </span>
                  ) : null}
                </div>
              </button>
            )
          })}
        </div>

        {showResult ? (
          <div
            className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mt', 8))}
            data-testid="answer-result"
          >
            <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
              {lastAnswerCorrect
                ? t(
                    'quizPlay.feedback.correct',
                    {},
                    { defaultValue: '🔥 Spark earned — onto the next!' },
                  )
                : t(
                    'quizPlay.feedback.incorrect',
                    { correct: revealedCorrect ?? '' },
                    { defaultValue: 'The answer was {{correct}}. Keep going.' },
                  )}
            </p>
            <button
              disabled={!sessionId}
              type="button"
              onClick={handleNext}
              data-testid="next-question"
              className={cm.cn(
                cm.sp('px', 7),
                cm.sp('py', 3),
                cm.cornerRadius('2xl'),
                cm.bgColor('amber-400'),
                cm.textColor('amber-950'),
                cm.fontWeight('extrabold'),
                cm.textSize('sm'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.shadow('lg'),
                cm.shadowColor('amber-400', 30),
                cm.when({ on: 'hover' }).bgColor('amber-300'),
                cm.transition('colors'),
              )}
            >
              {questionIndex + 1 >= total
                ? t('quizPlay.seeResults', {}, { defaultValue: 'See results' })
                : t('quizPlay.next', {}, { defaultValue: 'Next question' })}
            </button>
          </div>
        ) : null}
      </main>
    </div>
  )
}

export default QuizPlay
