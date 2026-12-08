/**
 * Editorial restaurant listing card — `16:10` photograph (DESIGN.md
 * mandated aspect for cards), top-left badge stack (editor_pick /
 * trending / new), top-right circular bookmark button, distance pill
 * bottom-left of the image, and a content block with restaurant name in
 * serif, cuisine + neighborhood in a muted line, and an inline star
 * rating + price level row.
 *
 * Translated from hotel-booking's PropertyListingCard.tsx — same hover
 * lift, same badge slot, but tuned for restaurants: image aspect bumped
 * to `16:10` (per DESIGN.md), rating row uses Morsel's StarRating
 * primitive (saffron-gold), price uses the four-glyph PriceLevel.
 *
 * Props mirror the shape that `mlcl/templates/apps/restaurant-review/api/handlers/restaurants/list.ts`
 * is expected to return — never invent fields beyond the documented
 * resource interface.
 */

import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PriceLevel } from './PriceLevel.js'
import { StarRating } from './StarRating.js'

export interface RestaurantSummary {
  id: string
  name: string
  cuisine: string
  neighborhood: string
  city?: string
  rating?: number
  review_count?: number
  price_level?: number
  thumbnail_url?: string | null
  distance_km?: number | null
  badges?: string[]
  open_now?: boolean
}

const BADGE_THEME: Record<string, { bg: string; text: string; label: string }> = {
  /* text-on-primary (white) on the gold accent was 2.38:1 (fail) — the theme's
     documented pairing for gold is the dark ink on-secondary (#1a0d00 = 8.03:1). */
  editor_pick: {
    get bg() {
      return getClassMap().bgColor('accent')
    },
    get text() {
      return getClassMap().textColor('on-secondary')
    },
    label: "Editor's pick",
  },
  trending: {
    get bg() {
      return getClassMap().bgColor('primary')
    },
    get text() {
      return getClassMap().textColor('white')
    },
    label: 'Trending',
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
  hidden_gem: {
    get bg() {
      return getClassMap().bgColor('amber-700')
    },
    get text() {
      return getClassMap().textColor('white')
    },
    label: 'Hidden gem',
  },
  michelin: {
    get bg() {
      return getClassMap().bgColor('rose-700')
    },
    get text() {
      return getClassMap().textColor('white')
    },
    label: 'Michelin',
  },
}

export function RestaurantListingCard({
  restaurant,
  bookmarked,
  onToggleBookmark,
}: {
  restaurant: RestaurantSummary
  bookmarked?: boolean
  onToggleBookmark?: (id: string) => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <Link
      to={`/restaurants/${restaurant.id}`}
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
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
      )}
    >
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.aspectRatio([16, 10]),
          cm.overflow('hidden'),
          cm.bgColor('surface-variant'),
        )}
      >
        {restaurant.thumbnail_url ? (
          <img
            src={restaurant.thumbnail_url}
            alt={t(
              'common.photographOf',
              { name: restaurant.name },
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
        ) : (
          <div
            className={cm.cn(
              cm.w('full'),
              cm.h('full'),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.bgColor('surface-variant'),
              cm.textColor('on-surface-variant', 40),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'))} aria-hidden="true">
              restaurant
            </span>
          </div>
        )}

        {restaurant.badges && restaurant.badges.length > 0 ? (
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 3),
              cm.offset('left', 3),
              cm.flex({ direction: 'col', gap: 'xs' }),
            )}
          >
            {restaurant.badges.slice(0, 2).map((b) => {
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
                    cm.shadow('sm'),
                    theme.bg,
                    theme.text,
                  )}
                >
                  {t(`restaurantListingCard.badge.${b}`, {}, { defaultValue: theme.label })}
                </span>
              )
            })}
          </div>
        ) : null}

        {typeof restaurant.distance_km === 'number' ? (
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.position('absolute'),
              cm.offset('bottom', 3),
              cm.offset('left', 3),
              cm.cornerRadius('full'),
              cm.bgColor('foreground', 60),
              cm.textColor('white'),
              cm.backdropBlur('md'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
              near_me
            </span>
            {t(
              'restaurantListingCard.distance',
              { km: restaurant.distance_km.toFixed(1) },
              { defaultValue: '{{km}} km' },
            )}
          </span>
        ) : null}

        {onToggleBookmark ? (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onToggleBookmark(restaurant.id)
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
              'restaurantListingCard.bookmarkAria',
              {},
              { defaultValue: 'Save restaurant' },
            )}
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
              cm.textSize('xl'),
              cm.lineHeight('tight'),
              cm.textTruncate,
              cm.textColor('on-surface'),
            )}
            style={{ fontFamily: '"DM Serif Display", Georgia, serif', fontWeight: 400 }}
          >
            {restaurant.name}
          </h3>
          {restaurant.open_now !== undefined ? (
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('py', 0.5),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.cornerRadius('full'),
                cm.whiteSpace('nowrap'),
                cm.flexShrink(0),
                restaurant.open_now
                  ? cm.cn(cm.textColor('success'), cm.bgColor('success-light'))
                  : cm.cn(cm.textColor('on-surface-variant'), cm.bgColor('surface-container')),
              )}
            >
              {restaurant.open_now
                ? t('common.open', {}, { defaultValue: 'Open' })
                : t('restaurantListingCard.closed', {}, { defaultValue: 'Closed' })}
            </span>
          ) : null}
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {restaurant.cuisine} · {restaurant.neighborhood}
          {restaurant.city ? `, ${restaurant.city}` : ''}
        </p>

        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
            cm.sp('mt', 4),
          )}
        >
          {typeof restaurant.rating === 'number' ? (
            <StarRating value={restaurant.rating} reviewCount={restaurant.review_count} size="sm" />
          ) : (
            <span
              className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.italic)}
            >
              {t('restaurantListingCard.noRating', {}, { defaultValue: 'No reviews yet' })}
            </span>
          )}
          {typeof restaurant.price_level === 'number' ? (
            <PriceLevel level={restaurant.price_level} size="sm" />
          ) : null}
        </div>
      </div>
    </Link>
  )
}
