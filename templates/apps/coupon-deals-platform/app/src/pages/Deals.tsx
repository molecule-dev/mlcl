import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { DealCard, type DealCardDeal } from '../components/DealCard.js'
import { unwrapList } from '../lib/unwrap.js'

const CATEGORIES = [
  'All',
  'Restaurants',
  'Beauty',
  'Fitness',
  'Activities',
  'Online',
  'Services',
] as const

function readCategoryFromHash(): string {
  if (typeof window === 'undefined') return 'All'
  const h = decodeURIComponent(window.location.hash.replace('#', ''))
  return (CATEGORIES as readonly string[]).includes(h) ? h : 'All'
}

export function Deals() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [deals, setDeals] = useState<DealCardDeal[]>([])
  const location = useLocation()
  const [category, setCategory] = useState<string>(readCategoryFromHash)
  const [query, setQuery] = useState('')

  useEffect(() => {
    setCategory(readCategoryFromHash())
    const onHashChange = () => setCategory(readCategoryFromHash())
    window.addEventListener('hashchange', onHashChange)
    window.addEventListener('popstate', onHashChange)
    return () => {
      window.removeEventListener('hashchange', onHashChange)
      window.removeEventListener('popstate', onHashChange)
    }
  }, [location.pathname, location.hash])

  function selectCategory(next: string) {
    setCategory(next)
    if (typeof window !== 'undefined') {
      window.location.hash = encodeURIComponent(next)
    }
  }
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/deals')
      .then((res) => {
        if (!cancelled) setDeals(unwrapList<DealCardDeal>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('deals.loadError', {}, { defaultValue: 'Failed to load deals.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const filtered = useMemo(() => {
    const byCategory = category === 'All' ? deals : deals.filter((d) => d.category === category)
    const q = query.trim().toLowerCase()
    if (!q) return byCategory
    return byCategory.filter(
      (d) => d.title.toLowerCase().includes(q) || d.merchant.toLowerCase().includes(q),
    )
  }, [deals, category, query])

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault()
    const q = query.trim()
    if (q) {
      void track({ name: 'search.performed', properties: { query: q, results: filtered.length } })
    }
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}>
      <header>
        {/* Results header (design: "<Category> Deals — N Snags found") */}
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
          {category === 'All'
            ? t('deals.heading', {}, { defaultValue: 'Deals' })
            : t('deals.categoryHeading', { category }, { defaultValue: '{{category}} Deals' })}{' '}
          <span
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('normal'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'deals.resultsCount',
              { count: filtered.length },
              { defaultValue: '{{count}} Snags found' },
            )}
          </span>
        </h1>
      </header>

      <form
        role="search"
        onSubmit={handleSearchSubmit}
        className={cm.cn(cm.card(), cm.sp('p', 3), cm.flex({ gap: 'sm' }), cm.alignItems('center'))}
      >
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('deals.searchPlaceholder', {}, { defaultValue: 'Search deals…' })}
          aria-label={t('deals.searchAria', {}, { defaultValue: 'Search deals' })}
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.minW(0),
            cm.flexFactor(1),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.cornerRadius('md'),
          )}
        />
        <button
          type="submit"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.whiteSpace('nowrap'),
          )}
        >
          {t('common.search', {}, { defaultValue: 'Search' })}
        </button>
      </form>

      <div
        className={cm.cn(
          cm.card(),
          cm.sp('p', 4),
          cm.flex({ gap: 'sm' }),
          cm.overflow('auto', 'x'),
        )}
      >
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => selectCategory(c)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.roundedFull,
              cm.whiteSpace('nowrap'),
              category === c
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                : cm.cn(
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  ),
            )}
          >
            {c === 'All' ? t('deals.categoryAll', {}, { defaultValue: 'All' }) : c}
          </button>
        ))}
      </div>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : filtered.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {query.trim() || category !== 'All'
            ? t(
                'deals.emptyFiltered',
                {},
                { defaultValue: 'No deals match — try another search or category.' },
              )
            : t('deals.empty', {}, { defaultValue: 'No deals in this category.' })}
        </p>
      ) : (
        <ul
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
            cm.when({ from: 'xl' }).gridColumns(4),
          )}
        >
          {filtered.map((d) => (
            <li key={d.id}>
              <DealCard deal={d} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
