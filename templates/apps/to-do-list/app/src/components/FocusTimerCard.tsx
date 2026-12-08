import { useEffect, useRef, useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface FocusTimerCardProps {
  /** Optional task title that's the current focus target. */
  currentTaskTitle?: string | null
  /** Goal in minutes (default 120). */
  goalMinutes?: number
  /** Pomodoro length in minutes (default 25). */
  pomodoroMinutes?: number
}

interface PersistedState {
  focusedMinutesToday: number
  /** ISO date (YYYY-MM-DD) for which `focusedMinutesToday` is recorded. */
  date: string
}

const STORAGE_KEY = 'todo.focusTimer.v1'

function todayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function loadPersisted(): PersistedState {
  if (typeof window === 'undefined') return { focusedMinutesToday: 0, date: todayKey() }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { focusedMinutesToday: 0, date: todayKey() }
    const parsed = JSON.parse(raw) as PersistedState
    if (parsed.date !== todayKey()) return { focusedMinutesToday: 0, date: todayKey() }
    return parsed
  } catch (_error) {
    // localStorage unavailable or JSON corrupt; fall back to zero state
    return { focusedMinutesToday: 0, date: todayKey() }
  }
}

function persist(state: PersistedState): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (_error) {
    // quota exceeded; focus progress is best-effort and can be lost safely
  }
}

/**
 * Productivity-flair gradient highlight card with a focus-timer ring,
 * "in focus" task chip, and start/pause CTA. The pomodoro timer is
 * fully functional: it counts down a configurable session, persists
 * accumulated focus minutes per-day in localStorage so the ring keeps
 * its progress across reloads, and resets at midnight automatically.
 */
