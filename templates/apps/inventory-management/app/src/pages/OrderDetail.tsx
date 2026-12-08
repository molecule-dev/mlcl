import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

interface ApiOrderItem {
  id: string
  sku: string
  name: string
  expected_quantity: number
  received_quantity: number
  unit_cost_cents: number
  product_id?: string | null
}

interface ApiOrder {
  id: string
  reference: string
  type: 'inbound' | 'outbound'
  status: 'inbound' | 'outbound' | 'received' | 'shipped' | 'cancelled'
  partner: string
  warehouse?: { id: string; name: string; code: string } | null
  warehouse_id?: string | null
  expected_at?: string | null
  received_at?: string | null
  created_at?: string | null
  total_units?: number | null
  total_value_cents?: number | null
  notes?: string | null
  items: ApiOrderItem[]
}

interface ApiMovement {
  id: string
  reason: string
  quantity_change: number
  reference?: string | null
  created_at?: string | null
}

// Same i18n keys + defaults as the Orders list so the two pages never disagree.
const STATUS_LABEL: Record<ApiOrder['status'], { labelKey: string; labelDefault: string }> = {
  inbound: { labelKey: 'orders.status.inbound', labelDefault: 'Inbound' },
  outbound: { labelKey: 'orders.status.outbound', labelDefault: 'Picking' },
  received: { labelKey: 'orders.status.received', labelDefault: 'Received' },
  shipped: { labelKey: 'orders.status.shipped', labelDefault: 'Shipped' },
  cancelled: { labelKey: 'orders.status.cancelled', labelDefault: 'Cancelled' },
}

const TERMINAL = new Set(['received', 'shipped', 'cancelled'])

