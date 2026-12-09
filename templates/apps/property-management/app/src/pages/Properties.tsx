import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { PropertyListCard, type PropertySummary } from '../components/PropertyListCard.js'

const FILTERS = [
  { key: 'all', defaultLabel: 'All' },
  { key: 'active', defaultLabel: 'Active' },
  { key: 'occupied', defaultLabel: 'Fully occupied' },
  { key: 'vacancies', defaultLabel: 'Has vacancies' },
] as const
type FilterKey = (typeof FILTERS)[number]['key']

export function Properties() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [searchParams, setSearchParams] = useSearchParams()

  const listRoute = useListRoute({ filters: { filter: {} } })
  const [properties, setProperties] = useState<PropertySummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState('')
  const filter = ((listRoute.filters.filter ?? null) as FilterKey) || 'all'

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(false)
    http
      .get('/api/properties?limit=100')
      .then((res) => {
        if (cancelled) return
        const list = Array.isArray(res)
          ? (res as PropertySummary[])
          : ((res as { data?: PropertySummary[] })?.data ?? [])
        const normalized: PropertySummary[] = list.map((p) => ({
          id: p.id,
          name: p.name ?? 'Untitled',
          address: p.address ?? '',
          unit_count: p.unit_count ?? 0,
          occupied_units: p.occupied_units ?? 0,
          monthly_revenue_cents: p.monthly_revenue_cents ?? 0,
          status: p.status ?? 'active',
          photo_url: p.photo_url ?? null,
        }))
        setProperties(normalized)
        setLoading(false)
      })
      .catch(() => {
        if (!cancelled) {
          setError(true)
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [http, reloadKey])

  const visible = useMemo(() => {
    return properties.filter((p) => {
      if (filter === 'active' && p.status !== 'active') return false
      if (filter === 'occupied' && p.occupied_units < p.unit_count) return false
      if (filter === 'vacancies' && p.occupied_units >= p.unit_count) return false
      if (search.trim()) {
        const q = search.toLowerCase()
        if (!p.name.toLowerCase().includes(q) && !p.address.toLowerCase().includes(q)) return false
      }
      return true
    })
  }, [properties, filter, search])

  const totalUnits = properties.reduce((acc, p) => acc + p.unit_count, 0)
  const totalOccupied = properties.reduce((acc, p) => acc + p.occupied_units, 0)
  const occupancyPct = totalUnits > 0 ? Math.round((totalOccupied / totalUnits) * 100) : 0

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(6))}>
      <header
        className={cm.flex({ align: 'baseline', justify: 'between', wrap: 'wrap', gap: 'md' })}
      >
        <div>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('properties.heading', {}, { defaultValue: 'Properties' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'properties.subheading',
              { count: properties.length, units: totalUnits, pct: occupancyPct },
              { defaultValue: '{{count}} buildings · {{units}} units · {{pct}}% occupancy' },
            )}
          </p>
        </div>
        <Link
          to="/properties/new"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.fontWeight('semibold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('full'),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            add
          </span>
          {t('properties.addProperty', {}, { defaultValue: 'Add property' })}
        </Link>
      </header>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
          cm.sp('p', 4),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 'xs', wrap: 'wrap' })}>
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                const next = new URLSearchParams(searchParams)
                if (f.key === 'all') next.delete('filter')
                else next.set('filter', f.key)
                setSearchParams(next, { replace: true })
              }}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.roundedFull,
                cm.transition('colors'),
                filter === f.key
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.bgColor('surface'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    ),
              )}
            >
              {t(`properties.filter.${f.key}`, {}, { defaultValue: f.defaultLabel })}
            </button>
          ))}
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.position('relative'))}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textColor('on-surface-variant'),
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.pointerEvents('none'),
            )}
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              'properties.searchPlaceholder',
              {},
              { defaultValue: 'Search by name or address' },
            )}
            className={cm.cn(
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.w(64),
              cm.cornerRadius('full'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.ringColor('primary', 30),
            )}
          />
        </div>
      </div>

      {loading ? (
        <div
          className={cm.cn(
            cm.sp('py', 16),
            cm.textCenter,
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
          )}
        >
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </div>
      ) : error ? (
        <LoadErrorBanner
          data-mol-id="properties-error"
          retryMolId="properties-error-retry"
          message={t(
            'common.loadFailed',
            {},
            { defaultValue: 'Something went wrong loading your data. Please try again.' },
          )}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : visible.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('py', 16),
            cm.textCenter,
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant'),
          )}
          data-testid="properties-empty"
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
            style={{ fontSize: '48px' }}
            aria-hidden="true"
          >
            apartment
          </span>
          <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mt', 4))}>
            {properties.length === 0
              ? t('properties.empty.first.title', {}, { defaultValue: 'No properties yet' })
              : t(
                  'properties.empty.title',
                  {},
                  { defaultValue: 'No properties match those filters' },
                )}
          </p>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
          >
            {properties.length === 0
              ? t(
                  'properties.empty.first.body',
                  {},
                  {
                    defaultValue:
                      'Add your first building to start tracking units, leases, and rent.',
                  },
                )
              : t(
                  'properties.empty.body',
                  {},
                  { defaultValue: 'Try clearing the search or pick a different filter.' },
                )}
          </p>
          {properties.length === 0 && (
            <Link
              to="/properties/new"
              data-testid="add-first-property"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.sp('mt', 4),
                cm.fontWeight('semibold'),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.display('inline-flex'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('full'),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                add
              </span>
              {t('properties.empty.first.cta', {}, { defaultValue: 'Add property' })}
            </Link>
          )}
        </div>
      ) : (
        <div
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
        >
          {visible.map((p) => (
            <PropertyListCard key={p.id} property={p} />
          ))}
        </div>
      )}
    </div>
  )
}
