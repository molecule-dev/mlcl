import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { Field } from '../components/Field.js'
import { Modal } from '../components/Modal.js'

interface ApiWarehouse {
  id: string
  name: string
  code: string
  city?: string
  country?: string
  capacity?: number | null
  contact_name?: string
  contact_email?: string
  status?: 'active' | 'inactive'
}

interface Warehouse {
  id: string
  name: string
  code: string
  city: string
  country: string
  capacity: number
  contact: string
  status: 'active' | 'inactive'
}

interface WarehouseSummary extends Warehouse {
  used: number
  skuCount: number
}

interface AddForm {
  name: string
  code: string
  city: string
  country: string
  capacity: string
  contact_name: string
  contact_email: string
}

const EMPTY: AddForm = {
  name: '',
  code: '',
  city: '',
  country: '',
  capacity: '',
  contact_name: '',
  contact_email: '',
}

export function Warehouses() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [items, setItems] = useState<WarehouseSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [form, setForm] = useState<AddForm>(EMPTY)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const resp = await http.get<ApiWarehouse[]>('/warehouses')
      const list = Array.isArray(resp.data) ? resp.data : []
      // Pull stock summaries per warehouse from valuation (1 round-trip).
      const valuation = await http
        .get<{
          items?: Array<{ warehouse_id?: string; quantity?: number; product_id?: string }>
        }>('/reports/valuation')
        .catch(() => ({ data: { items: [] } }))
      const usedByWh: Record<string, number> = {}
      const skuByWh: Record<string, Set<string>> = {}
      for (const item of valuation.data?.items ?? []) {
        const wid = String(item.warehouse_id ?? '')
        if (!wid) continue
        usedByWh[wid] = (usedByWh[wid] ?? 0) + Number(item.quantity ?? 0)
        if (!skuByWh[wid]) skuByWh[wid] = new Set()
        if (item.product_id) skuByWh[wid].add(String(item.product_id))
      }

      setItems(
        list.map((w) => ({
          id: String(w.id),
          name: String(w.name),
          code: String(w.code),
          city: String(w.city ?? ''),
          country: String(w.country ?? ''),
          capacity: Number(w.capacity ?? 0),
          contact: w.contact_name ? String(w.contact_name) : '',
          status: (w.status ?? 'active') as Warehouse['status'],
          used: usedByWh[String(w.id)] ?? 0,
          skuCount: skuByWh[String(w.id)]?.size ?? 0,
        })),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load warehouses')
    } finally {
      setLoading(false)
    }
  }, [http])

  useEffect(() => {
    void load()
  }, [load])

  async function submitAdd(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setSubmitError(null)
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        code: form.code.trim(),
        city: form.city.trim() || undefined,
        country: form.country.trim() || undefined,
        contact_name: form.contact_name.trim() || undefined,
      }
      if (form.contact_email.trim()) payload.contact_email = form.contact_email.trim()
      if (form.capacity.trim()) {
        const cap = Number.parseInt(form.capacity, 10)
        if (Number.isFinite(cap) && cap > 0) payload.capacity = cap
      }
      const created = await http.post<{ id?: string }>('/warehouses', payload)
      track({
        name: 'warehouse.created',
        properties: { id: created.data?.id, code: form.code.trim() },
      })
      setAddOpen(false)
      setForm(EMPTY)
      await load()
    } catch (err) {
      const apiError = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      setSubmitError(apiError ?? (err instanceof Error ? err.message : 'Failed to add warehouse'))
    } finally {
      setSubmitting(false)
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
            {t('settings.network', {}, { defaultValue: 'Network' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('warehouses.title', {}, { defaultValue: 'Warehouses' })}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'warehouses.subtitle',
              { count: items.length },
              { defaultValue: '{{count}} sites · capacity, staff, and SKU coverage' },
            )}
          </p>
        </div>
        <button
          type="button"
          data-testid="add-warehouse-button"
          onClick={() => setAddOpen(true)}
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
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
            data-icon="add_business"
          >
            add_business
          </span>
          {t('warehouses.add', {}, { defaultValue: 'Add warehouse' })}
        </button>
      </header>

      {error && (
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
          {error}
        </p>
      )}

      {loading && (
        <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
          {t('warehouses.loading', {}, { defaultValue: 'Loading warehouse network…' })}
        </p>
      )}

      {!loading && items.length === 0 && (
        <div
          data-testid="warehouses-empty"
          className={cm.cn(
            cm.stack(2),
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 60),
            cm.bgColor('surface-container-lowest'),
            cm.textAlign('center'),
          )}
        >
          <p
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
          >
            {t('warehouses.emptyTitle', {}, { defaultValue: 'No warehouses yet' })}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'warehouses.emptyBody',
              {},
              { defaultValue: 'Add your first site to start tracking stock.' },
            )}
          </p>
        </div>
      )}

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridColumns(2),
          cm.when({ from: 'xl' }).gridColumns(3),
          cm.gap(4),
        )}
      >
        {items.map((w) => {
          const utilization = w.capacity > 0 ? Math.min(100, (w.used / w.capacity) * 100) : 0
          const utilizationTone =
            utilization >= 90
              ? 'var(--color-stock-out)'
              : utilization >= 70
                ? 'var(--color-stock-low)'
                : 'var(--color-stock-in)'
          return (
            <article
              key={w.id}
              data-testid="warehouse-card"
              className={cm.cn(
                cm.stack(4),
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 60),
                cm.bgColor('surface-container-lowest'),
                cm.when({ on: 'hover' }).borderColor('primary', undefined, 30),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.transition('all'),
              )}
            >
              <header className={cm.cn(cm.flex({ align: 'start', justify: 'between' }))}>
                <div className={cm.stack(1)}>
                  <Link
                    to={`/warehouses/${w.id}`}
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('extrabold'),
                      cm.textColor('on-surface'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                    )}
                  >
                    {w.name}
                  </Link>
                  <p
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span className={cm.cn(cm.fontFamily('mono'))}>{w.code}</span>
                    {w.city && <span>· {w.city}</span>}
                    {w.country && <span>· {w.country}</span>}
                  </p>
                </div>
                <span
                  className={cm.cn(
                    cm.cornerRadius('full'),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.16 }),
                  )}
                  style={
                    w.status === 'active'
                      ? {
                          backgroundColor: 'var(--color-stock-in-bg)',
                          color: 'var(--color-stock-in)',
                        }
                      : {
                          backgroundColor: 'var(--color-stock-reserved-bg)',
                          color: 'var(--color-stock-reserved)',
                        }
                  }
                >
                  {t(`warehouses.status.${w.status}`, {}, { defaultValue: w.status })}
                </span>
              </header>

              {w.capacity > 0 ? (
                <div className={cm.stack(2)}>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.textSize('xs'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('warehouses.utilization', {}, { defaultValue: 'Utilization' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.fontWeight('bold'),
                        cm.tabularNumbers,
                      )}
                      style={{ color: utilizationTone }}
                    >
                      {utilization.toFixed(0)}%
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.h(2),
                      cm.w('full'),
                      cm.overflow('hidden'),
                      cm.cornerRadius('full'),
                      cm.bgColor('background-secondary'),
                    )}
                  >
                    <div
                      className={cm.cn(cm.h('full'), cm.cornerRadius('full'), cm.transition('all'))}
                      style={{ width: `${utilization}%`, backgroundColor: utilizationTone }}
                    />
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 11 }),
                      cm.textColor('on-surface-variant'),
                      cm.tabularNumbers,
                    )}
                  >
                    {t(
                      'warehouses.capacity',
                      { used: w.used.toLocaleString(), capacity: w.capacity.toLocaleString() },
                      { defaultValue: '{{used}} / {{capacity}} units' },
                    )}
                  </p>
                </div>
              ) : (
                <p className={cm.cn(cm.textSize({ px: 11 }), cm.textColor('on-surface-variant'))}>
                  {t(
                    'warehouses.noCapacity',
                    { used: w.used.toLocaleString() },
                    { defaultValue: '{{used}} units on hand · capacity not set' },
                  )}
                </p>
              )}

              <footer
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(2),
                  cm.gap(3),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.sp('pt', 4),
                  cm.textSize('xs'),
                )}
              >
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('warehouses.skus', {}, { defaultValue: 'SKUs' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface'),
                    )}
                  >
                    {w.skuCount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('nav.contact', {}, { defaultValue: 'Contact' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                      cm.textTruncate,
                    )}
                  >
                    {w.contact || '—'}
                  </p>
                </div>
              </footer>
            </article>
          )
        })}
      </div>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={t('warehouses.add.title', {}, { defaultValue: 'Add a new warehouse' })}
        description={t(
          'warehouses.add.description',
          {},
          { defaultValue: 'Register a site so you can route receivals, transfers, and stock.' },
        )}
      >
        <form onSubmit={submitAdd} className={cm.stack(3)} data-testid="add-warehouse-form">
          <Field
            id="add-wh-name"
            label={t('form.name', {}, { defaultValue: 'Name' })}
            value={form.name}
            onChange={(v) => setForm({ ...form, name: v })}
            required
          />
          <Field
            id="add-wh-code"
            label={t('warehouses.add.code', {}, { defaultValue: 'Code (unique)' })}
            value={form.code}
            onChange={(v) => setForm({ ...form, code: v })}
            required
            hint={t(
              'warehouses.add.codeHint',
              {},
              { defaultValue: 'A short identifier — e.g. RENO-1, MEM-DC' },
            )}
          />
          <div className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(3))}>
            <Field
              id="add-wh-city"
              label={t('warehouses.add.city', {}, { defaultValue: 'City' })}
              value={form.city}
              onChange={(v) => setForm({ ...form, city: v })}
            />
            <Field
              id="add-wh-country"
              label={t('warehouses.add.country', {}, { defaultValue: 'Country' })}
              value={form.country}
              onChange={(v) => setForm({ ...form, country: v })}
            />
          </div>
          <Field
            id="add-wh-capacity"
            label={t('warehouses.add.capacity', {}, { defaultValue: 'Capacity (units)' })}
            type="number"
            value={form.capacity}
            onChange={(v) => setForm({ ...form, capacity: v })}
            hint={t(
              'warehouses.add.capacityHint',
              {},
              { defaultValue: 'Optional — used for utilization charts.' },
            )}
          />
          <Field
            id="add-wh-contact-name"
            label={t('warehouses.add.contactName', {}, { defaultValue: 'Contact name' })}
            value={form.contact_name}
            onChange={(v) => setForm({ ...form, contact_name: v })}
          />
          <Field
            id="add-wh-contact-email"
            label={t('warehouses.add.contactEmail', {}, { defaultValue: 'Contact email' })}
            type="email"
            value={form.contact_email}
            onChange={(v) => setForm({ ...form, contact_email: v })}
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
              data-testid="add-warehouse-submit"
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
                : t('warehouses.add.submit', {}, { defaultValue: 'Add warehouse' })}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default Warehouses
