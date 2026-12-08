import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { OrderStatusBadge } from '../components/OrderStatusBadge.js'
import { type PickListEntry, PickListItem } from '../components/PickListItem.js'

interface ApiOrderItem {
  id: string
  productId?: string
  name: string
  quantity?: number
}

interface ApiOrderDetail {
  id: string
  externalOrderId?: string
  status?: string
  items?: ApiOrderItem[]
}

interface ApiInventoryRow {
  id: string
  sku?: string
  bin?: string | null
  name?: string
}

const STORAGE_KEY = 'wf-pick-progress'

interface StoredProgress {
  [orderId: string]: {
    [itemId: string]: number
  }
}

function readProgress(): StoredProgress {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as StoredProgress) : {}
  } catch (_error) {
    // corrupt localStorage data — fall back to empty progress
    return {}
  }
}

function writeProgress(state: StoredProgress) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (_error) {
    // storage quota exceeded — pick progress is best-effort, safe to skip
  }
}

export function PickList() {
  const navigate = useNavigate()
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const params = useParams<{ id: string }>()
  const orderId = params.id ?? ''
  const [order, setOrder] = useState<ApiOrderDetail | null>(null)
  const [entries, setEntries] = useState<PickListEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [advancing, setAdvancing] = useState(false)

  useEffect(() => {
    if (!orderId) return
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const [orderResp, inventoryResp] = await Promise.all([
          http.get<ApiOrderDetail>(`/orders/${orderId}`),
          http.get<ApiInventoryRow[]>('/inventory'),
        ])
        if (cancelled) return
        const orderRes = orderResp.data ?? null
        const inventoryRes = inventoryResp.data
        setOrder(orderRes)
        const items = orderRes?.items ?? []
        const inv = Array.isArray(inventoryRes) ? inventoryRes : []
        const skuByProductId: Record<string, { sku: string; bin: string }> = {}
        for (const it of inv) {
          if (it.id) skuByProductId[it.id] = { sku: it.sku ?? '', bin: it.bin ?? '' }
        }
        const stored = readProgress()[orderId] ?? {}
        const mapped: PickListEntry[] = items.map((item) => {
          const meta = item.productId ? skuByProductId[item.productId] : undefined
          return {
            id: item.id,
            sku: meta?.sku ?? item.productId?.slice(0, 8) ?? '—',
            productName: item.name,
            bin: meta?.bin ?? '—',
            quantityRequested: Number(item.quantity ?? 1),
            quantityPicked: Number(stored[item.id] ?? 0),
          }
        })
        setEntries(mapped)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http, orderId])

  function persist(next: PickListEntry[]) {
    const stored = readProgress()
    stored[orderId] = next.reduce<Record<string, number>>((acc, e) => {
      acc[e.id] = e.quantityPicked
      return acc
    }, {})
    writeProgress(stored)
  }

  function toggle(target: PickListEntry) {
    setEntries((prev) => {
      const next = prev.map((e) => {
        if (e.id !== target.id) return e
        const newPicked = e.quantityPicked >= e.quantityRequested ? 0 : e.quantityRequested
        return { ...e, quantityPicked: newPicked }
      })
      persist(next)
      return next
    })
  }

  const totalRequested = entries.reduce((sum, e) => sum + e.quantityRequested, 0)
  const totalPicked = entries.reduce((sum, e) => sum + e.quantityPicked, 0)
  const completionPercent =
    totalRequested === 0 ? 0 : Math.round((totalPicked / totalRequested) * 100)
  const allComplete = totalPicked >= totalRequested && totalRequested > 0

  async function complete() {
    if (!allComplete || !order) return
    setAdvancing(true)
    try {
      const status = order.status ?? 'pending'
      const next = status === 'pending' || status === 'picking' ? 'packed' : status
      await http.patch(`/orders/${orderId}`, { status: next })
      void track({ name: 'order.packed', properties: { orderId } })
      void navigate(`/orders/${orderId}`)
    } finally {
      setAdvancing(false)
    }
  }

  if (loading && !order) {
    return (
      <div className={cm.cn(cm.sp('p', 6), cm.textMuted)} data-testid="picklist-loading">
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }

  if (!order) {
    return (
      <div className={cm.stack(4)} data-testid="picklist-empty">
        <Link
          to="/orders"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.minH({ px: 36 }),
            cm.alignItems('center'),
            cm.alignSelf('start'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('pickList.back', {}, { defaultValue: 'Back to orders' })}
        </Link>
        <p className={cm.textMuted}>
          {t('pickList.notFound', {}, { defaultValue: 'Order not found.' })}
        </p>
      </div>
    )
  }

  return (
    <div className={cm.stack(6)} data-testid="picklist-page">
      <header
        className={cm.cn(
          cm.flex({ align: 'start', justify: 'between', gap: 'md' }),
          cm.flexWrap('wrap'),
        )}
      >
        <div className={cm.stack(1)}>
          <Link
            to={`/orders/${orderId}`}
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
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
              data-icon="arrow_back"
            >
              arrow_back
            </span>
            {t('pickList.back', {}, { defaultValue: 'Back to order' })}
          </Link>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
            <h1
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface'),
              )}
            >
              PICK · {order.externalOrderId ?? orderId.slice(0, 8)}
            </h1>
            <OrderStatusBadge status={(order.status as 'picking' | 'packed') ?? 'picking'} />
          </div>
        </div>
        <button
          type="button"
          disabled={!allComplete || advancing}
          onClick={complete}
          data-testid="picklist-complete"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 6),
            cm.h(12),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('secondary'),
            cm.gradientTo('secondary-light'),
            cm.textColor('on-secondary'),
            cm.shadow(),
            cm.shadowColor('secondary', 30),
            cm.when({ on: 'hover' }).opacity(95),
            cm.when({ on: 'disabled' }).opacity(50),
            cm.transition('all'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
            data-icon="check_circle"
          >
            check_circle
          </span>
          {t('pickList.completeCta', {}, { defaultValue: 'Complete pick' })}
        </button>
      </header>

      <article
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.sp('p', 5),
          cm.cornerRadius('2xl'),
          cm.textColor('on-primary'),
          cm.flexWrap('wrap'),
        )}
        style={{
          backgroundImage:
            'linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-dark) 100%)',
        }}
        data-testid="picklist-progress"
      >
        <div className={cm.stack(1)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.22 }),
              cm.textColor('on-primary', 70),
            )}
          >
            {t('pickList.progress.eyebrow', {}, { defaultValue: 'Pick progress' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.letterSpacing('tight'),
            )}
          >
            {totalPicked}
            <span className={cm.cn(cm.textColor('on-primary', 60))}> / {totalRequested}</span>
            <span
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('on-primary', 70),
                cm.fontWeight('bold'),
                cm.sp('ml', 2),
              )}
            >
              · {completionPercent}%
            </span>
          </p>
        </div>
        <div className={cm.cn(cm.w('1/2'), cm.minW({ px: 160 }))}>
          <div
            className={cm.cn(
              cm.h(3),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 15),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(cm.h('full'), cm.bgColor('secondary'), cm.transition('all'))}
              style={{ width: `${completionPercent}%` }}
            />
          </div>
        </div>
      </article>

      <article
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 60),
          cm.bgColor('surface-container-lowest'),
          cm.overflow('hidden'),
        )}
        data-testid="picklist-items"
      >
        {!loading && entries.length === 0 ? (
          <p
            className={cm.cn(cm.sp('p', 6), cm.textMuted, cm.textSize('sm'))}
            data-testid="picklist-empty-list"
          >
            {t('pickList.empty', {}, { defaultValue: 'No items on this order.' })}
          </p>
        ) : (
          <div className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 50))}>
            {entries.map((entry) => (
              <PickListItem key={entry.id} entry={entry} onToggle={toggle} />
            ))}
          </div>
        )}
      </article>
    </div>
  )
}

export default PickList
