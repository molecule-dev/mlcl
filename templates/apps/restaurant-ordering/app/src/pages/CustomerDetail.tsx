import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Alert, ConfirmButton, PromptDialog } from '@molecule/app-ui-react'

import { unwrapSingle } from '../lib/unwrap.js'

interface ApiOrderRow {
  id: string
  total: number | string
  status: string
  table_number?: number | null
  created_at?: string
}

interface ApiCustomer {
  id: string
  name: string
  email: string | null
  phone?: string | null
  total_visits?: number
  total_spent?: number | string
  last_visit_at?: string | null
  recentOrders?: ApiOrderRow[]
}

function fmtUsd(amount: number) {
  return `$${Math.abs(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function initials(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function CustomerDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const navigate = useNavigate()

  const [customer, setCustomer] = useState<ApiCustomer | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [resStage, setResStage] = useState<'idle' | 'size' | 'when'>('idle')
  const [pendingSize, setPendingSize] = useState(2)
  const [promptError, setPromptError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const data = unwrapSingle<ApiCustomer>(await http.get(`/api/customers/${id}`))
      if (data?.id) setCustomer(data)
      else setError(t('customerDetail.notFound', {}, { defaultValue: 'Customer not found.' }))
    } catch (error) {
      logError('customerDetail.load', error)
      setError(t('customerDetail.loadError', {}, { defaultValue: 'Could not load customer.' }))
    } finally {
      setLoading(false)
    }
  }, [http, id, t])

  useEffect(() => {
    void reload()
  }, [reload])

  const handleAddReservation = useCallback(() => {
    if (!customer) return
    setPendingSize(2)
    setPromptError(null)
    setResStage('size')
  }, [customer])

  const closeSizeDialog = useCallback(() => {
    // PromptDialog fires onClose after EVERY fulfilled submit — when the
    // submit already advanced us to the "when" step, this must not undo it.
    setResStage((cur) => (cur === 'size' ? 'idle' : cur))
  }, [])

  const closeAddReservation = useCallback(() => {
    setPromptError(null)
    setResStage('idle')
  }, [])

  const submitSize = useCallback(
    (value: string): void | Promise<void> => {
      const size = Number(value.trim() || '2')
      if (!Number.isFinite(size) || size <= 0) {
        setPromptError(
          t(
            'customerDetail.partySizeInvalid',
            {},
            { defaultValue: 'Enter a party size of 1 or more.' },
          ),
        )
        return Promise.reject(new Error('invalid party size'))
      }
      setPromptError(null)
      setPendingSize(size)
      setResStage('when')
      return undefined
    },
    [t],
  )

  const submitWhen = useCallback(
    (value: string): void | Promise<void> => {
      if (!customer) return undefined
      const when = value.trim()
      const scheduled = when ? new Date(when) : new Date()
      if (Number.isNaN(scheduled.getTime())) {
        setPromptError(
          t('customerDetail.whenInvalid', {}, { defaultValue: 'Enter a valid date and time.' }),
        )
        return Promise.reject(new Error('invalid date'))
      }
      setPromptError(null)
      setResStage('idle')
      setBusy(true)
      setError(null)
      return (async () => {
        try {
          await http.post('/api/reservations', {
            party_name: customer.name,
            party_size: pendingSize,
            scheduled_for: scheduled.toISOString(),
            customer_id: customer.id,
          })
          void track({
            name: 'reservation.created',
            properties: { partySize: pendingSize, customerId: customer.id },
          })
          setStatus(
            t('customerDetail.reservationCreated', {}, { defaultValue: 'Reservation created.' }),
          )
        } catch (error) {
          logError('customerDetail.addReservation', error)
          setError(
            t(
              'customerDetail.reservationError',
              {},
              { defaultValue: 'Could not create reservation.' },
            ),
          )
        } finally {
          setBusy(false)
        }
      })()
    },
    [customer, http, pendingSize, t],
  )

  const handleDelete = useCallback(async () => {
    if (!customer) return
    setBusy(true)
    setError(null)
    try {
      await http.delete(`/api/customers/${customer.id}`)
      void track({ name: 'customer.deleted', properties: { customerId: customer.id } })
      navigate('/customers')
    } catch (error) {
      logError('customerDetail.delete', error)
      setError(t('customerDetail.deleteError', {}, { defaultValue: 'Could not delete customer.' }))
      setBusy(false)
    }
  }, [customer, http, navigate, t])

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('py', 16),
          cm.maxW('5xl'),
          cm.mxAuto,
          cm.textCenter,
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }

  if (error && !customer) {
    return (
      <div
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('py', 16),
          cm.maxW('5xl'),
          cm.mxAuto,
          cm.textCenter,
          cm.stack(4),
        )}
      >
        <p
          data-testid="customerdetail-error"
          className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.textColor('error'))}
        >
          {error}
        </p>
        <Link
          to="/customers"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('nav.guests', {}, { defaultValue: 'Guests' })}
        </Link>
      </div>
    )
  }

  if (!customer) return null
  const recentOrders = customer.recentOrders ?? []

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('5xl'), cm.mxAuto, cm.stack(8))}>
      <Link
        to="/customers"
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('primary'),
          cm.when({ on: 'hover' }).textDecoration('underline'),
          cm.display('inline-flex'),
          cm.alignItems('center'),
          cm.gap(1),
        )}
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.verticalAlign('middle'))}
          aria-hidden="true"
        >
          arrow_back
        </span>
        {t('nav.guests', {}, { defaultValue: 'Guests' })}
      </Link>

      <header
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
          cm.sp('p', 8),
          cm.cornerRadius('3xl'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary-container'),
          cm.gradientTo('surface-container-lowest'),
        )}
      >
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(20),
            cm.h(20),
            cm.roundedFull,
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('tertiary'),
            cm.textColor('on-primary'),
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.fontFamily('display'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 20),
          )}
        >
          {initials(customer.name)}
        </span>
        <div className={cm.flex1}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {(customer.total_visits ?? 0) >= 10
              ? t('customerDetail.vip', {}, { defaultValue: 'VIP guest' })
              : t('customerDetail.regular', {}, { defaultValue: 'Regular' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.fontFamily('display'),
            )}
          >
            {customer.name}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {customer.email ?? ''}
            {customer.phone ? ` · ${customer.phone}` : ''}
          </p>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <button
            onClick={handleAddReservation}
            disabled={busy}
            type="button"
            data-testid="customerdetail-add-reservation"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary', 90),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            {t('customerDetail.book', {}, { defaultValue: 'Add reservation' })}
          </button>
          <ConfirmButton
            label={t('common.delete', {}, { defaultValue: 'Delete' })}
            confirmLabel={t(
              'customerDetail.confirmDelete',
              {},
              { defaultValue: 'Delete this guest record?' },
            )}
            disarmSeconds={6}
            disabled={busy}
            data-testid="customerdetail-delete"
            onConfirm={handleDelete}
          />
        </div>
      </header>

      {error ? (
        <p
          data-testid="customerdetail-error"
          className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
        >
          {error}
        </p>
      ) : null}
      {status ? (
        <p
          data-testid="customerdetail-success"
          className={cm.cn(cm.textSize('sm'), cm.textColor('primary'))}
        >
          {status}
        </p>
      ) : null}

      <section
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'sm' }).gridColumns(3),
        )}
      >
        <Stat
          icon="local_dining"
          tint={cm.textColor('primary')}
          label={t('customerDetail.visitsLabel', {}, { defaultValue: 'Visits' })}
          value={String(customer.total_visits ?? 0)}
        />
        <Stat
          icon="paid"
          tint={cm.textColor('success')}
          label={t('customerDetail.lifetimeLabel', {}, { defaultValue: 'Lifetime' })}
          value={fmtUsd(Number(customer.total_spent ?? 0))}
        />
        <Stat
          icon="event_seat"
          tint={cm.textColor('tertiary')}
          label={t('customerDetail.lastVisitLabel', {}, { defaultValue: 'Last visit' })}
          value={
            customer.last_visit_at ? new Date(customer.last_visit_at).toLocaleDateString() : '—'
          }
        />
      </section>

      <section className={cm.stack(4)}>
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.fontFamily('display'),
          )}
        >
          {t('customerDetail.recentOrders', {}, { defaultValue: 'Recent orders' })}
        </h2>
        {recentOrders.length === 0 ? (
          <p
            data-testid="customerdetail-no-orders"
            className={cm.cn(
              cm.sp('p', 6),
              cm.textCenter,
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('2xl'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('customerDetail.noOrders', {}, { defaultValue: 'No orders yet for this guest.' })}
          </p>
        ) : (
          <div
            className={cm.cn(
              cm.overflow('auto', 'x'),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
            )}
          >
            <table className={cm.cn(cm.w('full'), cm.textAlign('left'), cm.textSize('sm'))}>
              <thead>
                <tr
                  className={cm.cn(
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <th className={cm.cn(cm.sp('px', 5), cm.sp('py', 3), cm.fontWeight('bold'))}>
                    #
                  </th>
                  <th className={cm.cn(cm.sp('px', 5), cm.sp('py', 3), cm.fontWeight('bold'))}>
                    {t('nav.status', {}, { defaultValue: 'Status' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 5), cm.sp('py', 3), cm.fontWeight('bold'))}>
                    {t('customerDetail.col.table', {}, { defaultValue: 'Table' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.textAlign('right'),
                    )}
                  >
                    {t('nav.total', {}, { defaultValue: 'Total' })}
                  </th>
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('surface-container'))}>
                {recentOrders.map((o) => (
                  <tr
                    key={o.id}
                    className={cm.cn(
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    <td
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 4),
                        cm.fontWeight('bold'),
                        cm.textColor('primary'),
                      )}
                    >
                      <Link
                        to={`/orders/${o.id}`}
                        className={cm.cn(cm.when({ on: 'hover' }).textDecoration('underline'))}
                      >
                        #{o.id.slice(0, 8)}
                      </Link>
                    </td>
                    <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 4))}>{o.status}</td>
                    <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 4))}>
                      {o.table_number ?? '—'}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 4),
                        cm.textAlign('right'),
                        cm.fontWeight('bold'),
                        cm.tabularNumbers,
                      )}
                    >
                      {fmtUsd(Number(o.total ?? 0))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <PromptDialog
        open={resStage === 'size'}
        onClose={closeSizeDialog}
        title={t('customerDetail.book', {}, { defaultValue: 'Add reservation' })}
        description={t('customerDetail.partyPrompt', {}, { defaultValue: 'Party size' })}
        placeholder={t('customerDetail.partyPrompt', {}, { defaultValue: 'Party size' })}
        confirmLabel={t('common.confirm', {}, { defaultValue: 'Confirm' })}
        cancelLabel={t('common.cancel', {}, { defaultValue: 'Cancel' })}
        inputMolId="customerdetail-res-size-input"
        confirmMolId="customerdetail-res-size-confirm"
        cancelMolId="customerdetail-res-size-cancel"
        onSubmit={submitSize}
      >
        {promptError ? <Alert status="error">{promptError}</Alert> : null}
      </PromptDialog>

      <PromptDialog
        open={resStage === 'when'}
        onClose={closeAddReservation}
        title={t('customerDetail.book', {}, { defaultValue: 'Add reservation' })}
        description={t(
          'customerDetail.whenPrompt',
          {},
          { defaultValue: 'When? (e.g. tomorrow 7pm — leave blank for now)' },
        )}
        placeholder={t(
          'customerDetail.whenPrompt',
          {},
          { defaultValue: 'When? (e.g. tomorrow 7pm — leave blank for now)' },
        )}
        confirmLabel={t('common.confirm', {}, { defaultValue: 'Confirm' })}
        cancelLabel={t('common.cancel', {}, { defaultValue: 'Cancel' })}
        inputMolId="customerdetail-res-when-input"
        confirmMolId="customerdetail-res-when-confirm"
        cancelMolId="customerdetail-res-when-cancel"
        onSubmit={submitWhen}
      >
        {promptError ? <Alert status="error">{promptError}</Alert> : null}
      </PromptDialog>
    </div>
  )
}

function Stat({
  icon,
  tint,
  label,
  value,
}: {
  icon: string
  tint: string
  label: string
  value: string
}) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('shadow'),
      )}
    >
      <div
        className={cm.cn(
          cm.sp('p', 3),
          cm.display('inline-flex'),
          cm.bgColor('surface'),
          cm.cornerRadius('xl'),
          cm.shadow('sm'),
          tint,
        )}
      >
        <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
          {icon}
        </span>
      </div>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.sp('mt', 4),
          cm.sp('mb', 1),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </p>
      <p
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
          cm.fontFamily('display'),
        )}
      >
        {value}
      </p>
    </div>
  )
}
