/**
 * Editorial trip itinerary row — landscape `4:3` thumbnail on the left,
 * property name in DM Sans, dates in a tabular run, status pill, and a
 * tabular-numerals total on the right. Hover lifts a half-step like the
 * polished-11 list rows.
 *
 * Translated from hotel-booking's TripItineraryRow.tsx — adapted for
 * travel-booking's "Wander without worry" voice (calm, reassuring) and
 * teal/coral palette.
 *
 * Props match `trips.json` fixture shape exactly.
 */

import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Trip {
  id: string
  property_id: string
  property_name: string
  city: string
  country: string
  thumbnail_url?: string | null
  check_in_iso: string
  check_out_iso: string
  guests?: number
  status: 'upcoming' | 'in_progress' | 'completed' | 'cancelled'
  total_cents: number
  host_message_count?: number
}

const STATUS_THEME: Record<
  Trip['status'],
  { bg: string; text: string; label: string; icon: string }
> = {
  upcoming: {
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
    label: 'Upcoming',
    icon: 'event_upcoming',
  },
  in_progress: {
    get bg() {
      return getClassMap().bgColor('success-light')
    },
    get text() {
      return getClassMap().textColor('success')
    },
    label: 'Checked in',
    icon: 'flight_land',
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

function nightsBetween(checkIn: string, checkOut: string): number {
  const ms = new Date(checkOut).getTime() - new Date(checkIn).getTime()
  return Math.max(1, Math.round(ms / (1000 * 60 * 60 * 24)))
}

export function TripItineraryRow({ trip }: { trip: Trip }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const theme = STATUS_THEME[trip.status]
  const nights = nightsBetween(trip.check_in_iso, trip.check_out_iso)

  return (
    <Link
      to={`/trips/${trip.id}`}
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
        {trip.thumbnail_url ? (
          <img
            src={trip.thumbnail_url}
            alt={t(
              'common.photographOf',
              { name: trip.property_name },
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
            {trip.property_name}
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
            {t(`tripItineraryRow.status.${trip.status}`, {}, { defaultValue: theme.label })}
          </span>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {trip.city}, {trip.country}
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
            {fmtDateRange(trip.check_in_iso, trip.check_out_iso)}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {t('tripItineraryRow.nights', { count: nights }, { defaultValue: '{{count}} nights' })}
          </span>
          {typeof trip.guests === 'number' ? (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {t(
                  'common.countGuests',
                  { count: trip.guests },
                  { defaultValue: '{{count}} guests' },
                )}
              </span>
            </>
          ) : null}
          {trip.host_message_count && trip.host_message_count > 0 ? (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textColor('primary'),
                  cm.fontWeight('semibold'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                  forum
                </span>
                {t(
                  'common.countNew',
                  { count: trip.host_message_count },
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
          {fmtPrice(trip.total_cents)}
        </p>
      </div>
    </Link>
  )
}
