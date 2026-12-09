import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type VendryOrderStatus =
  'pending' | 'paid' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded'

export interface VendryOrderItem {
  id: string
  name: string
  vendor_name: string
  vendor_slug?: string
  quantity: number
  price_cents: number
  image_url?: string
}

export interface VendryOrderVendorGroup {
  vendor_id: string
  vendor_name: string
  vendor_slug?: string
  vendor_verified?: boolean
  status: VendryOrderStatus
  subtotal_cents: number
  items: VendryOrderItem[]
  tracking_number?: string
  carrier?: string
}

export interface VendryOrder {
  id: string
  display_id: string
  placed_at: string
  status: VendryOrderStatus
  total_cents: number
  vendor_groups: VendryOrderVendorGroup[]
}

interface VendryOrderCardProps {
  order: VendryOrder
  /** Hide the linked detail row (used on detail screens themselves). */
  hideDetailLink?: boolean
}

const statusToTokens: Record<VendryOrderStatus, { bg: string; text: string; label: string }> = {
  pending: {
    get bg() {
      return getClassMap().bgColor('warning', 15)
    },
    get text() {
      return getClassMap().textColor('warning')
    },
    label: 'Pending',
  },
  paid: {
    get bg() {
      return getClassMap().bgColor('info', 15)
    },
    get text() {
      return getClassMap().cn(
        getClassMap().textColor('sky-700'),
        getClassMap().when({ dark: true }).textColor('info'),
      )
    },
    label: 'Paid',
  },
  processing: {
    get bg() {
      return getClassMap().bgColor('info', 15)
    },
    get text() {
      return getClassMap().cn(
        getClassMap().textColor('sky-700'),
        getClassMap().when({ dark: true }).textColor('info'),
      )
    },
    label: 'Processing',
  },
  shipped: {
    get bg() {
      return getClassMap().bgColor('primary', 15)
    },
    get text() {
      return getClassMap().textColor('primary')
    },
    label: 'Shipped',
  },
  delivered: {
    get bg() {
      return getClassMap().bgColor('success', 15)
    },
    get text() {
      return getClassMap().textColor('success')
    },
    label: 'Delivered',
  },
  cancelled: {
    get bg() {
      return getClassMap().bgColor('error', 15)
    },
    get text() {
      return getClassMap().textColor('error')
    },
    label: 'Cancelled',
  },
  refunded: {
    get bg() {
      return getClassMap().bgColor('surface-container-high')
    },
    get text() {
      return getClassMap().textColor('on-surface-variant')
    },
    label: 'Refunded',
  },
}

const FALLBACK_STATUS_TOKEN = {
  get bg() {
    return getClassMap().bgColor('surface-container-high')
  },
  get text() {
    return getClassMap().textColor('on-surface-variant')
  },
  label: 'Unknown',
}

function formatCents(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100)
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

/**
 * Multi-vendor order card — header summary plus a per-vendor block for
 * each shop in the order. Each vendor group shows its own status pill and
 * tracking, since fulfillment in Vendry is per-seller.
 *
 * Translated from online-store's OrderCard.tsx, expanded to handle the
 * per-vendor grouping unique to a marketplace.
 */
