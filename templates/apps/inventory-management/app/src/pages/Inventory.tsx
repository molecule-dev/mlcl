import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { Field } from '../components/Field.js'
import { Modal } from '../components/Modal.js'
import { StockBadge } from '../components/StockBadge.js'

interface ApiProduct {
  id: string
  name: string
  sku: string
  category?: string | null
  cost_price?: number
  sell_price?: number
  low_stock_threshold?: number
  status?: 'active' | 'archived' | 'draft'
}

interface ValuationItem {
  product_id?: string
  warehouse_id?: string
  quantity?: number
}

interface ValuationResponse {
  items?: ValuationItem[]
}

interface ProductRow {
  id: string
  name: string
  sku: string
  category: string
  quantity: number
  threshold: number
  unitCostCents: number
  status: 'active' | 'archived' | 'draft'
}

const PER_PAGE = 8
const ALL_CATEGORIES = '__all_categories__'

interface AddSkuFormState {
  name: string
  sku: string
  category: string
  cost_price: string
  sell_price: string
  low_stock_threshold: string
}

const EMPTY_FORM: AddSkuFormState = {
  name: '',
  sku: '',
  category: '',
  cost_price: '0',
  sell_price: '0',
  low_stock_threshold: '10',
}

export function Inventory() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  // The list's page, search, category and stock-state filters live in the URL
  // (?page=, ?q=, ?category=, ?stock=) via useListRoute — no mirrored state,
  // so page links, Back/Forward and reloads keep the view. The app shell's
  // global search navigates here with ?q=<term>.
  const listRoute = useListRoute({
    pageSize: PER_PAGE,
    filters: { q: {}, category: { defaultValue: ALL_CATEGORIES }, stock: { defaultValue: 'all' } },
  })
  const search = listRoute.filters.q ?? ''
  const category = listRoute.filters.category ?? ALL_CATEGORIES
  const stockParam = listRoute.filters.stock ?? 'all'
  const statusFilter: 'all' | 'low' | 'in' =
    stockParam === 'low' || stockParam === 'in' ? stockParam : 'all'
  const page = listRoute.page

  const [rows, setRows] = useState<ProductRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)

  const [addOpen, setAddOpen] = useState(false)
  const [form, setForm] = useState<AddSkuFormState>(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const loadProducts = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [productsResp, valuationResp] = await Promise.all([
        http.get<ApiProduct[]>('/products?limit=200'),
        http
          .get<ValuationResponse>('/reports/valuation')
          .catch(() => ({ data: { items: [] } as ValuationResponse })),
      ])

      const products = Array.isArray(productsResp.data) ? productsResp.data : []
      const totals: Record<string, number> = {}
      for (const item of valuationResp.data?.items ?? []) {
        const pid = String(item.product_id ?? '')
        if (!pid) continue
        totals[pid] = (totals[pid] ?? 0) + Number(item.quantity ?? 0)
      }

      setRows(
        products.map((p) => ({
          id: String(p.id),
          name: String(p.name),
          sku: String(p.sku),
          category: p.category ? String(p.category) : 'Uncategorized',
          quantity: Number(totals[String(p.id)] ?? 0),
          threshold: Number(p.low_stock_threshold ?? 10),
          unitCostCents: Math.round(Number(p.cost_price ?? 0) * 100),
          status: (p.status ?? 'active') as ProductRow['status'],
        })),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inventory')
    } finally {
      setLoading(false)
    }
  }, [http])

  useEffect(() => {
    void loadProducts()
  }, [loadProducts])

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const r of rows) set.add(r.category)
    return Array.from(set).sort()
  }, [rows])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((row) => {
      if (q && !`${row.name} ${row.sku} ${row.category}`.toLowerCase().includes(q)) return false
      if (category !== ALL_CATEGORIES && row.category !== category) return false
      if (statusFilter === 'low' && row.quantity > row.threshold) return false
      if (statusFilter === 'in' && row.quantity <= row.threshold) return false
      return true
    })
  }, [rows, search, category, statusFilter])

  const pageStart = listRoute.offset
  const pageRows = filtered.slice(pageStart, pageStart + listRoute.pageSize)
  const totalPages = Math.max(1, Math.ceil(filtered.length / listRoute.pageSize))

  async function submitAddSku(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setSubmitError(null)
    try {
      const created = await http.post<{ id?: string }>('/products', {
        name: form.name.trim(),
        sku: form.sku.trim(),
        category: form.category.trim() || undefined,
        cost_price: Number(form.cost_price) || 0,
        sell_price: Number(form.sell_price) || 0,
        low_stock_threshold: Number.parseInt(form.low_stock_threshold, 10) || 10,
      })
      track({
        name: 'item.created',
        properties: { id: created.data?.id, sku: form.sku.trim() },
      })
      setAddOpen(false)
      setForm(EMPTY_FORM)
      await loadProducts()
    } catch (err) {
      const apiError = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      setSubmitError(apiError ?? (err instanceof Error ? err.message : 'Failed to create SKU'))
    } finally {
      setSubmitting(false)
    }
  }

  async function downloadCsv() {
    setExportError(null)
    try {
      // Fetch as a real file download — backend sets
      // `Content-Disposition: attachment; filename="stock-levels.csv"`,
      // so the browser saves it. We use fetch directly so we can read
      // a Blob (the molecule HttpClient assumes JSON responses).
      const res = await fetch('/api/reports/export/stock', { credentials: 'include' })
      if (!res.ok) {
        setExportError(`Export failed: ${res.status}`)
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'stock-levels.csv'
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed')
    }
  }

  return (
    <div className={cm.stack(6)}>
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.flexWrap('wrap'),
        )}
      >
        <div className={cm.stack(1)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.22 }),
              cm.textColor('primary'),
            )}
          >
            {t('inventory.eyebrow', {}, { defaultValue: 'Live ledger' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('inventory.title', {}, { defaultValue: 'Inventory' })}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'inventory.subtitle',
              { count: filtered.length },
              { defaultValue: '{{count}} SKUs match your filters' },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'))}>
          <button
            type="button"
            onClick={downloadCsv}
            data-testid="export-csv-button"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('background-secondary'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} data-icon="download">
              download
            </span>
            {t('common.exportCsv', {}, { defaultValue: 'Export CSV' })}
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            data-testid="add-sku-button"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-dark'),
              cm.textColor('white'),
              cm.shadow(),
              cm.shadowColor('primary', 30),
              cm.when({ on: 'hover' }).opacity(95),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} data-icon="add">
              add
            </span>
            {t('inventory.actions.add', {}, { defaultValue: 'Add SKU' })}
          </button>
        </div>
      </header>

      <section
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('p', 4),
          cm.flexWrap('wrap'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 60),
          cm.bgColor('surface-container-lowest'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 3),
            cm.flexFactor(1),
            cm.minW({ px: 220 }),
            cm.h(10),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.bgColor('background-secondary'),
            cm.textSize('sm'),
            cm.when({ on: 'focus-within' }).borderColor('primary'),
            cm.when({ on: 'focus-within' }).bgColor('surface'),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 18 }),
              cm.textColor('on-surface-variant'),
            )}
            data-icon="search"
          >
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => {
              // setFilters writes ?q= and returns to page one atomically.
              listRoute.setFilters({ q: e.target.value || undefined }, { replace: true })
            }}
            data-testid="inventory-search"
            placeholder={t(
              'inventory.searchPlaceholder',
              {},
              { defaultValue: 'Search by name, SKU, or category' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.bgColor('transparent'),
              cm.borderStyle('none'),
              cm.outline('none'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
            )}
            aria-label={t('inventory.searchAria', {}, { defaultValue: 'Search inventory' })}
          />
        </div>
        <FilterSelect
          value={category}
          onChange={(v) => listRoute.setFilters({ category: v })}
          options={[ALL_CATEGORIES, ...categories]}
          icon="category"
          renderLabel={(value) =>
            value === ALL_CATEGORIES
              ? t('inventory.filters.allCategory', {}, { defaultValue: 'All categories' })
              : value
          }
        />
        <FilterSelect
          value={statusFilter}
          onChange={(v) => listRoute.setFilters({ stock: v })}
          options={['all', 'low', 'in']}
          icon="filter_alt"
          renderLabel={(value) =>
            value === 'all'
              ? t('inventory.filters.allStatus', {}, { defaultValue: 'Any stock state' })
              : value === 'low'
                ? t('inventory.filters.lowStatus', {}, { defaultValue: 'Low / Out only' })
                : t('inventory.filters.inStatus', {}, { defaultValue: 'In-stock only' })
          }
        />
      </section>

      {(error || exportError) && (
        <p
          role="alert"
          className={cm.cn(
            cm.sp('p', 3),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 40),
            cm.bgColor('error', 10),
            cm.textSize('sm'),
            cm.textColor('error'),
          )}
        >
          {error || exportError}
        </p>
      )}

      <section
        data-testid="inventory-table"
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 60),
          cm.bgColor('surface-container-lowest'),
          cm.overflow('hidden'),
        )}
      >
        <div className={cm.cn(cm.overflow('auto', 'x'))}>
          <table className={cm.cn(cm.w('full'), cm.textAlign('left'))}>
            <thead>
              <tr style={{ backgroundColor: 'var(--color-background-secondary)' }}>
                <Th label={t('inventory.col.sku', {}, { defaultValue: 'SKU' })} />
                <Th label={t('nav.product', {}, { defaultValue: 'Product' })} />
                <Th label={t('form.category', {}, { defaultValue: 'Category' })} />
                <Th label={t('inventory.col.qty', {}, { defaultValue: 'On hand' })} align="right" />
                <Th
                  label={t('inventory.col.cost', {}, { defaultValue: 'Unit cost' })}
                  align="right"
                />
                <Th label={t('nav.status', {}, { defaultValue: 'Status' })} />
              </tr>
            </thead>
            <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
              {loading && (
                <tr>
                  <td
                    colSpan={6}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 6),
                      cm.textAlign('center'),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('inventory.loading', {}, { defaultValue: 'Loading inventory…' })}
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    data-testid="inventory-empty"
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 10),
                      cm.textAlign('center'),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'inventory.emptyState',
                      {},
                      {
                        defaultValue: 'No SKUs yet. Click "Add SKU" to create your first product.',
                      },
                    )}
                  </td>
                </tr>
              )}
              {!loading && rows.length > 0 && pageRows.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 10),
                      cm.textAlign('center'),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('inventory.empty', {}, { defaultValue: 'No SKUs match those filters yet.' })}
                  </td>
                </tr>
              )}
              {pageRows.map((row) => (
                <tr
                  key={row.id}
                  data-testid="inventory-row"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).bgColor('background-secondary'),
                    cm.transition('colors'),
                  )}
                >
                  <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.tabularNumbers,
                        cm.letterSpacing('wide'),
                      )}
                      style={{ color: 'var(--color-sku)' }}
                    >
                      {row.sku}
                    </span>
                  </td>
                  <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                    <Link
                      to={`/products/${row.id}`}
                      data-testid="product-link"
                      className={cm.cn(
                        cm.display('block'),
                        cm.fontWeight('semibold'),
                        cm.textSize('sm'),
                        cm.textColor('on-surface'),
                        cm.when({ on: 'hover' }).textColor('primary'),
                      )}
                    >
                      {row.name}
                    </Link>
                  </td>
                  <td
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {row.category}
                  </td>
                  <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                    <span
                      data-testid="row-qty"
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.fontWeight('semibold'),
                        cm.tabularNumbers,
                      )}
                      style={{
                        color:
                          row.quantity === 0
                            ? 'var(--color-stock-out)'
                            : row.quantity <= row.threshold
                              ? 'var(--color-stock-low)'
                              : 'var(--color-stock-in)',
                      }}
                    >
                      {row.quantity.toLocaleString()}
                    </span>
                    <p
                      className={cm.cn(cm.textSize({ px: 11 }), cm.textColor('on-surface-variant'))}
                    >
                      {t(
                        'inventory.threshold',
                        { qty: row.threshold },
                        { defaultValue: 'reorder @ {{qty}}' },
                      )}
                    </p>
                  </td>
                  <td
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textAlign('right'),
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                      cm.tabularNumbers,
                    )}
                  >
                    ${(row.unitCostCents / 100).toFixed(2)}
                  </td>
                  <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                    <StockBadge quantity={row.quantity} threshold={row.threshold} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <footer
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span>
            {t(
              'inventory.pageStatus',
              {
                from: filtered.length === 0 ? 0 : pageStart + 1,
                to: Math.min(pageStart + PER_PAGE, filtered.length),
                total: filtered.length,
              },
              { defaultValue: '{{from}}–{{to}} of {{total}}' },
            )}
          </span>
          <div className={cm.cn(cm.flex({ gap: 'xs' }))}>
            <button
              type="button"
              onClick={() => listRoute.setPage(Math.max(1, page - 1))}
              disabled={page <= 1}
              className={cm.cn(
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.when({ on: 'hover' }).bgColor('background-secondary'),
                cm.when({ on: 'disabled' }).opacity(40),
              )}
            >
              {t('common.previous', {}, { defaultValue: 'Prev' })}
            </button>
            <span
              className={cm.cn(
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.tabularNumbers,
                cm.textColor('on-surface'),
              )}
            >
              {page} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => listRoute.setPage(Math.min(totalPages, page + 1))}
              disabled={page >= totalPages}
              className={cm.cn(
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.when({ on: 'hover' }).bgColor('background-secondary'),
                cm.when({ on: 'disabled' }).opacity(40),
              )}
            >
              {t('common.next', {}, { defaultValue: 'Next' })}
            </button>
          </div>
        </footer>
      </section>

      <Modal
        open={addOpen}
        onClose={() => {
          setAddOpen(false)
          setSubmitError(null)
        }}
        title={t('inventory.add.title', {}, { defaultValue: 'Add a new SKU' })}
        description={t(
          'inventory.add.description',
          {},
          { defaultValue: 'Create a product. Adjust stock and assign warehouses afterwards.' },
        )}
      >
        <form onSubmit={submitAddSku} className={cm.stack(3)} data-testid="add-sku-form">
          <Field
            id="add-sku-name"
            label={t('inventory.add.name', {}, { defaultValue: 'Product name' })}
            value={form.name}
            onChange={(v) => setForm({ ...form, name: v })}
            required
          />
          <Field
            id="add-sku-sku"
            label={t('inventory.add.sku', {}, { defaultValue: 'SKU code' })}
            value={form.sku}
            onChange={(v) => setForm({ ...form, sku: v })}
            required
          />
          <Field
            id="add-sku-category"
            label={t('form.category', {}, { defaultValue: 'Category' })}
            value={form.category}
            onChange={(v) => setForm({ ...form, category: v })}
          />
          <div className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(3))}>
            <Field
              id="add-sku-cost"
              label={t('inventory.add.cost', {}, { defaultValue: 'Cost price ($)' })}
              type="number"
              step="0.01"
              value={form.cost_price}
              onChange={(v) => setForm({ ...form, cost_price: v })}
            />
            <Field
              id="add-sku-sell"
              label={t('inventory.add.sell', {}, { defaultValue: 'Sell price ($)' })}
              type="number"
              step="0.01"
              value={form.sell_price}
              onChange={(v) => setForm({ ...form, sell_price: v })}
            />
          </div>
          <Field
            id="add-sku-threshold"
            label={t('inventory.add.threshold', {}, { defaultValue: 'Low stock threshold' })}
            type="number"
            value={form.low_stock_threshold}
            onChange={(v) => setForm({ ...form, low_stock_threshold: v })}
          />
          {submitError && (
            <p
              role="alert"
              className={cm.cn(
                cm.sp('p', 2),
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor('error', undefined, 40),
                cm.bgColor('error', 10),
                cm.textSize('xs'),
                cm.textColor('error'),
              )}
            >
              {submitError}
            </p>
          )}
          <div className={cm.cn(cm.flex({ justify: 'end', gap: 'sm' }), cm.sp('pt', 2))}>
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              disabled={submitting}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('background-secondary'),
                cm.when({ on: 'disabled' }).opacity(40),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
            <button
              type="submit"
              disabled={submitting}
              data-testid="add-sku-submit"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-dark'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('white'),
                cm.shadow(),
                cm.shadowColor('primary', 30),
                cm.when({ on: 'hover' }).opacity(95),
                cm.when({ on: 'disabled' }).opacity(40),
              )}
            >
              {submitting
                ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                : t('inventory.add.submit', {}, { defaultValue: 'Create SKU' })}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

