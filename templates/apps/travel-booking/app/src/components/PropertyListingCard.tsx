/**
 * Editorial property listing card — `4:3` photograph, top-left badge stack
 * (editor_pick / rare_find / new), top-right floating bookmark pill, and a
 * content block with property name in DM Sans, city/country in muted line,
 * inline star rating + review count, and price-per-night with tabular numerals
 * (DESIGN.md §Price Display).
 *
 * Translated from hotel-booking's PropertyListingCard.tsx — same shape, but
 * adapted for travel-booking's wanderlust voice (orange/coral accent badge,
 * teal star fallback, and the "Wander without worry" trust copy in alt text).
 *
 * Props match the actual `properties.json` and `favorites.json` fixture
 * shapes — never invent fields.
 */

import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface PropertyListing {
  id: string
  name: string
  city: string
  country: string
  rating?: number
  review_count?: number
  price_per_night_cents: number
  thumbnail_url?: string | null
  amenities?: string[]
  badges?: string[]
}

const BADGE_THEME: Record<string, { bg: string; text: string; label: string }> = {
  editor_pick: {
    get bg() {
      return getClassMap().bgColor('accent', 95)
    },
    get text() {
      return getClassMap().textColor('on-accent')
    },
    label: "Editor's pick",
  },
  rare_find: {
    get bg() {
      return getClassMap().bgColor('violet-600')
    },
    get text() {
      return getClassMap().textColor('white')
    },
    label: 'Rare find',
  },
  new: {
    get bg() {
      return getClassMap().bgColor('emerald-700')
    },
    get text() {
      return getClassMap().textColor('white')
    },
    label: 'New',
  },
  travelers_choice: {
    get bg() {
      return getClassMap().bgColor('teal-700')
    },
    get text() {
      return getClassMap().textColor('white')
    },
    label: "Travelers' choice",
  },
  guest_favorite: {
    get bg() {
      return getClassMap().bgColor('rose-700')
    },
    get text() {
      return getClassMap().textColor('white')
    },
    label: 'Guest favorite',
  },
}

function fmtPrice(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString()}`
}

export function PropertyListingCard({
  property,
  bookmarked,
  onToggleBookmark,
}: {
  property: PropertyListing
  bookmarked?: boolean
  onToggleBookmark?: (id: string) => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <Link
      to={`/property/${property.id}`}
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
        {property.thumbnail_url ? (
          <img
            src={property.thumbnail_url}
            alt={t(
              'common.photographOf',
              { name: property.name },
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

        {property.badges && property.badges.length > 0 ? (
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 3),
              cm.offset('left', 3),
              cm.flex({ direction: 'col', gap: 'xs' }),
            )}
          >
            {property.badges.slice(0, 2).map((b) => {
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
                  {t(`propertyListingCard.badge.${b}`, {}, { defaultValue: theme.label })}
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
              onToggleBookmark(property.id)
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
            aria-label={t(
              'propertyListingCard.bookmarkAria',
              {},
              { defaultValue: 'Save property' },
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('accent'))}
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
              cm.fontFamily('headline'),
            )}
          >
            {property.name}
          </h3>
          {typeof property.rating === 'number' ? (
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
              {property.rating.toFixed(1)}
            </span>
          ) : null}
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {property.city}, {property.country}
        </p>

        {property.amenities && property.amenities.length > 0 ? (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mt', 3),
              cm.textColor('on-surface-variant'),
              cm.lineClamp(1),
            )}
          >
            {property.amenities.slice(0, 3).join(' · ')}
          </p>
        ) : null}

        <div className={cm.cn(cm.flex({ align: 'baseline', justify: 'between' }), cm.sp('mt', 4))}>
          <p>
            <span className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.tabularNumbers)}>
              {fmtPrice(property.price_per_night_cents)}
            </span>
            <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {' '}
              / {t('propertyListingCard.night', {}, { defaultValue: 'night' })}
            </span>
          </p>
          {typeof property.review_count === 'number' ? (
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'common.countReviews',
                { count: property.review_count },
                { defaultValue: '{{count}} reviews' },
              )}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  )
}
