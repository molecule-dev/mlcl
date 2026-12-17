import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'

import { HttpError } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { CalendarConnectCard } from '../components/CalendarConnectCard.js'

const cm = getClassMap()

type Calendar = { id: string; summary: string; primary: boolean }
type Slot = { start: string; end: string }

/** The bookable day runs 09:00–17:00 in the visitor's own time zone. */
const WORKDAY_START_HOUR = 9
const WORKDAY_END_HOUR = 17
const DURATIONS = [15, 30, 45, 60] as const

const pad = (n: number): string => String(n).padStart(2, '0')

function todayLocal(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** `2026-12-17` + 9 → that local wall-clock time as an absolute ISO instant. */
const localInstant = (date: string, hour: number): string =>
  new Date(`${date}T${pad(hour)}:00:00`).toISOString()

const isCalendar = (v: unknown): v is Calendar =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Calendar).id === 'string' &&
  typeof (v as Calendar).summary === 'string'

const isSlot = (v: unknown): v is Slot =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Slot).start === 'string' &&
  typeof (v as Slot).end === 'string'

/** `{ error, code }` from the API's JSON error body, when present. */
function errorBody(error: unknown): { message: string | null; code: string | null } {
  if (!(error instanceof HttpError)) return { message: null, code: null }
  const data = error.response?.data as { error?: unknown; code?: unknown } | undefined
  return {
    message: typeof data?.error === 'string' ? data.error : null,
    code: typeof data?.code === 'string' ? data.code : null,
  }
}

/**
 * Book a meeting from your own free time: connect Google Calendar, choose which
 * calendars count as busy, pick a day and a length, then click a free slot and
 * book it. The API re-checks the slot is still free before creating the event.
 */
