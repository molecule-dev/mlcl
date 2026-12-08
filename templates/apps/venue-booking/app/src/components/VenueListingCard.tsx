/**
 * Editorial venue listing card — `4:3` photograph, top-left badge stack
 * (instant_book / superhost / editor_pick / rare_find / new), top-right
 * floating bookmark heart, content block with venue name in DM Sans bold,
 * city · neighborhood · capacity, inline rating, and a price block
 * showing hourly OR daily (per DESIGN.md "never both simultaneously").
 *
 * Translated from hotel-booking's PropertyListingCard.tsx — same hover-
 * lift treatment, with venue-bookings-specific badges, capacity meta,
 * and dual-unit pricing where the unit color differentiates per/hour vs
 * per/day per DESIGN.md.
 *
 * Props match the venues.json + favorites.json fixture shapes.
 */

import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type RateKind = 'hour' | 'day'

export interface VenueListing {
  id: string
  venue_id?: string
  name: string
  subtitle?: string
  city: string
  neighborhood?: string
  country?: string
  venue_type?: string
  capacity?: number
  rating?: number
  review_count?: number
  rate_kind?: RateKind
  rate_unit_cents?: number
  hourly_rate_cents?: number | null
  daily_rate_cents?: number | null
  thumbnail_url?: string | null
  amenities?: string[]
  badges?: string[]
  instant_book?: boolean
  superhost?: boolean
}

const BADGE_THEME: Record<string, { bg: string; text: string; label: string }> = {
  editor_pick: {
    get bg() {
      return getClassMap().bgColor('accent', 95)
    },
    get text() {
      return getClassMap().textColor('on-primary')
    },
    label: "Editor's pick",
  },
  rare_find: {
    get bg() {
      return getClassMap().bgColor('warning-container')
    },
    get text() {
      return getClassMap().textColor('on-warning-container')
    },
    label: 'Rare find',
  },
  new: {
    get bg() {
      return getClassMap().bgColor('success-container')
    },
    get text() {
      return getClassMap().textColor('on-success-container')
    },
    label: 'New',
  },
  instant_book: {
    get bg() {
      return getClassMap().bgColor('info-container')
    },
    get text() {
      return getClassMap().textColor('on-info-container')
    },
    label: 'Instant book',
  },
  superhost: {
    get bg() {
      return getClassMap().bgColor('secondary-container')
    },
    get text() {
      return getClassMap().textColor('on-secondary-container')
    },
    label: 'Superhost',
  },
}