function formatTimestamp(iso?: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export function OrderDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const [order, setOrder] = useState<ApiOrder | null>(null)
  const [movements, setMovements] = useState<ApiMovement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionPending, setActionPending] = useState<'receive' | 'cancel' | null>(null)

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const orderResp = await http.get<ApiOrder>(`/orders/${id}`)
      const data = (orderResp.data ?? null) as ApiOrder | null
      setOrder(data)

      // Pull stock movements that referenced this order so the audit trail is real.
      try {
        const movResp = await http.get<ApiMovement[]>(
          `/stock/movements?reference=order:${id}&limit=50`,
        )
        const list = Array.isArray(movResp.data) ? movResp.data : []
        setMovements(list)
      } catch (_error) {
        // movements are supplementary; fall back to empty list so the order detail still renders
        setMovements([])
      }
    } catch (err) {
      const apiError = (err as { response?: { data?: { error?: string }; status?: number } })
        ?.response
      if (apiError?.status === 404) {
        setError(t('orderDetail.notFound', {}, { defaultValue: 'Order not found' }))
      } else {
        setError(
          apiError?.data?.error ?? (err instanceof Error ? err.message : 'Failed to load order'),
        )
      }
    } finally {
      setLoading(false)
    }
  }, [http, id, t])

  useEffect(() => {
    void load()
  }, [load])

  const onReceive = async () => {
    if (!order) return
    setActionPending('receive')
    try {
      await http.post(`/orders/${order.id}/receive`)
      // Receiving posts inbound stock movements — the conversion point of the
      // purchasing funnel.
      track({ name: 'order.received', properties: { id: order.id, status: 'received' } })
      await load()
    } catch (err) {
      const apiError = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      setError(apiError ?? (err instanceof Error ? err.message : 'Failed to mark received'))
    } finally {
      setActionPending(null)
    }
  }

  const onCancel = async () => {
    if (!order) return
    setActionPending('cancel')
    try {
      await http.post(`/orders/${order.id}/cancel`)
      track({ name: 'order.cancelled', properties: { id: order.id, status: 'cancelled' } })
      await load()
    } catch (err) {
      const apiError = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      setError(apiError ?? (err instanceof Error ? err.message : 'Failed to cancel'))
    } finally {
      setActionPending(null)
    }
  }

  const subtotalCents = order
    ? (order.items ?? []).reduce(
        (sum, l) => sum + Number(l.expected_quantity) * Number(l.unit_cost_cents),
        0,
      )
    : 0

  return (
    <div className={cm.stack(8)}>
      <Link
        to="/orders"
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
        {t('orderDetail.back', {}, { defaultValue: 'All orders' })}
      </Link>

      {error && (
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
          {error}
          <button
            type="button"
            onClick={() => navigate('/orders')}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.sp('ml', 3),
              cm.cornerRadius('default'),
              cm.textSize('xs'),
              cm.textDecoration('underline'),
            )}
          >
            {t('orderDetail.goBack', {}, { defaultValue: 'Back to orders' })}
          </button>
        </div>
      )}

      {loading && !order && (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('orderDetail.loading', {}, { defaultValue: 'Loading order…' })}
        </p>
      )}

      {order && (
        <>
          <header
            className={cm.cn(
              cm.flex({ align: 'start', justify: 'between', gap: 'md' }),
              cm.flexWrap('wrap'),
            )}
          >
            <div className={cm.stack(2)}>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.22 }),
                  cm.textColor('primary'),
                )}
              >
                {order.type === 'inbound'
                  ? t('orders.filter.inbound', {}, { defaultValue: 'Inbound' })
                  : t('orders.filter.outbound', {}, { defaultValue: 'Outbound' })}{' '}
                · {order.partner || '—'}
              </p>
              <h1
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.fontFamily('mono'),
                )}
              >
                {order.reference}
              </h1>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.flexWrap('wrap'),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span>{order.warehouse?.name ?? '—'}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {t('orderDetail.eta', {}, { defaultValue: 'ETA' })}:{' '}
                  {order.expected_at ? new Date(order.expected_at).toLocaleDateString() : '—'}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={cm.cn(
                    cm.cornerRadius('full'),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.16 }),
                  )}
                  style={{
                    backgroundColor:
                      order.status === 'received' || order.status === 'shipped'
                        ? 'var(--color-stock-in-bg)'
                        : order.status === 'cancelled'
                          ? 'var(--color-stock-out-bg)'
                          : 'var(--color-stock-incoming-bg)',
                    color:
                      order.status === 'received' || order.status === 'shipped'
                        ? 'var(--color-stock-in)'
                        : order.status === 'cancelled'
                          ? 'var(--color-stock-out)'
                          : 'var(--color-stock-incoming)',
                  }}
                >
                  {STATUS_LABEL[order.status]
                    ? t(
                        STATUS_LABEL[order.status].labelKey,
                        {},
                        { defaultValue: STATUS_LABEL[order.status].labelDefault },
                      )
                    : order.status}
                </span>
              </div>
            </div>
            <div className={cm.cn(cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'))}>
              {!TERMINAL.has(order.status) && (
                <ConfirmButton
                  label={t('orderDetail.cancel', {}, { defaultValue: 'Cancel order' })}
                  confirmLabel={t(
                    'orderDetail.confirmCancel',
                    {},
                    { defaultValue: 'Cancel this order?' },
                  )}
                  pendingLabel={t('common.cancellingEllipsis', {}, { defaultValue: 'Cancelling…' })}
                  onConfirm={onCancel}
                  disarmSeconds={6}
                  disabled={actionPending !== null}
                />
              )}
              {!TERMINAL.has(order.status) && (
                <button
                  type="button"
                  onClick={onReceive}
                  disabled={actionPending !== null}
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
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                    data-icon="check_circle"
                  >
                    check_circle
                  </span>
                  {actionPending === 'receive'
                    ? t('orderDetail.receiving', {}, { defaultValue: 'Receiving…' })
                    : order.type === 'inbound'
                      ? t('orderDetail.markReceived', {}, { defaultValue: 'Mark received' })
                      : t('orderDetail.markShipped', {}, { defaultValue: 'Mark shipped' })}
                </button>
              )}
            </div>
          </header>

          <section
            className={cm.cn(cm.display('grid'), cm.when({ from: 'lg' }).gridColumns(3), cm.gap(6))}
          >
            <article
              className={cm.cn(
                cm.stack(4),
                cm.sp('p', 6),
                cm.when({ from: 'lg' }).columnSpan(2),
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
                  {t('orderDetail.lines.eyebrow', {}, { defaultValue: 'Line items' })}
                </p>
                <h2
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t('orderDetail.lines.title', {}, { defaultValue: 'What is on this order' })}
                </h2>
              </header>
              <div className={cm.cn(cm.overflow('auto', 'x'))}>
                <table className={cm.cn(cm.w('full'), cm.textAlign('left'))}>
                  <thead>
                    <tr
                      className={cm.cn(
                        cm.borderWidth(undefined, 'bottom'),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing({ em: 0.16 }),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      <th className={cm.cn(cm.sp('py', 2))}>
                        {t('orderDetail.col.sku', {}, { defaultValue: 'SKU' })}
                      </th>
                      <th className={cm.cn(cm.sp('py', 2))}>
                        {t('nav.product', {}, { defaultValue: 'Product' })}
                      </th>
                      <th className={cm.cn(cm.sp('py', 2), cm.textAlign('right'))}>
                        {t('orderDetail.col.expected', {}, { defaultValue: 'Expected' })}
                      </th>
                      <th className={cm.cn(cm.sp('py', 2), cm.textAlign('right'))}>
                        {t('orderDetail.col.received', {}, { defaultValue: 'Received' })}
                      </th>
                      <th className={cm.cn(cm.sp('py', 2), cm.textAlign('right'))}>
                        {t('orderDetail.col.cost', {}, { defaultValue: 'Unit cost' })}
                      </th>
                      <th className={cm.cn(cm.sp('py', 2), cm.textAlign('right'))}>
                        {t('orderDetail.col.line', {}, { defaultValue: 'Line total' })}
                      </th>
                    </tr>
                  </thead>
                  <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
                    {(order.items ?? []).map((line) => {
                      const variance =
                        Number(line.received_quantity) - Number(line.expected_quantity)
                      return (
                        <tr key={line.id}>
                          <td
                            className={cm.cn(
                              cm.sp('py', 3),
                              cm.fontFamily('mono'),
                              cm.textSize('sm'),
                            )}
                            style={{ color: 'var(--color-sku)' }}
                          >
                            {line.sku}
                          </td>
                          <td
                            className={cm.cn(
                              cm.sp('py', 3),
                              cm.textSize('sm'),
                              cm.textColor('on-surface'),
                            )}
                          >
                            {line.name}
                          </td>
                          <td
                            className={cm.cn(
                              cm.sp('py', 3),
                              cm.textAlign('right'),
                              cm.fontFamily('mono'),
                              cm.textSize('sm'),
                              cm.tabularNumbers,
                            )}
                          >
                            {line.expected_quantity}
                          </td>
                          <td
                            className={cm.cn(
                              cm.sp('py', 3),
                              cm.textAlign('right'),
                              cm.fontFamily('mono'),
                              cm.textSize('sm'),
                              cm.tabularNumbers,
                            )}
                          >
                            <span
                              style={{
                                color:
                                  variance < 0
                                    ? 'var(--color-stock-low)'
                                    : variance > 0
                                      ? 'var(--color-stock-overstock)'
                                      : 'var(--color-stock-in)',
                              }}
                            >
                              {line.received_quantity}
                            </span>
                          </td>
                          <td
                            className={cm.cn(
                              cm.sp('py', 3),
                              cm.textAlign('right'),
                              cm.fontFamily('mono'),
                              cm.textSize('sm'),
                              cm.tabularNumbers,
                            )}
                          >
                            ${(Number(line.unit_cost_cents) / 100).toFixed(2)}
                          </td>
                          <td
                            className={cm.cn(
                              cm.sp('py', 3),
                              cm.textAlign('right'),
                              cm.fontFamily('mono'),
                              cm.textSize('sm'),
                              cm.tabularNumbers,
                            )}
                          >
                            $
                            {(
                              (Number(line.expected_quantity) * Number(line.unit_cost_cents)) /
                              100
                            ).toFixed(2)}
                          </td>
                        </tr>
                      )
                    })}
                    {(order.items ?? []).length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className={cm.cn(
                            cm.sp('py', 4),
                            cm.textAlign('center'),
                            cm.textSize('sm'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t(
                            'orderDetail.lines.empty',
                            {},
                            { defaultValue: 'No line items recorded.' },
                          )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr
                      className={cm.cn(
                        cm.borderWidth(undefined, 'top'),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.textSize('sm'),
                        cm.fontWeight('extrabold'),
                      )}
                    >
                      <td
                        colSpan={5}
                        className={cm.cn(
                          cm.sp('py', 3),
                          cm.textAlign('right'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t('nav.subtotal', {}, { defaultValue: 'Subtotal' })}
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('py', 3),
                          cm.textAlign('right'),
                          cm.fontFamily('mono'),
                          cm.tabularNumbers,
                          cm.textColor('on-surface'),
                        )}
                      >
                        $
                        {(subtotalCents / 100).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                        })}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </article>

            <article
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
                  {t('nav.details', {}, { defaultValue: 'Details' })}
                </p>
                <h2
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t('orderDetail.shipping.title', {}, { defaultValue: 'Order details' })}
                </h2>
              </header>
              <dl className={cm.stack(3)}>
                {[
                  { key: 'partner', label: 'Partner', value: order.partner || '—' },
                  { key: 'warehouse', label: 'Warehouse', value: order.warehouse?.name ?? '—' },
                  { key: 'created', label: 'Created', value: formatTimestamp(order.created_at) },
                  {
                    key: 'eta',
                    label: 'ETA',
                    value: order.expected_at
                      ? new Date(order.expected_at).toLocaleDateString()
                      : '—',
                  },
                  {
                    key: 'received',
                    label: 'Closed at',
                    value: formatTimestamp(order.received_at),
                  },
                ].map((row) => (
                  <div
                    key={row.key}
                    className={cm.cn(cm.flex({ justify: 'between', align: 'center', gap: 'sm' }))}
                  >
                    <dt
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(`orderDetail.details.${row.key}`, {}, { defaultValue: row.label })}
                    </dt>
                    <dd
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                        cm.textAlign('right'),
                      )}
                    >
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
              {order.notes && (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.sp('pt', 3),
                    cm.italic,
                  )}
                >
                  {order.notes}
                </p>
              )}
            </article>
          </section>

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
                {t('orderDetail.timeline.eyebrow', {}, { defaultValue: 'Audit trail' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('orderDetail.timeline.title', {}, { defaultValue: 'Order events' })}
              </h2>
            </header>
            <ol
              className={cm.cn(
                cm.position('relative'),
                cm.borderWidth(2, 'left'),
                cm.borderColor('outline-variant', undefined, 60),
                cm.sp('pl', 6),
                cm.spaceBetween(5, 'vertical'),
              )}
            >
              <li>
                <span
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('left', -2),
                    cm.sp('mt', 1),
                    cm.h(4),
                    cm.w(4),
                    cm.cornerRadius('full'),
                    cm.ring(4),
                    cm.ringColor('surface'),
                  )}
                  style={{ backgroundColor: 'var(--color-primary)' }}
                  aria-hidden="true"
                />
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('orderDetail.timeline.created', {}, { defaultValue: 'Order created' })}
                </p>
                <p className={cm.cn(cm.textSize({ px: 11 }), cm.textColor('on-surface-variant'))}>
                  {formatTimestamp(order.created_at)}
                </p>
              </li>
              {movements.map((m) => (
                <li key={m.id}>
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('left', -2),
                      cm.sp('mt', 1),
                      cm.h(4),
                      cm.w(4),
                      cm.cornerRadius('full'),
                      cm.ring(4),
                      cm.ringColor('surface'),
                    )}
                    style={{ backgroundColor: 'var(--color-stock-in)' }}
                    aria-hidden="true"
                  />
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                      cm.textTransform('capitalize'),
                    )}
                  >
                    {m.reason} ({m.quantity_change > 0 ? '+' : ''}
                    {m.quantity_change})
                  </p>
                  <p className={cm.cn(cm.textSize({ px: 11 }), cm.textColor('on-surface-variant'))}>
                    {formatTimestamp(m.created_at)}
                  </p>
                </li>
              ))}
              {order.received_at && (
                <li>
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('left', -2),
                      cm.sp('mt', 1),
                      cm.h(4),
                      cm.w(4),
                      cm.cornerRadius('full'),
                      cm.ring(4),
                      cm.ringColor('surface'),
                    )}
                    style={{ backgroundColor: 'var(--color-stock-in)' }}
                    aria-hidden="true"
                  />
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {order.type === 'inbound'
                      ? t('orderDetail.timeline.received', {}, { defaultValue: 'Marked received' })
                      : t('orderDetail.timeline.shipped', {}, { defaultValue: 'Marked shipped' })}
                  </p>
                  <p className={cm.cn(cm.textSize({ px: 11 }), cm.textColor('on-surface-variant'))}>
                    {formatTimestamp(order.received_at)}
                  </p>
                </li>
              )}
              {movements.length === 0 && !order.received_at && (
                <li>
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('left', -2),
                      cm.sp('mt', 1),
                      cm.h(4),
                      cm.w(4),
                      cm.cornerRadius('full'),
                      cm.ring(4),
                      cm.ringColor('surface'),
                    )}
                    style={{ backgroundColor: 'var(--color-outline-variant)' }}
                    aria-hidden="true"
                  />
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'orderDetail.timeline.pending',
                      {},
                      { defaultValue: 'No further events yet.' },
                    )}
                  </p>
                </li>
              )}
            </ol>
          </section>
        </>
      )}
    </div>
  )
}

export default OrderDetail
