import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { FulfillmentKpiCard } from '../components/FulfillmentKpiCard.js'

interface ApiInventoryRow {
  id: string
  name?: string
  sku?: string
  bin?: string | null
  onHand?: number | string | null
  reorderPoint?: number | string | null
  price?: number | string | null
  description?: string | null
  movements?: ApiMovement[]
}

interface ApiMovement {
  id: string
  type?: string
  quantity?: number
  reason?: string
  createdAt?: string
}

export function InventoryDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const params = useParams<{ sku: string }>()
  const id = params.sku ?? ''
  const [row, setRow] = useState<ApiInventoryRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [adjustOpen, setAdjustOpen] = useState(false)
  const [delta, setDelta] = useState('1')
  const [reason, setReason] = useState('manual_adjust')
  const [submitting, setSubmitting] = useState(false)

  async function refresh() {
    setLoading(true)
    try {
      const res = await http.get<ApiInventoryRow>(`/inventory/${id}`)
      setRow(res.data ?? null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!id) return
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const res = await http.get<ApiInventoryRow>(`/inventory/${id}`)
        if (cancelled) return
        setRow(res.data ?? null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http, id])

  async function handleAdjust(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      const numeric = Number(delta)
      if (Number.isFinite(numeric) && numeric !== 0) {
        await http.post(`/inventory/${id}/adjust`, { delta: numeric, reason })
        void track({
          name: 'stock.adjusted',
          properties: { productId: id, delta: numeric, reason },
        })
      }
      setAdjustOpen(false)
      setDelta('1')
      await refresh()
    } finally {
      setSubmitting(false)
    }
  }

  if (loading && !row) {
    return (
      <div className={cm.cn(cm.sp('p', 6), cm.textMuted)} data-testid="inventory-detail-loading">
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }

  if (!row) {
    return (
      <div className={cm.stack(4)} data-testid="inventory-detail-empty">
        <Link
          to="/inventory"
          className={cm.cn(
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('inventoryDetail.back', {}, { defaultValue: 'Back to inventory' })}
        </Link>
        <p className={cm.textMuted}>
          {t('inventoryDetail.notFound', {}, { defaultValue: 'Item not found.' })}
        </p>
      </div>
    )
  }

  const onHand = Number(row.onHand ?? 0)
  const reorder = Number(row.reorderPoint ?? 10)
  const movements = Array.isArray(row.movements) ? row.movements : []

  return (
    <div className={cm.stack(8)} data-testid="inventory-detail-page">
      <header className={cm.stack(2)}>
        <Link
          to="/inventory"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.22 }),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} data-icon="arrow_back">
            arrow_back
          </span>
          {t('inventoryDetail.back', {}, { defaultValue: 'Back to inventory' })}
        </Link>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('wider'),
            )}
            style={{ color: 'var(--color-sku)' }}
          >
            {row.sku}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {row.name}
          </h1>
        </div>
        {row.description && (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {row.description}
          </p>
        )}
      </header>

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(2),
          cm.when({ from: 'md' }).gridColumns(4),
          cm.gap(4),
        )}
      >
        <FulfillmentKpiCard
          label={t('inventoryDetail.kpis.onHand', {}, { defaultValue: 'On hand' })}
          value={onHand.toLocaleString()}
          tone="primary"
          icon="inventory_2"
        />
        <FulfillmentKpiCard
          label={t('inventoryDetail.kpis.reorder', {}, { defaultValue: 'Reorder pt' })}
          value={reorder.toLocaleString()}
          tone="warning"
          icon="warning"
        />
        <FulfillmentKpiCard
          label={t('inventoryDetail.kpis.bin', {}, { defaultValue: 'Bin' })}
          value={String(row.bin ?? '—')}
          tone="info"
          icon="inventory"
        />
        <FulfillmentKpiCard
          label={t('inventoryDetail.kpis.price', {}, { defaultValue: 'Unit price' })}
          value={`$${(Number(row.price ?? 0) / 100).toFixed(2)}`}
          tone="success"
          icon="payments"
        />
      </section>

      <article
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 60),
          cm.bgColor('surface-container-lowest'),
          cm.stack(4),
        )}
        data-testid="inventory-adjust-card"
      >
        <header className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
          <div className={cm.stack(1)}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.2 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('inventoryDetail.adjust.eyebrow', {}, { defaultValue: 'Adjust on-hand' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('inventoryDetail.adjust.title', {}, { defaultValue: 'Manual adjustment' })}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setAdjustOpen((v) => !v)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('background-secondary'),
            )}
            data-testid="inventory-adjust-toggle"
          >
            {adjustOpen
              ? t('common.cancel', {}, { defaultValue: 'Cancel' })
              : t('inventoryDetail.adjust.open', {}, { defaultValue: 'Adjust' })}
          </button>
        </header>
        {adjustOpen && (
          <form
            onSubmit={handleAdjust}
            className={cm.cn(cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'), cm.alignItems('end'))}
            data-testid="inventory-adjust-form"
          >
            <label className={cm.stack(1)}>
              <span
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('inventoryDetail.adjust.delta', {}, { defaultValue: 'Delta (+/−)' })}
              </span>
              <input
                type="number"
                value={delta}
                onChange={(e) => setDelta(e.target.value)}
                data-testid="inventory-adjust-delta"
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface'),
                  cm.textColor('on-surface'),
                  cm.w(32),
                )}
              />
            </label>
            <label className={cm.cn(cm.stack(1), cm.flexFactor(1), cm.minW({ px: 200 }))}>
              <span
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('inventoryDetail.adjust.reason', {}, { defaultValue: 'Reason' })}
              </span>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                data-testid="inventory-adjust-reason"
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface'),
                  cm.textColor('on-surface'),
                  cm.w('full'),
                )}
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              data-testid="inventory-adjust-submit"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).opacity(95),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {t('inventoryDetail.adjust.save', {}, { defaultValue: 'Save adjustment' })}
            </button>
          </form>
        )}
      </article>

      <article
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 60),
          cm.bgColor('surface-container-lowest'),
          cm.stack(4),
        )}
        data-testid="inventory-movements-card"
      >
        <header className={cm.stack(1)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.2 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('inventoryDetail.movements.eyebrow', {}, { defaultValue: 'Recent movements' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('inventoryDetail.movements.title', {}, { defaultValue: 'Ledger' })}
          </h2>
        </header>
        {movements.length === 0 ? (
          <p
            className={cm.cn(cm.textSize('sm'), cm.textMuted)}
            data-testid="inventory-movements-empty"
          >
            {t('inventoryDetail.movements.empty', {}, { defaultValue: 'No movements yet.' })}
          </p>
        ) : (
          <div className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
            {movements.map((m) => {
              const qty = Number(m.quantity ?? 0)
              const positive = m.type === 'in'
              const color = positive ? 'var(--color-stock-in)' : 'var(--color-stock-out)'
              return (
                <div
                  key={m.id}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                    cm.sp('py', 3),
                  )}
                >
                  <div className={cm.cn(cm.minW(0), cm.stack(0))}>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {m.reason ?? m.type}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 11 }),
                        cm.textColor('on-surface-variant'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                      )}
                    >
                      {m.createdAt ? new Date(m.createdAt).toLocaleString() : ''}
                    </p>
                  </div>
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.tabularNumbers,
                    )}
                    style={{ color }}
                  >
                    {positive ? '+' : '−'}
                    {qty}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </article>
    </div>
  )
}

export default InventoryDetail
