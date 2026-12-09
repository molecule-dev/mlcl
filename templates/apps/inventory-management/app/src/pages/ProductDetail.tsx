import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { InventoryKpiCard } from '../components/InventoryKpiCard.js'
import { type MovementEntry, type MovementKind, MovementRow } from '../components/MovementRow.js'
import { StockBadge } from '../components/StockBadge.js'

interface ApiStockLevel {
  id: string
  product_id: string
  warehouse_id: string
  quantity: number
}

interface ApiProduct {
  id: string
  name: string
  sku: string
  barcode?: string | null
  category?: string | null
  unit?: string | null
  description?: string | null
  cost_price?: number | null
  sell_price?: number | null
  low_stock_threshold?: number | null
  status?: string
  stock_levels?: ApiStockLevel[]
}

interface ApiWarehouse {
  id: string
  name: string
  code?: string | null
  city?: string | null
}

interface ApiMovement {
  id: string
  product_id?: string | null
  warehouse_id?: string | null
  quantity_change: number
  reason: string
  reference?: string | null
  created_at?: string | null
}

function reasonToKind(reason: string, qty: number): MovementKind {
  if (reason === 'transfer') return 'transfer'
  if (reason === 'adjustment') return 'adjustment'
  if (qty >= 0) return 'inbound'
  return 'outbound'
}

