import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { FulfillmentKpiCard } from '../components/FulfillmentKpiCard.js'

interface ApiReturn {
  id: string
  rma_number?: string | null
  reason?: string | null
  status?: string
  resolution?: string | null
  received_at?: string | null
  created_at?: string
}

const RES_META: Record<string, { label: string; bg: string; color: string; icon: string }> = {
  inspect: {
    label: 'Inspect',
    bg: 'var(--color-order-pending-bg)',
    color: 'var(--color-order-pending)',
    icon: 'visibility',
  },
  restock: {
    label: 'Restock',
    bg: 'var(--color-order-shipped-bg)',
    color: 'var(--color-order-shipped)',
    icon: 'redo',
  },
  damage: {
    label: 'Damage',
    bg: 'var(--color-order-returned-bg)',
    color: 'var(--color-order-returned)',
    icon: 'error',
  },
  refurbish: {
    label: 'Refurbish',
    bg: 'var(--color-stock-backorder-bg)',
    color: 'var(--color-stock-backorder)',
    icon: 'build',
  },
}

const STATUS_OPTIONS = ['issued', 'in_transit', 'received', 'refunded', 'closed'] as const

export function Returns() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [rows, setRows] = useState<ApiReturn[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [reason, setReason] = useState('')
  const [showForm, setShowForm] = useState(false)

  async function refresh() {
    setLoading(true)
    try {
      const res = await http.get<ApiReturn[]>('/returns')
      const data = res.data
      setRows(Array.isArray(data) ? data : [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const res = await http.get<ApiReturn[]>('/returns')
        if (cancelled) return
        const data = res.data
        setRows(Array.isArray(data) ? data : [])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!reason.trim()) return
    setCreating(true)
    try {
      await http.post('/returns', { reason: reason.trim(), status: 'issued' })
      void track({ name: 'return.created', properties: { reason: reason.trim() } })
      setReason('')
      setShowForm(false)
      await refresh()
    } finally {
      setCreating(false)
    }
  }

  async function setStatus(id: string, next: string) {
    await http.patch(`/returns/${id}`, { status: next })
    void track({ name: 'return.status_changed', properties: { returnId: id, to: next } })
    await refresh()
  }

  return (
    <div className={cm.stack(8)} data-testid="returns-page">
      <header
        className={cm.cn(
          cm.flex({ align: 'start', justify: 'between', gap: 'md' }),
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
            {t('returns.eyebrow', {}, { defaultValue: 'Reverse logistics' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('returns.title', {}, { defaultValue: 'Returns triage' })}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'returns.subtitle',
              { count: rows.length },
              { defaultValue: '{{count}} RMAs awaiting disposition' },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          data-testid="returns-new-toggle"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.shadow(),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'hover' }).opacity(95),
          )}
        >
          {showForm
            ? t('common.cancel', {}, { defaultValue: 'Cancel' })
            : t('returns.new', {}, { defaultValue: 'New RMA' })}
        </button>
      </header>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className={cm.cn(
            cm.sp('p', 4),
            cm.flex({ gap: 'sm' }),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 60),
            cm.bgColor('surface-container-lowest'),
            cm.alignItems('end'),
            cm.flexWrap('wrap'),
          )}
          data-testid="returns-new-form"
        >
          <label className={cm.cn(cm.stack(1), cm.flexFactor(1), cm.minW({ px: 240 }))}>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('returns.reason', {}, { defaultValue: 'Reason' })}
            </span>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              data-testid="returns-reason"
              required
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
              placeholder={t(
                'returns.reasonPlaceholder',
                {},
                { defaultValue: 'Why is this being returned?' },
              )}
            />
          </label>
          <button
            type="submit"
            disabled={creating || !reason.trim()}
            data-testid="returns-create-submit"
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
            {t('returns.create', {}, { defaultValue: 'Issue RMA' })}
          </button>
        </form>
      )}

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(2),
          cm.when({ from: 'sm' }).gridColumns(4),
          cm.gap(4),
        )}
      >
        <FulfillmentKpiCard
          label={t('returns.kpis.inspect', {}, { defaultValue: 'To inspect' })}
          value={String(rows.filter((s) => s.resolution === 'inspect').length)}
          tone="pending"
          icon="visibility"
        />
        <FulfillmentKpiCard
          label={t('returns.kpis.restock', {}, { defaultValue: 'Restock' })}
          value={String(rows.filter((s) => s.resolution === 'restock').length)}
          tone="shipped"
          icon="redo"
        />
        <FulfillmentKpiCard
          label={t('returns.kpis.received', {}, { defaultValue: 'Received' })}
          value={String(rows.filter((s) => s.status === 'received').length)}
          tone="success"
          icon="inbox"
        />
        <FulfillmentKpiCard
          label={t('common.open', {}, { defaultValue: 'Open' })}
          value={String(rows.filter((s) => s.status === 'issued').length)}
          tone="warning"
          icon="pending"
        />
      </section>

      <article
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 60),
          cm.bgColor('surface-container-lowest'),
          cm.overflow('hidden'),
        )}
        data-testid="returns-list"
      >
        <div className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 50))}>
          {loading && (
            <p className={cm.cn(cm.sp('p', 6), cm.textMuted, cm.textSize('sm'))}>
              {t('returns.loading', {}, { defaultValue: 'Loading returns…' })}
            </p>
          )}
          {!loading && rows.length === 0 && (
            <p
              className={cm.cn(cm.sp('p', 6), cm.textMuted, cm.textSize('sm'))}
              data-testid="returns-empty"
            >
              {t('returns.empty', {}, { defaultValue: 'No returns yet.' })}
            </p>
          )}
          {!loading &&
            rows.map((row) => {
              const meta = RES_META[row.resolution ?? 'inspect'] ?? RES_META.inspect
              return (
                <div
                  key={row.id}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                    cm.sp('px', 6),
                    cm.sp('py', 4),
                    cm.accentCard({ tone: 'custom' }),
                    cm.when({ on: 'hover' }).bgColor('background-secondary'),
                    cm.transition('colors'),
                    cm.flexWrap('wrap'),
                  )}
                  style={{ ['--mol-accent' as string]: meta.color }}
                  data-testid="return-row"
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}>
                    <span
                      className={cm.cn(
                        cm.h(9),
                        cm.w(9),
                        cm.cornerRadius('full'),
                        cm.display('inline-flex'),
                      )}
                      style={{ backgroundColor: meta.bg, color: meta.color }}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize({ px: 18 }),
                          cm.sp('m', 'auto'),
                        )}
                        data-icon={meta.icon}
                      >
                        {meta.icon}
                      </span>
                    </span>
                    <div className={cm.stack(0)}>
                      <div className={cm.cn(cm.flex({ gap: 'sm', align: 'center' }))}>
                        <span
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                          )}
                          style={{ color: 'var(--color-sku)' }}
                        >
                          {row.rma_number ?? row.id.slice(0, 8)}
                        </span>
                        <span className={cm.cn(cm.textColor('on-surface-variant'))}>·</span>
                        <span
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('semibold'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {row.reason ?? '—'}
                        </span>
                      </div>
                      <p
                        className={cm.cn(
                          cm.textSize({ px: 11 }),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {row.created_at ? new Date(row.created_at).toLocaleString() : ''}
                      </p>
                    </div>
                  </div>
                  <div
                    className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}
                  >
                    <select
                      value={row.status ?? 'issued'}
                      onChange={(e) => setStatus(row.id, e.target.value)}
                      data-testid="return-status-select"
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.bgColor('surface'),
                        cm.textSize('xs'),
                      )}
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )
            })}
        </div>
      </article>
    </div>
  )
}

export default Returns
