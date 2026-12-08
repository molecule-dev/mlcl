import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'

export interface EventTypeRow {
  id: string
  name: string
  slug: string
  duration_minutes: number
  description?: string | null
  location?: string | null
  color?: string | null
  active: boolean
}

interface EventTypeCardProps {
  eventType: EventTypeRow
  /** Optional bookings-this-week count for the footer pill. */
  bookingsThisWeek?: number
}

/**
 * Bookable event-type card — colored top accent bar (DESIGN.md booking
 * card style: 4-px left accent colored by status), 3xl extrabold duration,
 * editorial slug + share row, frosted-pill status indicator.
 *
 * Translated from project-management's KpiCard.tsx (top-accent + KPI
 * pattern) crossed with crm/StatsRow visual treatment.
 */
export function EventTypeCard({ eventType, bookingsThisWeek }: EventTypeCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const accent = eventType.color || BRAND_COLOR

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.flex({ direction: 'col' }),
        cm.gap(5),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.borderWidth(4, 'top'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
      )}
      style={{ borderTopColor: accent }}
    >
      <div className={cm.flex({ justify: 'between', align: 'start' })}>
        <div
          className={cm.cn(
            cm.sp('p', 3),
            cm.roundedFull,
            cm.flex({ align: 'center', justify: 'center' }),
            cm.shadow('sm'),
          )}
          style={{
            backgroundColor: `color-mix(in srgb, ${accent} 12%, transparent)`,
            color: accent,
          }}
        >
          <span
            className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            event
          </span>
        </div>
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.roundedFull,
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            eventType.active
              ? cm.cn(cm.bgColor('success-container'), cm.textColor('on-success-container'))
              : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
          )}
        >
          {eventType.active
            ? t('status.active', {}, { defaultValue: 'Active' })
            : t('status.paused', {}, { defaultValue: 'Paused' })}
        </span>
      </div>

      <div className={cm.stack(2)}>
        <h3
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {eventType.name}
        </h3>
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.lineClamp(2))}
        >
          {eventType.description ||
            t(
              'eventTypeCard.noDescription',
              {},
              { defaultValue: 'A clean meeting slot — share the link to start booking.' },
            )}
        </p>
      </div>

      <div className={cm.flex({ align: 'end', justify: 'between' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.duration', {}, { defaultValue: 'Duration' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.textColor('on-surface'),
              cm.tabularNumbers,
            )}
          >
            {t(
              'common.minutesMin',
              { minutes: eventType.duration_minutes },
              { defaultValue: '{{minutes}} min' },
            )}
          </p>
        </div>
        {typeof bookingsThisWeek === 'number' ? (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'eventTypeCard.bookingsThisWeek',
              { count: bookingsThisWeek },
              { defaultValue: '{{count}} this week' },
            )}
          </p>
        ) : null}
      </div>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('pt', 4),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontFamily('mono'),
            cm.textColor('on-surface-variant'),
            cm.textTruncate,
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            link
          </span>
          /book/{eventType.slug}
        </span>
        <Link
          to={`/event-types/${eventType.id}`}
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('eventTypeCard.editLink', {}, { defaultValue: 'Edit →' })}
        </Link>
      </div>
    </div>
  )
}

export default EventTypeCard