export function FocusTimerCard({
  currentTaskTitle,
  goalMinutes = 120,
  pomodoroMinutes = 25,
}: FocusTimerCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [persisted, setPersisted] = useState<PersistedState>(() => loadPersisted())
  const [remainingSeconds, setRemainingSeconds] = useState<number>(pomodoroMinutes * 60)
  const [isRunning, setIsRunning] = useState(false)
  const lastTickRef = useRef<number | null>(null)

  // tick: decrement remainingSeconds while running; on hitting 0,
  // commit the full pomodoroMinutes to focusedMinutesToday and stop.
  useEffect(() => {
    if (!isRunning) return
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        const next = Math.max(0, prev - 1)
        if (next === 0) {
          setIsRunning(false)
          setPersisted((prevState) => {
            const today = todayKey()
            const merged: PersistedState =
              prevState.date === today
                ? {
                    ...prevState,
                    focusedMinutesToday: prevState.focusedMinutesToday + pomodoroMinutes,
                  }
                : { date: today, focusedMinutesToday: pomodoroMinutes }
            persist(merged)
            return merged
          })
          return pomodoroMinutes * 60
        }
        return next
      })
      lastTickRef.current = Date.now()
    }, 1000)
    return () => window.clearInterval(id)
  }, [isRunning, pomodoroMinutes])

  // Reset focused minutes if we cross midnight while the page is open.
  useEffect(() => {
    const id = window.setInterval(() => {
      const today = todayKey()
      if (persisted.date !== today) {
        const reset: PersistedState = { date: today, focusedMinutesToday: 0 }
        setPersisted(reset)
        persist(reset)
      }
    }, 60_000)
    return () => window.clearInterval(id)
  }, [persisted.date])

  const focusedMinutesToday = persisted.focusedMinutesToday
  const pct =
    goalMinutes > 0 ? Math.min(100, Math.round((focusedMinutesToday / goalMinutes) * 100)) : 0
  const r = 38
  const c = 2 * Math.PI * r
  const offset = c * (1 - pct / 100)
  const mm = Math.floor(remainingSeconds / 60)
    .toString()
    .padStart(2, '0')
  const ss = (remainingSeconds % 60).toString().padStart(2, '0')

  const onToggleTimer = () => {
    setIsRunning((prev) => !prev)
  }

  const onReset = () => {
    setIsRunning(false)
    setRemainingSeconds(pomodoroMinutes * 60)
  }

  return (
    <div
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.sp('p', 6),
        cm.textColor('white'),
        cm.shadow('xl'),
        cm.shadowColor('violet-500', 20),
      )}
      style={{ background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #c026d3 100%)' }}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.opacity(90),
            )}
          >
            {t('focusTimerCard.title', {}, { defaultValue: 'Focus today' })}
          </p>
          {isRunning ? (
            <span
              className={cm.cn(cm.position('relative'), cm.display('flex'), cm.h(2.5), cm.w(2.5))}
              aria-hidden="true"
            >
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.display('inline-flex'),
                  cm.h('full'),
                  cm.w('full'),
                  cm.cornerRadius('full'),
                  cm.bgColor('emerald-300'),
                  cm.opacity(75),
                  cm.animation('ping'),
                )}
              />
              <span
                className={cm.cn(
                  cm.position('relative'),
                  cm.display('inline-flex'),
                  cm.cornerRadius('full'),
                  cm.h(2.5),
                  cm.w(2.5),
                  cm.bgColor('emerald-300'),
                )}
              />
            </span>
          ) : (
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.cornerRadius('full'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
              )}
            >
              {t('focusTimerCard.idle', {}, { defaultValue: 'Idle' })}
            </span>
          )}
        </div>

        <div
          className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(5), cm.sp('mt', 4))}
        >
          <div className={cm.cn(cm.position('relative'), cm.w(24), cm.h(24), cm.flexShrink(0))}>
            <svg
              className={cm.cn(cm.w('full'), cm.h('full'), cm.rotate(-90))}
              viewBox="0 0 100 100"
              aria-hidden="true"
            >
              <circle
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke="rgba(255,255,255,0.2)"
                strokeWidth="8"
              />
              <circle
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke="white"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={offset}
              />
            </svg>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
            >
              <p
                className={cm.cn(cm.textSize('2xl'), cm.fontWeight('extrabold'), cm.tabularNumbers)}
              >
                {focusedMinutesToday}
              </p>
              <p
                className={cm.cn(
                  cm.textSize({ px: 8 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 70),
                )}
              >
                min
              </p>
            </div>
          </div>
          <div className={cm.cn(cm.flex1, cm.minW(0))}>
            <p
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.tabularNumbers,
              )}
              data-mol-id="focus-timer-display"
            >
              {`${mm}:${ss}`}
            </p>
            <p className={cm.cn(cm.textSize({ px: 11 }), cm.opacity(80), cm.sp('mt', 1))}>
              {t(
                'focusTimerCard.goal',
                { used: focusedMinutesToday, goal: goalMinutes },
                { defaultValue: '{{used}} of {{goal}} min goal' },
              )}
            </p>
          </div>
        </div>

        {currentTaskTitle && (
          <div
            className={cm.cn(
              cm.sp('mt', 4),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.cornerRadius('xl'),
              cm.sp('px', 3),
              cm.sp('py', 2),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 9 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.opacity(80),
              )}
            >
              {t('focusTimerCard.inFocus', {}, { defaultValue: 'In focus' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.lineClamp(1),
                cm.sp('mt', 0.5),
              )}
            >
              {currentTaskTitle}
            </p>
          </div>
        )}

        <div className={cm.cn(cm.sp('mt', 5), cm.display('flex'), cm.gap(2))}>
          <button
            type="button"
            onClick={onToggleTimer}
            data-mol-id="focus-timer-toggle"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 5),
              cm.sp('py', 2.5),
              cm.cornerRadius('full'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.bgColor('surface'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface', 90),
              cm.transition('colors'),
              cm.shadow('lg'),
              cm.flexFactor(1),
              cm.justifyContent('center'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              {isRunning ? 'pause' : 'play_arrow'}
            </span>
            {isRunning
              ? t('focusTimerCard.pauseCta', {}, { defaultValue: 'Pause focus' })
              : t(
                  'focusTimerCard.startCta',
                  { mins: pomodoroMinutes },
                  { defaultValue: 'Start {{mins}}-min focus' },
                )}
          </button>
          {(isRunning || remainingSeconds < pomodoroMinutes * 60) && (
            <button
              type="button"
              onClick={onReset}
              aria-label={t('focusTimerCard.resetAria', {}, { defaultValue: 'Reset focus timer' })}
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.w(11),
                cm.h(11),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 15),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).bgColor('surface', 25),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                restart_alt
              </span>
            </button>
          )}
        </div>
      </div>

      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -12),
          cm.offset('bottom', -12),
          cm.w(48),
          cm.h(48),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 8),
          cm.offset('top', 8),
          cm.w(12),
          cm.h(12),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('xl'),
        )}
        aria-hidden="true"
      />
    </div>
  )
}
