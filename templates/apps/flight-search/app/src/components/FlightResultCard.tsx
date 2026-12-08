/**
 * Flight result card — single-row editorial layout: airline mark + name |
 * departure/arrival times + dashed route connector with stop indicator |
 * tabular monospace duration | price + select CTA. Cheapest fares get a
 * green "Cheapest" pill, mid-priced ones an orange "Deal" pill,
 * expensive ones a muted "Expensive" tag. Hover lifts a half-step like
 * the polished-11 list rows.
 *
 * Translated from hotel-booking's PropertyListingCard.tsx (rounded-2xl
 * card, tabular price, hover lift) but reshaped to the airline result
 * row laid out in DESIGN.md §"Flight Result Card" — horizontal flow,
 * monospace duration, dashed route connector with circle endpoints, and
 * Skylark's deal/cheapest/expensive semantic palette.
 *
 * Props match `flights.json` fixture shape exactly (origin_code,
 * destination_code, departure_time, arrival_time, duration_minutes,
 * stops, stop_cities, price, airline, airline_logo, flight_number,
 * cabin_class).
 */

import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface FlightSummary {
  id: string
  airline: string
  airline_logo?: string
  flight_number: string
  origin_code: string
  origin_city?: string
  destination_code: string
  destination_city?: string
  departure_time: string
  arrival_time: string
  duration_minutes: number
  stops: number
  stop_cities?: string[]
  price: number
  cabin_class?: string
  deal_label?: 'cheapest' | 'deal' | 'expensive' | null
  bookmarked?: boolean
}

function fmtPrice(value: number): string {
  return `$${Math.round(value).toLocaleString()}`
}

function fmtDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

function fmtTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

function fmtDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

const DEAL_THEME: Record<
  NonNullable<FlightSummary['deal_label']>,
  { bg: string; text: string; ring: string; label: string }
> = {
  cheapest: {
    get bg() {
      return getClassMap().bgColor('cheapest-light')
    },
    get text() {
      return getClassMap().textColor('cheapest')
    },
    get ring() {
      return getClassMap().ringColor('cheapest', 30)
    },
    label: 'Cheapest',
  },
  deal: {
    get bg() {
      return getClassMap().bgColor('deal-light')
    },
    get text() {
      return getClassMap().textColor('deal')
    },
    get ring() {
      return getClassMap().ringColor('deal', 30)
    },
    label: 'Deal',
  },
  expensive: {
    get bg() {
      return getClassMap().bgColor('expensive-light')
    },
    get text() {
      return getClassMap().textColor('expensive')
    },
    get ring() {
      return getClassMap().ringColor('expensive', 30)
    },
    label: 'Expensive',
  },
}

