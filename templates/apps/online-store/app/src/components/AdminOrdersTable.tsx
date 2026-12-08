/**
 * Thin shim around @molecule/app-admin-table-react. Loads orders from
 * /api/admin/orders, maps each row to AdminTableColumn render fns;
 * the shared package owns the loading skeleton + row hover +
 * row-actions kebab menu.
 *
 * Conditional row actions (cancel only when status !== cancelled/
 * refunded) are handled inline via the filtered rowActions array.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'

import {
  AdminTable,
  type AdminTableColumn,
  type AdminTableRowAction,
} from '@molecule/app-admin-table-react'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { orderDateRange, useAdminOrdersRoute } from '../utils/adminOrdersRoute.js'
import { unpackListPayload } from '../utils/httpUnpack.js'
import AdminOrdersPagination from './AdminOrdersPagination.js'

const STATUS_STYLES: Record<string, string> = {
  get delivered() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get shipped() {
    return getClassMap().cn(getClassMap().bgColor('blue-100'), getClassMap().textColor('blue-700'))
  },
  get processing() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get confirmed() {
    return getClassMap().cn(
      getClassMap().bgColor('purple-100'),
      getClassMap().textColor('purple-700'),
    )
  },
  get pending() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-secondary'),
      getClassMap().textColor('foreground-secondary'),
    )
  },
  get cancelled() {
    return getClassMap().cn(getClassMap().bgColor('error-light'), getClassMap().textColor('error'))
  },
  get refunded() {
    return getClassMap().cn(getClassMap().bgColor('rose-100'), getClassMap().textColor('error'))
  },
}

interface OrderRow {
  id: string
  user_id?: string
  customer_name?: string
  total: number
  currency?: string
  status: string
  created_at?: string
}

function fmtDate(iso?: string): string {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  } catch (_error) {
    // Invalid date string — fall back to em-dash display value
    return '—'
  }
}

function fmtMoney(cents: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100)
}

function AdminOrdersTable() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const listRoute = useAdminOrdersRoute()
  const { q, status, date } = listRoute.filters
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const requestId = useRef(0)

  const reload = useCallback((): void => {
    const request = ++requestId.current
    setLoading(true)
    setError(null)
    const params = new URLSearchParams({
      page: String(listRoute.page),
      limit: String(listRoute.pageSize),
    })
    if (q) params.set('q', q)
    if (status) params.set('status', status)
    for (const [key, value] of Object.entries(orderDateRange(date) ?? {})) params.set(key, value)
    http
      .get<OrderRow[] | { data: OrderRow[]; total: number }>(`/api/admin/orders?${params}`)
      .then((res) => {
        if (request !== requestId.current) return
        const data = unpackListPayload(res) as OrderRow[]
        setOrders(data)
        const body = res.data
        setTotal(!Array.isArray(body) && typeof body?.total === 'number' ? body.total : data.length)
      })
      .catch((error: unknown) => {
        if (request !== requestId.current) return
        setOrders([])
        setTotal(0)
        setError(
          error instanceof Error
            ? error.message
            : t('adminOrdersTable.loadError', {}, { defaultValue: 'Failed to load orders' }),
        )
      })
      .finally(() => {
        if (request === requestId.current) setLoading(false)
      })
  }, [http, t, listRoute.page, listRoute.pageSize, q, status, date])

  useEffect(() => {
    reload()
    return () => {
      requestId.current += 1
    }
  }, [reload])

  const cancelOrder = async (id: string): Promise<void> => {
    try {
      await http.put(`/api/admin/orders/${id}/status`, { status: 'cancelled' })
      reload()
    } catch (_error) {
      // surface failure via reload — table will reflect previous state if PUT failed.
    }
  }

  const columns: AdminTableColumn<OrderRow>[] = [
    {
      id: 'orderId',
      header: t('adminOrdersTable.columnOrderId', {}, { defaultValue: 'Order ID' }),
      render: (o) => (
        <Link
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.textColor('success'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
          to={`/orders/${o.id}`}
        >
          #{o.id.slice(0, 8)}
        </Link>
      ),
    },
    {
      id: 'customer',
      header: t('nav.customer', {}, { defaultValue: 'Customer' }),
      className: cm.cn(cm.textSize('sm'), cm.fontWeight('medium'), cm.textColor('foreground')),
      render: (o) => o.customer_name || '—',
    },
    {
      id: 'date',
      header: t('form.date', {}, { defaultValue: 'Date' }),
      className: cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary')),
      render: (o) => fmtDate(o.created_at),
    },
    {
      id: 'total',
      header: t('nav.total', {}, { defaultValue: 'Total' }),
      className: cm.cn(
        cm.textSize('sm'),
        cm.fontWeight('bold'),
        cm.textColor('foreground'),
        cm.tabularNumbers,
      ),
      render: (o) => fmtMoney(Number(o.total ?? 0), o.currency),
    },
    {
      id: 'status',
      header: t('nav.status', {}, { defaultValue: 'Status' }),
      render: (o) => {
        const status = String(o.status || '').toLowerCase()
        const cls =
          STATUS_STYLES[status] ??
          cm.cn(cm.bgColor('surface-secondary'), cm.textColor('foreground-secondary'))
        return (
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.sp('py', 1),
              [cm.sp('px', 2.5), cm.textSize({ px: 11 }), cm.textTransform('uppercase'), cls].join(
                ' ',
              ),
            )}
          >
            {t(`common.status.${status}`, {}, { defaultValue: status })}
          </span>
        )
      },
    },
  ]

  const rowActions: AdminTableRowAction<OrderRow>[] = [
    {
      label: t('adminOrdersTable.viewOrder', {}, { defaultValue: 'View order' }),
      hrefFor: (o) => `/orders/${o.id}`,
      onSelect: () => {},
    },
    {
      label: t('adminOrdersTable.cancelOrder', {}, { defaultValue: 'Cancel order' }),
      destructive: true,
      dataMolIdFor: (o) => `cancel-order-${o.id}`,
      onSelect: async (o) => {
        const status = String(o.status || '').toLowerCase()
        if (status === 'cancelled' || status === 'refunded') return
        await cancelOrder(o.id)
      },
    },
  ]

  const emptyState = (
    <p
      className={cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))}
      data-mol-id="orders-empty"
    >
      {t(
        'adminOrdersTable.empty',
        {},
        { defaultValue: 'No orders yet — orders will appear here as customers check out.' },
      )}
    </p>
  )

  return (
    <div data-mol-id="orders-table-container">
      {error && (
        <div role="alert">
          {error}
          <button className={cm.button({ variant: 'ghost', size: 'sm' })} onClick={reload}>
            {t('common.tryAgain', {}, { defaultValue: 'Try again' })}
          </button>
        </div>
      )}
      <AdminTable
        rows={orders}
        columns={columns}
        rowKey={(o) => o.id}
        loading={loading}
        rowActions={rowActions}
        rowActionsAriaLabel={() =>
          t('adminOrdersTable.rowActions', {}, { defaultValue: 'Row actions' })
        }
        footer={
          <AdminOrdersPagination
            totalEntries={total}
            currentPage={listRoute.page}
            pageSize={listRoute.pageSize}
            onPageChange={listRoute.setPage}
          />
        }
        tbodyDataMolId="orders-tbody"
      />
      {!loading && !error && orders.length === 0 ? emptyState : null}
    </div>
  )
}

export default AdminOrdersTable
export { AdminOrdersTable }
