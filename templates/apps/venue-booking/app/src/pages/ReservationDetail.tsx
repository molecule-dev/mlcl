import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import type { Reservation } from '../components/ReservationRow.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

function fmtPrice(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString()}`
}

function fmtDateTime(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

const STATUS_THEME: Record<
  Reservation['status'],
  { bg: string; text: string; label: string; icon: string }
> = {
  upcoming: {
    get bg() {
      return getClassMap().bgColor('teal-100')
    },
    get text() {
      return getClassMap().textColor('teal-800')
    },
    label: 'Upcoming',
    icon: 'event_upcoming',
  },
  in_progress: {
    get bg() {
      return getClassMap().bgColor('success-light')
    },
    get text() {
      return getClassMap().textColor('success')
    },
    label: 'In progress',
    icon: 'event_available',
  },
  completed: {
    get bg() {
      return getClassMap().bgColor('surface-secondary')
    },
    get text() {
      return getClassMap().textColor('foreground-secondary')
    },
    label: 'Completed',
    icon: 'check_circle',
  },
  cancelled: {
    get bg() {
      return getClassMap().bgColor('rose-100')
    },
    get text() {
      return getClassMap().textColor('error')
    },
    label: 'Cancelled',
    icon: 'cancel',
  },
}

export function ReservationDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const [reservation, setReservation] = useState<Reservation | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cancelError, setCancelError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get(`/api/reservations/${id}`)
      .then((res) => {
        if (cancelled) return
        const r = unwrapSingle<Reservation>(res)
        if (r) setReservation(r)
        else throw new Error('not_found')
      })
      .catch(() => {
        // Fallback: fetch the list and pick by id (handy for the mock server)
        http
          .get('/api/reservations')
          .then((listRes) => {
            if (cancelled) return
            const list = unwrapList<Reservation>(listRes)
            const match = list.find((r) => r.id === id)
            if (match) setReservation(match)
            else
              setError(
                t('reservationDetail.notFound', {}, { defaultValue: 'Reservation not found.' }),
              )
          })
          .catch(() => {
            if (!cancelled)
              setError(
                t(
                  'reservationDetail.loadError',
                  {},
                  { defaultValue: 'Failed to load reservation.' },
                ),
              )
          })
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  if (loading) {
    return (
      <div className={cm.cn(cm.maxW('5xl'), cm.sp('px', 6), cm.sp('py', 12), cm.mxAuto)}>
        <div
          className={cm.cn(
            cm.aspectRatio([3, 1]),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container'),
            cm.animation('pulse'),
          )}
        />
      </div>
    )
  }

  const cancelReservation = async () => {
    if (!reservation) return
    setCancelError(null)
    try {
      const res = await http.put(`/api/reservations/${reservation.id}/cancel`)
      const updated = unwrapSingle<Reservation>(res)
      if (updated) {
        setReservation(updated)
      } else {
        setReservation((prev) =>
          prev ? { ...prev, status: 'cancelled', cancellable: false, modifiable: false } : prev,
        )
      }
    } catch (_error) {
      setCancelError(
        t('reservationDetail.cancelError', {}, { defaultValue: 'Failed to cancel — try again.' }),
      )
    }
  }

  if (error || !reservation) {
    return (
      <div
        className={cm.cn(cm.maxW('5xl'), cm.sp('px', 6), cm.sp('py', 16), cm.mxAuto, cm.textCenter)}
      >
        <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
          {error ?? t('reservationDetail.notFound', {}, { defaultValue: 'Reservation not found.' })}
        </p>
        <Link
          to="/reservations"
          className={cm.cn(
            cm.sp('mt', 4),
            cm.display('inline-block'),
            cm.textColor('primary'),
            cm.fontWeight('bold'),
          )}
        >
          {t('reservationDetail.backToList', {}, { defaultValue: 'Back to reservations' })}
        </Link>
      </div>
    )
  }

  const theme = STATUS_THEME[reservation.status]

  return (
    <div className={cm.cn(cm.maxW('5xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      <Link
        to="/reservations"
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.sp('mb', 4),
          cm.display('inline-flex'),
          cm.alignItems('center'),
          cm.gap(1),
          cm.textColor('primary'),
          cm.when({ on: 'hover' }).textDecoration('underline'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
          arrow_back
        </span>
        {t('reservationDetail.backToList', {}, { defaultValue: 'Back to reservations' })}
      </Link>

      {/* Hero summary card with gradient */}
      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.sp('mb', 8),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('on-primary'),
        )}
      >
        <div
          className={cm.cn(
            cm.w(80),
            cm.h(80),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('top', -24),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.w(64),
            cm.h(64),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('left', -20),
            cm.offset('bottom', -20),
            cm.bgColor('accent', 30),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.cornerRadius('full'),
                theme.bg,
                theme.text,
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                {theme.icon}
              </span>
              {t(
                `reservationDetail.status.${reservation.status}`,
                {},
                { defaultValue: theme.label },
              )}
            </span>
            {reservation.confirmation_code ? (
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-primary', 80),
                )}
              >
                {t(
                  'reservationDetail.code',
                  { code: reservation.confirmation_code },
                  { defaultValue: 'Confirmation #{{code}}' },
                )}
              </span>
            ) : null}
          </div>
          <h1
            className={cm.cn(
              cm.sp('mt', 4),
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.lineHeight('tight'),
            )}
            style={{ fontFamily: '"DM Sans", system-ui, sans-serif', letterSpacing: '-0.02em' }}
          >
            {reservation.venue_name}
          </h1>
          <p className={cm.cn(cm.textSize('lg'), cm.sp('mt', 2), cm.textColor('on-primary', 85))}>
            {fmtDateTime(reservation.starts_at_iso)}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-primary', 70))}>
            {reservation.city}
            {reservation.guest_count ? ` · ${reservation.guest_count} guests` : ''}
          </p>
        </div>
      </section>

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.gap(6),
        )}
      >
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.when({ from: 'lg' }).columnSpan(2),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <h2
            className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 4))}
            style={{ fontFamily: '"DM Sans", system-ui, sans-serif' }}
          >
            {t('reservationDetail.summary', {}, { defaultValue: 'Booking summary' })}
          </h2>
          <dl className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.textSize('sm'))}>
            <div className={cm.flex({ align: 'center', justify: 'between' })}>
              <dt className={cm.textColor('on-surface-variant')}>
                {t('common.start', {}, { defaultValue: 'Start' })}
              </dt>
              <dd className={cm.cn(cm.fontWeight('semibold'), cm.tabularNumbers)}>
                {fmtDateTime(reservation.starts_at_iso)}
              </dd>
            </div>
            <div className={cm.flex({ align: 'center', justify: 'between' })}>
              <dt className={cm.textColor('on-surface-variant')}>
                {t('reservationDetail.end', {}, { defaultValue: 'End' })}
              </dt>
              <dd className={cm.cn(cm.fontWeight('semibold'), cm.tabularNumbers)}>
                {fmtDateTime(reservation.ends_at_iso)}
              </dd>
            </div>
            {typeof reservation.guest_count === 'number' ? (
              <div className={cm.flex({ align: 'center', justify: 'between' })}>
                <dt className={cm.textColor('on-surface-variant')}>
                  {t('nav.guests', {}, { defaultValue: 'Guests' })}
                </dt>
                <dd className={cm.cn(cm.fontWeight('semibold'), cm.tabularNumbers)}>
                  {reservation.guest_count}
                </dd>
              </div>
            ) : null}
            {typeof reservation.rate_unit_cents === 'number' ? (
              <div className={cm.flex({ align: 'center', justify: 'between' })}>
                <dt className={cm.textColor('on-surface-variant')}>
                  {reservation.rate_kind === 'day'
                    ? t('reservationDetail.dailyRate', {}, { defaultValue: 'Daily rate' })
                    : t('reservationDetail.hourlyRate', {}, { defaultValue: 'Hourly rate' })}
                </dt>
                <dd className={cm.cn(cm.fontWeight('semibold'), cm.tabularNumbers)}>
                  {fmtPrice(reservation.rate_unit_cents)}
                </dd>
              </div>
            ) : null}
          </dl>
          <div
            className={cm.cn(
              cm.sp('mt', 5),
              cm.sp('pt', 4),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant'),
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.textSize('sm'),
            )}
          >
            <div className={cm.flex({ align: 'center', justify: 'between' })}>
              <span className={cm.textColor('on-surface-variant')}>
                {t('nav.subtotal', {}, { defaultValue: 'Subtotal' })}
              </span>
              <span className={cm.tabularNumbers}>
                {fmtPrice(reservation.total_cents - Math.round(reservation.total_cents * 0.0909))}
              </span>
            </div>
            <div className={cm.flex({ align: 'center', justify: 'between' })}>
              <span className={cm.textColor('on-surface-variant')}>
                {t('reservationDetail.serviceFee', {}, { defaultValue: 'Service fee' })}
              </span>
              <span className={cm.tabularNumbers}>
                {fmtPrice(Math.round(reservation.total_cents * 0.0909))}
              </span>
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('pt', 3),
                cm.fontWeight('bold'),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant'),
              )}
            >
              <span>{t('nav.total', {}, { defaultValue: 'Total' })}</span>
              <span className={cm.tabularNumbers}>{fmtPrice(reservation.total_cents)}</span>
            </div>
          </div>
          <div
            className={cm.cn(cm.sp('mt', 6), cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}
          >
            <button
              disabled={!reservation.venue_id}
              type="button"
              onClick={async () => {
                if (!reservation.venue_id) return
                try {
                  const res = await http.post('/api/messages', { venue_id: reservation.venue_id })
                  const created = unwrapSingle<{ id: string }>(res)
                  if (created?.id) navigate(`/messages/${created.id}`)
                  else navigate('/messages')
                } catch (_error) {
                  // Message thread creation failed — navigate to messages list as fallback.
                  navigate('/messages')
                }
              }}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-container'),
                cm.transition('colors'),
              )}
            >
              {t('reservationDetail.messageHost', {}, { defaultValue: 'Message host' })}
            </button>
            {reservation.cancellable && reservation.status === 'upcoming' ? (
              <ConfirmButton
                data-mol-id="reservation-detail-cancel"
                label={t('reservationDetail.cancel', {}, { defaultValue: 'Cancel reservation' })}
                confirmLabel={t(
                  'reservationDetail.cancelConfirm',
                  {},
                  { defaultValue: 'Cancel this reservation? This cannot be undone.' },
                )}
                pendingLabel={t('common.cancellingEllipsis', {}, { defaultValue: 'Cancelling…' })}
                onConfirm={cancelReservation}
                disarmSeconds={6}
              />
            ) : null}
            {cancelError ? (
              <span
                role="alert"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('error'),
                  cm.fontWeight('semibold'),
                )}
              >
                {cancelError}
              </span>
            ) : null}
          </div>
        </section>

        <aside
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <h2
            className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 3))}
            style={{ fontFamily: '"DM Sans", system-ui, sans-serif' }}
          >
            {t('reservationDetail.host', {}, { defaultValue: 'Your host' })}
          </h2>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            {reservation.host_avatar_url ? (
              <img
                src={reservation.host_avatar_url}
                alt=""
                className={cm.cn(
                  cm.w(14),
                  cm.h(14),
                  cm.cornerRadius('full'),
                  cm.objectFit('cover'),
                )}
              />
            ) : (
              <div
                className={cm.cn(
                  cm.w(14),
                  cm.h(14),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary', 15),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textColor('primary'),
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                )}
              >
                {(reservation.host_name ?? 'H').charAt(0)}
              </div>
            )}
            <div>
              <p className={cm.fontWeight('bold')}>{reservation.host_name ?? 'Host'}</p>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'reservationDetail.hostMeta',
                  {},
                  { defaultValue: 'Verified host · responds quickly' },
                )}
              </p>
            </div>
          </div>
          <Link
            to={`/venue/${reservation.venue_id}`}
            className={cm.cn(
              cm.sp('mt', 5),
              cm.display('inline-block'),
              cm.textColor('primary'),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('reservationDetail.viewVenue', {}, { defaultValue: 'View venue page →' })}
          </Link>
        </aside>
      </div>
    </div>
  )
}
