import { useEffect, useMemo, useRef, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type ApiScheduleEntry, subjectFor } from '../lib/format.js'
import { unwrapList } from '../lib/unwrap.js'

/** Per-subject block tint, the legend dot, and the accent bar color (read by `cm.accentCard({ tone: 'custom' })`). */
const SUBJECT_STYLE: Record<string, { bg: string; dot: string; accent: string }> = {
  math: {
    get bg() {
      return getClassMap().bgColor('blue-500', 10)
    },
    get dot() {
      return getClassMap().bgColor('blue-500')
    },
    accent: 'var(--color-blue-500)',
  },
  science: {
    get bg() {
      return getClassMap().bgColor('green-600', 10)
    },
    get dot() {
      return getClassMap().bgColor('green-600')
    },
    accent: 'var(--color-green-600)',
  },
  english: {
    get bg() {
      return getClassMap().bgColor('violet-500', 10)
    },
    get dot() {
      return getClassMap().bgColor('violet-500')
    },
    accent: 'var(--color-violet-500)',
  },
  history: {
    get bg() {
      return getClassMap().bgColor('amber-500', 10)
    },
    get dot() {
      return getClassMap().bgColor('amber-500')
    },
    accent: 'var(--color-amber-500)',
  },
  art: {
    get bg() {
      return getClassMap().bgColor('pink-500', 10)
    },
    get dot() {
      return getClassMap().bgColor('pink-500')
    },
    accent: 'var(--color-pink-500)',
  },
  pe: {
    get bg() {
      return getClassMap().bgColor('teal-500', 10)
    },
    get dot() {
      return getClassMap().bgColor('teal-500')
    },
    accent: 'var(--color-teal-500)',
  },
  language: {
    get bg() {
      return getClassMap().bgColor('orange-500', 10)
    },
    dot: 'bg-orange-500',
    accent: 'var(--color-orange-500)',
  },
  other: {
    get bg() {
      return getClassMap().bgColor('gray-500', 10)
    },
    get dot() {
      return getClassMap().bgColor('border-secondary')
    },
    accent: 'var(--color-border-secondary)',
  },
}

const SUBJECT_LABEL: Record<string, string> = {
  get math() {
    return getClassMap().textColor('blue-700')
  },
  get science() {
    return getClassMap().textColor('success')
  },
  get english() {
    return getClassMap().textColor('violet-700')
  },
  get history() {
    return getClassMap().textColor('warning')
  },
  get art() {
    return getClassMap().textColor('pink-700')
  },
  get pe() {
    return getClassMap().textColor('teal-700')
  },
  get language() {
    return getClassMap().textColor('orange-700')
  },
  get other() {
    return getClassMap().textColor('foreground')
  },
}

interface Period {
  id: string
  label: string
  start: string
  end: string
}

