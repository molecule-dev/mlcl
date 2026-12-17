import { useCallback, useEffect, useRef, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

export type TrackingStatusCode =
  | 'pre_transit'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'available_for_pickup'
  | 'return_to_sender'
  | 'failure'
  | 'unknown'

type TrackingEvent = {
  timestamp: string
  status: TrackingStatusCode
  description: string
  location?: string
}
type Tracking = {
  status: TrackingStatusCode
  events: TrackingEvent[]
  estimatedDelivery: string | null
  trackedAt: string | null
}

const isTracking = (v: unknown): v is Tracking =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Tracking).status === 'string' &&
  Array.isArray((v as Tracking).events)

const STATUS_BADGE: Record<
  TrackingStatusCode,
  'secondary' | 'info' | 'success' | 'warning' | 'error'
> = {
  pre_transit: 'secondary',
  in_transit: 'info',
  out_for_delivery: 'info',
  delivered: 'success',
  available_for_pickup: 'warning',
  return_to_sender: 'error',
  failure: 'error',
  unknown: 'secondary',
}

/**
 * Tracking for one shipment: the normalized status badge, the estimated delivery
 * date, and the carrier's event history newest first. "Refresh" asks the carrier
 * again (`?refresh=1`); otherwise the API answers from its 5-minute cache.
 */
export function TrackingTimeline({ shipmentId }: { shipmentId: string }) {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [tracking, setTracking] = useState<Tracking | null>(null)
  const [state, setState] = useState<'loading' | 'idle' | 'failed'>('loading')
  const seq = useRef(0)

  const load = useCallback(
    async (refresh: boolean) => {
      const ticket = ++seq.current
      setState('loading')
      try {
        const res = await http.get<{ tracking?: unknown }>(
          `/api/shipments/${shipmentId}/tracking`,
          {
            params: refresh ? { refresh: '1' } : undefined,
          },
        )
        if (ticket !== seq.current) return
        if (!isTracking(res.data.tracking)) throw new Error('unexpected tracking body')
        setTracking(res.data.tracking)
        setState('idle')
      } catch (_error) {
        if (ticket === seq.current) setState('failed')
      }
    },
    [http, shipmentId],
  )

  useEffect(() => {
    setTracking(null)
    void load(false)
    return () => {
      seq.current++
    }
  }, [load])

  const statusLabel = (status: TrackingStatusCode): string =>
    ({
      pre_transit: t('shipping.tracking.preTransit', undefined, { defaultValue: 'Label created' }),
      in_transit: t('shipping.tracking.inTransit', undefined, { defaultValue: 'In transit' }),
      out_for_delivery: t('shipping.tracking.outForDelivery', undefined, {
        defaultValue: 'Out for delivery',
      }),
      delivered: t('shipping.tracking.delivered', undefined, { defaultValue: 'Delivered' }),
      available_for_pickup: t('shipping.tracking.pickup', undefined, {
        defaultValue: 'Ready for pickup',
      }),
      return_to_sender: t('shipping.tracking.returned', undefined, {
        defaultValue: 'Returning to sender',
      }),
      failure: t('shipping.tracking.failure', undefined, { defaultValue: 'Delivery problem' }),
      unknown: t('shipping.tracking.unknown', undefined, { defaultValue: 'No updates yet' }),
    })[status] ?? status

  const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  const dateOnly = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
  const newestFirst = tracking ? [...tracking.events].reverse() : []

  return (
    <div className={cm.cn(cm.surfaceSecondary, cm.sp('p', 4), cm.stack(3))}>
      <div
        className={cm.flex({
          direction: 'row',
          justify: 'between',
          align: 'center',
          gap: 'sm',
          wrap: 'wrap',
        })}
      >
        {tracking ? (
          <span className={cm.badge({ variant: STATUS_BADGE[tracking.status] ?? 'secondary' })}>
            {statusLabel(tracking.status)}
          </span>
        ) : (
          <span className={cm.textMuted}>
            {t('shipping.tracking.loading', undefined, {
              defaultValue: 'Checking with the carrier…',
            })}
          </span>
        )}
        <button
          type="button"
          className={cm.button({ variant: 'ghost', size: 'sm' })}
          onClick={() => void load(true)}
          disabled={state === 'loading'}
        >
          {t('shipping.tracking.refresh', undefined, { defaultValue: 'Refresh' })}
        </button>
      </div>

      {state === 'failed' ? (
        <p className={cm.textError} role="alert">
          {t('shipping.tracking.failed', undefined, {
            defaultValue: 'Tracking is not available right now. Try again later.',
          })}
        </p>
      ) : null}

      {tracking?.estimatedDelivery ? (
        <p>
          {t(
            'shipping.tracking.eta',
            { date: dateOnly.format(new Date(tracking.estimatedDelivery)) },
            { defaultValue: 'Estimated delivery: {{date}}' },
          )}
        </p>
      ) : null}

      {tracking && newestFirst.length === 0 ? (
        <p className={cm.textMuted}>
          {t('shipping.tracking.noEvents', undefined, {
            defaultValue: 'The carrier has not scanned this parcel yet.',
          })}
        </p>
      ) : null}

      {newestFirst.length > 0 ? (
        <ol className={cm.statusTimelineList}>
          {newestFirst.map((event, index) => (
            <li
              key={`${event.timestamp}-${index}`}
              className={cm.flex({ direction: 'row', gap: 'sm' })}
            >
              <span
                className={index === 0 ? cm.statusTimelineDot : cm.statusTimelineDotIdle}
                aria-hidden="true"
              />
              <div>
                <p className={cm.fontWeight('medium')}>
                  {event.description || statusLabel(event.status)}
                </p>
                <p className={cm.cn(cm.textMuted, cm.textSize('sm'))}>
                  {dateTime.format(new Date(event.timestamp))}
                  {event.location ? ` · ${event.location}` : ''}
                </p>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  )
}