function fmtPrice(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString()}`
}

function getRate(v: VenueListing): { kind: RateKind; cents: number } | null {
  if (v.rate_kind && typeof v.rate_unit_cents === 'number') {
    return { kind: v.rate_kind, cents: v.rate_unit_cents }
  }
  if (typeof v.hourly_rate_cents === 'number' && v.hourly_rate_cents > 0) {
    return { kind: 'hour', cents: v.hourly_rate_cents }
  }
  if (typeof v.daily_rate_cents === 'number' && v.daily_rate_cents > 0) {
    return { kind: 'day', cents: v.daily_rate_cents }
  }
  return null
}

export function VenueListingCard({
  venue,
  bookmarked,
  onToggleBookmark,
  href,
}: {
  venue: VenueListing
  bookmarked?: boolean
  onToggleBookmark?: (id: string) => void
  href?: string
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const rate = getRate(venue)
  const target = href ?? `/venue/${venue.venue_id ?? venue.id}`

  const badgeStack: string[] = []
  if (venue.instant_book) badgeStack.push('instant_book')
  if (venue.superhost) badgeStack.push('superhost')
  for (const b of venue.badges ?? []) {
    if (badgeStack.length >= 2) break
    if (!badgeStack.includes(b)) badgeStack.push(b)
  }

  return (
    <Link
      to={target}
      className={cm.cn(
        'group',
        cm.position('relative'),
        cm.display('block'),
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('xl'),
        cm.transition('all'),
        cm.when({ on: 'hover' }).translateY(-0.5),
      )}
    >
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.aspectRatio([4, 3]),
          cm.overflow('hidden'),
          cm.bgColor('surface-variant'),
        )}
      >
        {venue.thumbnail_url ? (
          <img
            src={venue.thumbnail_url}
            alt={t(
              'common.photographOf',
              { name: venue.name },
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

        {badgeStack.length > 0 ? (
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 3),
              cm.offset('left', 3),
              cm.flex({ direction: 'col', gap: 'xs' }),
            )}
          >
            {badgeStack.slice(0, 2).map((b) => {
              const theme = BADGE_THEME[b] ?? {
                bg: cm.bgColor('primary'),
                text: cm.textColor('on-primary'),
                label: b,
              }
              return (
                <span
                  key={b}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.cornerRadius('full'),
                    cm.backdropBlur('md'),
                    theme.bg,
                    theme.text,
                  )}
                >
                  {t(`venueListingCard.badge.${b}`, {}, { defaultValue: theme.label })}
                </span>
              )
            })}
          </div>
        ) : null}

        {onToggleBookmark ? (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onToggleBookmark(venue.venue_id ?? venue.id)
            }}
            className={cm.cn(
              cm.w(10),
              cm.h(10),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('top', 3),
              cm.offset('right', 3),
              cm.bgColor('surface', 95),
              cm.shadow('sm'),
              cm.when({ on: 'hover' }).scale(110),
              cm.transition('transform'),
            )}
            aria-label={t('venueListingCard.bookmarkAria', {}, { defaultValue: 'Save venue' })}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
              style={{ fontVariationSettings: bookmarked ? "'FILL' 1" : "'FILL' 0" }}
              aria-hidden="true"
            >
              favorite
            </span>
          </button>
        ) : null}
      </div>

      <div className={cm.sp('p', 5)}>
        <div className={cm.cn(cm.flex({ align: 'start', justify: 'between', gap: 'sm' }))}>
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.lineHeight('tight'),
              cm.textTruncate,
            )}
            style={{ fontFamily: '"DM Sans", system-ui, sans-serif' }}
          >
            {venue.name}
          </h3>
          {typeof venue.rating === 'number' ? (
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.flexShrink(0),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.textColor('warning'))}
                aria-hidden="true"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                star
              </span>
              {venue.rating.toFixed(1)}
              {typeof venue.review_count === 'number' ? (
                <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  ({venue.review_count})
                </span>
              ) : null}
            </span>
          ) : null}
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {venue.neighborhood ? `${venue.neighborhood} · ${venue.city}` : venue.city}
          {typeof venue.capacity === 'number'
            ? ` · ${t('venueListingCard.capacity', { count: venue.capacity }, { defaultValue: 'up to {{count}} guests' })}`
            : null}
        </p>

        {venue.amenities && venue.amenities.length > 0 ? (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mt', 3),
              cm.textColor('on-surface-variant'),
              cm.lineClamp(1),
            )}
          >
            {venue.amenities.slice(0, 3).join(' · ')}
          </p>
        ) : null}

        <div className={cm.cn(cm.flex({ align: 'baseline', justify: 'between' }), cm.sp('mt', 4))}>
          {rate ? (
            <p>
              <span className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.tabularNumbers)}>
                {fmtPrice(rate.cents)}
              </span>
              <span
                className={cm.cn(
                  cm.sp('ml', 1),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  rate.kind === 'hour' ? cm.textColor('indigo-600') : cm.textColor('violet-600'),
                )}
              >
                {rate.kind === 'hour'
                  ? t('venueListingCard.perHour', {}, { defaultValue: '/hr' })
                  : t('venueListingCard.perDay', {}, { defaultValue: '/day' })}
              </span>
            </p>
          ) : (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('venueListingCard.priceOnRequest', {}, { defaultValue: 'Price on request' })}
            </p>
          )}
          {venue.venue_type ? (
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                /* text-primary-dark — text-primary on the 10% primary tint
                   composites to 4.48:1 (axe color-contrast serious);
                   #1a3a35 on that tint is 10.86:1. */
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.cornerRadius('md'),
                cm.bgColor('primary', 10),
                cm.textColor('primary-dark'),
              )}
            >
              {t(
                `venueListingCard.type.${venue.venue_type}`,
                {},
                { defaultValue: venue.venue_type },
              )}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  )
}