export function BookingPage() {
  const { t } = useTranslation()
  const http = useHttpClient()
  const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })

  const [connected, setConnected] = useState<boolean | null>(null)
  const [calendars, setCalendars] = useState<Calendar[]>([])
  const [busyIds, setBusyIds] = useState<string[]>([])
  const [bookOnId, setBookOnId] = useState('')
  const [date, setDate] = useState(todayLocal)
  const [duration, setDuration] = useState<number>(30)
  const [slots, setSlots] = useState<Slot[] | null>(null)
  const [slotsState, setSlotsState] = useState<'idle' | 'loading' | 'failed'>('idle')
  const [selected, setSelected] = useState<Slot | null>(null)
  const [title, setTitle] = useState('')
  const [attendee, setAttendee] = useState('')
  const [booking, setBooking] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const slotsSeq = useRef(0)

  const loadStatus = useCallback(async () => {
    try {
      const status = await http.get<{ connected?: unknown }>('/api/calendar/status')
      const isOn = status.data.connected === true
      setConnected(isOn)
      if (!isOn) {
        setCalendars([])
        setSlots(null)
        return
      }
      const list = await http.get<{ calendars?: unknown }>('/api/calendar/calendars')
      const rows = Array.isArray(list.data.calendars) ? list.data.calendars.filter(isCalendar) : []
      setCalendars(rows)
      const primary = rows.find((c) => c.primary) ?? rows[0]
      setBusyIds(primary ? [primary.id] : [])
      setBookOnId(primary?.id ?? '')
    } catch (error) {
      if (errorBody(error).code === 'calendar_not_connected') setConnected(false)
      else
        setMessage({
          tone: 'error',
          text: t('calendar.booking.loadFailed', undefined, {
            defaultValue: 'Could not load your calendars.',
          }),
        })
    }
  }, [http, t])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  const findSlots = useCallback(async () => {
    if (busyIds.length === 0) return
    const ticket = ++slotsSeq.current
    setSlotsState('loading')
    setSelected(null)
    try {
      const res = await http.get<{ slots?: unknown }>('/api/calendar/slots', {
        params: {
          calendarIds: busyIds.join(','),
          timeMin: localInstant(date, WORKDAY_START_HOUR),
          timeMax: localInstant(date, WORKDAY_END_HOUR),
          duration,
        },
      })
      if (ticket !== slotsSeq.current) return
      const now = Date.now()
      setSlots(
        (Array.isArray(res.data.slots) ? res.data.slots.filter(isSlot) : []).filter(
          (s) => Date.parse(s.start) > now,
        ),
      )
      setSlotsState('idle')
    } catch (_error) {
      if (ticket === slotsSeq.current) setSlotsState('failed')
    }
  }, [http, busyIds, date, duration])

  async function book(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!selected || booking) return
    setBooking(true)
    setMessage(null)
    try {
      await http.post('/api/calendar/events', {
        calendarId: bookOnId,
        busyCalendarIds: busyIds,
        summary: title.trim(),
        start: selected.start,
        end: selected.end,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        attendees: attendee.trim() ? [attendee.trim()] : undefined,
      })
      setMessage({
        tone: 'success',
        text: t(
          'calendar.booking.booked',
          { time: timeFormat.format(new Date(selected.start)) },
          { defaultValue: 'Booked for {{time}}.' },
        ),
      })
      setTitle('')
      setAttendee('')
      void findSlots()
    } catch (error) {
      const body = errorBody(error)
      if (body.code === 'slot_taken') void findSlots()
      if (body.code === 'calendar_not_connected') setConnected(false)
      setMessage({
        tone: 'error',
        text:
          body.message ??
          t('calendar.booking.failed', undefined, { defaultValue: 'Could not book that time.' }),
      })
    } finally {
      setBooking(false)
    }
  }

  const toggleBusy = (id: string): void => {
    setBusyIds((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    )
  }

  return (
    <div className={cm.cn(cm.page, cm.maxW('3xl'), cm.mxAuto, cm.sp('p', 6), cm.stack(6))}>
      <header className={cm.pageHeader}>
        <h1 className={cm.pageHeaderTitle}>
          {t('calendar.booking.title', undefined, { defaultValue: 'Book a meeting' })}
        </h1>
        <p className={cm.pageHeaderDescription}>
          {t('calendar.booking.description', undefined, {
            defaultValue:
              'Find a free time across your calendars and add the meeting in one click.',
          })}
        </p>
      </header>

      <CalendarConnectCard connected={connected} onChange={() => void loadStatus()} />

      {message ? (
        <div
          className={cm.alert({ variant: message.tone })}
          role={message.tone === 'error' ? 'alert' : 'status'}
        >
          {message.text}
        </div>
      ) : null}

      {connected ? (
        <section className={cm.cn(cm.card(), cm.sp('p', 4), cm.stack(4))}>
          <fieldset className={cm.cn(cm.formFieldset, cm.stack(2))}>
            <legend className={cm.formLabel}>
              {t('calendar.booking.busyCalendars', undefined, {
                defaultValue: 'Calendars that count as busy',
              })}
            </legend>
            {calendars.map((calendar) => (
              <label key={calendar.id} className={cm.controlLabel}>
                <input
                  type="checkbox"
                  className={cm.checkbox()}
                  checked={busyIds.includes(calendar.id)}
                  onChange={() => toggleBusy(calendar.id)}
                />
                <span className={cm.controlText}>{calendar.summary}</span>
              </label>
            ))}
          </fieldset>

          <div className={cm.grid({ cols: 3, gap: 'md', responsive: true })}>
            <div className={cm.formField}>
              <label className={cm.label()} htmlFor="booking-date">
                {t('calendar.booking.date', undefined, { defaultValue: 'Day' })}
              </label>
              <input
                id="booking-date"
                type="date"
                className={cm.input()}
                value={date}
                min={todayLocal()}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className={cm.formField}>
              <label className={cm.label()} htmlFor="booking-duration">
                {t('calendar.booking.duration', undefined, { defaultValue: 'Length' })}
              </label>
              <select
                id="booking-duration"
                className={cm.select()}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              >
                {DURATIONS.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {t(
                      'calendar.booking.minutes',
                      { count: minutes },
                      { defaultValue: '{{count}} min' },
                    )}
                  </option>
                ))}
              </select>
            </div>
            <div className={cm.formField}>
              <label className={cm.label()} htmlFor="booking-calendar">
                {t('calendar.booking.addTo', undefined, { defaultValue: 'Add the event to' })}
              </label>
              <select
                id="booking-calendar"
                className={cm.select()}
                value={bookOnId}
                onChange={(e) => setBookOnId(e.target.value)}
              >
                {calendars.map((calendar) => (
                  <option key={calendar.id} value={calendar.id}>
                    {calendar.summary}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <button
              type="button"
              className={cm.button({ variant: 'solid' })}
              onClick={() => void findSlots()}
              disabled={busyIds.length === 0 || slotsState === 'loading'}
            >
              {slotsState === 'loading'
                ? t('calendar.booking.searching', undefined, {
                    defaultValue: 'Finding free times…',
                  })
                : t('calendar.booking.find', undefined, { defaultValue: 'Find free times' })}
            </button>
          </div>

          {slotsState === 'failed' ? (
            <p className={cm.textError} role="alert">
              {t('calendar.booking.slotsFailed', undefined, {
                defaultValue: 'Could not load free times. Try again.',
              })}
            </p>
          ) : slots === null ? null : slots.length === 0 ? (
            <p className={cm.textMuted}>
              {t('calendar.booking.noSlots', undefined, {
                defaultValue: 'No free time that day. Try another day or a shorter length.',
              })}
            </p>
          ) : (
            <ul className={cm.flex({ direction: 'row', gap: 'sm', wrap: 'wrap' })}>
              {slots.map((slot) => (
                <li key={slot.start}>
                  <button
                    type="button"
                    aria-pressed={selected?.start === slot.start}
                    className={cm.button({
                      variant: selected?.start === slot.start ? 'solid' : 'outline',
                      size: 'sm',
                    })}
                    onClick={() => setSelected(slot)}
                  >
                    {timeFormat.format(new Date(slot.start))}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {selected ? (
            <form className={cm.stack(3)} onSubmit={book}>
              <p className={cm.fontWeight('medium')}>
                {t(
                  'calendar.booking.selected',
                  {
                    start: timeFormat.format(new Date(selected.start)),
                    end: timeFormat.format(new Date(selected.end)),
                  },
                  { defaultValue: '{{start}} – {{end}}' },
                )}
              </p>
              <div className={cm.formField}>
                <label className={cm.label({ required: true })} htmlFor="booking-title">
                  {t('calendar.booking.eventTitle', undefined, { defaultValue: 'Title' })}
                </label>
                <input
                  id="booking-title"
                  className={cm.input()}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={200}
                  required
                />
              </div>
              <div className={cm.formField}>
                <label className={cm.label()} htmlFor="booking-attendee">
                  {t('calendar.booking.attendee', undefined, {
                    defaultValue: 'Invite (email, optional)',
                  })}
                </label>
                <input
                  id="booking-attendee"
                  type="email"
                  className={cm.input()}
                  value={attendee}
                  onChange={(e) => setAttendee(e.target.value)}
                />
              </div>
              <div>
                <button
                  type="submit"
                  className={cm.button({ variant: 'solid' })}
                  disabled={booking}
                >
                  {booking
                    ? t('calendar.booking.booking', undefined, { defaultValue: 'Booking…' })
                    : t('calendar.booking.book', undefined, { defaultValue: 'Book' })}
                </button>
              </div>
            </form>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}
