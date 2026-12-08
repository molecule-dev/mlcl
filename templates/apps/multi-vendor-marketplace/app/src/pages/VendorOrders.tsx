import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import {
  type VendryOrder,
  VendryOrderCard,
  type VendryOrderStatus,
  type VendryOrderVendorGroup,
} from '../components/VendryOrderCard.js'

interface ApiOrderItem {
  product_id?: string
  name?: string
  quantity?: number
  qty?: number
  price?: number
  price_cents?: number
}

interface ApiOrderVendor {
  vendor_id?: string
  vendor_name?: string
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
  placed_at?: string
  created_at?: string
  vendors?: ApiOrderVendor[]
}

function coerceOrder(api: ApiOrder): VendryOrder {
  const vendor_groups: VendryOrderVendorGroup[] = (api.vendors ?? []).map((v) => ({
    vendor_id: v.vendor_id || 'self',
    vendor_name: v.vendor_name || 'Vendor',
    vendor_slug: v.vendor_slug,
    vendor_verified: v.vendor_verified,
    status: v.status,
    subtotal_cents: v.subtotal_cents ?? Math.round((v.subtotal ?? 0) * 100),
    items: v.items.map((i, idx) => ({
      id: `${api.id}-${i.product_id ?? idx}`,
      name: i.name || 'Item',
      vendor_name: v.vendor_name || 'Vendor',
      vendor_slug: v.vendor_slug,
      quantity: i.qty ?? i.quantity ?? 1,
      price_cents: i.price_cents ?? Math.round((i.price ?? 0) * 100),
    })),
    tracking_number: v.tracking_number ?? undefined,
    carrier: v.carrier ?? undefined,
  }))
  return {
    id: api.id,
    display_id: api.display_id ?? `VND-${api.id.slice(0, 6).toUpperCase()}`,
    placed_at: api.placed_at ?? api.created_at ?? new Date().toISOString(),
    status: api.status,
    total_cents: api.total_cents ?? Math.round((api.total ?? 0) * 100),
    vendor_groups,
  }
}

export function VendorOrders() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  // null = still loading; [] = loaded with no orders yet.
  const [orders, setOrders] = useState<VendryOrder[] | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get<{ data?: ApiOrder[] } | ApiOrder[]>('/api/vendors/me/orders')
      .then((res) => {
        const raw = (res as { data?: unknown }).data ?? res
        const list = Array.isArray(raw)
          ? (raw as ApiOrder[])
          : ((raw as { data?: ApiOrder[] }).data ?? [])
        if (cancelled) return
        setOrders(list.map(coerceOrder))
      })
      .catch(() => {
        if (!cancelled) setOrders([])
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const loaded = useMemo(() => orders ?? [], [orders])

  const kpis = useMemo(() => {
    const awaiting = loaded.filter((o) =>
      ['pending', 'paid', 'processing', 'confirmed'].includes(o.status as string),
    ).length
    const inTransit = loaded.filter((o) => o.status === 'shipped').length
    const delivered = loaded.filter((o) => o.status === 'delivered').length
    const refunded = loaded.filter(
      (o) => o.status === 'refunded' || o.status === 'cancelled',
    ).length
    return { awaiting, inTransit, delivered, refunded }
  }, [loaded])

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
            cm.textColor('sky-700'),
            cm.when({ dark: true }).textColor('info'),
          )}
        >
          {t('vendorOrders.eyebrow', {}, { defaultValue: 'Vendor admin' })}
        </p>
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('4xl'),
            cm.letterSpacing('tight'),
            cm.fontWeight('extrabold'),
            cm.textColor('on-surface'),
          )}
        >
          {t('vendorOrders.title', {}, { defaultValue: 'Incoming orders' })}
        </h1>
        <p className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('lg'))}>
          {t(
            'vendorOrders.subtitle',
            { appName: APP_NAME },
            {
              defaultValue:
                'Print labels, mark fulfilled, and respond to questions — all without leaving {{appName}}.',
            },
          )}
        </p>
      </div>

      <div
        className={cm.cn(cm.grid({ cols: 2, gap: 'sm' }), cm.when({ from: 'md' }).gridColumns(4))}
      >
        {[
          {
            key: 'awaiting',
            label: t('vendorOrders.kpi.awaiting', {}, { defaultValue: 'Awaiting fulfillment' }),
            value: kpis.awaiting,
            // Tailwind's scanner can't see interpolated class names — keep
            // each accent class a full literal string.
            accent: cm.bgColor('warning'),
          },
          {
            key: 'inTransit',
            label: t('vendorOrders.kpi.inTransit', {}, { defaultValue: 'In transit' }),
            value: kpis.inTransit,
            accent: cm.bgColor('primary'),
          },
          {
            key: 'delivered',
            label: t('status.delivered', {}, { defaultValue: 'Delivered' }),
            value: kpis.delivered,
            accent: cm.bgColor('success'),
          },
          {
            key: 'refunded',
            label: t('status.refunded', {}, { defaultValue: 'Refunded' }),
            value: kpis.refunded,
            accent: cm.bgColor('error'),
          },
        ].map((kpi) => (
          <div
            key={kpi.key}
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface'),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', 0),
                cm.offset('top', 0),
                cm.offset('bottom', 0),
                cm.w(1),
                kpi.accent,
              )}
              aria-hidden
            />
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontWeight('semibold'),
              )}
            >
              {kpi.label}
            </p>
            <p
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('2xl'),
                cm.textColor('on-surface'),
                cm.tabularNumbers,
                cm.fontWeight('extrabold'),
              )}
            >
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      <section className={cm.cn(cm.stack(4))}>
        {orders === null ? (
          [0, 1, 2].map((i) => (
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
        ) : loaded.length === 0 ? (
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
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
              aria-hidden
            >
              inbox
            </span>
            <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
              {t('vendorOrders.emptyTitle', {}, { defaultValue: 'No orders to fulfill yet' })}
            </p>
            <p className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}>
              {t(
                'vendorOrders.emptyBody',
                {},
                {
                  defaultValue: 'When customers buy your products, their orders will show up here.',
                },
              )}
            </p>
          </div>
        ) : (
          loaded.map((order) => <VendryOrderCard key={order.id} order={order} />)
        )}
      </section>
    </div>
  )
}

export default VendorOrders
