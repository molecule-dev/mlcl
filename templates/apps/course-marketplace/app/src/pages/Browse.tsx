import { useEffect, useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { CourseTile } from '../components/CourseTile.js'
import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'
import { api } from '../lib/api.js'

interface ApiCourse {
  id: string
  slug: string | null
  title: string
  description: string | null
  category: string | null
  level: string
  thumbnail_url: string | null
  price_cents: number
  original_price_cents: number | null
  duration_min: number
  total_lessons: number
  total_enrollments: number
  rating_avg: number
  rating_count: number
  status: string
  featured: boolean
  instructor_id: string | null
  instructor_name: string | null
  instructor_avatar_url: string | null
}

interface Category {
  name: string
}

const SORT_OPTIONS = [
  { id: 'popular', labelKey: 'browse.sortOption.popular', labelDefault: 'Most popular' },
  { id: 'rating', labelKey: 'browse.sortOption.rating', labelDefault: 'Highest rated' },
  { id: 'recent', labelKey: 'browse.sortOption.recent', labelDefault: 'Newest' },
  { id: 'price-asc', labelKey: 'browse.sortOption.priceAsc', labelDefault: 'Price: low to high' },
] as const

const LEVELS: Array<{
  id: 'beginner' | 'intermediate' | 'advanced'
  labelKey: string
  labelDefault: string
}> = [
  { id: 'beginner', labelKey: 'browse.level.beginner', labelDefault: 'Beginner' },
  { id: 'intermediate', labelKey: 'browse.level.intermediate', labelDefault: 'Intermediate' },
  { id: 'advanced', labelKey: 'browse.level.advanced', labelDefault: 'Advanced' },
]

const PRICE_BUCKETS: Array<{
  id: string
  labelKey: string
  labelDefault: string
  min: number
  max?: number
}> = [
  { id: 'free', labelKey: 'browse.price.free', labelDefault: 'Free', min: 0, max: 0 },
  {
    id: 'under-50',
    labelKey: 'browse.price.under50',
    labelDefault: 'Under $50',
    min: 1,
    max: 4999,
  },
  {
    id: '50-100',
    labelKey: 'browse.price.50to100',
    labelDefault: '$50 – $100',
    min: 5000,
    max: 10000,
  },
  { id: 'over-100', labelKey: 'browse.price.over100', labelDefault: 'Over $100', min: 10001 },
]

function badgeFor(course: ApiCourse): 'bestseller' | 'new' | 'free' | undefined {
  if (course.price_cents === 0) return 'free'
  if (course.total_enrollments >= 50_000) return 'bestseller'
  if (course.rating_count < 100 && course.total_enrollments < 500) return 'new'
  return undefined
}

export function Browse() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const pageSize = 9

  // Deep-link support: the Landing hero search navigates to /browse?q=…
  // and category bubbles navigate to /browse?category=… — honor both. The
  // page (?page=) shares the same URL state, so page links, Back/Forward
  // and reloads keep the view.
  const listRoute = useListRoute({
    pageSize,
    filters: {
      category: { defaultValue: 'All' },
      q: {},
      level: {},
      price: {},
      sort: { defaultValue: 'popular' },
    },
  })
  const query = (listRoute.filters.q ?? null)?.trim() ?? ''
  const activeCategory = listRoute.filters.category ?? 'All'
  const page = listRoute.page
  const [courses, setCourses] = useState<ApiCourse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [categories, setCategories] = useState<string[]>(['All'])
  const activeLevel = LEVELS.find((level) => level.id === listRoute.filters.level)?.id ?? null
  const activePrice =
    PRICE_BUCKETS.find((bucket) => bucket.id === listRoute.filters.price)?.id ?? null
  const sort = SORT_OPTIONS.find((option) => option.id === listRoute.filters.sort)?.id ?? 'popular'

  const clearSearch = () => {
    listRoute.setFilters({ q: undefined }, { replace: true })
  }

  useEffect(() => {
    let cancelled = false
    api<Category[]>('/courses/categories')
      .then((rows) => {
        if (cancelled) return
        const names = (rows ?? []).map((c) => c.name).filter(Boolean)
        setCategories(['All', ...names])
      })
      .catch(() => {
        // fall back to fetched-from-courses extraction
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    const params: Record<string, string | number> = { sort, limit: 100 }
    // The API's text search takes precedence over the other filters.
    if (query) params.search = query
    if (activeCategory && activeCategory !== 'All') params.category = activeCategory
    if (activeLevel) params.level = activeLevel
    const bucket = PRICE_BUCKETS.find((b) => b.id === activePrice)
    if (bucket) {
      params.price_min = bucket.min
      if (bucket.max !== undefined) params.price_max = bucket.max
    }
    const search = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      search.set(key, String(value))
    }
    api<ApiCourse[]>(`/courses?${search.toString()}`)
      .then((rows) => {
        if (cancelled) return
        setCourses(rows ?? [])
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : String(err))
        setCourses([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [activeCategory, activeLevel, activePrice, sort, query])

  const totalPages = Math.max(1, Math.ceil(courses.length / pageSize))
  const visible = courses.slice(listRoute.offset, listRoute.offset + listRoute.pageSize)

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.bgColor('background'),
      )}
    >
      <Header />
      <main
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.maxW('7xl'),
          cm.sp('mx', 'auto'),
          cm.w('full'),
          cm.flexFactor(1),
        )}
      >
        <div className={cm.cn(cm.sp('mb', 10))}>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 2),
            )}
          >
            {t('browse.eyebrow', { appName: APP_NAME }, { defaultValue: '{{appName}} archive' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.sp('mb', 4),
            )}
          >
            {t('browse.title', {}, { defaultValue: 'Browse every course' })}
          </h1>
          <p
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.maxW('xl'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'browse.subtitle',
              {},
              {
                defaultValue:
                  'Filter the editorial archive by topic, level, and price. Every course is hand-curated by our editors.',
              },
            )}
          </p>
        </div>

        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridTemplate([{ px: 260 }, { fr: 1 }]),
            cm.gap(10),
            cm.alignItems('start'),
          )}
        >
          <aside
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.sp('p', 6),
              cm.spaceBetween(6, 'vertical'),
              cm.when({ from: 'lg' }).position('sticky'),
              cm.when({ from: 'lg' }).offset('top', 8),
            )}
          >
            <div>
              <h3
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 3),
                )}
              >
                {t('form.category', {}, { defaultValue: 'Category' })}
              </h3>
              <div className={cm.cn(cm.display('flex'), cm.flexWrap('wrap'), cm.gap(2))}>
                {categories.map((c) => (
                  <button
                    disabled={c === activeCategory && !query}
                    key={c}
                    type="button"
                    data-mol-id={`filter-${c}`}
                    onClick={() => {
                      // One atomic URL change: setFilters writes ?category=
                      // (dropping it for "All") and returns to page one.
                      // Text search overrides the other filters server-side,
                      // so picking a category drops the active search term.
                      if (c !== activeCategory || query)
                        listRoute.setFilters({
                          category: c === 'All' ? undefined : c,
                          q: undefined,
                        })
                    }}
                    className={cm.cn(
                      cm.cornerRadius('full'),
                      cm.sp('px', 4),
                      cm.sp('py', 1.5),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.transition('colors'),
                      activeCategory === c
                        ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                        : cm.cn(
                            cm.bgColor('surface-container-low'),
                            cm.textColor('on-surface'),
                            cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                          ),
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h3
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 3),
                )}
              >
                {t('browse.filter.level', {}, { defaultValue: 'Level' })}
              </h3>
              <ul className={cm.cn(cm.spaceBetween(2, 'vertical'), cm.textSize('sm'))}>
                {LEVELS.map((l) => (
                  <li key={l.id}>
                    <label
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(3),
                        cm.cursor('pointer'),
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                      )}
                    >
                      <input
                        type="radio"
                        name="filter-level"
                        data-mol-id={`level-${l.id}`}
                        checked={activeLevel === l.id}
                        onChange={() => {
                          listRoute.setFilters({ level: activeLevel === l.id ? undefined : l.id })
                        }}
                        onClick={() => {
                          if (activeLevel === l.id) {
                            listRoute.setFilters({ level: undefined })
                          }
                        }}
                        className={cm.cn(
                          cm.w(4),
                          cm.h(4),
                          cm.cornerRadius('full'),
                          cm.borderColor('outline-variant', undefined, 30),
                          cm.textColor('primary'),
                        )}
                      />
                      <span>{t(l.labelKey, {}, { defaultValue: l.labelDefault })}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 3),
                )}
              >
                {t('form.price', {}, { defaultValue: 'Price' })}
              </h3>
              <ul className={cm.cn(cm.spaceBetween(2, 'vertical'), cm.textSize('sm'))}>
                {PRICE_BUCKETS.map((b) => (
                  <li key={b.id}>
                    <label
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(3),
                        cm.cursor('pointer'),
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                      )}
                    >
                      <input
                        type="radio"
                        name="filter-price"
                        data-mol-id={`price-${b.id}`}
                        checked={activePrice === b.id}
                        onChange={() => {
                          listRoute.setFilters({ price: activePrice === b.id ? undefined : b.id })
                        }}
                        onClick={() => {
                          if (activePrice === b.id) {
                            listRoute.setFilters({ price: undefined })
                          }
                        }}
                        className={cm.cn(
                          cm.w(4),
                          cm.h(4),
                          cm.cornerRadius('default'),
                          cm.borderColor('outline-variant', undefined, 30),
                          cm.textColor('primary'),
                        )}
                      />
                      <span>{t(b.labelKey, {}, { defaultValue: b.labelDefault })}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <section>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.gap(4),
                cm.sp('mb', 6),
                cm.flexWrap('wrap'),
              )}
            >
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(3),
                  cm.flexWrap('wrap'),
                )}
              >
                <p
                  className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
                  data-mol-id="results-count"
                >
                  {loading
                    ? t('browse.loading', {}, { defaultValue: 'Loading courses…' })
                    : t(
                        'browse.results',
                        { count: courses.length },
                        { defaultValue: 'Showing {{count}} courses' },
                      )}
                </p>
                {query && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    data-mol-id="clear-search"
                    aria-label={t('browse.clearSearch', {}, { defaultValue: 'Clear search' })}
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(1.5),
                      cm.bgColor('primary-fixed'),
                      cm.textColor('on-primary-fixed'),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.cornerRadius('full'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.when({ on: 'hover' }).bgColor('primary-fixed-dim'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('browse.searchChip', { query }, { defaultValue: '“{{query}}”' })}
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                      aria-hidden="true"
                    >
                      close
                    </span>
                  </button>
                )}
              </div>
              <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3))}>
                <label
                  htmlFor="sort"
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('browse.sort', {}, { defaultValue: 'Sort by' })}
                </label>
                <select
                  id="sort"
                  value={sort}
                  onChange={(e) => {
                    listRoute.setFilters({ sort: e.target.value })
                  }}
                  data-mol-id="sort-select"
                  className={cm.cn(
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('full'),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface'),
                    cm.shadow('sm'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                  )}
                >
                  {SORT_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {t(o.labelKey, {}, { defaultValue: o.labelDefault })}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {error && (
              <div
                role="alert"
                data-mol-id="browse-error"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.bgColor('error-container'),
                  cm.textColor('on-error-container'),
                  cm.textSize('sm'),
                  cm.sp('mb', 6),
                )}
              >
                {error}
              </div>
            )}
            {!loading && courses.length === 0 && !error && (
              <div
                data-mol-id="browse-empty"
                className={cm.cn(
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.sp('p', 12),
                  cm.textAlign('center'),
                )}
              >
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                    cm.sp('mb', 2),
                  )}
                >
                  {t('browse.empty.title', {}, { defaultValue: 'No courses match your filters' })}
                </p>
                <p className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}>
                  {t(
                    'browse.empty.body',
                    {},
                    { defaultValue: 'Try clearing a filter or switching category.' },
                  )}
                </p>
              </div>
            )}
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.when({ from: 'xl' }).gridColumns(3),
                cm.gap(6),
              )}
            >
              {visible.map((c) => (
                <CourseTile
                  key={c.id}
                  id={c.id}
                  title={c.title}
                  instructor={c.instructor_name ?? `${APP_NAME} instructor`}
                  rating={c.rating_avg}
                  reviewCount={c.rating_count}
                  priceCents={c.price_cents > 0 ? c.price_cents : undefined}
                  originalPriceCents={c.original_price_cents ?? undefined}
                  imageSeed={c.slug ?? c.id}
                  badge={badgeFor(c)}
                />
              ))}
            </div>
            {totalPages > 1 && (
              <nav
                className={cm.cn(
                  cm.sp('mt', 12),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.gap(2),
                )}
                aria-label="Pagination"
              >
                <button
                  type="button"
                  onClick={() => listRoute.setPage(Math.max(1, page - 1))}
                  disabled={page === 1}
                  aria-label={t('browse.prev', {}, { defaultValue: 'Previous page' })}
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.shadow('sm'),
                    cm.when({ on: 'disabled' }).opacity(50),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                    chevron_left
                  </span>
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                  <button
                    disabled={!(n !== page)}
                    key={n}
                    type="button"
                    onClick={() => {
                      if (n !== page) listRoute.setPage(n)
                    }}
                    data-mol-id={`page-${n}`}
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.cornerRadius('full'),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.transition('colors'),
                      page === n
                        ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                        : cm.cn(
                            cm.bgColor('surface-container-lowest'),
                            cm.textColor('on-surface'),
                            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                          ),
                    )}
                  >
                    {n}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => listRoute.setPage(Math.min(totalPages, page + 1))}
                  disabled={page === totalPages}
                  aria-label={t('browse.next', {}, { defaultValue: 'Next page' })}
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.shadow('sm'),
                    cm.when({ on: 'disabled' }).opacity(50),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                    chevron_right
                  </span>
                </button>
              </nav>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}

export default Browse
