/**
 * Authed bookings list — every booking the host owns, filterable by
 * upcoming/past/cancelled. Real data only; no fallback.
 */

import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BookingListItem, type BookingRow } from '../components/BookingListItem.js'
import { unwrapList } from '../lib/unwrap.js'

interface ApiBooking {
  id: string
  invitee_name: string
  invitee_email: string | null
  start_at: string
  end_at: string
  status: string
  notes: string | null
  event_type_id: string
  /** Embedded by GET /api/bookings for business-catalog bookings. */
  event_type_name?: string | null
}

interface ApiEventType {
  id: string
  name: string
  duration_minutes: number
}

const FILTERS = [
  {
    key: 'upcoming',
    label: 'Upcoming',
    match: (b: ApiBooking) =>
      (b.status === 'scheduled' || b.status === 'pending') &&
      new Date(b.start_at).getTime() >= Date.now(),
  },
  {
    key: 'past',
    label: 'Past',
    match: (b: ApiBooking) =>
      b.status === 'completed' ||
      b.status === 'no_show' ||
      (b.status === 'scheduled' && new Date(b.end_at).getTime() < Date.now()),
  },
  {
    key: 'cancelled',
    label: 'Cancelled',
    match: (b: ApiBooking) => b.status === 'cancelled',
  },
] as const

function makeRow(b: ApiBooking, eventTypes: Record<string, ApiEventType>): BookingRow {
  const et = eventTypes[b.event_type_id]
  return {
    id: b.id,
    invitee_name: b.invitee_name,
    invitee_email: b.invitee_email,
    start_at: typeof b.start_at === 'string' ? b.start_at : new Date(b.start_at).toISOString(),
    end_at: typeof b.end_at === 'string' ? b.end_at : new Date(b.end_at).toISOString(),
    status: b.status,
    event_type_name: b.event_type_name ?? (et ? `${et.name} · ${et.duration_minutes} min` : null),
    notes: b.notes,
  }
}

export function Bookings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [bookings, setBookings] = useState<ApiBooking[]>([])
  const [eventTypes, setEventTypes] = useState<Record<string, ApiEventType>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('upcoming')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get('/api/bookings').then((res) => unwrapList<ApiBooking>(res)),
      http.get('/api/event-types').then((res) => unwrapList<ApiEventType>(res)),
      // Business-catalog bookings: signed-out visitors book against the
      // seeded business account; the owner page lists those too.
      http
        .get('/api/bookings/business')
        .then((res) => unwrapList<ApiBooking>(res))
        .catch(() => [] as ApiBooking[]),
    ])
      .then(([bookingList, eventTypeList, businessList]) => {
        if (cancelled) return
        const byId = new Map(bookingList.map((b) => [b.id, b]))
        for (const b of businessList) if (!byId.has(b.id)) byId.set(b.id, b)
        setBookings([...byId.values()])
        setEventTypes(Object.fromEntries(eventTypeList.map((et) => [et.id, et])))
      })
      .catch(() => {
        if (cancelled) return
        setError(t('bookings.loadError', {}, { defaultValue: 'Could not load your bookings.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const filterPredicate = useMemo(
    () => FILTERS.find((f) => f.key === filter)?.match ?? (() => true),
    [filter],
  )
  const visible = useMemo(
    () => bookings.filter(filterPredicate).map((b) => makeRow(b, eventTypes)),
    [bookings, eventTypes, filterPredicate],
  )

  return (
    <div className={cm.cn(cm.stack(8), cm.sp('p', 8), cm.maxW({ px: 1200 }), cm.sp('mx', 'auto'))}>
      <header className={cm.cn(cm.stack(2))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('nav.schedule', {}, { defaultValue: 'Schedule' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('bookings.title', {}, { defaultValue: 'Bookings' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant', 80),
            cm.maxW('2xl'),
          )}
        >
          {t(
            'bookings.subtitle',
            {},
            {
              defaultValue: 'Every meeting on your calendar — confirmed, pending, and historical.',
            },
          )}
        </p>
      </header>

      <div
        data-testid="bookings-filters"
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.sp('p', 1),
          cm.gap(1),
          cm.bgColor('surface-container-low'),
          cm.cornerRadius('full'),
          cm.alignSelf('start'),
        )}
      >
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            data-testid={`bookings-filter-${f.key}`}
            onClick={() => setFilter(f.key)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.cornerRadius('full'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.transition('colors'),
              filter === f.key
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.shadow('sm'))
                : cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  ),
            )}
          >
            {t(`bookings.filter.${f.key}`, {}, { defaultValue: f.label })}
          </button>
        ))}
      </div>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.stack(3),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('3xl'),
          cm.shadow('sm'),
        )}
      >
        {error ? (
          <p
            role="alert"
            data-testid="bookings-error"
            className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.fontWeight('semibold'))}
          >
            {error}
          </p>
        ) : null}
        {loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('bookings.loading', {}, { defaultValue: 'Loading bookings…' })}
          </p>
        ) : visible.length === 0 ? (
          <div data-testid="bookings-empty" className={cm.cn(cm.textCenter, cm.sp('py', 12))}>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('5xl'),
                cm.textColor('on-surface-variant', 40),
              )}
            >
              event_note
            </span>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.sp('mt', 4),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('bookings.empty.title', {}, { defaultValue: 'Nothing here yet' })}
            </p>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'bookings.empty.body',
                {},
                { defaultValue: 'Bookings show up here as invitees pick a slot.' },
              )}
            </p>
          </div>
        ) : (
          <ul data-testid="bookings-list" className={cm.stack(3)}>
            {visible.map((b) => (
              <li key={b.id}>
                <BookingListItem booking={b} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export default Bookings