export function VendryOrderCard({ order, hideDetailLink = false }: VendryOrderCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const orderStatus = statusToTokens[order.status] ?? FALLBACK_STATUS_TOKEN
  const statusLabel = (status: VendryOrderStatus, fallback: string): string =>
    t(`status.${status}`, {}, { defaultValue: fallback })

  return (
    <article
      className={cm.cn(
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
        cm.bgColor('surface'),
        cm.transition('all'),
        cm.when({ on: 'hover' }).shadow('md'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center', wrap: 'wrap', gap: 'md' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.bgColor('surface-container-low'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
        )}
      >
        <div className={cm.cn(cm.stack(1))}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.fontWeight('semibold'),
            )}
          >
            {t('vendryOrderCard.idLabel', {}, { defaultValue: 'Order' })}{' '}
            <span className={cm.cn(cm.fontFamily('mono'), cm.textColor('on-surface'))}>
              {order.display_id}
            </span>
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'vendryOrderCard.placedOn',
              { date: formatDate(order.placed_at) },
              { defaultValue: 'Placed {{date}}' },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              orderStatus.bg,
              orderStatus.text,
            )}
          >
            {statusLabel(order.status, orderStatus.label)}
          </span>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('lg'),
              cm.textColor('on-surface'),
              cm.tabularNumbers,
            )}
          >
            {formatCents(order.total_cents)}
          </span>
        </div>
      </div>
      <div className={cm.cn(cm.stack(0))}>
        {order.vendor_groups.map((group, idx) => {
          const groupStatus = statusToTokens[group.status] ?? FALLBACK_STATUS_TOKEN
          return (
            <section
              key={`${order.id}-${group.vendor_id}-${idx}`}
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 4),
                idx > 0 &&
                  cm.cn(cm.borderWidth(undefined, 'top'), cm.borderColor('outline-variant')),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ justify: 'between', align: 'center', wrap: 'wrap', gap: 'sm' }),
                  cm.sp('mb', 3),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }),
                    cm.minW(0),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('info'))}
                    style={{ fontSize: '18px', fontVariationSettings: "'FILL' 1" }}
                    aria-hidden
                  >
                    storefront
                  </span>
                  {group.vendor_slug ? (
                    <Link
                      to={`/vendors/${group.vendor_slug}`}
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textColor('sky-700'),
                        cm.when({ dark: true }).textColor('info'),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                      )}
                    >
                      {group.vendor_name}
                    </Link>
                  ) : (
                    <span
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textColor('sky-700'),
                        cm.when({ dark: true }).textColor('info'),
                      )}
                    >
                      {group.vendor_name}
                    </span>
                  )}
                  {group.vendor_verified && (
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('secondary'))}
                      style={{ fontSize: '16px', fontVariationSettings: "'FILL' 1" }}
                      aria-label={t(
                        'vendryOrderCard.verifiedAria',
                        {},
                        { defaultValue: 'Verified vendor' },
                      )}
                    >
                      verified
                    </span>
                  )}
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('xs'),
                      cm.sp('px', 2),
                      cm.sp('py', 0),
                      cm.roundedFull,
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      groupStatus.bg,
                      groupStatus.text,
                    )}
                  >
                    {statusLabel(group.status, groupStatus.label)}
                  </span>
                </div>
                <span
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                    cm.tabularNumbers,
                  )}
                >
                  {formatCents(group.subtotal_cents)}
                </span>
              </div>
              <ul className={cm.cn(cm.stack(2))}>
                {group.items.map((item) => (
                  <li key={item.id} className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
                    <img
                      src={
                        item.image_url ?? `https://picsum.photos/seed/vendry-order-${item.id}/72/72`
                      }
                      alt={item.name}
                      className={cm.cn(
                        cm.h(12),
                        cm.w(12),
                        cm.flexShrink(0),
                        cm.cornerRadius('xl'),
                        cm.objectFit('cover'),
                        cm.bgColor('surface-container-low'),
                      )}
                      loading="lazy"
                    />
                    <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                      <p
                        className={cm.cn(
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                          cm.textTruncate,
                        )}
                      >
                        {item.name}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {t(
                          'vendryOrderCard.qty',
                          { count: item.quantity },
                          { defaultValue: 'Qty {{count}}' },
                        )}
                      </p>
                    </div>
                    <span
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                        cm.tabularNumbers,
                      )}
                    >
                      {formatCents(item.price_cents * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
              {group.tracking_number && (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mt', 3),
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span
                    className="material-symbols-outlined"
                    style={{ fontSize: '14px' }}
                    aria-hidden
                  >
                    local_shipping
                  </span>
                  {t(
                    'vendryOrderCard.tracking',
                    {
                      carrier:
                        group.carrier ??
                        t('vendryOrderCard.carrierFallback', {}, { defaultValue: 'Carrier' }),
                      tracking: group.tracking_number,
                    },
                    { defaultValue: '{{carrier}} · {{tracking}}' },
                  )}
                </p>
              )}
            </section>
          )
        })}
      </div>
      {!hideDetailLink && (
        <footer
          className={cm.cn(
            cm.flex({ justify: 'between', align: 'center' }),
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant'),
            cm.bgColor('surface-container-low'),
          )}
        >
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'vendryOrderCard.vendorCount',
              { count: order.vendor_groups.length },
              { defaultValue: '{{count}} vendor(s) in this order' },
            )}
          </span>
          <Link
            to={`/orders/${order.id}`}
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
            )}
          >
            {t('vendryOrderCard.viewDetails', {}, { defaultValue: 'View details' })}
            <span className="material-symbols-outlined" style={{ fontSize: '16px' }} aria-hidden>
              arrow_forward
            </span>
          </Link>
        </footer>
      )}
    </article>
  )
}

export default VendryOrderCard
