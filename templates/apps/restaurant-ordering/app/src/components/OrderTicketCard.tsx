import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type OrderStatus =
  'new' | 'preparing' | 'ready' | 'served' | 'cancelled' | 'pending' | 'paid'

export interface OrderTicketItem {
  /** Display label (e.g. 'Margherita Pizza'). */
  name: string
  /** Quantity (1, 2, …). */
  qty: number
  /** Optional per-line modifier note (e.g. 'no onions'). */
  note?: string
}

export interface OrderTicket {
  id: string
  /** Display order number (e.g. 'A-1042'). */
  number: string
  /** Display table label (e.g. 'Table 7' or 'Pickup'). */
  table: string
  /** ISO timestamp the order was placed — drives the elapsed timer. */
  placedAt: string
  /** Optional explicit elapsed minutes (override timer math). */
  elapsedMinutes?: number
  status: OrderStatus
  items: ReadonlyArray<OrderTicketItem>
  /** Optional rush flag — paints a pulsing red badge. */
  rush?: boolean
  /** Optional dollar total in cents. */
  totalCents?: number
}

interface OrderTicketCardProps {
  order: OrderTicket
}

const STATUS_PALETTE: Record<
  OrderStatus,
  { accent: string; chip: string; icon: string; defaultLabel: string }
> = {
  new: {
    accent: 'var(--color-info)',
    get chip() {
      return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
    },
    icon: 'inbox',
    defaultLabel: 'New',
  },
  pending: {
    accent: 'var(--color-info)',
    get chip() {
      return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
    },
    icon: 'inbox',
    defaultLabel: 'New',
  },
  preparing: {
    accent: 'var(--color-warning)',
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('warning', 15),
        getClassMap().textColor('warning'),
      )
    },
    icon: 'soup_kitchen',
    defaultLabel: 'Preparing',
  },
  ready: {
    accent: 'var(--color-success)',
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('success', 15),
        getClassMap().textColor('success'),
      )
    },
    icon: 'restaurant_menu',
    defaultLabel: 'Ready',
  },
  served: {
    accent: 'var(--color-on-surface-variant)',
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container'),
        getClassMap().textColor('on-surface-variant'),
      )
    },
    icon: 'check_circle',
    defaultLabel: 'Served',
  },
  paid: {
    accent: 'var(--color-on-surface-variant)',
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container'),
        getClassMap().textColor('on-surface-variant'),
      )
    },
    icon: 'paid',
    defaultLabel: 'Paid',
  },
  cancelled: {
    accent: 'var(--color-error)',
    get chip() {
      return getClassMap().cn(getClassMap().bgColor('error', 15), getClassMap().textColor('error'))
    },
    icon: 'cancel',
    defaultLabel: 'Cancelled',
  },
}

function fmtCents(cents: number) {
  return `$${(Math.abs(cents) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function elapsed(order: OrderTicket): { minutes: number; tone: string } {
  const cm = getClassMap()
  let m = order.elapsedMinutes
  if (typeof m !== 'number') {
    const ms = Date.now() - new Date(order.placedAt).getTime()
    m = Math.max(0, Math.floor(ms / 60000))
  }
  const tone =
    m >= 15
      ? cm.textColor('error')
      : m >= 10
        ? cm.textColor('warning')
        : cm.textColor('on-surface-variant')
  return { minutes: m, tone }
}

/**
 * Bespoke kanban order ticket — inset accent bar in status color, mono
 * elapsed timer that warns at 10min / criticals at 15min, items list with
 * qty prefix, optional rush badge, optional total.
 *
 * Pattern source: status-pill + accent-bar + uppercase eyebrow recipe
 * from POLISHED-PATTERN-CATALOG §2.3 KPI cards. Adapted for restaurant
 * kitchen-display kanban use.
 */
export function OrderTicketCard({ order }: OrderTicketCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const palette = STATUS_PALETTE[order.status]
  const { minutes, tone } = elapsed(order)

  return (
    <Link
      to={`/orders/${order.id}`}
      className={cm.cn(
        cm.sp('p', 4),
        cm.flex({ direction: 'col', gap: 'sm' }),
        cm.display('block'),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        cm.accentCard({ tone: 'custom' }),
      )}
      style={{ ['--mol-accent' as string]: palette.accent }}
    >
      <div className={cm.flex({ align: 'center', justify: 'between' })}>
        <div className={cm.flex({ direction: 'col' })}>
          <span className={cm.cn(cm.accentCardLabel({ tone: 'custom' }))}>{order.table}</span>
          <span
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.fontFamily('display'),
            )}
          >
            {t('orderTicketCard.number', { number: order.number }, { defaultValue: '#{{number}}' })}
          </span>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'xs' })}>
          {order.rush && (
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('error'),
                cm.textColor('on-error'),
                cm.animation('pulse'),
              )}
            >
              {t('orderTicketCard.rush', {}, { defaultValue: 'Rush' })}
            </span>
          )}
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              palette.chip,
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              {palette.icon}
            </span>
            {t(
              `orderTicketCard.status.${order.status}`,
              {},
              { defaultValue: palette.defaultLabel },
            )}
          </span>
        </div>
      </div>

      <ul className={cm.cn(cm.stack(1), cm.textSize('sm'))}>
        {order.items.slice(0, 4).map((item, i) => (
          <li key={i} className={cm.flex({ align: 'start', gap: 'sm' })}>
            <span
              className={cm.cn(cm.fontWeight('bold'), cm.textColor('primary'), cm.tabularNumbers)}
            >
              {item.qty}×
            </span>
            <div className={cm.flex({ direction: 'col' })}>
              <span className={cm.fontWeight('medium')}>{item.name}</span>
              {item.note && (
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.italic,
                  )}
                >
                  {item.note}
                </span>
              )}
            </div>
          </li>
        ))}
        {order.items.length > 4 && (
          <li className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'orderTicketCard.moreItems',
              { count: order.items.length - 4 },
              { defaultValue: '+{{count}} more' },
            )}
          </li>
        )}
      </ul>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('pt', 2),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.fontFamily('mono'),
            cm.tabularNumbers,
            tone,
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('xs'), cm.verticalAlign('middle'))}
            aria-hidden="true"
          >
            timer
          </span>{' '}
          {t('common.minutesMin', { minutes }, { defaultValue: '{{minutes}} min' })}
        </span>
        {typeof order.totalCents === 'number' && (
          <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('extrabold'), cm.tabularNumbers)}>
            {fmtCents(order.totalCents)}
          </span>
        )}
      </div>
    </Link>
  )
}
