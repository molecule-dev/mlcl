import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import {
  type VendryOrder,
  VendryOrderCard,
  type VendryOrderStatus,
  type VendryOrderVendorGroup,
} from '../components/VendryOrderCard.js'

interface ApiOrderItem {
  product_id: string
  name: string
  variant?: string | null
  qty?: number
  quantity?: number
  price?: number
  price_cents?: number
  image?: string
  image_url?: string
}

interface ApiOrderVendor {
  vendor_id: string
  vendor_name: string
  vendor_slug?: string
  vendor_verified?: boolean
  status: VendryOrderStatus
  subtotal?: number
  subtotal_cents?: number
  tracking_number?: string | null
  carrier?: string | null
  items: ApiOrderItem[]
}

interface ApiOrder {
  id: string
  display_id?: string
  status: VendryOrderStatus
  total?: number
  total_cents?: number
  placed_at: string
  vendors?: ApiOrderVendor[]
  vendor_groups?: VendryOrderVendorGroup[]
}

function coerceOrder(api: ApiOrder): VendryOrder {
  if (api.vendor_groups) return api as unknown as VendryOrder
  const vendor_groups: VendryOrderVendorGroup[] = (api.vendors ?? []).map((v) => ({
    vendor_id: v.vendor_id,
    vendor_name: v.vendor_name,
    vendor_slug: v.vendor_slug,
    vendor_verified: v.vendor_verified,
    status: v.status,
    subtotal_cents:
      v.subtotal_cents ??
      v.subtotal ??
      v.items.reduce((s, i) => s + (i.price_cents ?? i.price ?? 0) * (i.qty ?? i.quantity ?? 1), 0),
    items: v.items.map((i) => ({
      id: `${api.id}-${i.product_id}`,
      name: i.name,
      vendor_name: v.vendor_name,
      vendor_slug: v.vendor_slug,
      quantity: i.qty ?? i.quantity ?? 1,
      price_cents: i.price_cents ?? i.price ?? 0,
      image_url: i.image_url ?? i.image,
    })),
    tracking_number: v.tracking_number ?? undefined,
    carrier: v.carrier ?? undefined,
  }))
  return {
    id: api.id,
    display_id: api.display_id ?? api.id.toUpperCase(),
    placed_at: api.placed_at,
    status: api.status,
    total_cents: api.total_cents ?? api.total ?? 0,
    vendor_groups,
  }
}

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
] as const

export function Orders() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [orders, setOrders] = useState<VendryOrder[] | null>(null)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['value']>('all')

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/orders')
      .then((res) => {
        const data = (res as { data?: { data?: ApiOrder[] } | ApiOrder[] }).data
        const list = Array.isArray(data) ? data : data?.data
        if (!cancelled) setOrders((list ?? []).map(coerceOrder))
      })
      .catch(() => {
        if (!cancelled) setOrders([])
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const loaded = useMemo(() => orders ?? [], [orders])
  const visible = useMemo(
    () => (filter === 'all' ? loaded : loaded.filter((o) => o.status === filter)),
    [loaded, filter],
  )

  return (
    <div
      className={cm.cn(
        cm.maxW('full'),
        cm.mxAuto,
        cm.sp('p', 8),
        cm.maxW({ px: 1280 }),
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <div className={cm.cn(cm.stack(2))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('orange-700'),
            cm.when({ dark: true }).textColor('primary'),
          )}
        >
          {t('orders.eyebrow', {}, { defaultValue: 'Your purchases' })}
        </p>
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.letterSpacing('tight'),
            cm.fontWeight('extrabold'),
            cm.textColor('on-surface'),
          )}
        >
          {t('orders.title', {}, { defaultValue: 'Orders, grouped by vendor' })}
        </h1>
        <p
          className={cm.cn(
            cm.maxW('xl'),
            cm.textColor('on-surface-variant'),
            cm.textSize('lg'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'orders.subtitle',
            {},
            {
              defaultValue:
                'See who shipped what, follow tracking per vendor, and never lose a parcel again.',
            },
          )}
        </p>
      </div>

      {/* Filter chips scroll horizontally on narrow screens instead of
          overflowing the page (the only overflow-x>viewport offender). */}
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('mx', -2),
          cm.overflow('auto', 'x'),
          cm.sp('px', 2),
          cm.sp('py', 1),
          cm.hideScrollbar,
        )}
      >
        {FILTERS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.flexShrink(0),
              cm.whiteSpace('nowrap'),
              cm.transition('colors'),
              filter === value
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                : cm.cn(
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  ),
            )}
          >
            {t(`status.${value}`, {}, { defaultValue: label })}
          </button>
        ))}
      </div>

      <div className={cm.cn(cm.stack(4))}>
        {orders === null ? (
          [0, 1].map((i) => (
            <div
              key={i}
              className={cm.cn(
                cm.sp('p', 6),
                cm.animation('pulse'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container-low'),
              )}
              aria-hidden
            >
              <div
                className={cm.cn(
                  cm.h(4),
                  cm.w(40),
                  cm.cornerRadius('default'),
                  cm.bgColor('outline-variant'),
                )}
              />
              <div
                className={cm.cn(
                  cm.sp('mt', 3),
                  cm.h(3),
                  cm.w(64),
                  cm.cornerRadius('default'),
                  cm.bgColor('outline-variant'),
                )}
              />
            </div>
          ))
        ) : visible.length === 0 ? (
          <div
            className={cm.cn(
              cm.sp('p', 8),
              cm.stack(2),
              cm.alignItems('center'),
              cm.textAlign('center'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface-container-low'),
            )}
          >
            <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
              {t('orders.emptyTitle', {}, { defaultValue: 'No orders here yet' })}
            </p>
            <p className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}>
              {t(
                'orders.emptyBody',
                {},
                {
                  defaultValue:
                    filter === 'all'
                      ? 'Your purchases will appear here after your first checkout.'
                      : 'No orders match this filter yet.',
                },
              )}
            </p>
          </div>
        ) : (
          visible.map((order) => <VendryOrderCard key={order.id} order={order} />)
        )}
      </div>
    </div>
  )
}

export default Orders
