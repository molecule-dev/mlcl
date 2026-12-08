/**
 * Calendar — week/day grid showing the host's real bookings from
 * /api/bookings. Confirmed = scheduled status; Cancelled is hidden by
 * default (toggleable). Clicking an event navigates to /bookings/:id.
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface ApiBooking {
  id: string
  invitee_name: string
  start_at: string
  end_at: string
  status: string
  event_type_id: string
}

interface ApiEventType {
  id: string
  name: string
  duration_minutes: number
}

interface VisualEvent {
  id: string
  title: string
  startHour: number
  durationHours: number
  dayIdx: number
  status: string
}

const STATUS_TONE: Record<string, string> = {
  get scheduled() {
    return getClassMap().cn(
      getClassMap().borderColor('emerald-500'),
      getClassMap().bgColor('emerald-500', 10),
      getClassMap().textColor('success'),
    )
  },
  get pending() {
    return getClassMap().cn(
      getClassMap().borderColor('amber-500'),
      getClassMap().bgColor('amber-500', 10),
      getClassMap().textColor('warning'),
    )
  },
  get cancelled() {
    return getClassMap().cn(
      getClassMap().borderColor('rose-500'),
      getClassMap().bgColor('rose-500', 10),
      getClassMap().textColor('error'),
    )
  },
  get completed() {
    return getClassMap().cn(
      getClassMap().borderColor('border-secondary'),
      getClassMap().bgColor('slate-500', 10),
      getClassMap().textColor('foreground'),
    )
  },
  get no_show() {
    return getClassMap().cn(
      getClassMap().borderColor('border-secondary'),
      getClassMap().bgColor('slate-500', 10),
      getClassMap().textColor('foreground'),
    )
  },
}

function startOfWeek(d: Date) {
  const out = new Date(d)
  const day = out.getDay()
  const diff = day === 0 ? -6 : 1 - day
  out.setDate(out.getDate() + diff)
  out.setHours(0, 0, 0, 0)
  return out
}

export function Calendar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [view, setView] = useState<'week' | 'day'>('week')
  const [anchor, setAnchor] = useState(() => new Date())
  const [bookings, setBookings] = useState<ApiBooking[]>([])
  const [eventTypes, setEventTypes] = useState<Record<string, ApiEventType>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get('/api/bookings').then((res) => unwrapList<ApiBooking>(res)),
      http.get('/api/event-types').then((res) => unwrapList<ApiEventType>(res)),
    ])
      .then(([bookingList, etList]) => {
        if (cancelled) return
        setBookings(bookingList)
        setEventTypes(Object.fromEntries(etList.map((et) => [et.id, et])))
      })
      .catch(() => {
        if (cancelled) return
        setError(t('calendar.loadError', {}, { defaultValue: 'Could not load your calendar.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  useEffect(() => load(), [load])

  const monday = useMemo(() => startOfWeek(anchor), [anchor])
  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date(monday)
        d.setDate(d.getDate() + i)
        return d
      }),
    [monday],
  )
  const hours = useMemo(() => Array.from({ length: 11 }, (_, i) => 8 + i), [])
  const monthLabel = monday.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  const visualEvents: VisualEvent[] = useMemo(() => {
    const startWeek = monday.getTime()
    const endWeek = startWeek + 7 * 24 * 60 * 60 * 1000
    return bookings
      .filter((b) => {
        const t = new Date(b.start_at).getTime()
        return t >= startWeek && t < endWeek
      })
      .map((b) => {
        const start = new Date(b.start_at)
        const end = new Date(b.end_at)
        const dayIdx = Math.floor((start.getTime() - startWeek) / (24 * 60 * 60 * 1000))
        const startHour = start.getHours() + start.getMinutes() / 60
        const durationHours = (end.getTime() - start.getTime()) / (60 * 60 * 1000)
        const et = eventTypes[b.event_type_id]
        return {
          id: b.id,
          title: et ? `${et.name} — ${b.invitee_name}` : b.invitee_name,
          startHour,
          durationHours,
          dayIdx,
          status: b.status,
        }
      })
  }, [bookings, eventTypes, monday])

  return (
    <div className={cm.cn(cm.stack(6), cm.sp('p', 8), cm.maxW({ px: 1440 }), cm.sp('mx', 'auto'))}>
      <header
        className={cm.cn(cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }))}
      >
        <div className={cm.stack(2)}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('calendar.eyebrow', {}, { defaultValue: 'Schedule grid' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {monthLabel}
          </h1>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('p', 1),
              cm.gap(1),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('full'),
            )}
          >
            {(['week', 'day'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.cornerRadius('full'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.transition('colors'),
                  view === v
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.shadow('sm'))
                    : cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textColor('on-surface'),
                      ),
                )}
              >
                {t(`calendar.view.${v}`, {}, { defaultValue: v })}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label={t('calendar.prevWeek', {}, { defaultValue: 'Previous week' })}
            onClick={() =>
              setAnchor((d) => {
                const nd = new Date(d)
                nd.setDate(nd.getDate() - 7)
                return nd
              })
            }
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              chevron_left
            </span>
          </button>
          <button
            type="button"
            data-testid="calendar-today"
            onClick={() => setAnchor(new Date())}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.cornerRadius('full'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            {t('status.today', {}, { defaultValue: 'Today' })}
          </button>
          <button
            type="button"
            aria-label={t('calendar.nextWeek', {}, { defaultValue: 'Next week' })}
            onClick={() =>
              setAnchor((d) => {
                const nd = new Date(d)
                nd.setDate(nd.getDate() + 7)
                return nd
              })
            }
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              chevron_right
            </span>
          </button>
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          data-testid="calendar-error"
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' }),
            cm.sp('p', 4),
            cm.bgColor('error', 10),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
            cm.cornerRadius('2xl'),
          )}
        >
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.fontWeight('semibold'))}>
            {error}
          </p>
          <button
            type="button"
            data-testid="calendar-retry"
            onClick={load}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 40),
              cm.textColor('error'),
              cm.when({ on: 'hover' }).bgColor('error', 10),
              cm.transition('colors'),
            )}
          >
            {t('common.retry', {}, { defaultValue: 'Retry' })}
          </button>
        </div>
      ) : null}

      {loading ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('calendar.loading', {}, { defaultValue: 'Loading bookings…' })}
        </p>
      ) : null}

      <section
        data-testid="calendar-grid"
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('3xl'),
          cm.shadow('sm'),
          cm.overflow('hidden'),
        )}
      >
        {/* The 7-day grid is wider than a 390px viewport — scroll it
            horizontally instead of crushing the day columns to ~40px. */}
        <div className={cm.cn(cm.overflow('auto', 'x'), cm.sp('m', -2), cm.sp('p', 2))}>
          <div className={cm.minW({ px: 640 })}>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant', undefined, 40),
              )}
              style={{ gridTemplateColumns: '64px repeat(7, minmax(0, 1fr))' }}
            >
              <div />
              {days.map((d, i) => {
                const isToday = d.toDateString() === new Date().toDateString()
                return (
                  <div key={i} className={cm.cn(cm.sp('py', 3), cm.textCenter)}>
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {d.toLocaleDateString(undefined, { weekday: 'short' })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('extrabold'),
                        cm.tabularNumbers,
                        isToday ? cm.textColor('primary') : cm.textColor('on-surface'),
                      )}
                    >
                      {d.getDate()}
                    </p>
                  </div>
                )
              })}
            </div>

            <div
              className={cm.cn(cm.position('relative'), cm.display('grid'))}
              style={{ gridTemplateColumns: '64px repeat(7, minmax(0, 1fr))' }}
            >
              {hours.map((h) => (
                <div
                  key={`h-${h}`}
                  className={cm.cn(
                    cm.textRight,
                    cm.sp('pr', 2),
                    cm.sp('pt', 2),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 30),
                  )}
                  style={{ height: 60 }}
                >
                  {`${((h - 1) % 12) + 1}${h < 12 ? 'a' : 'p'}`}
                </div>
              ))}

              {days.map((_day, dayIdx) => (
                <div
                  key={`col-${dayIdx}`}
                  className={cm.cn(
                    cm.position('relative'),
                    cm.borderWidth(undefined, 'left'),
                    cm.borderColor('outline-variant', undefined, 30),
                  )}
                  style={{
                    gridColumn: dayIdx + 2,
                    gridRow: `1 / span ${hours.length}`,
                    height: hours.length * 60,
                  }}
                >
                  {hours.map((_h, i) => (
                    <div
                      key={`slot-${dayIdx}-${i}`}
                      className={cm.cn(
                        cm.borderWidth(undefined, 'top'),
                        cm.borderColor('outline-variant', undefined, 20),
                      )}
                      style={{ height: 60 }}
                    />
                  ))}
                  {visualEvents
                    .filter((e) => e.dayIdx === dayIdx)
                    // Day view: only today's column. dayIdx is Monday-based
                    // (startOfWeek), getDay() is Sunday-based — shift by 6.
                    .filter(() => view === 'week' || dayIdx === (new Date().getDay() + 6) % 7)
                    .map((e) => {
                      const startMin = (e.startHour - 8) * 60
                      const heightPx = Math.max(20, e.durationHours * 60)
                      return (
                        <Link
                          key={e.id}
                          to={`/bookings/${e.id}`}
                          data-testid={`calendar-event-${e.id}`}
                          className={cm.cn(
                            cm.position('absolute'),
                            cm.offset('left', 1),
                            cm.offset('right', 1),
                            cm.cornerRadius('lg'),
                            cm.borderWidth(4, 'left'),
                            cm.sp('px', 2),
                            cm.sp('py', 1),
                            cm.shadow('sm'),
                            cm.overflow('hidden'),
                            cm.display('block'),
                            cm.when({ on: 'hover' }).shadow('md'),
                            cm.transition('shadow'),
                            STATUS_TONE[e.status] ?? STATUS_TONE.scheduled,
                          )}
                          style={{ top: startMin, height: heightPx }}
                        >
                          <p
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.textTruncate,
                            )}
                          >
                            {e.title}
                          </p>
                          <p
                            className={cm.cn(
                              cm.textSize({ px: 10 }),
                              cm.fontFamily('mono'),
                              cm.tabularNumbers,
                              cm.opacity(80),
                            )}
                          >
                            {new Date(
                              `1970-01-01T${String(Math.floor(e.startHour)).padStart(2, '0')}:${String(Math.round((e.startHour % 1) * 60)).padStart(2, '0')}:00`,
                            ).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                          </p>
                        </Link>
                      )
                    })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {!loading && visualEvents.length === 0 ? (
          <p
            data-testid="calendar-empty"
            className={cm.cn(
              cm.sp('mt', 4),
              cm.textSize('sm'),
              cm.textCenter,
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('calendar.empty', {}, { defaultValue: 'No bookings on the calendar this week.' })}
          </p>
        ) : null}
      </section>
    </div>
  )
}

export default Calendar
