/**
 * Calendar — month grid spanning every active trip. Each cell can show
 * up to two trip pills (color-coded by status) and a +N overflow chip.
 * Header offers prev/next month navigation and a "Today" jump-back.
 */

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { TripStatus } from '../components/TripCoverCard.js'
import { type TripRow, tripRowToSummary } from '../lib/api.js'

const STATUS_LABEL: Record<TripStatus, string> = {
  confirmed: 'Confirmed',
  in_progress: 'In progress',
  tentative: 'Tentative',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

const STATUS_PILL: Record<TripStatus, { bg: string; text: string }> = {
  confirmed: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('cyan-100'),
        getClassMap().when({ dark: true }).bgColor('cyan-900', 40),
      )
    },
    get text() {
      return getClassMap().cn(
        getClassMap().textColor('cyan-800'),
        getClassMap().when({ dark: true }).textColor('cyan-200'),
      )
    },
  },
  in_progress: {
    get bg() {
      return getClassMap().bgColor('success-light')
    },
    get text() {
      return getClassMap().textColor('success')
    },
  },
  tentative: {
    get bg() {
      return getClassMap().bgColor('warning-light')
    },
    get text() {
      return getClassMap().textColor('warning')
    },
  },
  completed: {
    get bg() {
      return getClassMap().bgColor('surface-secondary')
    },
    get text() {
      return getClassMap().textColor('foreground')
    },
  },
  cancelled: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('rose-100'),
        getClassMap().when({ dark: true }).bgColor('rose-900', 40),
      )
    },
    get text() {
      return getClassMap().cn(
        getClassMap().textColor('rose-800'),
        getClassMap().when({ dark: true }).textColor('rose-200'),
      )
    },
  },
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Normalize a trip boundary to a YYYY-MM-DD key. pg DATE columns arrive as
 * date-only strings — slicing them is exact, while `new Date('YYYY-MM-DD')`
 * parses as UTC midnight and shifts the trip a day in non-UTC timezones
 * (grid cells are LOCAL midnights, so epoch math can never line up both
 * sides). Full timestamps (the created_at fallback) take the local date.
 */
function dateOnly(s: string): string {
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  return dayKey(new Date(s))
}

function fmtMonthHeader(d: Date): string {
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}

