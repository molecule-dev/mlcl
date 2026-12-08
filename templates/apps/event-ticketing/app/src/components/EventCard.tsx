import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Event grid card — 16:9 cover image with stacked rose date badge in the
 * top-left corner (per DESIGN.md "Event Card" recipe), category chip in
 * the top-right, gradient overlay, body with title + venue + price.
 *
 * Translated from auction-platform's AuctionCard.tsx — same image-first
 * card anatomy, with violet/rose ticketing palette and a stacked date
 * badge in place of the "bid count" chip.
 */
export interface EventSummary {
  id: string
  title: string
  category: string
  start_date: string
  start_time?: string
  venue_name: string
  city: string
  cover_image?: string
  min_price?: number
  is_free?: boolean
  is_sold_out?: boolean
  tickets_sold?: number
}

interface EventCardProps {
  event: EventSummary
  variant?: 'default' | 'compact'
}

function fmtPrice(cents?: number): string {
  if (typeof cents !== 'number') return '—'
  return `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
}

function dateParts(iso: string): { month: string; day: string; weekday: string } {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return { month: '—', day: '—', weekday: '' }
  return {
    month: d.toLocaleDateString(undefined, { month: 'short' }).toUpperCase(),
    day: String(d.getDate()).padStart(2, '0'),
    weekday: d.toLocaleDateString(undefined, { weekday: 'short' }).toUpperCase(),
  }
}

export function EventCard({ event, variant = 'default' }: EventCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { month, day, weekday } = dateParts(event.start_date)
  const compact = variant === 'compact'
  const placeholder = !event.cover_image

  return (
    <Link
      to={`/events/${event.id}`}
      className={cm.cn(
        'group',
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.bgColor('surface'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.aspectRatio([16, 9]),
          cm.bgColor('surface-container'),
          cm.overflow('hidden'),
        )}
      >
        {placeholder ? (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w('full'),
              cm.h('full'),
            )}
            aria-hidden="true"
            style={{
              background:
                'linear-gradient(135deg, var(--color-background-tertiary), var(--color-border-secondary))',
            }}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('7xl'), cm.textColor('primary', 50))}
            >
              festival
            </span>
          </div>
        ) : (
          <img
            src={event.cover_image}
            alt={event.title}
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.w('full'),
              cm.h('full'),
              cm.objectFit('cover'),
              cm.when({ group: 'hover' }).scale(105),
              cm.transition('transform'),
              cm.duration(500),
            )}
          />
        )}

        {/* Bottom darken gradient */}
        <div
          className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
          aria-hidden="true"
          style={{ background: 'linear-gradient(180deg, transparent 40%, rgba(30,10,60,0.7))' }}
        />

        {/* Stacked rose date badge */}
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('left', 3),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.cornerRadius('xl'),
            cm.textColor('white'),
            cm.textAlign('center'),
          )}
          style={{
            background: 'linear-gradient(135deg, var(--color-accent), var(--color-accent-dark))',
            boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--color-accent) 45%, transparent)',
          }}
        >
          <div
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.lineHeight('none'),
              cm.opacity(90),
            )}
          >
            {month}
          </div>
          <div
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.lineHeight('none'),
              cm.sp('mt', 0.5),
            )}
          >
            {day}
          </div>
        </div>

        {/* Category chip */}
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('right', 3),
            cm.sp('px', 2.5),
            cm.sp('py', 1),
            cm.cornerRadius('md'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.shadow('sm'),
          )}
          style={{ background: 'rgba(255,255,255,0.92)', color: 'var(--color-primary-dark)' }}
        >
          {event.category}
        </div>

        {/* Sold-out overlay */}
        {event.is_sold_out ? (
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(3, 'x'),
              cm.offset('bottom', 3),
              cm.sp('px', 3),
              cm.sp('py', 1.5),
              cm.cornerRadius('md'),
              cm.textAlign('center'),
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white'),
              cm.shadow('md'),
            )}
            style={{ background: 'var(--color-error)' }}
          >
            {t('eventCard.soldOut', {}, { defaultValue: 'Sold out' })}
          </div>
        ) : null}
      </div>

      <div className={cm.cn(cm.sp('p', compact ? 4 : 5), cm.stack(2))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {weekday} {event.start_time ? `· ${event.start_time}` : null}
        </p>
        <h3
          className={cm.cn(
            cm.textSize(compact ? 'base' : 'lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.lineHeight('snug'),
            cm.lineClamp(2),
            cm.textColor('on-surface'),
          )}
        >
          {event.title}
        </h3>
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.lineClamp(1))}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'), cm.verticalAlign('text-bottom'))}
            aria-hidden="true"
          >
            place
          </span>{' '}
          {event.venue_name} · {event.city}
        </p>
        <div
          className={cm.cn(
            cm.flex({ align: 'baseline', justify: 'between' }),
            cm.sp('pt', 2),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {event.is_free
              ? t('eventCard.priceFree', {}, { defaultValue: 'Free entry' })
              : t('eventCard.priceFrom', {}, { defaultValue: 'From' })}
          </span>
          {!event.is_free ? (
            <span
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.letterSpacing('tight'),
              )}
              style={{ color: 'var(--color-primary)' }}
            >
              {fmtPrice(event.min_price)}
            </span>
          ) : (
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('widest'),
                cm.textTransform('uppercase'),
              )}
              style={{ color: 'var(--color-success)' }}
            >
              {t('eventCard.rsvp', {}, { defaultValue: 'RSVP' })}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}

export default EventCard
