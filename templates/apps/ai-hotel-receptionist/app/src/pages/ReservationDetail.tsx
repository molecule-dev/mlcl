import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatCents, formatDate } from '../lib/format.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface ReservationRow {
  id: string
  guest_id: string | null
  guest_name: string
  guest_contact: string | null
  room_type_id: string
  check_in: string
  check_out: string
  guests: number
  nights: number
  total_cents: number
  status: string
  source: string
  confirmation_code: string
  notes: string | null
}

interface RoomTypeRow {
  id: string
  name: string
}

/** Legal next statuses per current status — mirrors api lib/pms.ts transitions. */
const NEXT_STATUSES: Record<string, string[]> = {
  held: ['confirmed', 'cancelled', 'no_show'],
  confirmed: ['checked_in', 'cancelled', 'no_show'],
  checked_in: ['checked_out'],
  checked_out: [],
  cancelled: [],
  no_show: [],
}

/**
 * Lifecycle chip tone — the design's chip grammar: confirmed/in-house ride
 * the green tertiary pair and the gold secondary accent, held goes gold,
 * terminal and broken states go error, everything else neutral.
 */
function statusChipClass(status: string): string {
  const cm = getClassMap()
  if (status === 'confirmed') {
    return cm.cn(
      cm.bgColor('tertiary-fixed', 40),
      cm.borderWidth(),
      cm.borderColor('tertiary-fixed'),
      cm.textColor('on-tertiary-fixed-variant'),
    )
  }
  if (status === 'checked_in' || status === 'held') {
    return cm.cn(
      cm.bgColor('secondary', 10),
      cm.borderWidth(),
      cm.borderColor('secondary', undefined, 30),
      cm.textColor('secondary'),
    )
  }
  if (status === 'cancelled' || status === 'no_show') {
    return cm.cn(
      cm.bgColor('error', 10),
      cm.borderWidth(),
      cm.borderColor('error', undefined, 30),
      cm.textColor('error'),
    )
  }
  return cm.cn(
    cm.bgColor('surface-container'),
    cm.borderWidth(),
    cm.borderColor('outline-variant'),
    cm.textColor('on-surface'),
  )
}

function statusDotClass(status: string): string {
  const cm = getClassMap()
  if (status === 'confirmed') return cm.bgColor('on-tertiary-container')
  if (status === 'checked_in' || status === 'held') return cm.bgColor('secondary')
  if (status === 'cancelled' || status === 'no_show') return cm.bgColor('error')
  return cm.bgColor('on-surface-variant')
}

/** Card header — icon tile + serif title, the design's dossier pattern. */
function CardHeader(props: { icon: string; title: string; aside?: string }) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
        cm.sp('mb', 3),
        cm.sp('pb', 2),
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
          <span className="material-symbols-outlined">{props.icon}</span>
        </span>
        {props.title}
      </h2>
      {props.aside ? (
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {props.aside}
        </span>
      ) : null}
    </div>
  )
}

/** Dossier field row — micro-label left, value right (the design's dl). */
function FieldRow(props: { label: string; value: string; id?: string }) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.display('flex'),
        cm.alignItems('start'),
        cm.justifyContent('between'),
        cm.gap(4),
      )}
    >
      <dt className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
        {props.label}
      </dt>
      <dd
        data-mol-id={props.id}
        className={cm.cn(
          cm.textAlign('right'),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.textColor('primary'),
        )}
      >
        {props.value}
      </dd>
    </div>
  )
}

