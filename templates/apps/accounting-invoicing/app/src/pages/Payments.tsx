import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface Payment {
  id: string
  received_at: string | null
  customer_name: string
  invoice_number: string
  amount_cents: number
  /** Known methods get a colored badge; anything else (e.g. 'manual') gets the neutral fallback. */
  method: string
  status: 'received' | 'pending' | 'refunded'
  reconciled: boolean
}

const METHOD_COLOR: Record<string, string> = {
  get card() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 15),
      getClassMap().textColor('primary'),
    )
  },
  get ach() {
    return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
  },
  get check() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 15),
      getClassMap().textColor('warning'),
    )
  },
  get cash() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 15),
      getClassMap().textColor('success'),
    )
  },
  get wire() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary', 15),
      getClassMap().textColor('secondary'),
    )
  },
}
const METHOD_COLOR_FALLBACK = () =>
  getClassMap().cn(
    getClassMap().bgColor('surface-container'),
    getClassMap().textColor('on-surface-variant'),
  )

const STATUS_COLOR: Record<Payment['status'], string> = {
  get received() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 15),
      getClassMap().textColor('success'),
    )
  },
  get pending() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 15),
      getClassMap().textColor('warning'),
    )
  },
  get refunded() {
    return getClassMap().cn(getClassMap().bgColor('error', 15), getClassMap().textColor('error'))
  },
}

function fmtUsd(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms) || ms <= 0) return '—'
  return new Date(ms).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function Payments() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/payments')
      .then((res) => {
        if (!cancelled) setPayments(unwrapList<Payment>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('payments.loadError', {}, { defaultValue: 'Failed to load payments.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  // The "Received MTD" KPI counts only payments received in the current month.
  const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  const received = payments
    .filter(
      (p) =>
        p.status === 'received' &&
        p.received_at !== null &&
        new Date(p.received_at) >= startOfMonth,
    )
    .reduce((acc, p) => acc + p.amount_cents, 0)
  const pending = payments
    .filter((p) => p.status === 'pending')
    .reduce((acc, p) => acc + p.amount_cents, 0)
  const refunded = payments
    .filter((p) => p.status === 'refunded')
    .reduce((acc, p) => acc + p.amount_cents, 0)
  const unmatched = payments.filter((p) => !p.reconciled).length

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}>
      <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
        {t('payments.heading', {}, { defaultValue: 'Payments' })}
      </h1>

      <div className={cm.grid({ cols: 4, gap: 'md' })}>
        <Stat
          label={t('payments.kpi.received', {}, { defaultValue: 'Total received MTD' })}
          value={fmtUsd(received)}
        />
        <Stat
          label={t('payments.kpi.pendingDeposits', {}, { defaultValue: 'Pending deposits' })}
          value={fmtUsd(pending)}
        />
        <Stat
          label={t('payments.kpi.refundedThisMonth', {}, { defaultValue: 'Refunded this month' })}
          value={fmtUsd(refunded)}
        />
        <Stat
          label={t('payments.kpi.unmatched', {}, { defaultValue: 'Unmatched' })}
          value={String(unmatched)}
        />
      </div>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : payments.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('payments.empty', {}, { defaultValue: 'No payments yet.' })}
        </p>
      ) : (
        <section className={cm.cn(cm.card(), cm.overflow('hidden'))}>
          <table className={cm.cn(cm.w('full'))}>
            <thead
              className={cm.cn(
                cm.bgColor('surface-container'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <tr>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                  {t('form.date', {}, { defaultValue: 'Date' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                  {t('nav.customer', {}, { defaultValue: 'Customer' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                  {t('payments.col.invoice', {}, { defaultValue: 'Invoice' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                  {t('payments.col.method', {}, { defaultValue: 'Method' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                  {t('nav.status', {}, { defaultValue: 'Status' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                  {t('form.amount', {}, { defaultValue: 'Amount' })}
                </th>
              </tr>
            </thead>
            <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant'))}>
              {payments.map((p) => (
                <tr
                  key={p.id}
                  className={cm.cn(cm.when({ on: 'hover' }).bgColor('surface-container'))}
                >
                  <td
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.whiteSpace('nowrap'),
                    )}
                  >
                    {fmtDate(p.received_at)}
                  </td>
                  <td
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                    )}
                  >
                    {p.customer_name}
                  </td>
                  <td
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {p.invoice_number}
                  </td>
                  <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.roundedFull,
                        METHOD_COLOR[p.method] ?? METHOD_COLOR_FALLBACK(),
                      )}
                    >
                      {p.method.toUpperCase()}
                    </span>
                  </td>
                  <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.roundedFull,
                        STATUS_COLOR[p.status],
                      )}
                    >
                      {p.status}
                    </span>
                    {!p.reconciled ? (
                      <span
                        className={cm.cn(
                          cm.sp('ml', 2),
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        · {t('payments.unmatchedTag', {}, { defaultValue: 'unmatched' })}
                      </span>
                    ) : null}
                  </td>
                  <td
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textAlign('right'),
                      cm.tabularNumbers,
                      cm.fontWeight('semibold'),
                      p.status === 'refunded' ? cm.textColor('error') : '',
                    )}
                  >
                    {p.status === 'refunded' ? '-' : ''}
                    {fmtUsd(p.amount_cents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.card(), cm.sp('p', 5))}>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wide'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </p>
      <p
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('bold'),
          cm.sp('mt', 1),
          cm.tabularNumbers,
        )}
      >
        {value}
      </p>
    </div>
  )
}