function Th({ label, align = 'left' }: { label: string; align?: 'left' | 'right' }) {
  const cm = getClassMap()
  return (
    <th
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.textSize({ px: 10 }),
        cm.fontWeight('black'),
        cm.textTransform('uppercase'),
        cm.letterSpacing({ em: 0.16 }),
        cm.textColor('on-surface-variant'),
        align === 'right' ? cm.textAlign('right') : cm.textAlign('left'),
      )}
    >
      {label}
    </th>
  )
}

interface FilterSelectProps {
  value: string
  onChange: (value: string) => void
  options: readonly string[]
  icon: string
  renderLabel?: (value: string) => string
}

function FilterSelect({ value, onChange, options, icon, renderLabel }: FilterSelectProps) {
  const cm = getClassMap()
  return (
    <label
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'xs' }),
        cm.sp('px', 3),
        cm.h(10),
        cm.cornerRadius('lg'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
        cm.bgColor('surface-container-lowest'),
        cm.textSize('sm'),
        cm.textColor('on-surface'),
      )}
    >
      <span
        className={cm.cn(
          cm.iconGlyphFont,
          cm.textSize({ px: 16 }),
          cm.textColor('on-surface-variant'),
        )}
        data-icon={icon}
      >
        {icon}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cm.cn(
          cm.bgColor('transparent'),
          cm.borderStyle('none'),
          cm.outline('none'),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.sp('pr', 2),
        )}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {renderLabel ? renderLabel(option) : option}
          </option>
        ))}
      </select>
    </label>
  )
}

export default Inventory
