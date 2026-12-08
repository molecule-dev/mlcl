/**
 * Editorial booking itinerary row — landscape `4:3` thumbnail on the left,
 * listing title in DM Sans, dates in a tabular run, status pill, an unread-
 * messages indicator when relevant, and a tabular-nums total on the right.
 * Hover lifts a half-step like the polished-11 list rows.
 *
 * Translated from travel-booking's TripItineraryRow.tsx — adapted for
 * Roost's "Stay like you belong" voice and the marketplace-specific
 * confirmation_code echo on hover.
 *
 * Props match `bookings.json` fixture shape exactly.
 */

import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Booking {
  id: string
  listing_id: string
  listing_title: string
  city: string
  country: string
  thumbnail_url?: string | null
  check_in_iso: string
  check_out_iso: string
  guests: number
  nights: number
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled'
  total_cents: number
  messages_unread?: number
  confirmation_code?: string
}

const STATUS_THEME: Record<
  Booking['status'],
  { bg: string; text: string; label: string; icon: string }
> = {
  pending: {
    get bg() {
      return getClassMap().bgColor('warning-light')
    },
    get text() {
      return getClassMap().textColor('warning')
    },
    label: 'Pending',
    icon: 'pending',
  },
  confirmed: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('sky-100'),
        getClassMap().when({ dark: true }).bgColor('sky-900', 40),
      )
    },
    get text() {
      return getClassMap().cn(
        getClassMap().textColor('sky-700'),
        getClassMap().when({ dark: true }).textColor('sky-200'),
      )
    },
    label: 'Confirmed',
    icon: 'event_upcoming',
  },
  completed: {
    get bg() {
      return getClassMap().bgColor('surface-secondary')
    },
    get text() {
      return getClassMap().textColor('foreground-secondary')
    },
    label: 'Completed',
    icon: 'check_circle',
  },
  cancelled: {
    get bg() {
      return getClassMap().bgColor('rose-100')
    },
    get text() {
      return getClassMap().textColor('error')
    },
    label: 'Cancelled',
    icon: 'cancel',
  },
}

function fmtPrice(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString()}`
}

function fmtDateRange(checkIn: string, checkOut: string): string {
  const a = new Date(checkIn).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const b = new Date(checkOut).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  return `${a} – ${b}`
}

export function BookingItineraryRow({ booking }: { booking: Booking }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const theme = STATUS_THEME[booking.status]

  return (
    <Link
      to={`/bookings/${booking.id}`}
      className={cm.cn(
        cm.sp('p', 4),
        cm.flex({ align: 'center', gap: 'md' }),
        'group',
        cm.display('block'),
        cm.bgColor('surface'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        cm.accentCard({ tone: 'primary' }),
      )}
    >
      <div
        className={cm.cn(
          cm.w(40),
          cm.aspectRatio([4, 3]),
          cm.flexShrink(0),
          cm.bgColor('surface-variant'),
          cm.cornerRadius('xl'),
          cm.overflow('hidden'),
        )}
      >
        {booking.thumbnail_url ? (
          <img
            src={booking.thumbnail_url}
            alt={t(
              'common.photographOf',
              { name: booking.listing_title },
              { defaultValue: 'Photograph of {{name}}' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.h('full'),
              cm.objectFit('cover'),
              cm.transition('transform'),
              cm.duration(500),
              cm.when({ group: 'hover' }).scale(105),
            )}
          />
        ) : null}
      </div>

      <div
        className={cm.cn(cm.flexFactor(1), cm.minW(0), cm.flex({ direction: 'col', gap: 'xs' }))}
      >
        <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
          <h3
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.lineHeight('tight'))}
            style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
          >
            {booking.listing_title}
          </h3>
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              theme.bg,
              theme.text,
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              {theme.icon}
            </span>
            {t(`bookingItineraryRow.status.${booking.status}`, {}, { defaultValue: theme.label })}
          </span>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {booking.city}, {booking.country}
        </p>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }),
            cm.textColor('on-surface-variant'),
            cm.tabularNumbers,
          )}
        >
          <span className={cm.flex({ align: 'center', gap: 'xs' })}>
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              date_range
            </span>
            {fmtDateRange(booking.check_in_iso, booking.check_out_iso)}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {t(
              'bookingItineraryRow.nights',
              { count: booking.nights },
              { defaultValue: '{{count}} nights' },
            )}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {t(
              'common.countGuests',
              { count: booking.guests },
              { defaultValue: '{{count}} guests' },
            )}
          </span>
          {booking.messages_unread && booking.messages_unread > 0 ? (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textColor('primary-dark'),
                  cm.fontWeight('semibold'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                  forum
                </span>
                {t(
                  'common.countNew',
                  { count: booking.messages_unread },
                  { defaultValue: '{{count}} new' },
                )}
              </span>
            </>
          ) : null}
        </p>
      </div>

      <div className={cm.cn(cm.textAlign('right'), cm.flexShrink(0))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('nav.total', {}, { defaultValue: 'Total' })}
        </p>
        <p className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.tabularNumbers)}>
          {fmtPrice(booking.total_cents)}
        </p>
      </div>
    </Link>
  )
}
