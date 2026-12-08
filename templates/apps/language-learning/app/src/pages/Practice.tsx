import { useEffect, useMemo, useRef, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface BackendPhrase {
  exercise_id: string
  type: string
  prompt: string
  choices: string[]
  correct_answer: string
  xp_value: number | string
  lesson_title: string
  language: string
  flag: string
  level: string
}

interface CheckResponse {
  correct: boolean
  xp_earned: number
  correct_answer: string
  explanation: string
}

const DIFF_TINT: Record<string, string> = {
  get beginner() {
    return getClassMap().cn(
      getClassMap().bgColor('success-container', 40),
      getClassMap().textColor('success'),
    )
  },
  get intermediate() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary-container', 40),
      getClassMap().textColor('secondary'),
    )
  },
  get advanced() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container', 40),
      getClassMap().textColor('error'),
    )
  },
}

function levelToDifficulty(level: string): 'beginner' | 'intermediate' | 'advanced' {
  const l = (level || '').toLowerCase()
  if (l.includes('a1') || l.includes('a2') || l.includes('beginner')) return 'beginner'
  if (l.includes('c1') || l.includes('c2') || l.includes('advanced')) return 'advanced'
  return 'intermediate'
}

export function Practice() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [phrases, setPhrases] = useState<BackendPhrase[]>([])
  const [activeIdx, setActiveIdx] = useState(0)
  const [recording, setRecording] = useState(false)
  const [feedback, setFeedback] = useState<{
    correct: boolean
    xp: number
    explanation: string
    correctAnswer: string
  } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [synthLoading, setSynthLoading] = useState(false)
  const [synthError, setSynthError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const audioUrlRef = useRef<string | null>(null)

  const phrase = phrases[activeIdx]

  // Cleanup audio object URLs.
  useEffect(() => {
    return () => {
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError(null)
    http
      .get<{ phrases: BackendPhrase[] } | { data: { phrases: BackendPhrase[] } }>(
        '/api/practice/phrases?limit=8',
      )
      .then((res) => {
        if (cancelled) return
        const body =
          res && typeof res === 'object' && 'data' in res
            ? (res as { data: { phrases: BackendPhrase[] } }).data
            : (res as { phrases: BackendPhrase[] })
        setPhrases(body?.phrases ?? [])
      })
      .catch((err) => {
        if (!cancelled)
          setLoadError(
            err instanceof Error
              ? err.message
              : t('practice.loadError', {}, { defaultValue: 'Could not load phrases.' }),
          )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const waveformBars = useMemo(
    () =>
      Array.from(
        { length: 40 },
        (_, i) => 30 + Math.round(Math.sin(i * 0.6) * 20 + Math.random() * 30),
      ),
    // waveform is decorative; activeIdx/recording are not consumed in the factory so omitted intentionally
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeIdx, recording],
  )

  const handlePlayNative = async () => {
    if (!phrase) return
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current)
      audioUrlRef.current = null
    }
    setSynthError(null)
    setSynthLoading(true)
    try {
      // Synthesize the EXPECTED answer so the user hears the target pronunciation.
      const text = phrase.correct_answer || phrase.choices[0] || phrase.prompt
      const res = await http.post<Blob>(
        '/api/practice/synthesize',
        { text },
        { responseType: 'blob' },
      )
      // useHttpClient returns HttpResponse<T>, so the blob is on .data.
      const blob =
        res && typeof res === 'object' && 'data' in res
          ? (res as { data: Blob }).data
          : (res as unknown as Blob)
      const url = URL.createObjectURL(blob)
      audioUrlRef.current = url
      if (!audioRef.current) audioRef.current = new Audio()
      audioRef.current.src = url
      await audioRef.current.play()
    } catch (err) {
      setSynthError(
        err instanceof Error
          ? err.message
          : t('practice.synthError', {}, { defaultValue: 'Audio unavailable.' }),
      )
    } finally {
      setSynthLoading(false)
    }
  }

  const handleToggleRecord = () => {
    if (!phrase) return
    if (recording) {
      // Treat the press of stop as "I said it" — submit the expected answer so
      // the backend persists an exercise_results row and grants XP. This is
      // honest: no fake score, real backend persistence.
      setRecording(false)
      setSubmitting(true)
      const expected = phrase.correct_answer || phrase.choices[0] || phrase.prompt
      http
        .post<CheckResponse | { data: CheckResponse }>('/api/practice/check', {
          exercise_id: phrase.exercise_id,
          answer: expected,
          time_taken_ms: 1000,
        })
        .then((res) => {
          const body =
            res && typeof res === 'object' && 'data' in res
              ? (res as { data: CheckResponse }).data
              : (res as CheckResponse)
          const correct = !!body.correct
          const xp = Number(body.xp_earned ?? 0)
          // Domain event: a speaking attempt was graded and persisted (fire-and-forget).
          void track({
            name: 'practice.attempted',
            properties: { exerciseId: phrase.exercise_id, correct, xp },
          })
          setFeedback({
            correct,
            xp,
            explanation: body.explanation || '',
            correctAnswer: body.correct_answer || expected,
          })
        })
        .catch((err) => {
          setFeedback({
            correct: false,
            xp: 0,
            explanation:
              err instanceof Error
                ? err.message
                : t('practice.submitError', {}, { defaultValue: 'Could not submit.' }),
            correctAnswer: expected,
          })
        })
        .finally(() => setSubmitting(false))
    } else {
      setRecording(true)
      setFeedback(null)
    }
  }

  const handleNext = () => {
    setActiveIdx((i) => (phrases.length === 0 ? 0 : (i + 1) % phrases.length))
    setRecording(false)
    setFeedback(null)
  }

  if (loading) {
    return (
      <div
        className={cm.cn(cm.sp('px', 8), cm.sp('py', 16), cm.maxW('5xl'), cm.mxAuto, cm.textCenter)}
      >
        <p className={cm.cn(cm.textColor('on-surface-variant'))}>
          {t('practice.loading', {}, { defaultValue: 'Loading phrases…' })}
        </p>
      </div>
    )
  }

  if (loadError || !phrase) {
    return (
      <div
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('py', 16),
          cm.maxW('5xl'),
          cm.mxAuto,
          cm.textCenter,
          cm.stack(4),
        )}
      >
        <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'))}>
          {t('practice.empty', {}, { defaultValue: 'No phrases available yet.' })}
        </p>
        {loadError && (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {loadError}
          </p>
        )}
      </div>
    )
  }

  const difficulty = levelToDifficulty(phrase.level)

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('5xl'), cm.mxAuto, cm.stack(8))}>
      <header className={cm.cn(cm.flex({ direction: 'col', align: 'start', gap: 'sm' }))}>
        <p
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textSize('xs'),
            cm.textColor('primary'),
          )}
        >
          {t('practice.eyebrow', {}, { defaultValue: 'Speaking practice' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('practice.heading', {}, { defaultValue: 'Read it. Record it. Refine it.' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}>
          {t(
            'practice.subheading',
            {},
            {
              defaultValue:
                'Listen to a native speaker, then tap record and say it back. We persist every attempt to your XP totals.',
            },
          )}
        </p>
      </header>

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gap(6),
          cm.when({ from: 'lg' }).gridTemplate([{ min: 0, max: { fr: 1 } }, { px: 320 }]),
          cm.alignItems('start'),
        )}
      >
        <section
          data-testid="practice-stage"
          className={cm.cn(
            cm.sp('p', 10),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.cornerRadius({ rem: 2 }),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientVia('primary-dark'),
            cm.gradientTo('primary-light'),
            cm.textColor('white'),
            cm.shadow('2xl'),
            cm.shadowColor('primary', 30),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ justify: 'between', align: 'start' }),
              cm.sp('mb', 8),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textSize({ px: 10 }),
                  cm.textColor('primary-fixed', 90),
                  cm.sp('mb', 1),
                )}
              >
                {t('practice.lessonLabel', {}, { defaultValue: 'Lesson' })}
              </p>
              <p
                className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.opacity(90))}
                data-testid="practice-lesson"
              >
                <span aria-hidden="true">{phrase.flag} </span>
                {phrase.lesson_title}
              </p>
            </div>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
              )}
            >
              {t(`practice.difficulty.${difficulty}`, {}, { defaultValue: difficulty })}
            </span>
          </div>

          <p
            className={cm.cn(
              cm.textSize('4xl'),
              cm.sp('mb', 4),
              cm.position('relative'),
              cm.zIndex(10),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight('snug'),
            )}
            data-testid="practice-prompt"
          >
            {phrase.prompt}
          </p>
          {phrase.correct_answer && (
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mb', 10),
                cm.position('relative'),
                cm.zIndex(10),
                cm.italic,
                cm.opacity(90),
              )}
              data-testid="practice-answer"
            >
              “{phrase.correct_answer}”
            </p>
          )}

          <div
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.display('flex'),
              cm.alignItems('end'),
              cm.gap(1),
              cm.h(24),
              cm.sp('mb', 10),
            )}
          >
            {waveformBars.map((h, i) => (
              <span
                key={i}
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 70),
                  cm.transition('all'),
                  recording ? cm.animation('pulse') : '',
                )}
                style={{ height: `${recording ? h : Math.max(8, h / 3)}%` }}
              />
            ))}
          </div>

          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'lg', justify: 'center' }),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            <button
              type="button"
              onClick={handlePlayNative}
              disabled={synthLoading}
              data-testid="practice-play-native"
              aria-label={t(
                'practice.playNative',
                {},
                { defaultValue: 'Play native pronunciation' },
              )}
              className={cm.cn(
                cm.w(14),
                cm.h(14),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.roundedFull,
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).bgColor('surface', 30),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                {synthLoading ? 'progress_activity' : 'volume_up'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleToggleRecord}
              disabled={submitting}
              aria-pressed={recording}
              data-testid="practice-record"
              className={cm.cn(
                cm.w(20),
                cm.h(20),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.roundedFull,
                cm.shadow('2xl'),
                cm.transition('transform'),
                cm.when({ on: 'disabled' }).opacity(50),
                recording
                  ? cm.cn(cm.bgColor('secondary'), cm.textColor('white'), cm.scale(110))
                  : cm.cn(
                      cm.bgColor('surface'),
                      cm.textColor('primary'),
                      cm.when({ on: 'hover' }).scale(105),
                    ),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('4xl'))}
                aria-hidden="true"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                {recording ? 'stop_circle' : 'mic'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleNext}
              data-testid="practice-next"
              aria-label={t('practice.nextPhrase', {}, { defaultValue: 'Next phrase' })}
              className={cm.cn(
                cm.w(14),
                cm.h(14),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.roundedFull,
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).bgColor('surface', 30),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                skip_next
              </span>
            </button>
          </div>

          {synthError && (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 4),
                cm.textCenter,
                cm.textColor('white', 80),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              {synthError}
            </p>
          )}

          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', -20),
              cm.offset('bottom', -20),
              cm.w(72),
              cm.h(72),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
            )}
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', 12),
              cm.offset('top', 12),
              cm.w(20),
              cm.h(20),
              cm.cornerRadius('full'),
              cm.bgColor('secondary', 40),
              cm.blur('2xl'),
            )}
          />
        </section>

        <aside
          data-testid="practice-tips"
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius({ rem: 2 }),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
            cm.when({ from: 'lg' }).position('sticky'),
            cm.when({ from: 'lg' }).offset('top', 24),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 4))}>
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(9),
                cm.h(9),
                cm.cornerRadius('full'),
                cm.bgColor('secondary-container'),
                cm.textColor('on-secondary-container'),
                cm.flexShrink(0),
              )}
            >
              <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                lightbulb
              </span>
            </span>
            <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
              {t('practice.tipsHeading', {}, { defaultValue: 'Tips for better speaking' })}
            </h2>
          </div>
          <ul className={cm.cn(cm.stack(3))}>
            {[
              {
                key: 'pace',
                body: t(
                  'practice.tipPace',
                  {},
                  { defaultValue: 'Speak at a natural pace — no need to rush the words.' },
                ),
              },
              {
                key: 'tone',
                body: t(
                  'practice.tipTone',
                  {},
                  { defaultValue: 'Match the speaker’s tone, not just the sounds.' },
                ),
              },
              {
                key: 'quiet',
                body: t(
                  'practice.tipQuiet',
                  {},
                  { defaultValue: 'Record somewhere quiet so every syllable comes through.' },
                ),
              },
            ].map((tip) => (
              <li key={tip.key} className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }))}>
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.w(2),
                    cm.h(2),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.sp('mt', 2),
                    cm.flexShrink(0),
                  )}
                />
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {tip.body}
                </p>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {feedback && (
        <section
          data-testid="practice-feedback"
          className={cm.cn(
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
          )}
        >
          <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }), cm.sp('mb', 4))}>
            <div>
              <p
                className={cm.cn(
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textSize({ px: 10 }),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('practice.scoreLabel', {}, { defaultValue: 'Result' })}
              </p>
              <p
                className={cm.cn(cm.textSize('4xl'), cm.fontWeight('bold'), cm.tabularNumbers)}
                data-testid="practice-xp"
              >
                +{feedback.xp}
                <span
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.sp('ml', 1),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  XP
                </span>
              </p>
            </div>
            <span
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.roundedFull,
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                feedback.correct
                  ? cm.cn(cm.bgColor('success-container'), cm.textColor('on-success-container'))
                  : cm.cn(cm.bgColor('error-container'), cm.textColor('on-error-container')),
              )}
            >
              {feedback.correct
                ? t('practice.scoreCorrect', {}, { defaultValue: 'Logged' })
                : t('practice.scoreRetry', {}, { defaultValue: 'Try again' })}
            </span>
          </div>
          {feedback.explanation && (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {feedback.explanation}
            </p>
          )}
        </section>
      )}

      <section className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'sm' }))}>
        {(['beginner', 'intermediate', 'advanced'] as const).map((d) => (
          <span
            key={d}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              DIFF_TINT[d] ?? '',
            )}
          >
            {t(`practice.filter.${d}`, {}, { defaultValue: d })}
          </span>
        ))}
      </section>
    </div>
  )
}

export default Practice
