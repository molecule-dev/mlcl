import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ScoreBreakdownCard } from '../components/ScoreBreakdownCard.js'
import { SparqLogo } from '../components/SparqLogo.js'

interface RecapRow {
  id: string
  position: number
  prompt: string
  correct_answer: string
  explanation?: string | null
  your_answer: string | null
  is_correct: boolean
  points_earned: number
  time_taken_ms: number
}

interface ResultsPayload {
  quiz: { title?: string } | null
  participantsTotal: number
  rank: number | null
  score: number
  totalCorrect: number
  totalQuestions: number
  recap: RecapRow[]
}

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in (res as object)) {
    return (res as { data: T }).data
  }
  return res as T
}

export function Results() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id: quizId } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const sessionId = searchParams.get('sessionId')
  const http = useHttpClient()
  const [data, setData] = useState<ResultsPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!sessionId) {
      setError(t('results.missingSession', {}, { defaultValue: 'No session to summarise.' }))
      setLoading(false)
      return
    }
    try {
      const res = await http.get(`/api/sessions/${sessionId}/results`)
      const payload = unwrap<ResultsPayload>(res)
      setData(payload)
      if (payload) {
        track({
          name: 'score.recorded',
          properties: {
            quiz_id: quizId,
            session_id: sessionId,
            score: payload.score,
            total_correct: payload.totalCorrect,
            total_questions: payload.totalQuestions,
          },
        })
      }
    } catch (err) {
      setError(t('results.error', {}, { defaultValue: 'Could not load results.' }))
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [http, sessionId, quizId, t])

  useEffect(() => {
    void refresh()
  }, [refresh])

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('results.loading', {}, { defaultValue: 'Tallying your score…' })}
      </div>
    )
  }

  if (error || !data) {
    return (
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.textCenter,
          cm.sp('p', 8),
        )}
      >
        <div>
          <p className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'), cm.sp('mb', 4))}>
            {error}
          </p>
          <Link
            to="/discover"
            className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textColor('primary'))}
          >
            {t('results.backToDiscover', {}, { defaultValue: 'Back to Discover' })}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('warning-light', 40),
        cm.when({ dark: true }).bgColor('surface'),
        cm.antialiased,
      )}
      data-testid="results"
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
        )}
      >
        <Link to="/discover">
          <SparqLogo size="sm" />
        </Link>
        <Link
          to="/discover"
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('primary'),
          )}
        >
          {t('results.exit', {}, { defaultValue: 'Back to Discover' })}
        </Link>
      </header>

      <main
        className={cm.cn(
          cm.maxW('2xl'),
          cm.sp('mx', 'auto'),
          cm.sp('px', 8),
          cm.sp('py', 6),
          cm.stack(8),
        )}
      >
        <ScoreBreakdownCard
          correct={data.totalCorrect}
          total={data.totalQuestions}
          rank={data.rank ?? 1}
          totalPlayers={Math.max(data.participantsTotal, 1)}
          pointsEarned={data.score}
          streakBonusPct={0}
          quizTitle={data.quiz?.title ?? t('results.unknownQuiz', {}, { defaultValue: 'Quiz' })}
        />

        <div
          className={cm.cn(cm.grid({ cols: 1, gap: 'md' }), cm.when({ from: 'md' }).gridColumns(3))}
        >
          {[
            {
              glyph: 'replay',
              title: 'Try again',
              body: 'Same quiz, fresh chance.',
              to: `/quiz/${quizId ?? ''}/play`,
            },
            {
              glyph: 'leaderboard',
              title: 'See leaderboard',
              body: 'Where you landed in the standings.',
              to: '/leaderboard',
            },
            {
              glyph: 'travel_explore',
              title: 'Find another quiz',
              body: 'Keep the streak alive.',
              to: '/discover',
            },
          ].map((card) => (
            <Link
              key={card.glyph}
              to={card.to}
              data-testid={`results-cta-${card.glyph}`}
              className={cm.cn(
                cm.sp('p', 5),
                'group',
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 20),
                cm.shadow('sm'),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.transition('transform'),
              )}
            >
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.w(10),
                  cm.h(10),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary'),
                  cm.sp('mb', 3),
                )}
                aria-hidden="true"
              >
                <span className="material-symbols-outlined">{card.glyph}</span>
              </span>
              <p className={cm.cn(cm.fontWeight('extrabold'), cm.textSize('base'), cm.sp('mb', 1))}>
                {t(`results.next.${card.glyph}.title`, {}, { defaultValue: card.title })}
              </p>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(`results.next.${card.glyph}.body`, {}, { defaultValue: card.body })}
              </p>
            </Link>
          ))}
        </div>

        {data.recap.length > 0 ? (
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
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 4),
              )}
            >
              {t('results.recap.title', {}, { defaultValue: 'Question recap' })}
            </h2>
            <div
              className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 30))}
              data-testid="results-recap"
            >
              {data.recap.map((row, idx) => (
                <div
                  key={row.id}
                  className={cm.cn(cm.sp('py', 4), cm.flex({ align: 'start', gap: 4 }))}
                >
                  <span
                    className={cm.cn(
                      cm.w(9),
                      cm.h(9),
                      cm.cornerRadius('full'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textColor('white'),
                      cm.shadow('md'),
                      cm.flexShrink(0),
                      row.is_correct ? cm.bgColor('emerald-500') : cm.bgColor('rose-500'),
                    )}
                    aria-hidden="true"
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                      {row.is_correct ? 'check' : 'close'}
                    </span>
                  </span>
                  <div className={cm.flex1}>
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.fontWeight('black'),
                        cm.textColor('on-surface-variant'),
                        cm.sp('mb', 1),
                      )}
                    >
                      {t(
                        'results.recap.questionLabel',
                        { number: idx + 1 },
                        { defaultValue: 'Question {{number}}' },
                      )}
                    </p>
                    <p
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('sm'),
                        cm.when({ from: 'md' }).textSize('base'),
                        cm.sp('mb', 2),
                      )}
                    >
                      {row.prompt}
                    </p>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 3 }),
                        cm.textSize('xs'),
                        cm.flexWrap('wrap'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 1 }),
                          row.is_correct
                            ? cm.textColor('success')
                            : cm.cn(cm.textColor('error'), cm.textDecoration('line-through')),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                          aria-hidden="true"
                        >
                          {row.is_correct ? 'check_circle' : 'cancel'}
                        </span>
                        {t(
                          'results.recap.yourAnswer',
                          { answer: row.your_answer ?? '—' },
                          { defaultValue: 'You: {{answer}}' },
                        )}
                      </span>
                      {!row.is_correct ? (
                        <span
                          className={cm.cn(
                            cm.display('inline-flex'),
                            cm.alignItems('center'),
                            cm.gap(1),
                            cm.textColor('success'),
                          )}
                        >
                          <span
                            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                            aria-hidden="true"
                          >
                            check_circle
                          </span>
                          {t(
                            'results.recap.correctAnswer',
                            { answer: row.correct_answer },
                            { defaultValue: 'Correct: {{answer}}' },
                          )}
                        </span>
                      ) : null}
                    </div>
                    {row.explanation ? (
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.sp('mt', 2),
                          cm.lineHeight('relaxed'),
                        )}
                        data-testid="recap-explanation"
                      >
                        {row.explanation}
                      </p>
                    ) : null}
                  </div>
                  <span
                    className={cm.cn(
                      cm.textColor('warning'),
                      cm.fontWeight('extrabold'),
                      cm.textSize('sm'),
                      cm.tabularNumbers,
                      cm.flexShrink(0),
                    )}
                  >
                    +{row.points_earned.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  )
}

export default Results
