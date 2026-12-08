import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatCents } from '../lib/format.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface RoomTypeRow {
  id: string
  name: string
  occupancy: number
  base_rate_cents: number
}

interface AvailabilityOption {
  room_type_id: string
  name: string
  occupancy: number
  rooms_available: number
  avg_rate_cents: number
  total_cents: number
}

interface ReservationRow {
  id: string
  confirmation_code: string
}

function isoPlusDays(days: number): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function NewReservation() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [checkIn, setCheckIn] = useState(isoPlusDays(1))
  const [checkOut, setCheckOut] = useState(isoPlusDays(3))
  const [guests, setGuests] = useState(2)
  const [guestName, setGuestName] = useState('')
  const [guestContact, setGuestContact] = useState('')
  const [notes, setNotes] = useState('')
  const [roomTypes, setRoomTypes] = useState<RoomTypeRow[]>([])
  const [options, setOptions] = useState<AvailabilityOption[] | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    ;(async () => {
      const res = await http.get('/api/room-types').catch(() => null)
      setRoomTypes(unwrapList<RoomTypeRow>(res))
    })()
  }, [http])

  const search = async () => {
    setBusy(true)
    setError(null)
    setSelected(null)
    try {
      const res = await http.get(
        '/availability?check_in=' + checkIn + '&check_out=' + checkOut + '&guests=' + guests,
      )
      const payload = unwrapSingle<{ options: AvailabilityOption[] }>(res)
      setOptions(payload?.options ?? [])
      if ((payload?.options ?? []).length === 0) {
        setError(
          t(
            'newReservation.nothingAvailable',
            {},
            { defaultValue: 'Nothing available for those dates and party size.' },
          ),
        )
      }
    } catch (_e) {
      setError(t('newReservation.searchError', {}, { defaultValue: 'Availability search failed.' }))
      setOptions([])
    } finally {
      setBusy(false)
    }
  }

  const book = async () => {
    if (!selected) return
    setBusy(true)
    setError(null)
    try {
      const res = await http.post('/api/reservations', {
        room_type_id: selected,
        guest_name: guestName,
        guest_contact: guestContact || undefined,
        check_in: checkIn,
        check_out: checkOut,
        guests,
        notes: notes || undefined,
      })
      const created = unwrapSingle<ReservationRow>(res)
      if (created) {
        void track({
          name: 'reservation.created',
          properties: { reservation_id: created.id, room_type_id: selected },
        })
      }
      navigate(created ? '/reservations/' + created.id : '/reservations')
    } catch (_e) {
      setError(t('newReservation.bookError', {}, { defaultValue: 'The booking was rejected.' }))
    } finally {
      setBusy(false)
    }
  }

  const inputClass = cm.cn(
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.bgColor('surface-container-lowest'),
    cm.cornerRadius('lg'),
    cm.borderWidth(),
    cm.borderColor('outline-variant', undefined, 60),
    cm.textColor('primary'),
    cm.when({ on: 'focus' }).borderColor('primary'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary', 20),
    cm.outline('none'),
    cm.transition('colors'),
  )

  /** Micro field label — the design's uppercase label-md. */
  const fieldLabelClass = cm.cn(
    cm.textSize('xs'),
    cm.fontWeight('semibold'),
    cm.textTransform('uppercase'),
    cm.letterSpacing('wider'),
    cm.textColor('on-surface-variant'),
  )

  return (
    <div className={cm.cn(cm.maxW('4xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      {/* Breadcrumb + dossier headline */}
      <div
        className={cm.cn(
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 60),
          cm.sp('pb', 6),
        )}
      >
        <p
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <Link
            to="/reservations"
            data-mol-id="new-reservation-back"
            className={cm.cn(
              cm.sp('my', -2),
              cm.display('inline-block'),
              cm.sp('py', 2),
              cm.when({ on: 'hover' }).textColor('primary'),
            )}
          >
            {t('reservations.heading', {}, { defaultValue: 'Reservations' })}
          </Link>
          <span
            className={cm.cn(
              'sb-icon',
              cm.display('flex'),
              cm.h(3),
              cm.w(3),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
            aria-hidden="true"
          >
            <span className="material-symbols-outlined">chevron_right</span>
          </span>
          <span className={cm.textColor('secondary')}>
            {t('newReservation.eyebrow', {}, { defaultValue: 'New booking' })}
          </span>
        </p>
        <h1
          className={cm.cn(
            'sb-serif',
            cm.sp('mt', 1),
            cm.textSize('3xl'),
            cm.fontWeight('normal'),
            cm.letterSpacing('tight'),
            cm.textColor('primary'),
          )}
          data-mol-id="new-reservation-heading"
        >
          {t('newReservation.heading', {}, { defaultValue: 'New reservation' })}
        </h1>
        <p className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'newReservation.subheading',
            {},
            {
              defaultValue:
                'Search availability, pick a room type, and confirm — same rules the voice agent uses.',
            },
          )}
        </p>
      </div>

      {/* Stay search card */}
      <section
        className={cm.cn(
          cm.sp('mt', 6),
          cm.sp('p', 5),
          'sb-card-shadow',
          cm.cornerRadius('lg'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 50),
          cm.bgColor('surface-container-lowest'),
        )}
        aria-label={t('newReservation.searchLabel', {}, { defaultValue: 'Stay search' })}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'sm', wrap: 'wrap' }),
            cm.sp('mb', 4),
            cm.sp('pb', 3),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <h2
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              'sb-serif',
              cm.textSize('lg'),
              cm.fontWeight('medium'),
              cm.textColor('primary'),
            )}
          >
            <span
              className={cm.cn(
                'sb-icon',
                cm.display('flex'),
                cm.h(5),
                cm.w(5),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.textColor('secondary'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">date_range</span>
            </span>
            {t('newReservation.stayDetails', {}, { defaultValue: 'Dates & party' })}
          </h2>
        </div>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.gap(4),
            cm.when({ from: 'sm' }).gridColumns(3),
          )}
        >
          <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <span className={fieldLabelClass}>
              {t('newReservation.checkIn', {}, { defaultValue: 'Check-in' })}
            </span>
            <input
              id="check_in"
              type="date"
              value={checkIn}
              min={isoPlusDays(0)}
              onChange={(e) => setCheckIn(e.target.value)}
              data-mol-id="new-reservation-check-in"
              className={inputClass}
            />
          </label>
          <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <span className={fieldLabelClass}>
              {t('newReservation.checkOut', {}, { defaultValue: 'Check-out' })}
            </span>
            <input
              id="check_out"
              type="date"
              value={checkOut}
              min={checkIn}
              onChange={(e) => setCheckOut(e.target.value)}
              data-mol-id="new-reservation-check-out"
              className={inputClass}
            />
          </label>
          <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <span className={fieldLabelClass}>
              {t('newReservation.guests', {}, { defaultValue: 'Guests' })}
            </span>
            <input
              id="guests"
              type="number"
              min={1}
              max={12}
              value={guests}
              onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
              data-mol-id="new-reservation-guests"
              className={inputClass}
            />
          </label>
        </div>
        <button
          type="button"
          disabled={busy}
          data-mol-id="new-reservation-search"
          onClick={() => void search()}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 5),
            cm.sp('py', 2.5),
            cm.sp('mt', 4),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('lg'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary-light'),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          <span
            className={cm.cn(
              'sb-icon',
              cm.display('flex'),
              cm.h(4),
              cm.w(4),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
            aria-hidden="true"
          >
            <span className="material-symbols-outlined">search</span>
          </span>
          {busy
            ? t('common.searchingEllipsis', {}, { defaultValue: 'Searching…' })
            : t('newReservation.searchButton', {}, { defaultValue: 'Search availability' })}
        </button>
      </section>

      {error ? (
        <p
          data-mol-id="new-reservation-error"
          className={cm.cn(
            cm.sp('mt', 4),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.cornerRadius('lg'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
          )}
        >
          {error}
        </p>
      ) : null}

      {/* Availability options */}
      {options !== null && options.length > 0 ? (
        <section
          className={cm.cn(
            cm.sp('mt', 6),
            cm.sp('p', 5),
            'sb-card-shadow',
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 50),
            cm.bgColor('surface-container-lowest'),
          )}
          aria-label={t(
            'newReservation.optionsLabel',
            {},
            { defaultValue: 'Available room types' },
          )}
        >
          <h2
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              'sb-serif',
              cm.textSize('lg'),
              cm.fontWeight('medium'),
              cm.textColor('primary'),
            )}
          >
            <span
              className={cm.cn(
                'sb-icon',
                cm.display('flex'),
                cm.h(5),
                cm.w(5),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.textColor('secondary'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">king_bed</span>
            </span>
            {t('newReservation.available', {}, { defaultValue: 'Available room types' })}
          </h2>
          <ul
            className={cm.cn(cm.sp('mt', 3), cm.flex({ direction: 'col', gap: 'sm' }))}
            role="radiogroup"
          >
            {options.map((opt) => (
              <li key={opt.room_type_id}>
                <label
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                    cm.sp('p', 4),
                    cm.cursor('pointer'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.transition('colors'),
                    selected === opt.room_type_id
                      ? cm.cn(cm.borderColor('secondary'), cm.bgColor('secondary', 5))
                      : cm.cn(
                          cm.borderColor('outline-variant', undefined, 60),
                          cm.when({ on: 'hover' }).borderColor('secondary', undefined, 50),
                        ),
                  )}
                >
                  <span className={cm.flex({ align: 'center', gap: 'sm' })}>
                    <input
                      type="radio"
                      name="room_type"
                      value={opt.room_type_id}
                      checked={selected === opt.room_type_id}
                      onChange={() => setSelected(opt.room_type_id)}
                      data-mol-id={'new-reservation-option-' + opt.room_type_id}
                    />
                    <span>
                      <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('primary'))}>
                        {opt.name}
                      </span>
                      <span
                        className={cm.cn(
                          cm.display('block'),
                          cm.textColor('on-surface-variant'),
                          cm.sp('mt', 0.5),
                          cm.textSize('sm'),
                        )}
                      >
                        {t(
                          'newReservation.sleepsUpTo',
                          { count: opt.occupancy },
                          { defaultValue: 'sleeps {{count}}' },
                        )}{' '}
                        · {opt.rooms_available}{' '}
                        {t('newReservation.roomsLeft', {}, { defaultValue: 'left' })}
                      </span>
                    </span>
                  </span>
                  <span className={cm.textRight}>
                    <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('primary'))}>
                      {formatCents(opt.avg_rate_cents)}
                      {t('common.perNight', {}, { defaultValue: '/night' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.display('block'),
                        cm.textColor('on-surface-variant'),
                        cm.sp('mt', 0.5),
                        cm.textSize('sm'),
                      )}
                    >
                      {t(
                        'newReservation.totalOf',
                        { total: formatCents(opt.total_cents) },
                        { defaultValue: '{{total}} total' },
                      )}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>

          {/* Guest details */}
          <div
            className={cm.cn(
              cm.sp('mt', 6),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.gap(4),
              cm.when({ from: 'sm' }).gridColumns(2),
            )}
          >
            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
              <span className={fieldLabelClass}>
                {t('newReservation.guestName', {}, { defaultValue: 'Guest name' })}
              </span>
              <input
                id="guest_name"
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                required
                data-mol-id="new-reservation-guest-name"
                className={inputClass}
              />
            </label>
            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
              <span className={fieldLabelClass}>
                {t(
                  'newReservation.guestContact',
                  {},
                  { defaultValue: 'Phone or email (optional)' },
                )}
              </span>
              <input
                id="guest_contact"
                type="text"
                value={guestContact}
                onChange={(e) => setGuestContact(e.target.value)}
                data-mol-id="new-reservation-guest-contact"
                className={inputClass}
              />
            </label>
          </div>
          <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.sp('mt', 4))}>
            <span className={fieldLabelClass}>
              {t('newReservation.notes', {}, { defaultValue: 'Notes (optional)' })}
            </span>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              data-mol-id="new-reservation-notes"
              className={inputClass}
            />
          </label>

          <button
            type="button"
            disabled={busy || !selected || guestName.trim() === ''}
            data-mol-id="new-reservation-book"
            onClick={() => void book()}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 5),
              cm.sp('py', 2.5),
              cm.sp('mt', 4),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('lg'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary-light'),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            <span
              className={cm.cn(
                'sb-icon',
                cm.display('flex'),
                cm.h(4),
                cm.w(4),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">hotel_class</span>
            </span>
            {t('newReservation.bookButton', {}, { defaultValue: 'Confirm reservation' })}
          </button>
          <p
            className={cm.cn(cm.sp('mt', 2), cm.textSize('xs'), cm.textColor('on-surface-variant'))}
          >
            {t(
              'newReservation.bookHint',
              {},
              { defaultValue: 'Select a room type and enter the guest name to confirm.' },
            )}
          </p>
        </section>
      ) : null}

      {roomTypes.length === 0 ? null : (
        <p
          data-mol-id="new-reservation-type-count"
          className={cm.cn(cm.sp('mt', 4), cm.textSize('xs'), cm.textColor('on-surface-variant'))}
        >
          {t(
            'newReservation.catalogSize',
            { count: roomTypes.length },
            { defaultValue: '{{count}} room types configured — adjust them under Rooms & Rates.' },
          )}
        </p>
      )}
    </div>
  )
}