interface Block {
  period: string
  day: number
  subject: string
  className: string
  teacher: string
  room: string
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const

function timeToMinutes(s: string): number {
  const [h, m] = s.split(':').map((p) => Number.parseInt(p, 10))
  return h * 60 + m
}

export function Schedule() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [entries, setEntries] = useState<ApiScheduleEntry[]>([])
  const [loading, setLoading] = useState(true)
  const initialDay = (() => {
    const d = new Date().getUTCDay()
    if (d === 0 || d === 6) return 0
    return Math.max(0, Math.min(4, d - 1))
  })()
  const [activeDay, setActiveDay] = useState(initialDay)
  // The week grid is wider than a phone; when it overflows, keep the
  // selected day's column scrolled into view instead of always showing Mon.
  const gridScrollRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const el = gridScrollRef.current
    if (!el || el.scrollWidth <= el.clientWidth) return
    const colWidth = 180 + 12
    const left = Math.max(0, 120 + activeDay * colWidth - 12)
    el.scrollTo({ left, behavior: 'smooth' })
  }, [activeDay, loading])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/schedule')
      .then((r) => unwrapList<ApiScheduleEntry>(r))
      .then((data) => {
        if (cancelled) return
        setEntries(data)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const periods: Period[] = useMemo(() => {
    const seen = new Map<string, Period>()
    for (const e of entries) {
      const key = e.period_label ?? `${e.start_time ?? ''}-${e.end_time ?? ''}`
      if (!key || seen.has(key)) continue
      seen.set(key, {
        id: key,
        label: e.period_label ?? key,
        start: e.start_time ?? '',
        end: e.end_time ?? '',
      })
    }
    return [...seen.values()].sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start))
  }, [entries])

  const grid = useMemo(() => {
    const map = new Map<string, Block>()
    for (const e of entries) {
      const day = (e.weekday ?? e.day ?? 1) - 1
      if (day < 0 || day > 4) continue
      const periodId = e.period_label ?? `${e.start_time ?? ''}-${e.end_time ?? ''}`
      map.set(`${periodId}:${day}`, {
        period: periodId,
        day,
        subject: subjectFor(e.course_name, e.subject),
        className: e.course_name ?? '',
        teacher: e.teacher ?? '',
        room: e.room ?? '',
      })
    }
    return map
  }, [entries])

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xl' }))} data-mol-id="page-schedule">
      <header
        className={cm.cn(cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }))}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('schedule.eyebrow', {}, { defaultValue: 'Spring term' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('schedule.title', {}, { defaultValue: 'Weekly schedule' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 1))}
          >
            {t(
              'schedule.subtitle',
              {},
              {
                defaultValue:
                  'Subject-coloured blocks. Tap any class to jump to the course detail.',
              },
            )}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('p', 1),
            cm.cornerRadius('full'),
            cm.bgColor('surface-container-low'),
          )}
        >
          {DAYS.map((d, i) => (
            <button
              key={d}
              type="button"
              onClick={() => setActiveDay(i)}
              data-mol-id={`schedule-day-${d.toLowerCase()}`}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.cornerRadius('full'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.transition('colors'),
                activeDay === i
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                    ),
              )}
            >
              {t(`schedule.day.${d.toLowerCase()}`, {}, { defaultValue: d })}
            </button>
          ))}
        </div>
      </header>

      <section
        ref={gridScrollRef}
        className={cm.cn(
          cm.sp('p', 5),
          cm.cornerRadius('2xl'),
          cm.overflow('auto', 'x'),
          cm.bgColor({ var: '--color-schedule-card' }),
        )}
      >
        {loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('schedule.loading', {}, { defaultValue: 'Loading schedule…' })}
          </p>
        ) : periods.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('schedule.empty', {}, { defaultValue: 'No classes scheduled.' })}
          </p>
        ) : (
          <div
            className={cm.cn(cm.display('grid'))}
            style={{ gridTemplateColumns: '120px repeat(5, minmax(180px, 1fr))', gap: '12px' }}
          >
            <div />
            {DAYS.map((d, i) => (
              <div
                key={d}
                className={cm.cn(
                  cm.textCenter,
                  cm.sp('py', 2),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  activeDay === i ? cm.textColor('primary') : cm.textColor('on-surface-variant'),
                )}
              >
                {t(`schedule.day.${d.toLowerCase()}`, {}, { defaultValue: d })}
              </div>
            ))}

            {periods.map((p) => (
              <PeriodRow key={p.id} period={p} cm={cm} activeDay={activeDay} grid={grid} t={t} />
            ))}
          </div>
        )}
      </section>

      <section className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('schedule.legendTitle', {}, { defaultValue: 'Subject legend' })}
        </h2>
        <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'sm' }))}>
          {Object.entries(SUBJECT_LABEL).map(([key, tone]) => (
            <span
              key={key}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.cornerRadius('full'),
                cm.bgColor('surface-container-low'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                tone,
              )}
            >
              <span className={cm.cn(cm.w(2), cm.h(2), cm.roundedFull, SUBJECT_STYLE[key]?.dot)} />
              {t(`schedule.legend.${key}`, {}, { defaultValue: key })}
            </span>
          ))}
        </div>
      </section>
    </div>
  )
}

function PeriodRow({
  period,
  cm,
  activeDay,
  grid,
  t,
}: {
  period: Period
  cm: ReturnType<typeof getClassMap>
  activeDay: number
  grid: Map<string, Block>
  t: ReturnType<typeof useTranslation>['t']
}) {
  return (
    <>
      <div
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.sp('px', 3),
          cm.sp('py', 4),
          cm.cornerRadius('xl'),
          cm.bgColor('surface'),
          cm.textColor('on-surface'),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {period.label}
        </span>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.tabularNumbers,
            cm.textColor('on-surface'),
            cm.sp('mt', 1),
          )}
        >
          {period.start}
        </span>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.tabularNumbers,
            cm.textColor('on-surface-variant'),
          )}
        >
          {period.end}
        </span>
      </div>

      {DAYS.map((_d, i) => {
        const block = grid.get(`${period.id}:${i}`)
        if (!block) {
          return (
            <div
              key={`${period.id}:${i}`}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.textSize('xs'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface', 60),
                cm.textColor('on-surface-variant'),
                cm.borderWidth(),
                cm.borderStyle('dashed'),
                cm.borderColor('outline-variant', undefined, 40),
              )}
            >
              {t('schedule.empty', {}, { defaultValue: 'Free' })}
            </div>
          )
        }
        return (
          <div
            key={`${period.id}:${i}`}
            className={cm.cn(
              cm.sp('p', 3),
              cm.accentCard({ tone: 'custom' }),
              cm.cornerRadius('xl'),
              cm.shadow('sm'),
              cm.transition('shadow'),
              cm.when({ on: 'hover' }).shadow('md'),
              SUBJECT_STYLE[block.subject]?.bg ?? '',
              activeDay === i ? cm.cn(cm.ring(2), cm.ringColor('primary', 30)) : '',
            )}
            style={{
              ['--mol-accent' as string]:
                SUBJECT_STYLE[block.subject]?.accent ?? 'var(--color-border-secondary)',
            }}
          >
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {block.className}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {block.teacher} · {block.room}
            </p>
            <p className={cm.cn(cm.accentCardLabel({ tone: 'custom' }), cm.sp('mt', 2))}>
              {block.subject}
            </p>
          </div>
        )
      })}
    </>
  )
}

export default Schedule
export { Schedule as SchedulePage }