export function ReservationDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [reservation, setReservation] = useState<ReservationRow | null>(null)
  const [roomTypes, setRoomTypes] = useState<RoomTypeRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!id) return
    try {
      const [res, typesRes] = await Promise.all([
        http.get('/api/reservations/' + id),
        http.get('/api/room-types'),
      ])
      setReservation(unwrapSingle<ReservationRow>(res))
      const list = unwrapList<RoomTypeRow>(typesRes)
      setRoomTypes(Array.isArray(list) ? list : [])
      setError(null)
    } catch (_e) {
      setError(t('reservations.loadError', {}, { defaultValue: 'Failed to load reservation.' }))
    }
  }, [http, id, t])

  useEffect(() => {
    void load()
  }, [load])

  if (error) {
    return (
      <div className={cm.cn(cm.maxW('5xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
        <p
          data-mol-id="reservation-detail-error"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.display('inline-block'),
            cm.cornerRadius('lg'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
          )}
        >
          {error}
        </p>
      </div>
    )
  }

  if (!reservation) {
    return (
      <div className={cm.cn(cm.maxW('5xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
        <p
          data-mol-id="reservation-detail-loading"
          className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}
        >
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      </div>
    )
  }

  const roomTypeName =
    roomTypes.find((rt) => rt.id === reservation.room_type_id)?.name ??
    t('common.roomType', {}, { defaultValue: 'Room type' })
  const nextStatuses = NEXT_STATUSES[reservation.status] ?? []

  const transition = async (next: string) => {
    setBusy(true)
    try {
      await http.put('/api/reservations/' + reservation.id + '/status', { status: next })
      void track({
        name: 'reservation.status_changed',
        properties: { reservation_id: reservation.id, from: reservation.status, to: next },
      })
      await load()
    } catch (_e) {
      setError(
        t(
          'reservationDetail.transitionError',
          {},
          { defaultValue: 'That status change was rejected.' },
        ),
      )
    } finally {
      setBusy(false)
    }
  }

  const rows: Array<{ label: string; value: string }> = [
    {
      label: t('reservationDetail.code', {}, { defaultValue: 'Confirmation code' }),
      value: reservation.confirmation_code,
    },
    {
      label: t('reservationDetail.guest', {}, { defaultValue: 'Guest' }),
      value: reservation.guest_name,
    },
    {
      label: t('reservationDetail.contact', {}, { defaultValue: 'Contact' }),
      value: reservation.guest_contact ?? '—',
    },
    {
      label: t('reservationDetail.roomType', {}, { defaultValue: 'Room type' }),
      value: roomTypeName,
    },
    {
      label: t('reservationDetail.checkIn', {}, { defaultValue: 'Check-in' }),
      value: formatDate(reservation.check_in),
    },
    {
      label: t('reservationDetail.checkOut', {}, { defaultValue: 'Check-out' }),
      value: formatDate(reservation.check_out),
    },
    {
      label: t('reservationDetail.nights', {}, { defaultValue: 'Nights' }),
      value: String(reservation.nights),
    },
    {
      label: t('reservationDetail.guests', {}, { defaultValue: 'Guests' }),
      value: String(reservation.guests),
    },
    {
      label: t('reservationDetail.source', {}, { defaultValue: 'Source' }),
      value: t(
        'reservationSource.' + reservation.source,
        {},
        { defaultValue: reservation.source.replace(/_/g, ' ') },
      ),
    },
  ]

  return (
    <div className={cm.cn(cm.maxW('5xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      {/* Breadcrumb strip — ledger trail + back link */}
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' }),
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <p className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
          <Link
            to="/reservations"
            data-mol-id="reservation-detail-back"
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
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textTransform('normal'),
              cm.letterSpacing('normal'),
              cm.textColor('secondary'),
            )}
          >
            {reservation.confirmation_code}
          </span>
        </p>
        <span
          data-mol-id="reservation-detail-status"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 2),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.textTransform('normal'),
            cm.letterSpacing('normal'),
            statusChipClass(reservation.status),
          )}
        >
          <span
            className={cm.cn(
              cm.h(1.5),
              cm.w(1.5),
              cm.cornerRadius('full'),
              statusDotClass(reservation.status),
            )}
            aria-hidden="true"
          />
          {t(
            'reservationStatus.' + reservation.status,
            {},
            { defaultValue: reservation.status.replace(/_/g, ' ') },
          )}
        </span>
      </div>

      {/* Dossier headline + action deck */}
      <div
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }),
          cm.sp('mt', 2),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 60),
          cm.sp('pb', 6),
        )}
      >
        <div>
          <h1
            className={cm.cn(
              'sb-serif',
              cm.textSize('3xl'),
              cm.fontWeight('normal'),
              cm.letterSpacing('tight'),
              cm.textColor('primary'),
            )}
            data-mol-id="reservation-detail-heading"
          >
            {reservation.guest_name}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.flex({ align: 'center', gap: 'xs', wrap: 'wrap' }),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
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
                cm.textColor('secondary'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">king_bed</span>
            </span>
            <span className={cm.cn(cm.fontWeight('medium'), cm.textColor('primary'))}>
              {roomTypeName}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {formatDate(reservation.check_in)} → {formatDate(reservation.check_out)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {reservation.nights} {t('common.nights', {}, { defaultValue: 'nights' })} ·{' '}
              {reservation.guests}{' '}
              {reservation.guests === 1
                ? t('reservations.guestOne', {}, { defaultValue: 'guest' })
                : t('reservationDetail.guests', {}, { defaultValue: 'Guests' }).toLowerCase()}
            </span>
          </p>
        </div>
      </div>

      <div
        className={cm.cn(
          cm.sp('mt', 6),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.gap(6),
          cm.when({ from: 'lg' }).gridColumns(3),
        )}
      >
        {/* LEFT: stay parameters + notes */}
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(6),
            cm.when({ from: 'lg' }).columnSpan(2),
          )}
        >
          <section
            aria-label={t(
              'reservationDetail.lifecycleLabel',
              {},
              { defaultValue: 'Reservation lifecycle' },
            )}
            className={cm.cn(
              'sb-card-shadow',
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 50),
              cm.bgColor('surface-container-lowest'),
              cm.sp('p', 5),
            )}
          >
            <CardHeader
              icon="timeline"
              title={t('reservationDetail.lifecycle', {}, { defaultValue: 'Lifecycle' })}
              aside={t(
                'reservationDetail.stateEngine',
                {},
                { defaultValue: 'Front-desk state engine' },
              )}
            />
            {nextStatuses.length === 0 ? (
              <p
                data-mol-id="reservation-detail-terminal"
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'reservationDetail.terminal',
                  {},
                  {
                    defaultValue: 'This reservation is in a final state — no further transitions.',
                  },
                )}
              </p>
            ) : (
              <div className={cm.cn(cm.sp('mt', 3), cm.flex({ gap: 'sm', wrap: 'wrap' }))}>
                {nextStatuses.map((next) => (
                  <button
                    key={next}
                    type="button"
                    disabled={busy}
                    data-mol-id={'reservation-transition-' + next}
                    onClick={() => void transition(next)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.transition('colors'),
                      cm.when({ on: 'disabled' }).opacity(60),
                      next === 'cancelled' || next === 'no_show'
                        ? cm.cn(
                            cm.borderColor('error', undefined, 40),
                            cm.textColor('error'),
                            cm.when({ on: 'hover' }).bgColor('error', 10),
                          )
                        : cm.cn(
                            cm.bgColor('primary'),
                            cm.textColor('on-primary'),
                            cm.borderColor('primary'),
                            cm.when({ on: 'hover' }).bgColor('primary-light'),
                          ),
                    )}
                  >
                    {t('reservationActions.' + next, {}, { defaultValue: next.replace(/_/g, ' ') })}
                  </button>
                ))}
              </div>
            )}
            {busy ? (
              <p
                data-mol-id="reservation-detail-busy"
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('common.workingEllipsis', {}, { defaultValue: 'Working…' })}
              </p>
            ) : null}
          </section>

          <section
            className={cm.cn(
              'sb-card-shadow',
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 50),
              cm.bgColor('surface-container-lowest'),
              cm.sp('p', 5),
            )}
            aria-label={t(
              'reservationDetail.stayParametersLabel',
              {},
              { defaultValue: 'Stay parameters' },
            )}
          >
            <CardHeader
              icon="hotel"
              title={t('reservationDetail.stayParameters', {}, { defaultValue: 'Stay parameters' })}
              aside={roomTypeName}
            />
            <dl className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              {rows.map((row) => (
                <FieldRow
                  key={row.label}
                  label={row.label}
                  value={row.value}
                  id={
                    'reservation-detail-field-' + row.label.toLowerCase().replace(/[^a-z]+/g, '-')
                  }
                />
              ))}
            </dl>
          </section>

          {reservation.notes ? (
            <section
              className={cm.cn(
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 50),
                cm.bgColor('surface-container-low'),
                cm.sp('p', 5),
              )}
              aria-label={t(
                'reservationDetail.notesLabel',
                {},
                { defaultValue: 'Front-desk notes' },
              )}
            >
              <CardHeader
                icon="forum"
                title={t('reservationDetail.notes', {}, { defaultValue: 'Front-desk notes' })}
              />
              <p
                data-mol-id="reservation-detail-notes"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface'),
                )}
              >
                {reservation.notes}
              </p>
            </section>
          ) : null}
        </div>

        {/* RIGHT: folio accounting */}
        <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(6))}>
          <section
            className={cm.cn(
              'sb-card-shadow',
              cm.h('fit'),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 50),
              cm.bgColor('surface-container-lowest'),
              cm.sp('p', 5),
              cm.when({ from: 'lg' }).position('sticky'),
              cm.when({ from: 'lg' }).offset('top', 6),
            )}
            aria-label={t('reservationDetail.folioLabel', {}, { defaultValue: 'Folio accounting' })}
          >
            <CardHeader
              icon="receipt_long"
              title={t('reservationDetail.folio', {}, { defaultValue: 'Folio accounting' })}
            />
            <div
              className={cm.cn(
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface-container-low'),
                cm.sp('p', 4),
              )}
            >
              <div
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('reservationDetail.totalBalance', {}, { defaultValue: 'Estimated total' })}
              </div>
              <div
                className={cm.cn(
                  'sb-serif',
                  cm.textSize('3xl'),
                  cm.fontWeight('normal'),
                  cm.letterSpacing('tight'),
                  cm.textColor('primary'),
                  cm.sp('mt', 1),
                )}
              >
                {formatCents(reservation.total_cents)}
              </div>
              {reservation.nights > 0 ? (
                <div
                  className={cm.cn(
                    cm.sp('mt', 1),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {formatCents(Math.round(reservation.total_cents / reservation.nights))}{' '}
                  {t('common.perNight', {}, { defaultValue: '/night' })} × {reservation.nights}{' '}
                  {t('common.nights', {}, { defaultValue: 'nights' })}
                </div>
              ) : null}
            </div>
            <div
              className={cm.cn(
                cm.sp('mt', 4),
                cm.sp('pt', 3),
                cm.flex({ align: 'center', justify: 'between' }),
                cm.textSize('xs'),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant', undefined, 40),
              )}
            >
              <span
                className={
                  cm.flex({ align: 'center', gap: 'xs' }) + ' ' + cm.textColor('on-surface-variant')
                }
              >
                <span
                  className={cm.cn(
                    cm.h(1.5),
                    cm.w(1.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('on-tertiary-container'),
                  )}
                  aria-hidden="true"
                />
                {t('reservationDetail.acquisition', {}, { defaultValue: 'Acquired via' })}{' '}
                {t(
                  'reservationSource.' + reservation.source,
                  {},
                  { defaultValue: reservation.source.replace(/_/g, ' ') },
                )}
              </span>
            </div>
          </section>

          <button
            type="button"
            data-mol-id="reservation-detail-back-button"
            onClick={() => void navigate('/reservations')}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface-container-lowest'),
              cm.textColor('primary'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).borderColor('primary'),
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
              <span className="material-symbols-outlined">arrow_back</span>
            </span>
            {t('common.backToList', {}, { defaultValue: 'Back to the list' })}
          </button>
        </div>
      </div>
    </div>
  )
}