export function ProductDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()

  const [product, setProduct] = useState<ApiProduct | null>(null)
  const [warehouses, setWarehouses] = useState<Map<string, ApiWarehouse>>(new Map())
  const [movements, setMovements] = useState<ApiMovement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const [prodResp, whResp, movResp] = await Promise.all([
        http.get<ApiProduct>(`/products/${id}`),
        http.get<ApiWarehouse[]>('/warehouses'),
        http.get<ApiMovement[]>(`/stock/movements?product_id=${encodeURIComponent(id)}&limit=20`),
      ])
      setProduct((prodResp.data ?? null) as ApiProduct | null)
      const whMap = new Map<string, ApiWarehouse>()
      for (const w of Array.isArray(whResp.data) ? whResp.data : []) whMap.set(String(w.id), w)
      setWarehouses(whMap)
      setMovements(Array.isArray(movResp.data) ? movResp.data : [])
    } catch (err) {
      const apiError = (err as { response?: { data?: { error?: string }; status?: number } })
        ?.response
      if (apiError?.status === 404) {
        setError(t('productDetail.notFound', {}, { defaultValue: 'Product not found' }))
      } else {
        setError(
          apiError?.data?.error ?? (err instanceof Error ? err.message : 'Failed to load product'),
        )
      }
    } finally {
      setLoading(false)
    }
  }, [http, id, t])

  useEffect(() => {
    void load()
  }, [load])

  const totalOnHand = useMemo(() => {
    return (product?.stock_levels ?? []).reduce((sum, s) => sum + Number(s.quantity), 0)
  }, [product])

  const threshold = product?.low_stock_threshold ?? 10

  const movementEntries: MovementEntry[] = useMemo(() => {
    return movements.map((m) => {
      const wh = m.warehouse_id ? warehouses.get(String(m.warehouse_id)) : undefined
      return {
        id: String(m.id),
        kind: reasonToKind(m.reason, Number(m.quantity_change)),
        productName: product?.name ?? '',
        sku: product?.sku ?? '',
        quantity: Number(m.quantity_change),
        warehouse: wh?.name,
        reason: m.reference ?? m.reason,
        occurredAt: m.created_at ?? new Date().toISOString(),
      }
    })
  }, [movements, warehouses, product])

  const handlePrintLabels = () => {
    if (typeof window !== 'undefined') {
      window.print()
    }
  }

  if (loading && !product) {
    return (
      <div
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 60),
          cm.bgColor('surface-container-lowest'),
          cm.sp('p', 8),
        )}
      >
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('productDetail.loading', {}, { defaultValue: 'Loading product…' })}
        </p>
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className={cm.stack(4)}>
        <Link
          to="/inventory"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} data-icon="arrow_back">
            arrow_back
          </span>
          {t('productDetail.back', {}, { defaultValue: 'Back to inventory' })}
        </Link>
        <div
          role="alert"
          className={cm.cn(
            cm.cornerRadius('lg'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
          )}
        >
          {error ?? t('productDetail.notFound', {}, { defaultValue: 'Product not found' })}
        </div>
      </div>
    )
  }

  return (
    <div className={cm.stack(8)}>
      <Link
        to="/inventory"
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
          cm.textColor('primary'),
          cm.when({ on: 'hover' }).textDecoration('underline'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} data-icon="arrow_back">
          arrow_back
        </span>
        {t('productDetail.back', {}, { defaultValue: 'Back to inventory' })}
      </Link>

      <header
        className={cm.cn(
          cm.display('grid'),
          cm.when({ from: 'lg' }).gridTemplate([{ fr: 2 }, { fr: 1 }]),
          cm.gap(6),
        )}
      >
        <div className={cm.stack(3)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.22 }),
              cm.textColor('primary'),
            )}
          >
            {t('productDetail.eyebrow', {}, { defaultValue: 'Product profile' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {product.name}
          </h1>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.letterSpacing('wide'),
              )}
              style={{ color: 'var(--color-sku)' }}
            >
              {product.sku}
            </span>
            {product.category && (
              <>
                <span className={cm.cn(cm.textColor('on-surface-variant'))}>·</span>
                <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {product.category}
                </span>
              </>
            )}
            <StockBadge quantity={totalOnHand} threshold={threshold * 2} />
          </div>
          {product.description && (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
              )}
            >
              {product.description}
            </p>
          )}
          <div
            className={cm.cn(
              cm.flex({ gap: 'md' }),
              cm.flexWrap('wrap'),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span>
              {t('productDetail.cost', {}, { defaultValue: 'Cost' })}: $
              {Number(product.cost_price ?? 0).toFixed(2)}
            </span>
            <span>
              {t('productDetail.sell', {}, { defaultValue: 'Sell' })}: $
              {Number(product.sell_price ?? 0).toFixed(2)}
            </span>
            <span>
              {t('productDetail.unit', {}, { defaultValue: 'Unit' })}: {product.unit ?? 'each'}
            </span>
            <span>
              {t('productDetail.threshold', {}, { defaultValue: 'Threshold' })}: {threshold}
            </span>
          </div>
        </div>
        <article
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'sm' }),
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 60),
            cm.bgColor('surface-container-lowest'),
            cm.textAlign('center'),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.22 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('productDetail.barcode', {}, { defaultValue: 'Barcode' })} ·{' '}
            {product.barcode ?? product.sku}
          </p>
          <svg
            viewBox="0 0 200 60"
            className={cm.cn(cm.h(16), cm.w('full'))}
            aria-hidden="true"
            style={{ color: 'var(--color-sidebar)' }}
          >
            {[
              3, 8, 11, 18, 24, 30, 35, 40, 47, 53, 60, 65, 72, 80, 88, 95, 102, 109, 117, 124, 130,
              138, 145, 153, 160, 167, 174, 182, 189, 195,
            ].map((x, i) => (
              <rect
                key={x}
                x={x}
                y="0"
                width={i % 4 === 0 ? 3 : i % 3 === 0 ? 2 : 1}
                height="60"
                fill="currentColor"
              />
            ))}
          </svg>
          <button
            type="button"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('md'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).bgColor('primary', 10),
            )}
            onClick={handlePrintLabels}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} data-icon="print">
              print
            </span>
            {t('productDetail.print', {}, { defaultValue: 'Print labels' })}
          </button>
        </article>
      </header>

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'sm' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(4),
          cm.gap(4),
        )}
      >
        <InventoryKpiCard
          label={t('productDetail.kpis.onHand', {}, { defaultValue: 'On hand' })}
          value={totalOnHand.toLocaleString()}
          tone="primary"
          icon="inventory_2"
        />
        <InventoryKpiCard
          label={t('productDetail.kpis.locations', {}, { defaultValue: 'Locations' })}
          value={String((product.stock_levels ?? []).length)}
          tone="info"
          icon="warehouse"
        />
        <InventoryKpiCard
          label={t('productDetail.kpis.threshold', {}, { defaultValue: 'Reorder at' })}
          value={String(threshold)}
          tone={totalOnHand <= threshold ? 'error' : 'success'}
          icon="vertical_align_bottom"
        />
        <InventoryKpiCard
          label={t('productDetail.kpis.recent', {}, { defaultValue: 'Recent moves' })}
          value={String(movements.length)}
          tone="success"
          icon="history"
        />
      </section>

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.when({ from: 'lg' }).gridColumns(2),
          cm.gap(6),
          cm.when({ children: true }).minW(0),
        )}
      >
        <section
          className={cm.cn(
            cm.stack(4),
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 60),
            cm.bgColor('surface-container-lowest'),
          )}
        >
          <header>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.2 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('productDetail.locations.eyebrow', {}, { defaultValue: 'Where it lives' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('productDetail.locations.title', {}, { defaultValue: 'Stock by warehouse' })}
            </h2>
          </header>
          <div className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
            {(product.stock_levels ?? []).length === 0 && (
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('py', 3),
                )}
              >
                {t(
                  'productDetail.locations.empty',
                  {},
                  {
                    defaultValue:
                      'No stock recorded yet — this product has zero on-hand at every warehouse.',
                  },
                )}
              </p>
            )}
            {(product.stock_levels ?? []).map((loc) => {
              const wh = warehouses.get(String(loc.warehouse_id))
              return (
                <div
                  key={loc.id}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('py', 3),
                  )}
                >
                  <div className={cm.stack(1)}>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {wh?.name ?? '—'}
                    </p>
                    <p
                      className={cm.cn(cm.textSize({ px: 11 }), cm.textColor('on-surface-variant'))}
                    >
                      {wh?.code ?? loc.warehouse_id}
                    </p>
                  </div>
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.fontWeight('bold'),
                        cm.tabularNumbers,
                        cm.textColor('on-surface'),
                      )}
                    >
                      {loc.quantity}
                    </span>
                    <StockBadge quantity={Number(loc.quantity)} threshold={threshold} />
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.stack(2),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 60),
            cm.bgColor('surface-container-lowest'),
            cm.overflow('hidden'),
          )}
        >
          <header className={cm.cn(cm.sp('px', 6), cm.sp('pt', 6))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.2 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('productDetail.history.eyebrow', {}, { defaultValue: 'Movement history' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('nav.recentActivity', {}, { defaultValue: 'Recent activity' })}
            </h2>
          </header>
          <div className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
            {movementEntries.length === 0 && (
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('px', 6),
                  cm.sp('py', 4),
                )}
              >
                {t(
                  'productDetail.history.empty',
                  {},
                  { defaultValue: 'No recorded movements yet.' },
                )}
              </p>
            )}
            {movementEntries.map((entry) => (
              <MovementRow key={entry.id} entry={entry} />
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

export default ProductDetail
