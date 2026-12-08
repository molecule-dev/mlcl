import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import SearchAnnouncementBar from '../components/SearchAnnouncementBar.js'
import SearchTopNavBar from '../components/SearchTopNavBar.js'
import StoreFooter from '../components/StoreFooter.js'

interface Product {
  id: string
  name: string
  description?: string
  price: number
  category: string
  thumbnails?: string[]
  images?: string[]
}

function SearchPage() {
  const { t } = useTranslation()
  const cm = getClassMap()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const listRoute = useListRoute({ filters: { q: {} } })
  const initialQuery = listRoute.filters.q ?? ''
  const [query, setQuery, fillQuery] = useForm({
    defaultValues: { value: initialQuery },
    resetKey: JSON.stringify([params.toString()]),
  }).asState('value')
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery)
  const [products, setProducts] = useState<Product[]>([])
  const [productsReady, setProductsReady] = useState(false)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [addingId, setAddingId] = useState<string | null>(null)
  const [addedId, setAddedId] = useState<string | null>(null)

  // Re-sync if URL ?q= changes externally (header search bar)
  useEffect(() => {
    const q = listRoute.filters.q ?? ''
    if (q !== submittedQuery) {
      setSubmittedQuery(q)
      fillQuery(q)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]) // submittedQuery intentionally omitted — comparing against it to detect URL changes only

  useEffect(() => {
    setProductsReady(false)

    const q = submittedQuery.trim().toLowerCase()
    const browseAll = !q || q === 'all'
    const browseNew = q === 'new'
    if (browseAll) {
      setLoading(true)
      setError(null)
      http
        .get<{ data?: Product[] }>('/api/products?limit=24')
        .then((res) => {
          const body = (res as { data?: unknown })?.data ?? res
          const list = Array.isArray(body)
            ? (body as Product[])
            : ((body as { data?: Product[] })?.data ?? [])
          setProducts(Array.isArray(list) ? list : [])
          setProductsReady(true)
        })
        .catch(() =>
          setError(t('search.loadError', {}, { defaultValue: 'Failed to load products' })),
        )
        .finally(() => setLoading(false))
      return
    }
    if (browseNew) {
      setLoading(true)
      setError(null)
      http
        .get<{ data?: Product[] }>('/api/storefront/new-arrivals?limit=24')
        .then((res) => {
          const body = (res as { data?: unknown })?.data ?? res
          const list = Array.isArray(body)
            ? (body as Product[])
            : ((body as { data?: Product[] })?.data ?? [])
          setProducts(Array.isArray(list) ? list : [])
          setProductsReady(true)
        })
        .catch(() =>
          setError(t('search.loadError', {}, { defaultValue: 'Failed to load products' })),
        )
        .finally(() => setLoading(false))
      return
    }
    setLoading(true)
    setError(null)
    http
      .get<{ data?: Product[] } | Product[]>(
        `/api/storefront/search?q=${encodeURIComponent(submittedQuery)}&limit=24`,
      )
      .then((res) => {
        const body = (res as { data?: unknown })?.data ?? res
        // Search providers return `{ hits: [{ id, score, document: {...} }], ...}`.
        // Each hit's `document` is the actual product shape — flatten so the
        // page sees a `Product[]` (with name/price/category) rather than
        // raw hit envelopes.
        const rawHits = (body as { hits?: Array<Record<string, unknown>> })?.hits
        const data = (body as { data?: Product[] })?.data
        let list: Product[]
        if (Array.isArray(rawHits)) {
          list = rawHits.map((h) => {
            const doc = (h as { document?: Product })?.document
            return doc ?? (h as unknown as Product)
          })
        } else if (Array.isArray(data)) {
          list = data
        } else if (Array.isArray(body)) {
          list = body as Product[]
        } else {
          list = []
        }
        setProducts(list)
        setProductsReady(true)
      })
      .catch(() => setError(t('search.error', {}, { defaultValue: 'Search failed' })))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submittedQuery, http]) // t is stable and intentionally omitted to avoid re-fetching on locale change

  const formatPrice = (cents: number) =>
    new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(cents / 100)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmittedQuery(query)
    const next = new URLSearchParams(params)
    if (query) next.set('q', query)
    else next.delete('q')
    setParams(next, { replace: true })
  }

  async function handleAdd(product: Product) {
    setAddingId(product.id)
    setAddedId(null)
    try {
      await http.post('/api/cart/items', { productId: product.id, quantity: 1 })
      setAddedId(product.id)
      setTimeout(() => setAddedId(null), 2500)
    } catch (err) {
      const status =
        (err as { status?: number; response?: { status?: number } })?.status ??
        (err as { response?: { status?: number } })?.response?.status
      if (status === 401) navigate('/login')
      else setError(t('search.addToCartError', {}, { defaultValue: 'Failed to add to cart.' }))
    } finally {
      setAddingId(null)
    }
  }

  const headingText = useMemo(() => {
    const q = submittedQuery.trim().toLowerCase()
    if (!q || q === 'all') return t('search.allHeading', {}, { defaultValue: 'Browse Products' })
    if (q === 'new')
      return t(
        'search.newArrivalsHeading',
        { count: products.length },
        { defaultValue: 'New Arrivals ({{count}})' },
      )
    return t(
      'search.resultsForHeading',
      { query: submittedQuery, count: products.length },
      { defaultValue: 'Results for "{{query}}" ({{count}})' },
    )
  }, [submittedQuery, products.length, t])

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('surface-secondary'),
        cm.textColor('foreground'),
        cm.antialiased,
      )}
    >
      <SearchAnnouncementBar />
      <SearchTopNavBar />
      <main
        className={cm.cn(
          cm.flex1,
          cm.mxAuto,
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.sp('pt', 24),
          cm.maxW({ px: 1280 }),
          cm.w('full'),
        )}
      >
        <form
          data-mol-id="search-form"
          onSubmit={handleSubmit}
          className={cm.cn(cm.flex({ gap: 2 }), cm.sp('mb', 6))}
        >
          <input
            type="search"
            data-mol-id="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('search.placeholder', {}, { defaultValue: 'Search products' })}
            className={cm.cn(
              cm.input(),
              cm.flex1,
              cm.sp('px', 4),
              cm.h(12),
              cm.cornerRadius('md'),
              cm.bgColor('surface'),
              cm.borderColor('border'),
            )}
            aria-label={t('search.inputAria', {}, { defaultValue: 'Search products' })}
          />
          <button
            type="submit"
            data-mol-id="search-submit"
            className={cm.cn(
              cm.sp('px', 6),
              cm.h(12),
              cm.fontWeight('semibold'),
              cm.bgColor('primary'),
              cm.textColor('white'),
              cm.cornerRadius('md'),
              cm.when({ on: 'hover' }).bgColor('primary-hover'),
            )}
          >
            {t('common.search', {}, { defaultValue: 'Search' })}
          </button>
        </form>
        <h1
          data-mol-id="search-heading"
          className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.sp('mb', 6))}
        >
          {headingText}
        </h1>
        {loading && (
          <p data-mol-id="search-loading" className={cm.cn(cm.srOnly)}>
            {t('search.loading', {}, { defaultValue: 'Searching' })}
          </p>
        )}
        {error && (
          <p
            data-mol-id="search-error"
            role="alert"
            className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
          >
            {error}
          </p>
        )}
        {!loading && productsReady && products.length === 0 && (
          <p
            data-mol-id="search-empty"
            className={cm.cn(cm.textCenter, cm.sp('py', 12), cm.textColor('foreground-secondary'))}
          >
            {t('search.noResults', {}, { defaultValue: 'No products match your search.' })}
          </p>
        )}
        <div
          data-mol-id="search-grid"
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'lg' }),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
        >
          {products.map((product) => (
            <article
              key={product.id}
              data-mol-id={`search-card-${product.id}`}
              className={cm.cn(
                cm.bgColor('surface'),
                cm.cornerRadius('xl'),
                cm.shadow('sm'),
                cm.overflow('hidden'),
                cm.display('flex'),
                cm.flexDirection('col'),
              )}
            >
              <Link to={`/product/${product.id}`} className={cm.cn(cm.display('block'))}>
                <div
                  className={cm.cn(
                    cm.aspectRatio('square'),
                    cm.bgColor('surface-secondary'),
                    cm.overflow('hidden'),
                  )}
                >
                  <img
                    alt={product.name}
                    src={
                      product.thumbnails?.[0] ||
                      product.images?.[0] ||
                      `https://picsum.photos/seed/${product.id}/400/400`
                    }
                    className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                  />
                </div>
                <div className={cm.cn(cm.sp('p', 4), cm.stack(2))}>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wide'),
                      cm.textColor('foreground-secondary'),
                    )}
                  >
                    {product.category}
                  </p>
                  <h3 className={cm.cn(cm.fontWeight('semibold'), cm.textTruncate)}>
                    {product.name}
                  </h3>
                  <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'))}>
                    {formatPrice(product.price)}
                  </p>
                </div>
              </Link>
              <div className={cm.cn(cm.sp('p', 4), cm.sp('pt', 0))}>
                <button
                  type="button"
                  data-mol-id={`search-add-${product.id}`}
                  onClick={() => handleAdd(product)}
                  disabled={addingId === product.id}
                  className={cm.cn(
                    cm.w('full'),
                    cm.fontWeight('semibold'),
                    cm.sp('py', 2),
                    cm.bgColor('primary'),
                    cm.textColor('white'),
                    cm.cornerRadius('lg'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.transition('colors'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                >
                  {addedId === product.id
                    ? t('search.added', {}, { defaultValue: 'Added!' })
                    : addingId === product.id
                      ? t('common.addingEllipsis', {}, { defaultValue: 'Adding…' })
                      : t('search.addToCart', {}, { defaultValue: 'Add to Cart' })}
                </button>
              </div>
            </article>
          ))}
        </div>
      </main>
      <StoreFooter />
    </div>
  )
}

export default SearchPage
export { SearchPage, SearchPage as SearchPagePage }
