import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { PropertyListingCard } from '../components/PropertyListingCard.js'
import { unwrapList } from '../lib/unwrap.js'

interface Property {
  id: string
  name: string
  city: string
  country: string
  rating: number
  review_count: number
  price_per_night_cents: number
  thumbnail_url?: string | null
  amenities?: string[]
  badges?: string[]
}

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'price_asc', label: 'Price: low → high' },
  { value: 'price_desc', label: 'Price: high → low' },
  { value: 'rating', label: 'Top rated' },
] as const

const PRICE_FILTERS = [
  { value: 'all', min: 0, max: Infinity, label: 'Any price' },
  { value: 'low', min: 0, max: 25000, label: 'Under $250' },
  { value: 'mid', min: 25000, max: 50000, label: '$250 – $500' },
  { value: 'high', min: 50000, max: Infinity, label: '$500+' },
] as const

const AMENITY_FILTERS = [
  'Pool',
  'Spa',
  'Restaurant',
  'Free Wi-Fi',
  'Pet friendly',
  'Concierge',
] as const

function fmtPrice(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString()}`
}

export function SearchResults() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [params] = useSearchParams()

  const listRoute = useListRoute({ filters: { q: {} } })
  const navigate = useNavigate()
  const http = useHttpClient()
  const isAuthenticated = useIsAuthenticated()
  const q = listRoute.filters.q ?? ''
  const guests = params.get('guests') ?? '2'
  const checkIn = params.get('check_in') ?? ''
  const checkOut = params.get('check_out') ?? ''

  const [properties, setProperties] = useState<Property[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set())
  const [sort, setSort] = useState<(typeof SORT_OPTIONS)[number]['value']>('recommended')
  const [priceFilter, setPriceFilter] = useState<(typeof PRICE_FILTERS)[number]['value']>('all')
  const [amenityFilters, setAmenityFilters] = useState<Set<string>>(new Set())
  const [activeId, setActiveId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    const propUrl = q ? `/api/properties?q=${encodeURIComponent(q)}` : '/api/properties'
    // Favorites load only when there is a session — an anonymous visitor
    // must not fire /api/favorites (the 401 logs a console error for a
    // request the user never asked for). Logging in re-runs the effect.
    const favorites = isAuthenticated
      ? http.get('/api/favorites').catch(() => null)
      : Promise.resolve(null)
    Promise.all([http.get(propUrl).catch(() => null), favorites])
      .then(([pRes, fRes]) => {
        if (cancelled) return
        setProperties(unwrapList<Property>(pRes))
        const favs = unwrapList<{ property_id: string }>(fRes)
        setBookmarks(new Set(favs.map((f) => f.property_id)))
      })
      .catch(() => {
        if (cancelled) return
        setError(t('searchResults.loadError', {}, { defaultValue: 'Failed to load properties.' }))
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t, q, isAuthenticated])

  const visible = useMemo(() => {
    // Tokenize so "City, Country" queries (e.g. from the landing page's
    // featured-destination cards) match "… City Country" haystacks.
    const queryTokens = q
      .toLowerCase()
      .split(/[\s,]+/)
      .filter(Boolean)
    const priceConfig = PRICE_FILTERS.find((p) => p.value === priceFilter) ?? PRICE_FILTERS[0]
    let list = properties.filter((p) => {
      if (queryTokens.length > 0) {
        const haystack = `${p.name} ${p.city} ${p.country}`.toLowerCase()
        if (!queryTokens.every((token) => haystack.includes(token))) return false
      }
      if (p.price_per_night_cents < priceConfig.min || p.price_per_night_cents >= priceConfig.max)
        return false
      if (amenityFilters.size > 0) {
        const have = new Set(p.amenities ?? [])
        for (const a of amenityFilters) if (!have.has(a)) return false
      }
      return true
    })
    if (sort === 'price_asc')
      list = list.slice().sort((a, b) => a.price_per_night_cents - b.price_per_night_cents)
    else if (sort === 'price_desc')
      list = list.slice().sort((a, b) => b.price_per_night_cents - a.price_per_night_cents)
    else if (sort === 'rating') list = list.slice().sort((a, b) => b.rating - a.rating)
    return list
  }, [properties, q, priceFilter, amenityFilters, sort])

  const toggleBookmark = (id: string) => {
    if (!isAuthenticated) {
      // Anonymous hearts go to login — a POST would 401 anyway.
      navigate('/login')
      return
    }
    const wasBookmarked = bookmarks.has(id)
    setBookmarks((prev) => {
      const next = new Set(prev)
      if (wasBookmarked) next.delete(id)
      else next.add(id)
      return next
    })
    const request = wasBookmarked
      ? http.delete(`/api/favorites/${id}`)
      : http.post('/api/favorites', { property_id: id })
    request
      .then(() => {
        void track({
          name: wasBookmarked ? 'favorite.removed' : 'favorite.added',
          properties: { property_id: id },
        })
      })
      .catch((err) => {
        console.error('[SearchResults] favorite toggle failed:', err)
        setBookmarks((prev) => {
          const revert = new Set(prev)
          if (wasBookmarked) revert.add(id)
          else revert.delete(id)
          return revert
        })
      })
  }

  const toggleAmenity = (a: string) => {
    setAmenityFilters((prev) => {
      const next = new Set(prev)
      if (next.has(a)) next.delete(a)
      else next.add(a)
      return next
    })
  }

  return (
    <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      {/* Search summary header */}
      <div
        className={cm.cn(
          cm.sp('mb', 6),
          cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.25 }),
              cm.textColor('primary'),
            )}
          >
            {t('searchResults.eyebrow', {}, { defaultValue: 'Stays' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('bold'),
              cm.sp('mt', 2),
              cm.lineHeight('tight'),
            )}
            style={{ fontFamily: '"DM Serif Display", Georgia, serif', fontWeight: 400 }}
          >
            {q
              ? t('searchResults.headingForQuery', { q }, { defaultValue: 'Stays for "{{q}}"' })
              : t('searchResults.heading', {}, { defaultValue: 'Curated stays' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
          >
            {loading
              ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
              : t(
                  'searchResults.subheading',
                  { count: visible.length, guests },
                  { defaultValue: '{{count}} properties · {{guests}} guests' },
                )}
            {checkIn && checkOut ? (
              <>
                {' '}
                ·{' '}
                {t(
                  'searchResults.dates',
                  { from: checkIn, to: checkOut },
                  { defaultValue: '{{from}} → {{to}}' },
                )}
              </>
            ) : null}
          </p>
        </div>
        <label className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.textSize('sm'))}>
          <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface-variant'))}>
            {t('searchResults.sortLabel', {}, { defaultValue: 'Sort by' })}
          </span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.cornerRadius('lg'),
              cm.fontWeight('semibold'),
            )}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {t(`searchResults.sort.${o.value}`, {}, { defaultValue: o.label })}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Filter chips */}
      <div className={cm.cn(cm.sp('mb', 6), cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
        {PRICE_FILTERS.map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={() => setPriceFilter(p.value)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.flex({ align: 'center' }),
              cm.minH(10),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.transition('colors'),
              priceFilter === p.value
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                : cm.cn(
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).borderColor('primary'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                  ),
            )}
          >
            {t(`searchResults.priceFilter.${p.value}`, {}, { defaultValue: p.label })}
          </button>
        ))}
        <span
          aria-hidden="true"
          className={cm.cn(cm.h(6), cm.w('px'), cm.bgColor('outline-variant'), cm.sp('mx', 2))}
        />
        {AMENITY_FILTERS.map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => toggleAmenity(a)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.flex({ align: 'center' }),
              cm.minH(10),
              cm.cornerRadius('full'),
              cm.transition('colors'),
              amenityFilters.has(a)
                ? cm.cn(
                    cm.bgColor('accent', 20),
                    cm.textColor('primary'),
                    cm.borderWidth(),
                    cm.borderColor('accent'),
                  )
                : cm.cn(
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).borderColor('primary'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                  ),
            )}
          >
            {a}
          </button>
        ))}
      </div>

      {/* Body — list (left) + map (right) as visual peers per DESIGN.md */}
      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(8),
        )}
      >
        <div
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(7),
            cm.when({ from: 'xl' }).columnSpan(8),
          )}
        >
          {error ? (
            <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
          ) : loading ? (
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.gap(5),
              )}
            >
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className={cm.cn(
                    cm.aspectRatio([4, 3]),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container'),
                    cm.animation('pulse'),
                  )}
                />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <div
              className={cm.cn(
                cm.sp('py', 20),
                cm.textCenter,
                cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('6xl'),
                  cm.textColor('on-surface-variant'),
                )}
                aria-hidden="true"
              >
                travel_explore
              </span>
              <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
                {t('searchResults.empty', {}, { defaultValue: 'No properties match your search.' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('sm'),
                )}
              >
                {t(
                  'searchResults.emptyHint',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'Try widening your filters or removing the price ceiling — {{appName}} has stays in 14 countries.',
                  },
                )}
              </p>
            </div>
          ) : (
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.gap(5),
              )}
            >
              {visible.map((p) => (
                <div
                  key={p.id}
                  onMouseEnter={() => setActiveId(p.id)}
                  onMouseLeave={() => setActiveId(null)}
                >
                  <PropertyListingCard
                    property={p}
                    bookmarked={bookmarks.has(p.id)}
                    onToggleBookmark={toggleBookmark}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Map peer */}
        <aside
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(5),
            cm.when({ from: 'xl' }).columnSpan(4),
          )}
        >
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.aspectRatio('square'),
              cm.when({ from: 'lg' }).aspectRatio('auto'),
              cm.when({ from: 'lg' }).h({ px: 640 }),
              cm.cornerRadius('2xl'),
              cm.overflow('hidden'),
              cm.position('sticky'),
              cm.offset('top', 24),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary', 15),
              cm.gradientTo('accent', 15),
            )}
          >
            {/* Decorative grid + map placeholder */}
            <div
              className={cm.cn(cm.position('absolute'), cm.inset(0), cm.opacity(40))}
              aria-hidden="true"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(14,77,110,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(14,77,110,0.18) 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />
            {/* Pseudo pins */}
            {visible.slice(0, 8).map((p, i) => {
              const top = 12 + ((i * 73) % 76)
              const left = 8 + ((i * 47) % 80)
              const isActive = activeId === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setActiveId(p.id)
                    navigate(`/property/${p.id}`)
                  }}
                  onMouseEnter={() => setActiveId(p.id)}
                  onMouseLeave={() => setActiveId(null)}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.fontWeight('bold'),
                    cm.textSize('xs'),
                    cm.flex({ align: 'center' }),
                    cm.minH(9),
                    cm.position('absolute'),
                    cm.cornerRadius('full'),
                    cm.shadow('md'),
                    cm.transition('all'),
                    isActive
                      ? cm.cn(
                          cm.bgColor('accent'),
                          cm.textColor('on-accent'),
                          cm.scale(125),
                          cm.zIndex(20),
                        )
                      : cm.cn(
                          cm.bgColor('surface'),
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).scale(110),
                        ),
                  )}
                  style={{ top: `${top}%`, left: `${left}%` }}
                  aria-label={t(
                    'searchResults.mapPinAria',
                    { name: p.name, price: fmtPrice(p.price_per_night_cents) },
                    { defaultValue: '{{name}} — {{price}} per night' },
                  )}
                >
                  {fmtPrice(p.price_per_night_cents)}
                </button>
              )
            })}
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', 4),
                cm.offset('left', 4),
                cm.offset('right', 4),
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('p', 3),
                cm.bgColor('surface', 95),
                cm.backdropBlur('md'),
                cm.cornerRadius('xl'),
                cm.shadow('lg'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))} aria-hidden="true">
                map
              </span>
              <p className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}>
                {t(
                  'searchResults.mapHint',
                  {},
                  {
                    defaultValue:
                      'Hover a card to highlight on the map. Live Mapbox tiles in production.',
                  },
                )}
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
