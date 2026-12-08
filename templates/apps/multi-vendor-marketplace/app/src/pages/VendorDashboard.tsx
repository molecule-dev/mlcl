import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { VendryKpiCard } from '../components/VendryKpiCard.js'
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

interface VendorDashboardKpis {
  gross_sales_cents: number
  gross_sales_change_pct: number
  net_payout_cents: number
  net_payout_change_pct: number
  orders_count: number
  orders_change_pct: number
  pending_payout_cents: number
  conversion_rate_pct: number
}

const ZERO_KPIS: VendorDashboardKpis = {
  gross_sales_cents: 0,
  gross_sales_change_pct: 0,
  net_payout_cents: 0,
  net_payout_change_pct: 0,
  orders_count: 0,
  orders_change_pct: 0,
  pending_payout_cents: 0,
  conversion_rate_pct: 0,
}

function formatCurrency(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(cents / 100)
}

interface VendorMe {
  id: string
  name: string
  slug?: string
}

export function VendorDashboard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const auth = useAuth()
  const [kpis, setKpis] = useState<VendorDashboardKpis | null>(null)
  const [recentOrders, setRecentOrders] = useState<VendryOrder[] | null>(null)
  const [vendorName, setVendorName] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    Promise.all([
      http
        .get<VendorDashboardKpis | { data?: VendorDashboardKpis }>('/api/vendors/me/dashboard')
        .catch(() => null),
      http.get<{ data?: ApiOrder[] } | ApiOrder[]>('/api/vendors/me/orders').catch(() => null),
      http.get<VendorMe | { data?: VendorMe }>('/api/vendors/me').catch(() => null),
    ]).then(([kpiRes, ordersRes, meRes]) => {
      if (cancelled) return
      if (kpiRes) {
        const raw = (kpiRes as { data?: unknown }).data ?? kpiRes
        const k =
          raw && typeof raw === 'object' && 'gross_sales_cents' in (raw as Record<string, unknown>)
            ? (raw as VendorDashboardKpis)
            : ((raw as { data?: VendorDashboardKpis }).data as VendorDashboardKpis | undefined)
        if (k) setKpis(k)
      }
      if (ordersRes) {
        const raw = (ordersRes as { data?: unknown }).data ?? ordersRes
        const list = Array.isArray(raw)
          ? (raw as ApiOrder[])
          : ((raw as { data?: ApiOrder[] }).data ?? [])
        setRecentOrders(list.slice(0, 5).map(coerceOrder))
      } else {
        setRecentOrders([])
      }
      if (meRes) {
        const raw = (meRes as { data?: unknown }).data ?? meRes
        const me =
          raw && typeof raw === 'object' && 'name' in (raw as Record<string, unknown>)
            ? (raw as VendorMe)
            : ((raw as { data?: VendorMe }).data as VendorMe | undefined)
        if (me?.name) setVendorName(me.name)
      }
    })
    return () => {
      cancelled = true
    }
  }, [http])

  const effectiveKpis = kpis ?? ZERO_KPIS
  const effectiveOrders = recentOrders ?? []
  const displayName =
    (auth.user as { name?: string } | null)?.name ??
    vendorName ??
    t('vendorDashboard.defaultShop', {}, { defaultValue: 'your shop' })

  return (
    <div
      className={cm.cn(
        cm.maxW('full'),
        cm.mxAuto,
        cm.sp('p', 8),
        cm.maxW({ px: 1400 }),
        cm.spaceBetween(10, 'vertical'),
      )}
    >
      <div
        className={cm.cn(cm.flex({ justify: 'between', align: 'end', wrap: 'wrap', gap: 'md' }))}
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
            {t(
              'vendorDashboard.eyebrow',
              { vendor: displayName },
              { defaultValue: 'Vendor admin · {{vendor}}' },
            )}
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
            {t(
              'vendorDashboard.title',
              { name: displayName.split(' ')[0] },
              { defaultValue: 'Welcome back, {{name}}' },
            )}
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
              'vendorDashboard.subtitle',
              {},
              { defaultValue: "Here's how your shop is performing this week." },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <Link
            to="/vendor/products/new"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.fontWeight('bold'),
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.roundedFull,
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary-dark'),
              cm.transition('colors'),
              cm.shadow('sm'),
              cm.shadowColor('primary', 10),
            )}
          >
            <span className="material-symbols-outlined" aria-hidden>
              add
            </span>
            {t('vendorDashboard.newProductCta', {}, { defaultValue: 'New product' })}
          </Link>
          <Link
            to="/vendor/payouts"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.fontWeight('semibold'),
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.roundedFull,
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            <span className="material-symbols-outlined" aria-hidden>
              account_balance
            </span>
            {t('vendorDashboard.payoutsCta', {}, { defaultValue: 'View payouts' })}
          </Link>
        </div>
      </div>

      {/* Hero gradient KPI */}
      <section
        className={cm.cn(
          cm.sp('p', 10),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientVia('primary-container'),
          cm.gradientTo('info'),
          cm.textColor('on-primary'),
        )}
      >
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.opacity(80),
            )}
          >
            {t('vendorDashboard.heroLabel', {}, { defaultValue: 'Gross sales · last 30 days' })}
          </p>
          <div
            className={cm.cn(
              cm.flex({ align: 'baseline', gap: 'md', wrap: 'wrap' }),
              cm.sp('mt', 3),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.tabularNumbers,
              )}
            >
              {formatCurrency(effectiveKpis.gross_sales_cents)}
            </span>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.roundedFull,
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
              )}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '16px' }} aria-hidden>
                {effectiveKpis.gross_sales_change_pct >= 0 ? 'trending_up' : 'trending_down'}
              </span>
              {effectiveKpis.gross_sales_change_pct >= 0 ? '+' : ''}
              {effectiveKpis.gross_sales_change_pct.toFixed(1)}%
            </span>
          </div>
          <p className={cm.cn(cm.sp('mt', 4), cm.textSize('sm'), cm.opacity(85))}>
            {t(
              'vendorDashboard.heroCaption',
              { payout: formatCurrency(effectiveKpis.net_payout_cents), appName: APP_NAME },
              {
                defaultValue:
                  '{{payout}} cleared after {{appName}} commission. Next payout Friday.',
              },
            )}
          </p>
        </div>
        <svg
          className={cm.cn(
            cm.sp('mt', 8),
            cm.w('full'),
            cm.h(24),
            cm.position('relative'),
            cm.zIndex(10),
          )}
          viewBox="0 0 400 100"
          preserveAspectRatio="none"
        >
          <path
            d="M0,80 Q40,70 80,55 T160,40 T240,30 T320,15 T400,5 L400,100 L0,100 Z"
            fill="white"
            opacity="0.25"
          />
          <path
            d="M0,80 Q40,70 80,55 T160,40 T240,30 T320,15 T400,5"
            fill="none"
            stroke="white"
            strokeWidth="3"
          />
        </svg>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('bottom', -24),
            cm.w({ rem: 26 }),
            cm.h({ rem: 26 }),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
          aria-hidden
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', 12),
            cm.offset('top', 12),
            cm.w(32),
            cm.h(32),
            cm.cornerRadius('full'),
            cm.bgColor('info', 40),
            cm.blur('2xl'),
          )}
          aria-hidden
        />
      </section>

      {/* KPI grid */}
      <section
        className={cm.cn(
          cm.grid({ cols: 1, gap: 'md' }),
          cm.when({ from: 'md' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(4),
        )}
      >
        <VendryKpiCard
          icon="receipt_long"
          label={t('vendorDashboard.kpi.orders', {}, { defaultValue: 'Orders' })}
          value={effectiveKpis.orders_count.toLocaleString()}
          tone="info"
          trend={`${effectiveKpis.orders_change_pct >= 0 ? '+' : ''}${effectiveKpis.orders_change_pct.toFixed(1)}%`}
          trendDirection={effectiveKpis.orders_change_pct >= 0 ? 'up' : 'down'}
          caption={t('vendorDashboard.kpi.ordersCaption', {}, { defaultValue: 'vs last 30 days' })}
        />
        <VendryKpiCard
          icon="account_balance_wallet"
          label={t('vendorDashboard.kpi.netPayout', {}, { defaultValue: 'Net payout' })}
          value={formatCurrency(effectiveKpis.net_payout_cents)}
          tone="success"
          trend={`${effectiveKpis.net_payout_change_pct >= 0 ? '+' : ''}${effectiveKpis.net_payout_change_pct.toFixed(1)}%`}
          trendDirection={effectiveKpis.net_payout_change_pct >= 0 ? 'up' : 'down'}
          caption={t(
            'vendorDashboard.kpi.netPayoutCaption',
            { appName: APP_NAME },
            { defaultValue: 'After 8% {{appName}} commission' },
          )}
        />
        <VendryKpiCard
          icon="schedule"
          label={t('vendorDashboard.kpi.pendingPayout', {}, { defaultValue: 'Pending payout' })}
          value={formatCurrency(effectiveKpis.pending_payout_cents)}
          tone="warning"
          caption={t(
            'vendorDashboard.kpi.pendingPayoutCaption',
            {},
            { defaultValue: 'Releases this Friday' },
          )}
        />
        <VendryKpiCard
          icon="bar_chart"
          label={t('vendorDashboard.kpi.conversion', {}, { defaultValue: 'Conversion' })}
          value={`${effectiveKpis.conversion_rate_pct.toFixed(1)}%`}
          tone="primary"
          caption={t(
            'vendorDashboard.kpi.conversionCaption',
            {},
            { defaultValue: 'Visit-to-order this week' },
          )}
        />
      </section>

      {/* Recent orders */}
      <section className={cm.cn(cm.stack(4))}>
        <div className={cm.cn(cm.flex({ justify: 'between', align: 'end' }))}>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('2xl'),
              cm.letterSpacing('tight'),
              cm.fontWeight('extrabold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('vendorDashboard.recentOrders.title', {}, { defaultValue: 'Recent orders' })}
          </h2>
          <Link
            to="/vendor/orders"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.textColor('orange-700'),
              cm.when({ dark: true }).textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('vendorDashboard.recentOrders.cta', {}, { defaultValue: 'View all orders →' })}
          </Link>
        </div>
        <div className={cm.cn(cm.stack(4))}>
          {recentOrders === null ? (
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
          ) : effectiveOrders.length === 0 ? (
            <div
              className={cm.cn(
                cm.sp('p', 8),
                cm.stack(3),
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
                receipt_long
              </span>
              <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                {t(
                  'vendorDashboard.recentOrders.emptyTitle',
                  {},
                  { defaultValue: 'No orders yet' },
                )}
              </p>
              <p className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}>
                {t(
                  'vendorDashboard.recentOrders.emptyBody',
                  {},
                  {
                    defaultValue:
                      'Orders for your shop will appear here as soon as customers check out.',
                  },
                )}
              </p>
              <Link
                to="/vendor/products/new"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.roundedFull,
                  cm.textSize('sm'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-dark'),
                  cm.transition('colors'),
                )}
              >
                {t(
                  'vendorDashboard.recentOrders.emptyCta',
                  {},
                  { defaultValue: 'Add your first product' },
                )}
              </Link>
            </div>
          ) : (
            effectiveOrders.map((order) => <VendryOrderCard key={order.id} order={order} />)
          )}
        </div>
      </section>
    </div>
  )
}

export default VendorDashboard
