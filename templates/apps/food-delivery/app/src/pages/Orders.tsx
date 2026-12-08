import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { unwrapList } from '../lib/unwrap.js'

interface Order {
  id: string
  restaurant_id: string
  restaurant_name: string
  status: 'placed' | 'confirmed' | 'preparing' | 'ready' | 'on_the_way' | 'delivered' | 'cancelled'
  placed_at: string
  delivered_at: string | null
  total_cents: number
  items: Array<{ name: string; qty: number; price_cents: number }>
}

function fmt(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function summarize(items: Order['items']): string {
  return items.map((i) => `${i.qty}× ${i.name}`).join(', ')
}

export function Orders() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/orders')
      .then((res) => {
        if (!cancelled) setOrders(unwrapList<Order>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('orders.loadError', {}, { defaultValue: 'Failed to load orders.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const activeCount = orders.filter(
    (o) => o.status !== 'delivered' && o.status !== 'cancelled',
  ).length
  const deliveredCount = orders.filter((o) => o.status === 'delivered').length

  return (
    <div className={cm.cn(cm.maxW('5xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      <header className={cm.sp('mb', 6)}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('orders.eyebrow', {}, { defaultValue: 'Order history' })}
        </p>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('orders.heading', {}, { defaultValue: 'Your orders' })}
        </h1>
        {!loading && !error && orders.length > 0 ? (
          <div className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }), cm.sp('mt', 4))}>
            {activeCount > 0 ? (
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary-container'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t(
                  'orders.activeCount',
                  { count: activeCount },
                  { defaultValue: '{{count}} in progress' },
                )}
              </span>
            ) : null}
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.bgColor('success-light'),
                cm.textColor('success'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              {t(
                'orders.deliveredCount',
                { count: deliveredCount },
                { defaultValue: '{{count}} delivered' },
              )}
            </span>
          </div>
        ) : null}
      </header>

      {error ? (
        <LoadErrorBanner message={error} />
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : orders.length === 0 ? (
        <div className={cm.cn(cm.sp('py', 20), cm.textCenter, cm.textMuted)}>
          <p className={cm.cn(cm.textSize('lg'))}>
            {t('orders.empty', {}, { defaultValue: 'You have no orders yet.' })}
          </p>
          <Link
            to="/restaurants"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.sp('mt', 4),
              cm.fontWeight('semibold'),
              cm.display('inline-block'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.cornerRadius('full'),
              cm.when({ on: 'hover' }).bgColor('primary-hover'),
            )}
          >
            {t('orders.browseCta', {}, { defaultValue: 'Browse restaurants' })}
          </Link>
        </div>
      ) : (
        <ul className={cm.spaceBetween(3, 'vertical')}>
          {orders.map((order) => {
            const isActive = order.status !== 'delivered' && order.status !== 'cancelled'
            return (
              <li
                key={order.id}
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                  cm.bgColor('surface'),
                  cm.cornerRadius('xl'),
                  cm.shadow('sm'),
                )}
              >
                <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                  <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                    <h2 className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'))}>
                      {order.restaurant_name}
                    </h2>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.textSize('xs'),
                        cm.fontWeight('medium'),
                        cm.cornerRadius('full'),
                        order.status === 'delivered'
                          ? cm.cn(cm.bgColor('success', 10), cm.textColor('success'))
                          : order.status === 'cancelled'
                            ? cm.cn(cm.bgColor('error', 10), cm.textColor('error'))
                            : cm.cn(cm.bgColor('primary', 10), cm.textColor('primary')),
                      )}
                    >
                      {t(
                        `orders.status.${order.status}`,
                        {},
                        { defaultValue: order.status.replace('_', ' ') },
                      )}
                    </span>
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.textTruncate,
                    )}
                  >
                    {summarize(order.items)}
                  </p>
                  <p className={cm.cn(cm.textSize('xs'), cm.sp('mt', 1), cm.textMuted)}>
                    {fmtDate(order.placed_at)} · {fmt(order.total_cents)}
                  </p>
                </div>
                <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                  {isActive ? (
                    <Link
                      to={`/order/${order.id}`}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.cornerRadius('full'),
                        cm.when({ on: 'hover' }).bgColor('primary-hover'),
                      )}
                    >
                      {t('orders.trackCta', {}, { defaultValue: 'Track' })}
                    </Link>
                  ) : (
                    <Link
                      to={`/orders/${order.id}`}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.borderWidth(),
                        cm.borderColor('outline'),
                        cm.cornerRadius('full'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      )}
                    >
                      {t('nav.details', {}, { defaultValue: 'Details' })}
                    </Link>
                  )}
                  {order.status === 'delivered' ? (
                    <Link
                      to={`/restaurant/${order.restaurant_id}`}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.cornerRadius('full'),
                        cm.when({ on: 'hover' }).bgColor('primary-hover'),
                      )}
                    >
                      {t('orders.reorderCta', {}, { defaultValue: 'Reorder' })}
                    </Link>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