export function FlightResultCard({
  flight,
  passengers = 1,
  onToggleBookmark,
}: {
  flight: FlightSummary
  passengers?: number
  onToggleBookmark?: (id: string) => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const dealTheme = flight.deal_label ? DEAL_THEME[flight.deal_label] : null
  const stopsLabel =
    flight.stops === 0
      ? t('flightResultCard.nonstop', {}, { defaultValue: 'Nonstop' })
      : flight.stops === 1
        ? t('flightResultCard.oneStop', {}, { defaultValue: '1 stop' })
        : t(
            'flightResultCard.multiStop',
            { count: flight.stops },
            { defaultValue: '{{count}} stops' },
          )

  return (
    <article
      className={cm.cn(
        'group',
        cm.position('relative'),
        cm.bgColor('surface'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        cm.ring(1),
        cm.ringColor('outline-variant', 40),
        cm.overflow('hidden'),
      )}
    >
      {dealTheme ? (
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('left', 3),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.cornerRadius('full'),
            cm.ring(1),
            dealTheme.bg,
            dealTheme.text,
            dealTheme.ring,
          )}
        >
          {t(`flightResultCard.deal.${flight.deal_label}`, {}, { defaultValue: dealTheme.label })}
        </span>
      ) : null}

      {onToggleBookmark ? (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onToggleBookmark(flight.id)
          }}
          className={cm.cn(
            cm.w(9),
            cm.h(9),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('right', 3),
            cm.bgColor('surface-container-low'),
            cm.ring(1),
            cm.ringColor('outline-variant', 60),
            cm.when({ on: 'hover' }).scale(110),
            cm.transition('transform'),
          )}
          aria-label={t('flightResultCard.bookmarkAria', {}, { defaultValue: 'Save flight' })}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textColor('accent'), cm.textSize('lg'))}
            style={{ fontVariationSettings: flight.bookmarked ? "'FILL' 1" : "'FILL' 0" }}
            aria-hidden="true"
          >
            favorite
          </span>
        </button>
      ) : null}

      <div
        className={cm.cn(
          cm.sp('p', 5),
          cm.sp('pt', dealTheme ? 12 : 5),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridTemplate([{ fr: 1.4 }, { fr: 2 }, { fr: 1 }, 'auto']),
          cm.gap(6),
          cm.alignItems('center'),
        )}
      >
        {/* Airline */}
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(10),
              cm.h(10),
              cm.cornerRadius('lg'),
              cm.bgColor('primary', 10),
              cm.textColor('primary'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.ring(1),
              cm.ringColor('primary', 20),
              cm.textSize('sm'),
            )}
            aria-hidden="true"
          >
            {flight.airline_logo ? (
              <img
                src={flight.airline_logo}
                alt=""
                className={cm.cn(
                  cm.w('full'),
                  cm.h('full'),
                  cm.cornerRadius('lg'),
                  cm.objectFit('cover'),
                )}
              />
            ) : (
              flight.airline.slice(0, 2).toUpperCase()
            )}
          </span>
          <div className={cm.minW(0)}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
                cm.textTruncate,
              )}
            >
              {flight.airline}
            </p>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.textTruncate,
              )}
            >
              {flight.flight_number}
              {flight.cabin_class
                ? ` · ${t(`flightResultCard.cabin.${flight.cabin_class}`, {}, { defaultValue: flight.cabin_class.replace('_', ' ') })}`
                : ''}
            </p>
          </div>
        </div>

        {/* Route + times */}
        <div className={cm.flex({ align: 'center', gap: 'md' })}>
          <div className={cm.textAlign('center')}>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('bold'),
                cm.tabularNumbers,
                cm.lineHeight('none'),
              )}
            >
              {fmtTime(flight.departure_time)}
            </p>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mt', 1),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {flight.origin_code}
            </p>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 1),
                cm.textColor('on-surface-variant'),
                cm.tabularNumbers,
              )}
            >
              {fmtDate(flight.departure_time)}
            </p>
          </div>
          <div className={cm.cn(cm.flexFactor(1), cm.position('relative'))}>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0, 'x'),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.borderWidth(2, 'top'),
                cm.borderStyle('dashed'),
                cm.borderColor('outline'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', 0),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.w(2),
                cm.h(2),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', 0),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.w(2),
                cm.h(2),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
              )}
              aria-hidden="true"
            />
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.position('relative'),
                cm.textAlign('center'),
                cm.bgColor('surface'),
                cm.sp('px', 2),
                cm.sp('mx', 'auto'),
                cm.w('fit'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                flight.stops === 0 ? cm.textColor('nonstop') : cm.textColor('layover'),
              )}
            >
              {stopsLabel}
              {flight.stops > 0 && flight.stop_cities && flight.stop_cities.length > 0
                ? ` · ${flight.stop_cities.join(', ')}`
                : ''}
            </p>
          </div>
          <div className={cm.textAlign('center')}>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('bold'),
                cm.tabularNumbers,
                cm.lineHeight('none'),
              )}
            >
              {fmtTime(flight.arrival_time)}
            </p>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mt', 1),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {flight.destination_code}
            </p>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 1),
                cm.textColor('on-surface-variant'),
                cm.tabularNumbers,
              )}
            >
              {fmtDate(flight.arrival_time)}
            </p>
          </div>
        </div>

        {/* Duration */}
        <div className={cm.cn(cm.textAlign('center'), cm.when({ from: 'md' }).textAlign('left'))}>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.tabularNumbers,
              cm.textColor('on-surface'),
            )}
            style={{ fontFamily: '"DM Mono", SFMono-Regular, Menlo, monospace' }}
          >
            {fmtDuration(flight.duration_minutes)}
          </p>
          <p
            className={cm.cn(cm.textSize('xs'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t('flightResultCard.totalLabel', {}, { defaultValue: 'Total time' })}
          </p>
        </div>

        {/* Price + CTA */}
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'end', gap: 'xs' }),
            cm.flexShrink(0),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('bold'),
              cm.tabularNumbers,
              cm.lineHeight('none'),
              flight.deal_label === 'cheapest'
                ? cm.textColor('cheapest')
                : flight.deal_label === 'deal'
                  ? cm.textColor('deal')
                  : cm.textColor('on-surface'),
            )}
          >
            {fmtPrice(flight.price)}
          </p>
          <Link
            to={`/flight/${flight.id}?passengers=${passengers}`}
            onClick={() => {
              void track({
                name: 'flight.selected',
                properties: {
                  flight_id: flight.id,
                  airline: flight.airline,
                  origin: flight.origin_code,
                  destination: flight.destination_code,
                  price: flight.price,
                },
              })
            }}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.cornerRadius('full'),
              cm.bgColor('accent'),
              cm.textColor('on-accent'),
              cm.when({ on: 'hover' }).bgColor('accent', 90),
              cm.transition('colors'),
              cm.shadow('sm'),
            )}
          >
            {t('flightResultCard.select', {}, { defaultValue: 'Select' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </div>
    </article>
  )
}
