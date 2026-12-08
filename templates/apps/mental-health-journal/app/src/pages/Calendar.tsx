import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import type { MoodLevel } from '../components/MoodHeroCard.js'
import { unwrapList } from '../lib/unwrap.js'

interface DayCell {
  date: string
  mood?: MoodLevel
  has_entry: boolean
  preview?: string
}

const MOOD_FILL: Record<MoodLevel, string> = {
  radiant: 'var(--color-mood-radiant-dot)',
  good: 'var(--color-mood-good-dot)',
  neutral: 'var(--color-mood-neutral-dot)',
  low: 'var(--color-mood-low-dot)',
  struggling: 'var(--color-mood-struggling-dot)',
}

const MOOD_LABEL: Record<MoodLevel, string> = {
  radiant: 'Radiant',
  good: 'Good',
  neutral: 'Neutral',
  low: 'Low',
  struggling: 'Struggling',
}

const MOODS_ORDER: MoodLevel[] = ['radiant', 'good', 'neutral', 'low', 'struggling']

const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const
const WEEKDAY_LABELS: Record<(typeof WEEKDAY_KEYS)[number], string> = {
  sun: 'Sun',
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
}

export function Calendar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [cursor, setCursor] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })
  const [cells, setCells] = useState<DayCell[]>([])
  const [hovered, setHovered] = useState<DayCell | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(false)
    http
      .get(`/api/journal/calendar/${cursor.year}/${cursor.month + 1}`)
      .then((res) => {
        if (cancelled) return
        setCells(unwrapList<DayCell>(res))
      })
      .catch(() => {
        // Flag only; translated at render (see Journal note on t churn).
        if (!cancelled) setError(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, cursor, reload])

  const openDay = (cell: DayCell) => {
    if (!cell.has_entry) return
    const ymd = cell.date.slice(0, 10)
    navigate(`/journal?date=${ymd}`)
  }

  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  })

  const grid = useMemo(() => {
    const firstDay = new Date(cursor.year, cursor.month, 1).getDay()
    const blanks: (DayCell | null)[] = Array.from({ length: firstDay }, () => null)
    return [...blanks, ...cells]
  }, [cells, cursor])

  const moodCounts = useMemo(() => {
    const counts: Record<MoodLevel, number> = {
      radiant: 0,
      good: 0,
      neutral: 0,
      low: 0,
      struggling: 0,
    }
    cells.forEach((c) => {
      if (c.mood) counts[c.mood]++
    })
    return counts
  }, [cells])

  const totalDays = cells.length
  const tracked = cells.filter((c) => c.has_entry).length

  const goPrev = () =>
    setCursor(({ year, month }) =>
      month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 },
    )
  const goNext = () =>
    setCursor(({ year, month }) =>
      month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 },
    )

  return (
    <div
      className={cm.cn(
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.flexWrap('wrap'),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('calendar.eyebrow', {}, { defaultValue: 'Mood at a glance' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mt', 2),
            )}
          >
            {t('calendar.heading', {}, { defaultValue: 'Calendar' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.sp('mt', 2),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'calendar.subheading',
              { tracked, total: totalDays },
              { defaultValue: 'Tracked {{tracked}} of {{total}} days this month.' },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <button
            type="button"
            onClick={goPrev}
            className={cm.cn(
              cm.cornerRadius('full'),
              cm.bgColor('surface-container'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.sp('p', 2),
              cm.transition('colors'),
            )}
            aria-label={t('calendar.prev', {}, { defaultValue: 'Previous month' })}
          >
            <span className="material-symbols-outlined">chevron_left</span>
          </button>
          <span
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.w(44),
              cm.textAlign('center'),
            )}
          >
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={goNext}
            className={cm.cn(
              cm.cornerRadius('full'),
              cm.bgColor('surface-container'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.sp('p', 2),
              cm.transition('colors'),
            )}
            aria-label={t('calendar.next', {}, { defaultValue: 'Next month' })}
          >
            <span className="material-symbols-outlined">chevron_right</span>
          </button>
        </div>
      </header>

      {error ? (
        <LoadErrorBanner
          message={t('calendar.loadError', {}, { defaultValue: 'Could not load calendar.' })}
          retryLabel={t('common.tryAgain', {}, { defaultValue: 'Try again' })}
          onRetry={() => setReload((r) => r + 1)}
        />
      ) : null}

      <div
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.spaceBetween(4, 'vertical'),
        )}
        aria-busy={loading || undefined}
      >
        <div className={cm.cn(cm.display('grid'), cm.gridColumns(7), cm.gap(2))}>
          {WEEKDAY_KEYS.map((k) => (
            <div
              key={k}
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.textAlign('center'),
              )}
            >
              {t(`calendar.weekday.${k}`, {}, { defaultValue: WEEKDAY_LABELS[k] })}
            </div>
          ))}
          {grid.map((cell, i) => {
            if (!cell) return <div key={`blank-${i}`} />
            const day = new Date(cell.date).getDate()
            const fill = cell.mood ? MOOD_FILL[cell.mood] : 'var(--color-surface-container)'
            const isToday = (() => {
              const d = new Date(cell.date)
              const now = new Date()
              return (
                d.getDate() === now.getDate() &&
                d.getMonth() === now.getMonth() &&
                d.getFullYear() === now.getFullYear()
              )
            })()
            return (
              <button
                key={cell.date}
                type="button"
                onClick={() => openDay(cell)}
                onMouseEnter={() => setHovered(cell)}
                onFocus={() => setHovered(cell)}
                onMouseLeave={() => setHovered(null)}
                onBlur={() => setHovered(null)}
                disabled={!cell.has_entry}
                className={cm.cn(
                  cm.aspectRatio('square'),
                  cm.cornerRadius('xl'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).scale(105),
                  cm.when({ on: 'disabled' }).cursor('default'),
                  cm.when({ on: ['disabled', 'hover'] }).scale(100),
                  cell.mood
                    ? cm.cn(cm.textColor('white'), cm.shadow('sm'))
                    : cm.textColor('on-surface-variant'),
                  isToday ? cm.cn(cm.ring(2), cm.ringColor('primary')) : '',
                )}
                style={{ backgroundColor: fill }}
                data-has-entry={cell.has_entry || undefined}
                aria-label={
                  cell.mood
                    ? t(
                        'calendar.cellMood',
                        { day, mood: MOOD_LABEL[cell.mood] },
                        { defaultValue: 'Day {{day}} — {{mood}}' },
                      )
                    : t('calendar.cellEmpty', { day }, { defaultValue: 'Day {{day}} — no entry' })
                }
              >
                {day}
              </button>
            )
          })}
        </div>
        {hovered ? (
          <div
            className={cm.cn(
              cm.sp('p', 4),
              cm.bgColor('surface-container'),
              cm.cornerRadius('xl'),
              cm.textSize('sm'),
            )}
          >
            <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
              {new Date(hovered.date).toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
              {hovered.mood ? (
                <>
                  {' '}
                  —{' '}
                  <span style={{ color: MOOD_FILL[hovered.mood] }}>
                    {t(
                      `calendar.mood.${hovered.mood}`,
                      {},
                      { defaultValue: MOOD_LABEL[hovered.mood] },
                    )}
                  </span>
                </>
              ) : null}
            </p>
            {hovered.preview ? (
              <p className={cm.cn(cm.sp('mt', 1), cm.textColor('on-surface-variant'), cm.italic)}>
                {hovered.preview}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.spaceBetween(4, 'vertical'),
        )}
      >
        <h3
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('calendar.distributionHeading', {}, { defaultValue: 'This month at a glance' })}
        </h3>
        <div
          className={cm.cn(
            cm.grid({ gap: 'sm' }),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(5),
          )}
        >
          {MOODS_ORDER.map((m) => (
            <div
              key={m}
              className={cm.cn(
                cm.sp('p', 4),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container'),
                cm.textAlign('center'),
              )}
            >
              <div
                className={cm.cn(cm.w(8), cm.h(8), cm.sp('mx', 'auto'), cm.cornerRadius('full'))}
                style={{ backgroundColor: MOOD_FILL[m] }}
                aria-hidden="true"
              />
              <p
                className={cm.cn(
                  cm.fontWeight('extrabold'),
                  cm.textSize('2xl'),
                  cm.letterSpacing('tight'),
                  cm.sp('mt', 2),
                )}
              >
                {moodCounts[m]}
              </p>
              <p
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(`calendar.mood.${m}`, {}, { defaultValue: MOOD_LABEL[m] })}
              </p>
            </div>
          ))}
        </div>
      </section>

      {loading ? (
        <p className={cm.cn(cm.textCenter, cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {t('calendar.loading', {}, { defaultValue: 'Refreshing month…' })}
        </p>
      ) : null}
    </div>
  )
}
