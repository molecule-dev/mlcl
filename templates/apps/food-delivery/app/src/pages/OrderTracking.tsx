import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { StatusTimeline } from '@molecule/app-status-timeline-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { unwrapSingle } from '../lib/unwrap.js'

type Status =
  'placed' | 'confirmed' | 'preparing' | 'ready' | 'on_the_way' | 'delivered' | 'cancelled'

const STATUS_ORDER: Status[] = [
  'placed',
  'confirmed',
  'preparing',
  'ready',
  'on_the_way',
  'delivered',
]

interface Order {
  id: string
  restaurant_id: string
  restaurant_name: string
  status: Status
  eta_minutes: number
  driver_name: string | null
  driver_vehicle: string | null
  items: Array<{ name: string; qty: number }>
}

const STATUS_DEFAULTS: Record<Status, string> = {
  placed: 'Order placed',
  confirmed: 'Restaurant confirmed',
  preparing: 'Preparing',
  ready: 'Ready for pickup',
  on_the_way: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

export function OrderTracking() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const [order, setOrder] = useState<Order | null>(null)
  const orderRef = useRef<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    const load = (): void => {
      http
        .get(`/api/orders/${id}`)
        .then((res) => {
          if (!cancelled) {
            const next = unwrapSingle<Order>(res)
            orderRef.current = next
            setOrder(next)
            setError(null)
          }
        })
        .catch(() => {
          // Only surface the error when we have nothing to show; a failed
          // poll keeps the last known state (tracking must not blank out).
          if (!cancelled && !orderRef.current)
            setError(t('orderTracking.loadError', {}, { defaultValue: 'Failed to load order.' }))
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }
    load()
    // Light polling keeps the ETA + status timeline live while the tab is open.
    const handle = setInterval(load, 15_000)
    return () => {
      cancelled = true
      clearInterval(handle)
    }
  }, [id, http, t])

  return (
    <div
      className={cm.cn(
        cm.maxW('7xl'),
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.mxAuto,
        cm.grid({ cols: 12, gap: 'lg' }),
      )}
    >
      {error ? (
        // Display-only: tracking polls on its own; a failed poll keeps the
        // last known state, so the banner never needs its own Retry button.
        <LoadErrorBanner message={error} className={cm.columnSpan(12)} />
      ) : loading ? (
        <p className={cm.cn(cm.columnSpan(12), cm.sp('py', 16), cm.textCenter, cm.textMuted)}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : !order ? (
        <p className={cm.cn(cm.columnSpan(12), cm.sp('py', 16), cm.textCenter, cm.textMuted)}>
          {t('orderTracking.notFound', {}, { defaultValue: 'Order not found.' })}
        </p>
      ) : (
        <>
          <div className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(8))}>
            <div
              className={cm.cn(
                cm.bgColor('surface-variant'),
                cm.cornerRadius('xl'),
                cm.aspectRatio('video'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              aria-hidden="true"
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('5xl'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                map
              </span>
            </div>
            <p className={cm.cn(cm.textSize('xs'), cm.sp('mt', 2), cm.textMuted)}>
              {t(
                'orderTracking.mapPlaceholder',
                {},
                { defaultValue: 'Live map (driver position updates every few seconds)' },
              )}
            </p>
          </div>

          <aside className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(4))}>
            <div
              className={cm.cn(
                cm.sp('p', 5),
                cm.bgColor('surface'),
                cm.cornerRadius('xl'),
                cm.shadow('sm'),
                cm.spaceBetween(4, 'vertical'),
              )}
            >
              <div>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wide'),
                  )}
                >
                  {t('orderTracking.etaLabel', {}, { defaultValue: 'Arriving in' })}
                </p>
                <p className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
                  {t(
                    'orderTracking.etaMinutes',
                    { mins: order.eta_minutes },
                    { defaultValue: '{{mins}} min' },
                  )}
                </p>
              </div>

              <StatusTimeline
                currentKey={order.status}
                steps={STATUS_ORDER.map((s) => ({
                  key: s,
                  label: t(`orderTracking.status.${s}`, {}, { defaultValue: STATUS_DEFAULTS[s] }),
                }))}
              />

              {order.driver_name ? (
                <div
                  className={cm.cn(
                    cm.sp('pt', 4),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant'),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface-variant'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wide'),
                    )}
                  >
                    {t('orderTracking.driverLabel', {}, { defaultValue: 'Your driver' })}
                  </p>
                  <p className={cm.fontWeight('semibold')}>{order.driver_name}</p>
                  {order.driver_vehicle ? (
                    <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>{order.driver_vehicle}</p>
                  ) : null}
                </div>
              ) : null}

              <div
                className={cm.cn(
                  cm.sp('pt', 4),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant'),
                )}
              >
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wide'),
                  )}
                >
                  {t('orderTracking.fromLabel', {}, { defaultValue: 'From' })}
                </p>
                <Link
                  to={`/restaurant/${order.restaurant_id}`}
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                  )}
                >
                  {order.restaurant_name}
                </Link>
                <ul
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mt', 2),
                    cm.spaceBetween(1, 'vertical'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {order.items.map((i) => (
                    <li key={i.name}>
                      {i.qty}× {i.name}
                    </li>
                  ))}
                </ul>
              </div>

              <div
                className={cm.cn(
                  cm.sp('pt', 4),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant'),
                )}
              >
                <Link
                  to={`/orders/${order.id}`}
                  data-testid="tracking-manage-link"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(1),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                  )}
                >
                  {t('orderTracking.manageCta', {}, { defaultValue: 'Manage order' })}
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    chevron_right
                  </span>
                </Link>
              </div>
            </div>
          </aside>
        </>
      )}
    </div>
  )
}
