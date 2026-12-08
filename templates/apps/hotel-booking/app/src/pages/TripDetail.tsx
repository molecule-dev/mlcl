import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { unwrapSingle } from '../lib/unwrap.js'

interface Trip {
  id: string
  property_id: string
  property_name: string
  city: string
  country: string
  address: string
  check_in_iso: string
  check_out_iso: string
  guests: number
  status: string
  gallery: string[]
  host_name: string
  host_message_count: number
  subtotal_cents: number
  taxes_cents: number
  resort_fee_cents: number
  total_cents: number
  cancellable: boolean
  modifiable: boolean
  confirmation_number: string | null
}

function fmt(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString()}`
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function TripDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [trip, setTrip] = useState<Trip | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cancelError, setCancelError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get(`/api/trips/${id}`)
      .then((res) => {
        if (!cancelled) setTrip(unwrapSingle<Trip>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('tripDetail.loadError', {}, { defaultValue: 'Failed to load trip.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id, http, t])

  async function handleCancel() {
    if (!id || !trip || !trip.cancellable) return
    setCancelError(null)
    try {
      const res = await http.put(`/api/trips/${id}/cancel`, {})
      const next = unwrapSingle<Trip>(res)
      if (next) setTrip(next)
      // Domain event: the cancellation committed.
      void track({
        name: 'booking.cancelled',
        properties: { booking_id: id, status: next?.status ?? 'cancelled' },
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setCancelError(
        t('tripDetail.cancelFailed', { message }, { defaultValue: 'Cancel failed: {{message}}' }),
      )
    }
  }

  return (
    <div className={cm.cn(cm.maxW('5xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      <Link
        to="/trips"
        className={cm.cn(
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textDecoration('underline'),
        )}
      >
        ← {t('tripDetail.backLink', {}, { defaultValue: 'Back to trips' })}
      </Link>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : !trip ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textColor('on-surface-variant'))}>
          {t('tripDetail.notFound', {}, { defaultValue: 'Trip not found.' })}
        </p>
      ) : (
        <div className={cm.cn(cm.sp('mt', 4), cm.spaceBetween(6, 'vertical'))}>
          <header>
            <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
              {trip.property_name}
            </h1>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {trip.city}, {trip.country}
            </p>
            {trip.confirmation_number ? (
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mt', 1),
                  cm.textColor('on-surface-variant'),
                )}
                data-testid="trip-confirmation"
              >
                {t(
                  'tripDetail.confirmation',
                  { id: trip.confirmation_number },
                  { defaultValue: 'Confirmation: {{id}}' },
                )}
              </p>
            ) : null}
            <p
              className={cm.cn(
                cm.sp('mt', 2),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.display('inline-block'),
                cm.cornerRadius('full'),
                tripStatusBadge(trip.status),
              )}
              data-testid="trip-status"
            >
              {t(
                `trips.status.${trip.status}`,
                {},
                { defaultValue: trip.status.replace('_', ' ') },
              )}
            </p>
          </header>

          {trip.gallery.length > 0 ? (
            <div className={cm.grid({ cols: 4, gap: 'sm' })}>
              {trip.gallery.slice(0, 4).map((src, i) => (
                <div
                  key={i}
                  className={cm.cn(
                    cm.aspectRatio([4, 3]),
                    cm.bgColor('surface-variant'),
                    cm.cornerRadius('lg'),
                    cm.overflow('hidden'),
                    i === 0 ? cm.cn(cm.columnSpan(2), cm.rowSpan(2), cm.aspectRatio('square')) : '',
                  )}
                >
                  <img
                    src={src}
                    alt=""
                    className={cm.cn(cm.h('full'), cm.w('full'), cm.objectFit('cover'))}
                  />
                </div>
              ))}
            </div>
          ) : null}

          <section
            className={cm.cn(
              cm.sp('p', 5),
              cm.bgColor('surface'),
              cm.cornerRadius('xl'),
              cm.shadow('sm'),
              cm.spaceBetween(2, 'vertical'),
              cm.textSize('sm'),
            )}
          >
            <p>
              <span className={cm.fontWeight('medium')}>
                {t('tripDetail.checkIn', {}, { defaultValue: 'Check-in' })}:{' '}
              </span>
              {fmtDate(trip.check_in_iso)}
            </p>
            <p>
              <span className={cm.fontWeight('medium')}>
                {t('tripDetail.checkOut', {}, { defaultValue: 'Check-out' })}:{' '}
              </span>
              {fmtDate(trip.check_out_iso)}
            </p>
            <p>
              <span className={cm.fontWeight('medium')}>
                {t('nav.guests', {}, { defaultValue: 'Guests' })}:{' '}
              </span>
              {trip.guests}
            </p>
            <p>
              <span className={cm.fontWeight('medium')}>
                {t('form.address', {}, { defaultValue: 'Address' })}:{' '}
              </span>
              {trip.address}
            </p>
            <p>
              <span className={cm.fontWeight('medium')}>
                {t('tripDetail.host', {}, { defaultValue: 'Host' })}:{' '}
              </span>
              {trip.host_name}
            </p>
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 5),
              cm.bgColor('surface'),
              cm.cornerRadius('xl'),
              cm.shadow('sm'),
            )}
          >
            <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.sp('mb', 3))}>
              {t('tripDetail.priceHeading', {}, { defaultValue: 'Price summary' })}
            </h2>
            <dl className={cm.cn(cm.textSize('sm'), cm.spaceBetween(1, 'vertical'))}>
              <div className={cm.flex({ align: 'center', justify: 'between' })}>
                <dt>{t('nav.subtotal', {}, { defaultValue: 'Subtotal' })}</dt>
                <dd>{fmt(trip.subtotal_cents)}</dd>
              </div>
              {trip.resort_fee_cents > 0 ? (
                <div className={cm.flex({ align: 'center', justify: 'between' })}>
                  <dt>{t('tripDetail.resortFee', {}, { defaultValue: 'Resort fee' })}</dt>
                  <dd>{fmt(trip.resort_fee_cents)}</dd>
                </div>
              ) : null}
              <div className={cm.flex({ align: 'center', justify: 'between' })}>
                <dt>{t('tripDetail.taxes', {}, { defaultValue: 'Taxes & fees' })}</dt>
                <dd>{fmt(trip.taxes_cents)}</dd>
              </div>
            </dl>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('pt', 3),
                cm.sp('mt', 2),
                cm.fontWeight('semibold'),
                cm.textSize('lg'),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant'),
              )}
            >
              <span>{t('nav.total', {}, { defaultValue: 'Total' })}</span>
              <span>{fmt(trip.total_cents)}</span>
            </div>
          </section>

          {cancelError ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))} role="alert">
              {cancelError}
            </p>
          ) : null}

          <div className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }))}>
            <Link
              to={`/property/${trip.property_id}`}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('full'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
              )}
            >
              {t('tripDetail.viewPropertyCta', {}, { defaultValue: 'View property' })}
            </Link>
            {trip.cancellable ? (
              <ConfirmButton
                label={t('tripDetail.cancelCta', {}, { defaultValue: 'Cancel booking' })}
                confirmLabel={t(
                  'tripDetail.cancelConfirm',
                  {},
                  { defaultValue: 'Cancel this booking? This cannot be undone.' },
                )}
                pendingLabel={t('common.cancellingEllipsis', {}, { defaultValue: 'Cancelling…' })}
                onConfirm={handleCancel}
                disarmSeconds={6}
                color="error"
                data-testid="cancel-trip"
                data-mol-id="cancel-trip"
              />
            ) : null}
            <button
              type="button"
              onClick={() => navigate('/trips')}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('medium'),
                cm.borderWidth(),
                cm.borderColor('outline'),
                cm.cornerRadius('full'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
              )}
            >
              {t('tripDetail.backToTripsCta', {}, { defaultValue: 'Back to trips' })}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function tripStatusBadge(status: string): string {
  const cm = getClassMap()
  switch (status) {
    case 'upcoming':
      return cm.cn(cm.bgColor('info', 10), cm.textColor('info'))
    case 'in_progress':
      return cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
    case 'completed':
      return cm.cn(cm.bgColor('success', 10), cm.textColor('success'))
    case 'cancelled':
      return cm.cn(cm.bgColor('error', 10), cm.textColor('error'))
    default:
      return cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant'))
  }
}
