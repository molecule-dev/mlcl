import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ApiShipmentEvent {
  id: string
  status?: string
  description?: string
  location?: string
  created_at?: string
}

interface ApiShipmentDetail {
  id: string
  manifest_number?: string | null
  tracking_number?: string | null
  carrier?: string | null
  service?: string | null
  dock?: string | null
  weight_oz?: number | null
  status?: string
  events?: ApiShipmentEvent[]
}

const STATUSES = [
  { value: 'label_created', label: 'Label created' },
  { value: 'in_transit', label: 'In transit' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'exception', label: 'Exception' },
]

const STATUS_META: Record<string, { bg: string; color: string }> = {
  label_created: { bg: 'var(--color-order-pending-bg)', color: 'var(--color-order-pending)' },
  in_transit: { bg: 'var(--color-order-picking-bg)', color: 'var(--color-order-picking)' },
  delivered: { bg: 'var(--color-order-shipped-bg)', color: 'var(--color-order-shipped)' },
  exception: { bg: 'var(--color-stock-out-bg)', color: 'var(--color-stock-out)' },
}

export function ShipmentDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const params = useParams<{ id: string }>()
  const id = params.id ?? ''
  const [data, setData] = useState<ApiShipmentDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)

  async function refresh() {
    setLoading(true)
    try {
      const res = await http.get<ApiShipmentDetail>(`/shipments/${id}`)
      setData(res.data)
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
        const res = await http.get<ApiShipmentDetail>(`/shipments/${id}`)
        if (cancelled) return
        setData(res.data)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http, id])

  async function setStatus(next: string) {
    setUpdating(true)
    try {
      await http.post(`/shipments/${id}/status`, { status: next, description: `Marked ${next}` })
      void track({ name: 'shipment.status_changed', properties: { shipmentId: id, to: next } })
      await refresh()
    } finally {
      setUpdating(false)
    }
  }

  if (loading && !data) {
    return (
      <div className={cm.cn(cm.sp('p', 6), cm.textMuted)} data-testid="shipment-detail-loading">
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }

  if (!data) {
    return (
      <div className={cm.stack(4)} data-testid="shipment-detail-empty">
        <Link
          to="/shipments"
          className={cm.cn(
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('shipmentDetail.back', {}, { defaultValue: 'Back to manifests' })}
        </Link>
        <p className={cm.textMuted}>
          {t('shipmentDetail.notFound', {}, { defaultValue: 'Shipment not found.' })}
        </p>
      </div>
    )
  }

  const status = data.status ?? 'label_created'
  const statusMeta = STATUS_META[status] ?? STATUS_META.label_created
  const events = data.events ?? []

  return (
    <div className={cm.stack(8)} data-testid="shipment-detail-page">
      <header className={cm.stack(2)}>
        <Link
          to="/shipments"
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
          {t('shipmentDetail.back', {}, { defaultValue: 'Back to manifests' })}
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
            {data.manifest_number ?? data.tracking_number ?? data.id.slice(0, 12)}
          </h1>
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.cornerRadius('full'),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.16 }),
            )}
            style={statusMeta}
            data-testid="shipment-status-badge"
          >
            {status.replace(/_/g, ' ')}
          </span>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {String(data.carrier ?? '').toUpperCase()} · {data.service ?? '—'} · {data.dock ?? '—'} ·{' '}
          {Number(data.weight_oz ?? 0) / 16} lb
        </p>
      </header>

      <article
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 60),
          cm.bgColor('surface-container-lowest'),
          cm.stack(3),
        )}
        data-testid="shipment-actions"
      >
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('shipmentDetail.actions.title', {}, { defaultValue: 'Update status' })}
        </h2>
        <div className={cm.cn(cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'))}>
          {STATUSES.map((s) => {
            const active = status === s.value
            return (
              <button
                key={s.value}
                type="button"
                onClick={() => setStatus(s.value)}
                disabled={updating || active}
                data-testid={`shipment-status-${s.value}`}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.transition('colors'),
                  active
                    ? cm.cn(
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.borderColor('primary'),
                      )
                    : cm.cn(
                        cm.borderColor('outline-variant'),
                        cm.textColor('on-surface'),
                        cm.when({ on: 'hover' }).bgColor('background-secondary'),
                      ),
                )}
              >
                {s.label}
              </button>
            )
          })}
        </div>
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
        data-testid="shipment-timeline"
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
            {t('shipmentDetail.timeline.eyebrow', {}, { defaultValue: 'Timeline' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('shipmentDetail.timeline.title', {}, { defaultValue: 'Manifest events' })}
          </h2>
        </header>
        {events.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted)} data-testid="shipment-events-empty">
            {t('shipmentDetail.timeline.empty', {}, { defaultValue: 'No events yet.' })}
          </p>
        ) : (
          <ol className={cm.cn(cm.stack(2))}>
            {events.map((evt) => (
              <li
                key={evt.id}
                className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('py', 2))}
                data-testid="shipment-event"
              >
                <span
                  className={cm.cn(
                    cm.h(9),
                    cm.w(9),
                    cm.cornerRadius('full'),
                    cm.display('inline-flex'),
                    cm.flex({ align: 'center', justify: 'center' }),
                  )}
                  style={{
                    backgroundColor: 'var(--color-stock-in-bg)',
                    color: 'var(--color-stock-in)',
                  }}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                    data-icon="check"
                  >
                    check
                  </span>
                </span>
                <div className={cm.cn(cm.flexFactor(1))}>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {evt.description || evt.status}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 11 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {evt.created_at ? new Date(evt.created_at).toLocaleString() : ''}
                    {evt.location ? ` · ${evt.location}` : ''}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </article>
    </div>
  )
}

export default ShipmentDetail
