import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { FulfillmentKpiCard } from '../components/FulfillmentKpiCard.js'
import { type CarrierId, useDefaultCarrier } from '../lib/preferences.js'

interface ApiShipment {
  id: string
  manifest_number?: string | null
  tracking_number?: string | null
  carrier?: string | null
  service?: string | null
  dock?: string | null
  weight_oz?: number | null
  status?: string
  cutoff_at?: string | null
  created_at?: string
}

const STATE_META: Record<string, { label: string; bg: string; color: string; icon: string }> = {
  label_created: {
    label: 'Staged',
    bg: 'var(--color-order-pending-bg)',
    color: 'var(--color-order-pending)',
    icon: 'inventory_2',
  },
  in_transit: {
    label: 'In transit',
    bg: 'var(--color-order-picking-bg)',
    color: 'var(--color-order-picking)',
    icon: 'local_shipping',
  },
  delivered: {
    label: 'Delivered',
    bg: 'var(--color-order-shipped-bg)',
    color: 'var(--color-order-shipped)',
    icon: 'check_circle',
  },
  exception: {
    label: 'Exception',
    bg: 'var(--color-stock-out-bg)',
    color: 'var(--color-stock-out)',
    icon: 'error',
  },
}

export function Shipments() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [rows, setRows] = useState<ApiShipment[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const defaultCarrier = useDefaultCarrier()
  const [carrier, setCarrier] = useState<CarrierId>(defaultCarrier)
  const [showForm, setShowForm] = useState(false)

  async function refresh() {
    setLoading(true)
    try {
      const res = await http.get<ApiShipment[]>('/shipments')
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
        const res = await http.get<ApiShipment[]>('/shipments')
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
    setCreating(true)
    try {
      await http.post('/shipments', {
        carrier,
        weight_oz: 16,
        status: 'label_created',
      })
      void track({ name: 'shipment.created', properties: { carrier } })
      setShowForm(false)
      await refresh()
    } finally {
      setCreating(false)
    }
  }

  const stats = {
    staged: rows.filter((r) => r.status === 'label_created').length,
    transit: rows.filter((r) => r.status === 'in_transit').length,
    delivered: rows.filter((r) => r.status === 'delivered').length,
    weight: rows.reduce((s, r) => s + Number(r.weight_oz ?? 0) / 16, 0),
  }

  return (
    <div className={cm.stack(8)} data-testid="shipments-page">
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
            {t('shipments.eyebrow', {}, { defaultValue: 'Outbound shipments' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('shipments.title', {}, { defaultValue: 'Manifests' })}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'shipments.subtitle',
              { count: rows.length },
              { defaultValue: '{{count}} manifests in motion' },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          data-testid="shipments-new-toggle"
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
            : t('shipments.new', {}, { defaultValue: 'New manifest' })}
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
          data-testid="shipments-new-form"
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
              {t('shipments.carrier', {}, { defaultValue: 'Carrier' })}
            </span>
            <select
              value={carrier}
              onChange={(e) => setCarrier(e.target.value as 'usps' | 'ups' | 'fedex' | 'dhl')}
              data-testid="shipments-carrier"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
              )}
            >
              <option value="usps">USPS</option>
              <option value="ups">UPS</option>
              <option value="fedex">FedEx</option>
              <option value="dhl">DHL</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={creating}
            data-testid="shipments-create-submit"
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
            {t('shipments.create', {}, { defaultValue: 'Create label' })}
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
          label={t('shipments.kpis.staged', {}, { defaultValue: 'Staged' })}
          value={String(stats.staged)}
          tone="pending"
          icon="inventory"
        />
        <FulfillmentKpiCard
          label={t('shipments.kpis.transit', {}, { defaultValue: 'In transit' })}
          value={String(stats.transit)}
          tone="picking"
          icon="local_shipping"
        />
        <FulfillmentKpiCard
          label={t('shipments.kpis.delivered', {}, { defaultValue: 'Delivered' })}
          value={String(stats.delivered)}
          tone="shipped"
          icon="check_circle"
        />
        <FulfillmentKpiCard
          label={t('shipments.kpis.weight', {}, { defaultValue: 'Weight (lb)' })}
          value={stats.weight.toFixed(1)}
          tone="primary"
          icon="scale"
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
        data-testid="shipments-table"
      >
        <div className={cm.cn(cm.overflow('auto', 'x'))}>
          <table className={cm.cn(cm.w('full'), cm.minW({ px: 560 }), cm.textSize('sm'))}>
            <thead>
              <tr
                className={cm.cn(
                  cm.textAlign('left'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.2 }),
                  cm.textColor('white'),
                )}
                style={{ backgroundColor: 'var(--color-sidebar)' }}
              >
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.fontWeight('bold'))}>
                  {t('shipments.cols.manifest', {}, { defaultValue: 'Manifest' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.fontWeight('bold'))}>
                  {t('shipments.cols.carrier', {}, { defaultValue: 'Carrier' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.fontWeight('bold'))}>
                  {t('shipments.cols.tracking', {}, { defaultValue: 'Tracking' })}
                </th>
                <th
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.textAlign('right'),
                  )}
                >
                  {t('shipments.cols.weight', {}, { defaultValue: 'Weight' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.fontWeight('bold'))}>
                  {t('shipments.cols.state', {}, { defaultValue: 'State' })}
                </th>
              </tr>
            </thead>
            <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 50))}>
              {loading && (
                <tr>
                  <td
                    colSpan={5}
                    className={cm.cn(
                      cm.sp('p', 6),
                      cm.textMuted,
                      cm.textAlign('center'),
                      cm.textSize('sm'),
                    )}
                  >
                    {t('shipments.loading', {}, { defaultValue: 'Loading shipments…' })}
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className={cm.cn(
                      cm.sp('p', 6),
                      cm.textMuted,
                      cm.textAlign('center'),
                      cm.textSize('sm'),
                    )}
                    data-testid="shipments-empty"
                  >
                    {t(
                      'shipments.empty',
                      {},
                      { defaultValue: 'No shipments yet — create one above.' },
                    )}
                  </td>
                </tr>
              )}
              {!loading &&
                rows.map((row) => {
                  const meta = STATE_META[row.status ?? 'label_created'] ?? STATE_META.label_created
                  return (
                    <tr
                      key={row.id}
                      className={cm.cn(
                        cm.when({ on: 'hover' }).bgColor('background-secondary'),
                        cm.transition('colors'),
                      )}
                      data-testid="shipment-row"
                    >
                      <td
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 3),
                          cm.fontFamily('mono'),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                        )}
                        style={{ color: 'var(--color-sku)' }}
                      >
                        <Link
                          to={`/shipments/${row.id}`}
                          className={cm.cn(cm.when({ on: 'hover' }).textDecoration('underline'))}
                        >
                          {row.manifest_number ?? row.id.slice(0, 8)}
                        </Link>
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 3),
                          cm.textColor('on-surface'),
                          cm.textTransform('uppercase'),
                        )}
                      >
                        {row.carrier}
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 3),
                          cm.fontFamily('mono'),
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {row.tracking_number ?? '—'}
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 3),
                          cm.fontFamily('mono'),
                          cm.textAlign('right'),
                          cm.tabularNumbers,
                        )}
                      >
                        {(Number(row.weight_oz ?? 0) / 16).toFixed(1)} lb
                      </td>
                      <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                        <span
                          className={cm.cn(
                            cm.display('inline-flex'),
                            cm.alignItems('center'),
                            cm.gap(1),
                            cm.cornerRadius('full'),
                            cm.sp('px', 3),
                            cm.sp('py', 1),
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing({ em: 0.16 }),
                          )}
                          style={{ backgroundColor: meta.bg, color: meta.color }}
                        >
                          <span
                            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}
                            data-icon={meta.icon}
                          >
                            {meta.icon}
                          </span>
                          {meta.label}
                        </span>
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  )
}

export default Shipments
