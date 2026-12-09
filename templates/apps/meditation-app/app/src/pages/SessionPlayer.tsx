import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BreathingDial } from '../components/BreathingDial.js'
import { StillpointTopBar } from '../components/StillpointTopBar.js'
import type { ApiCategory, ApiSession } from '../lib/api.js'

interface Chapter {
  key: string
  title: string
  startSeconds: number
}

const PHASES = [
  { key: 'inhale', label: 'Inhale', defaultLabel: 'Inhale', seconds: 4 },
  { key: 'hold', label: 'Hold', defaultLabel: 'Hold', seconds: 4 },
  { key: 'exhale', label: 'Exhale', defaultLabel: 'Exhale', seconds: 6 },
]

function formatClock(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

function buildChapters(durationSeconds: number): Chapter[] {
  if (durationSeconds <= 0) {
    return [{ key: 'arrive', title: 'Arrive', startSeconds: 0 }]
  }
  const splits = [
    { key: 'arrive', title: 'Arrive', frac: 0 },
    { key: 'breath', title: 'Settle the breath', frac: 0.12 },
    { key: 'body', title: 'Body scan', frac: 0.32 },
    { key: 'rest', title: 'Rest', frac: 0.7 },
    { key: 'close', title: 'Close', frac: 0.9 },
  ]
  return splits.map((s) => ({
    key: s.key,
    title: s.title,
    startSeconds: Math.floor(durationSeconds * s.frac),
  }))
}

export function SessionPlayer() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()

  const [session, setSession] = useState<ApiSession | null>(null)
  const [category, setCategory] = useState<ApiCategory | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [playing, setPlaying] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [phaseIndex, setPhaseIndex] = useState(0)
  const [phaseRemaining, setPhaseRemaining] = useState(PHASES[0]?.seconds ?? 4)
  const [completed, setCompleted] = useState(false)
  const [historyPosted, setHistoryPosted] = useState(false)
  const startedAtRef = useRef<Date | null>(null)
  const startedTrackedRef = useRef(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    http
      .get<ApiSession>(`/sessions/${id}`)
      .then(async (res) => {
        if (cancelled) return
        const s = res.data
        setSession(s)
        setError(null)
        if (s?.category_id) {
          try {
            const cat = await http.get<ApiCategory>(`/categories/${s.category_id}`)
            if (!cancelled) setCategory(cat.data)
          } catch (_error) {
            // category fetch is non-critical; session still plays without it
          }
        }
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id])

  const durationSeconds = session?.duration_seconds ?? 0
  const chapters = useMemo(() => buildChapters(durationSeconds), [durationSeconds])

  useEffect(() => {
    if (!playing) return
    if (!startedAtRef.current) startedAtRef.current = new Date()
    intervalRef.current = setInterval(() => {
      setElapsed((e) => Math.min(e + 1, durationSeconds))
      setPhaseRemaining((r) => {
        if (r > 1) return r - 1
        const next = (phaseIndex + 1) % PHASES.length
        setPhaseIndex(next)
        return PHASES[next]?.seconds ?? 4
      })
    }, 1000)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [playing, phaseIndex, durationSeconds])

  useEffect(() => {
    if (durationSeconds <= 0) return
    if (elapsed >= durationSeconds && !completed) {
      setPlaying(false)
      setCompleted(true)
    }
  }, [elapsed, durationSeconds, completed])

  useEffect(() => {
    if (!completed || historyPosted || !session?.id) return
    const startedAt = startedAtRef.current ?? new Date(Date.now() - elapsed * 1000)
    void http
      .post('/history', {
        session_id: session.id,
        duration_seconds: elapsed,
        started_at: startedAt.toISOString(),
        completed_at: new Date().toISOString(),
      })
      .then(() => {
        void track({
          name: 'session.completed',
          properties: {
            session_id: session.id,
            slug: session.slug ?? null,
            duration_seconds: elapsed,
          },
        })
      })
      .catch(() => {
        // best-effort; the player UI still works without history
      })
      .finally(() => setHistoryPosted(true))
  }, [completed, historyPosted, session?.id, session?.slug, elapsed, http])

  if (loading) {
    return (
      <>
        <StillpointTopBar
          title={t('stillpoint.player.heading', {}, { defaultValue: 'Session' })}
          eyebrow={
            <Link
              to="/library"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              ← {t('nav.library', {}, { defaultValue: 'Library' })}
            </Link>
          }
        />
        <div
          data-testid="player-loading"
          className={cm.cn(cm.sp('p', 12), cm.textCenter, cm.textColor('on-surface-variant'))}
        >
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </div>
      </>
    )
  }

  if (error || !session) {
    return (
      <>
        <StillpointTopBar
          title={t('stillpoint.player.heading', {}, { defaultValue: 'Session' })}
          eyebrow={
            <Link
              to="/library"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              ← {t('nav.library', {}, { defaultValue: 'Library' })}
            </Link>
          }
        />
        <div
          data-testid="player-not-found"
          className={cm.cn(
            cm.sp('p', 12),
            cm.textCenter,
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('stillpoint.player.notFound', {}, { defaultValue: 'Session not found.' })}
        </div>
      </>
    )
  }

  const progress = durationSeconds > 0 ? Math.min(1, elapsed / durationSeconds) : 0
  const currentPhase = PHASES[phaseIndex] ?? PHASES[0]
  const phaseSeconds = currentPhase?.seconds ?? 4
  const phaseRatio = phaseSeconds > 0 ? phaseRemaining / phaseSeconds : 0
  const currentChapter = chapters.filter((c) => c.startSeconds <= elapsed).pop() ?? chapters[0]

  return (
    <>
      <StillpointTopBar
        title={session.title}
        eyebrow={
          <>
            <Link
              to="/library"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              ← {t('nav.library', {}, { defaultValue: 'Library' })}
            </Link>
            {category ? (
              <span
                data-testid="player-category"
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary-container'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {category.label}
              </span>
            ) : null}
            {session.instructor_name ? (
              <span
                data-testid="player-instructor"
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.cornerRadius('full'),
                  'bg-accent-container text-on-accent-container',
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t(
                  'stillpoint.player.with',
                  { name: session.instructor_name },
                  { defaultValue: 'with {{name}}' },
                )}
              </span>
            ) : null}
          </>
        }
      />

      {completed ? (
        <div
          data-testid="player-complete"
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
            cm.sp('p', 4),
            cm.cornerRadius('2xl'),
            cm.bgColor('primary-container'),
            cm.textColor('on-primary-container'),
            cm.borderWidth(),
            cm.borderColor('primary'),
          )}
        >
          <span className={cm.cn(cm.fontWeight('semibold'))}>
            {t(
              'stillpoint.player.complete',
              {},
              { defaultValue: 'Session complete — recorded to your history.' },
            )}
          </span>
          <Link
            to="/journal"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('white'),
              cm.when({ on: 'hover' }).bgColor('primary', 90),
              cm.transition('colors'),
            )}
          >
            {t('stillpoint.player.reflect', {}, { defaultValue: 'Reflect' })}
          </Link>
        </div>
      ) : null}

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(6),
          cm.alignItems('stretch'),
        )}
      >
        <div
          data-testid="player-stage"
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'lg' }),
            cm.sp('p', 10),
            cm.when({ from: 'lg' }).columnSpan(8),
            cm.minH({ px: 460 }),
            cm.gradientDirection('br'),
            cm.gradientFrom({ var: '--color-hero-from-alt' }),
            cm.gradientVia('primary'),
            cm.gradientTo({ var: '--color-cat-mindfulness' }),
            cm.cornerRadius({ rem: 2 }),
            cm.textColor('white'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -24),
              cm.offset('left', -20),
              cm.w(80),
              cm.h(80),
              cm.bgColor('surface', 10),
              cm.cornerRadius('full'),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', -32),
              cm.offset('right', -20),
              cm.w(96),
              cm.h(96),
              cm.bgColor('accent', 30),
              cm.cornerRadius('full'),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />

          <BreathingDial
            phaseLabel={t(
              `stillpoint.player.phase.${currentPhase?.key ?? 'inhale'}`,
              {},
              {
                defaultValue: currentPhase?.defaultLabel ?? 'Inhale',
              },
            )}
            secondsRemaining={phaseRemaining}
            ratio={phaseRatio}
            size={280}
          />

          <div
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.w('full'),
              cm.maxW('md'),
              cm.textAlign('center'),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('mb', 2),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
                cm.fontWeight('bold'),
              )}
            >
              <span
                data-testid="player-elapsed"
                className={cm.cn(cm.fontFamily('mono'), cm.tabularNumbers)}
              >
                {formatClock(elapsed)}
              </span>
              <span data-testid="player-chapter">
                {currentChapter
                  ? t(
                      `stillpoint.player.chapter.${currentChapter.key}`,
                      {},
                      { defaultValue: currentChapter.title },
                    )
                  : ''}
              </span>
              <span
                data-testid="player-duration"
                className={cm.cn(cm.fontFamily('mono'), cm.tabularNumbers)}
              >
                {formatClock(durationSeconds)}
              </span>
            </div>
            <div
              className={cm.cn(
                cm.w('full'),
                cm.h(1),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 20),
                cm.overflow('hidden'),
              )}
            >
              <div
                data-testid="player-progress"
                className={cm.cn(
                  cm.h('full'),
                  cm.bgColor('surface'),
                  cm.transition('all'),
                  cm.duration(1000),
                  cm.ease('linear'),
                )}
                style={{ width: `${progress * 100}%` }}
              />
            </div>
          </div>

          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            <button
              type="button"
              data-testid="player-skip-back"
              aria-label={t('stillpoint.player.skipBack', {}, { defaultValue: 'Skip back 15s' })}
              onClick={() => setElapsed((e) => Math.max(0, e - 15))}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(12),
                cm.h(12),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 10),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).bgColor('surface', 20),
                cm.transition('colors'),
              )}
            >
              <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
                replay_10
              </span>
            </button>
            <button
              type="button"
              data-testid="player-toggle"
              aria-label={
                playing
                  ? t('common.pause', {}, { defaultValue: 'Pause' })
                  : t('common.play', {}, { defaultValue: 'Play' })
              }
              onClick={() => {
                setCompleted(false)
                if (!playing && !startedTrackedRef.current && session) {
                  startedTrackedRef.current = true
                  void track({
                    name: 'session.started',
                    properties: {
                      session_id: session.id,
                      slug: session.slug ?? null,
                      duration_seconds: durationSeconds,
                    },
                  })
                }
                setPlaying((p) => !p)
              }}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(20),
                cm.h(20),
                cm.cornerRadius('full'),
                cm.bgColor('surface'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).scale(105),
                cm.transition('transform'),
                cm.shadow('lg'),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                {playing ? 'pause' : 'play_arrow'}
              </span>
            </button>
            <button
              type="button"
              data-testid="player-skip-forward"
              aria-label={t(
                'stillpoint.player.skipForward',
                {},
                { defaultValue: 'Skip forward 30s' },
              )}
              onClick={() => setElapsed((e) => Math.min(durationSeconds, e + 30))}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(12),
                cm.h(12),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 10),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).bgColor('surface', 20),
                cm.transition('colors'),
              )}
            >
              <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
                forward_30
              </span>
            </button>
          </div>
        </div>

        <aside
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(4),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(4),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline', undefined, 30),
            )}
          >
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.textColor('on-surface'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 2),
              )}
            >
              {t('stillpoint.player.aboutHeading', {}, { defaultValue: 'About this session' })}
            </h2>
            <p
              data-testid="player-description"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {session.description ??
                t('stillpoint.player.noDescription', {}, { defaultValue: 'A guided practice.' })}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline', undefined, 30),
            )}
          >
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.textColor('on-surface'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 3),
              )}
            >
              {t('stillpoint.player.chaptersHeading', {}, { defaultValue: 'Chapters' })}
            </h2>
            <ul
              data-testid="player-chapters"
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'xs' }),
                cm.listStyle('none'),
                cm.divider('y'),
                cm.dividerColor('outline', 30),
              )}
            >
              {chapters.map((c) => {
                const active = currentChapter?.key === c.key
                return (
                  <li key={c.key}>
                    <button
                      type="button"
                      data-testid={`player-chapter-${c.key}`}
                      onClick={() => setElapsed(c.startSeconds)}
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between' }),
                        cm.sp('px', 3),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.w('full'),
                        cm.textAlign('left'),
                        cm.cornerRadius('lg'),
                        cm.transition('colors'),
                        active
                          ? cm.cn(
                              cm.bgColor('primary-container'),
                              cm.textColor('on-primary-container'),
                              cm.fontWeight('semibold'),
                            )
                          : cm.when({ on: 'hover' }).bgColor('surface-variant'),
                      )}
                    >
                      <span>
                        {t(`stillpoint.player.chapter.${c.key}`, {}, { defaultValue: c.title })}
                      </span>
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.tabularNumbers,
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {formatClock(c.startSeconds)}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </aside>
      </div>
    </>
  )
}
