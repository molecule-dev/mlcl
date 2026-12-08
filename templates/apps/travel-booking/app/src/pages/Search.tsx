import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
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
  'Sauna',
  'Restaurant',
  'Hot tub',
  'Pet friendly',
  'Concierge',
] as const

function fmtPrice(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString()}`
}

export function Search() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [params] = useSearchParams()

  const listRoute = useListRoute({ filters: { q: {} } })
  const navigate = useNavigate()
  const http = useHttpClient()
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
    Promise.all([http.get('/api/accommodations'), http.get('/api/favorites').catch(() => null)])
      .then(([res, favRes]) => {
        if (cancelled) return
        const raw = unwrapList<Property>(res)
        setProperties(
          raw.map((p) => ({
            ...p,
            rating: Number(p.rating ?? 0),
            review_count: Number(p.review_count ?? 0),
            price_per_night_cents: Number(p.price_per_night_cents ?? 0),
            amenities: Array.isArray(p.amenities) ? p.amenities : [],
            badges: Array.isArray(p.badges) ? p.badges : [],
          })),
        )
        const favIds = unwrapList<{ resourceId?: string; property_id?: string }>(favRes)
          .map((f) => f.resourceId ?? f.property_id)
          .filter((x): x is string => Boolean(x))
        setBookmarks(new Set(favIds))
      })
      .catch(() => {
        if (cancelled) return
        setError(t('search.loadError', {}, { defaultValue: 'Failed to load properties.' }))
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const visible = useMemo(() => {
    const queryNeedle = q.toLowerCase()
    const priceConfig = PRICE_FILTERS.find((p) => p.value === priceFilter) ?? PRICE_FILTERS[0]
    let list = properties.filter((p) => {
      if (queryNeedle && !`${p.name} ${p.city} ${p.country}`.toLowerCase().includes(queryNeedle))
        return false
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

  const toggleBookmark = async (id: string) => {
    const wasBookmarked = bookmarks.has(id)
    setBookmarks((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    try {
      if (wasBookmarked) await http.delete(`/api/favorites/${id}`)
      else await http.post(`/api/favorites/${id}`, {})
      track({
        name: wasBookmarked ? 'favorite.removed' : 'favorite.added',
        properties: { property_id: id },
      })
    } catch (error) {
      logError('search.toggleBookmark', error)
      setBookmarks((prev) => {
        const next = new Set(prev)
        if (wasBookmarked) next.add(id)
        else next.delete(id)
        return next
      })
    }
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
      <header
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
            {t('search.eyebrow', {}, { defaultValue: 'Stays' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.sp('mt', 2),
              cm.lineHeight('tight'),
              cm.letterSpacing('tight'),
            )}
            style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
          >
            {q
              ? t('search.headingForQuery', { q }, { defaultValue: 'Stays for "{{q}}"' })
              : t('search.heading', {}, { defaultValue: 'Curated stays for your wander' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
          >
            {loading
              ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
              : t(
                  'search.subheading',
                  { count: visible.length, guests },
                  { defaultValue: '{{count}} properties · {{guests}} guests' },
                )}
            {checkIn && checkOut ? (
              <>
                {' '}
                ·{' '}
                {t(
                  'search.dates',
                  { from: checkIn, to: checkOut },
                  { defaultValue: '{{from}} → {{to}}' },
                )}
              </>
            ) : null}
          </p>
        </div>
        <label className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.textSize('sm'))}>
          <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface-variant'))}>
            {t('search.sortLabel', {}, { defaultValue: 'Sort by' })}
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
                {t(`search.sort.${o.value}`, {}, { defaultValue: o.label })}
              </option>
            ))}
          </select>
        </label>
      </header>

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
            {t(`search.priceFilter.${p.value}`, {}, { defaultValue: p.label })}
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
                {t('search.empty', {}, { defaultValue: 'No properties match your search.' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('sm'),
                )}
              >
                {t(
                  'search.emptyHint',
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
            <div
              className={cm.cn(cm.position('absolute'), cm.inset(0), cm.opacity(40))}
              aria-hidden="true"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(12,122,138,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(12,122,138,0.18) 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />
            {visible.slice(0, 8).map((p, i) => {
              const top = 12 + ((i * 73) % 76)
              const left = 8 + ((i * 47) % 80)
              const isActive = activeId === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => navigate(`/property/${p.id}`)}
                  onMouseEnter={() => setActiveId(p.id)}
                  onMouseLeave={() => setActiveId(null)}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.fontWeight('bold'),
                    cm.textSize('xs'),
                    // qa-tap-target: price pins were 24px tall — keep them
                    // ≥32px so they stay tappable on touch screens.
                    cm.minH({ px: 32 }),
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
                    'search.mapPinAria',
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
                  'search.mapHint',
                  {},
                  { defaultValue: 'Hover a card to highlight its location on the map.' },
                )}
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