export function Calendar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [trips, setTrips] = useState<TripRow[]>([])

  useEffect(() => {
    let cancelled = false
    http
      .get<TripRow[]>('/trips')
      .then((r) => {
        if (!cancelled) setTrips(Array.isArray(r.data) ? r.data : [])
      })
      .catch(() => {
        if (!cancelled) setTrips([])
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const summaries = useMemo(() => trips.map(tripRowToSummary), [trips])

  const [cursor, setCursor] = useState(() => startOfMonth(new Date()))

  // Auto-snap cursor to first month with active trips on first load
  useEffect(() => {
    if (summaries.length === 0) return
    const live = summaries.find((s) => s.status === 'in_progress' || s.status === 'confirmed')
    const target = live ? new Date(live.start_iso) : new Date(summaries[0].start_iso)
    setCursor(new Date(target.getFullYear(), target.getMonth(), 1))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summaries.length])

  const tripsOnDay = (date: Date) => {
    const k = dayKey(date)
    return summaries.filter((trip) => {
      const a = dateOnly(trip.start_iso)
      const b = dateOnly(trip.end_iso)
      return k >= a && k <= b
    })
  }

  const grid = useMemo(() => {
    const first = startOfMonth(cursor)
    const firstDow = (first.getDay() + 6) % 7
    const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate()
    const cells: { date: Date; inMonth: boolean }[] = []
    for (let i = 0; i < firstDow; i++) {
      const d = new Date(first)
      d.setDate(d.getDate() - (firstDow - i))
      cells.push({ date: d, inMonth: false })
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({ date: new Date(cursor.getFullYear(), cursor.getMonth(), day), inMonth: true })
    }
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1].date
      const d = new Date(last)
      d.setDate(d.getDate() + 1)
      cells.push({ date: d, inMonth: false })
    }
    return cells
  }, [cursor])

  const visibleTrips = useMemo(() => {
    const set = new Set<string>()
    for (const cell of grid) {
      for (const trip of tripsOnDay(cell.date)) set.add(trip.id)
    }
    return summaries.filter((t) => set.has(t.id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grid, summaries])

  const today = new Date()
  const todayKey = dayKey(today)

  const prevMonth = () => setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
  const nextMonth = () => setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
  const goToday = () => setCursor(startOfMonth(new Date()))

  return (
    <div
      className={cm.cn(
        cm.maxW('7xl'),
        cm.sp('px', 8),
        cm.sp('py', 10),
        cm.mxAuto,
        cm.flex({ direction: 'col', gap: 'lg' }),
      )}
    >
      <header
        className={cm.cn(cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }))}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.25 }),
              cm.textColor('primary'),
            )}
          >
            {t('calendar.eyebrow', {}, { defaultValue: 'The year ahead' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.sp('mt', 2),
              cm.lineHeight('tight'),
              cm.letterSpacing('tight'),
            )}
            style={{ fontFamily: 'var(--font-headline)' }}
          >
            {t('calendar.heading', {}, { defaultValue: 'Every trip on a single calendar.' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.sp('mt', 2),
              cm.maxW('2xl'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'calendar.subheading',
              {},
              {
                defaultValue:
                  'Spot conflicts, plan recovery days between trips, and see when collaborators are travelling with you.',
              },
            )}
          </p>
        </div>
      </header>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <header
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'md', wrap: 'wrap' }),
          )}
        >
          <h2
            data-testid="calendar-month-header"
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.letterSpacing('tight'),
            )}
            style={{ fontFamily: 'var(--font-headline)' }}
          >
            {fmtMonthHeader(cursor)}
          </h2>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            <button
              type="button"
              onClick={prevMonth}
              className={cm.cn(
                cm.sp('p', 2),
                cm.cornerRadius('full'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              aria-label={t('calendar.prevMonth', {}, { defaultValue: 'Previous month' })}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                chevron_left
              </span>
            </button>
            <button
              type="button"
              onClick={goToday}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.cornerRadius('full'),
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('status.today', {}, { defaultValue: 'Today' })}
            </button>
            <button
              type="button"
              onClick={nextMonth}
              className={cm.cn(
                cm.sp('p', 2),
                cm.cornerRadius('full'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              aria-label={t('calendar.nextMonth', {}, { defaultValue: 'Next month' })}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                chevron_right
              </span>
            </button>
          </div>
        </header>

        {/* 7 columns × ~50px at phone width crushes the trip pills into
            single letters — give the grid a readable min width and let the
            phone swipe it, instead of truncating the data. */}
        <div
          className={cm.cn(
            cm.sp('mt', 4),
            cm.overflow('auto', 'x'),
            cm.sp('mx', -2),
            cm.sp('px', 2),
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(7),
              cm.gap({ px: 1 }),
              cm.bgColor('outline-variant'),
              cm.cornerRadius('xl'),
              cm.overflow('hidden'),
              cm.minW({ px: 560 }),
            )}
          >
            {WEEKDAYS.map((label) => (
              <div
                key={label}
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 2),
                  cm.textCenter,
                  cm.textSize('xs'),
                  cm.fontWeight('extrabold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.bgColor('surface-container-low'),
                )}
              >
                {t(`calendar.weekday.${label.toLowerCase()}`, {}, { defaultValue: label })}
              </div>
            ))}
            {grid.map((cell) => {
              const tripsForCell = tripsOnDay(cell.date)
              const k = dayKey(cell.date)
              const isToday = k === todayKey
              return (
                <div
                  key={k}
                  className={cm.cn(
                    cm.sp('p', 2),
                    cm.minH({ px: 112 }),
                    cm.bgColor('surface'),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.gap(1),
                    cell.inMonth ? '' : cm.opacity(50),
                    isToday ? cm.cn(cm.ring(2), cm.ringColor('primary'), cm.ringInset) : '',
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.tabularNumbers,
                      isToday ? cm.textColor('primary') : cm.textColor('on-surface-variant'),
                    )}
                  >
                    {cell.date.getDate()}
                  </span>
                  {/* eslint-disable-next-line molecule-local/no-fixed-navigation-truncation -- Compact date cells; every visible trip is linked in the complete monthly list below. */}
                  {tripsForCell.slice(0, 2).map((trip) => {
                    const theme = STATUS_PILL[trip.status]
                    return (
                      <Link
                        key={`${k}-${trip.id}`}
                        to={`/trips/${trip.id}`}
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.sp('py', 0.5),
                          cm.textTruncate,
                          cm.cornerRadius('md'),
                          cm.when({ on: 'hover' }).opacity(90),
                          cm.transition('opacity'),
                          theme.bg,
                          theme.text,
                        )}
                        title={trip.destination}
                      >
                        {trip.destination}
                      </Link>
                    )
                  })}
                  {tripsForCell.length > 2 ? (
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.tabularNumbers,
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      +{tripsForCell.length - 2}
                    </span>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {visibleTrips.length > 0 ? (
        <section className={cm.flex({ direction: 'col', gap: 'sm' })}>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
            style={{ fontFamily: 'var(--font-headline)' }}
          >
            {t('calendar.legendHeading', {}, { defaultValue: 'Trips on this month' })}
          </h2>
          <ul
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
              cm.gap(3),
            )}
          >
            {visibleTrips.map((trip) => {
              const theme = STATUS_PILL[trip.status]
              return (
                <li
                  key={trip.id}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.when({ on: 'hover' }).borderColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.sp('py', 0.5),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.cornerRadius('full'),
                      theme.bg,
                      theme.text,
                    )}
                  >
                    {t(
                      `calendar.status.${trip.status}`,
                      {},
                      { defaultValue: STATUS_LABEL[trip.status] },
                    )}
                  </span>
                  <Link
                    to={`/trips/${trip.id}`}
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                    )}
                  >
                    {trip.destination}
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
