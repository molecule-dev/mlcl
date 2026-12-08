import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { StatusTimeline } from '@molecule/app-status-timeline-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapSingle } from '../lib/unwrap.js'

type Status = 'placed' | 'shopping' | 'packed' | 'on_the_way' | 'delivered' | 'cancelled'

const STATUS_ORDER: Status[] = ['placed', 'shopping', 'packed', 'on_the_way', 'delivered']

interface Order {
  id: string
  status: Status
  eta_minutes: number
  driver_name: string | null
  shopper_name: string | null
  delivery_slot: string
  items_picked: number
  items_total: number
  address: string
}

const STATUS_DEFAULTS: Record<Status, string> = {
  placed: 'Order placed',
  shopping: 'Shopper is picking your items',
  packed: 'Packed and ready',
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
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get(`/api/orders/${id}`)
      .then((res) => {
        if (!cancelled) setOrder(unwrapSingle<Order>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('orderTracking.loadError', {}, { defaultValue: 'Failed to load order.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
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
        <p
          className={cm.cn(
            cm.columnSpan(12),
            cm.sp('py', 16),
            cm.textCenter,
            cm.textColor('error'),
          )}
        >
          {error}
        </p>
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
                <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
                  {t(
                    'orderTracking.slot',
                    { slot: order.delivery_slot },
                    { defaultValue: 'Slot: {{slot}}' },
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

              {order.shopper_name ? (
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
                    {t('orderTracking.shopperLabel', {}, { defaultValue: 'Your shopper' })}
                  </p>
                  <p className={cm.fontWeight('semibold')}>{order.shopper_name}</p>
                  {order.status === 'shopping' ? (
                    <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
                      {t(
                        'orderTracking.itemsPicked',
                        { picked: order.items_picked, total: order.items_total },
                        { defaultValue: '{{picked}} of {{total}} items picked' },
                      )}
                    </p>
                  ) : null}
                </div>
              ) : null}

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
                  {t('orderTracking.deliveringTo', {}, { defaultValue: 'Delivering to' })}
                </p>
                <p className={cm.fontWeight('semibold')}>{order.address}</p>
                <Link
                  to="/orders"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mt', 2),
                    cm.display('inline-block'),
                    cm.textColor('primary-dark'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                  )}
                >
                  {t('orderTracking.viewAllOrders', {}, { defaultValue: 'View all orders →' })}
                </Link>
              </div>
            </div>
          </aside>
        </>
      )}
    </div>
  )
}
