import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { INVOICE_TONE, StatusBadge } from '../components/StatusBadge.js'
import { formatDateTime, formatMoney } from '../lib/format.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface Invoice {
  id: string
  job_id: string | null
  job_title: string | null
  customer_id: string
  customer: string
  number: string
  status: string
  total_cents: number
  items: Array<{ id: string; description: string; qty: number; unit: string; rate_cents: number }>
  issued_at: string | null
  sent_at: string | null
  paid_at: string | null
}

export function InvoiceDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [acting, setActing] = useState(false)

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const res = await http.get(`/api/invoices/${id}`)
      setInvoice(unwrapSingle<Invoice>(res))
      setError(null)
    } catch (_error) {
      setError(t('invoices.detail.loadError', {}, { defaultValue: 'Failed to load invoice.' }))
    } finally {
      setLoading(false)
    }
  }, [http, id, t])

  useEffect(() => {
    void load()
  }, [load])

  async function act(action: 'send' | 'pay') {
    if (!id || acting) return
    setActing(true)
    setError(null)
    try {
      await http.post(`/api/invoices/${id}/${action}`)
      track({
        name: action === 'send' ? 'invoice.sent' : 'invoice.paid',
        properties: { invoice_id: id },
      })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setActing(false)
    }
  }

  if (loading && !invoice) {
    return (
      <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('invoices.loading', {}, { defaultValue: 'Loading…' })}
      </p>
    )
  }
  if (error && !invoice) {
    return (
      <div className={cm.cn(cm.sp('py', 16), cm.textCenter)}>
        <p className={cm.textColor('error')}>{error}</p>
        <Link
          to="/invoices"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('invoices.backToList', {}, { defaultValue: 'Back to invoices' })}
        </Link>
      </div>
    )
  }
  if (!invoice) return null

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('3xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <nav>
        <Link
          to="/invoices"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('invoices.backToList', {}, { defaultValue: 'Back to invoices' })}
        </Link>
      </nav>

      <header className={cm.flex({ align: 'start', justify: 'between', gap: 'md', wrap: 'wrap' })}>
        <div>
          <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.fontFamily('mono'))}>
            {invoice.number}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            <Link
              to={`/customers/${invoice.customer_id}`}
              className={cm.when({ on: 'hover' }).textDecoration('underline')}
            >
              {invoice.customer}
            </Link>
            {invoice.job_id && invoice.job_title ? (
              <>
                {' · '}
                <Link
                  to={`/jobs/${invoice.job_id}`}
                  className={cm.when({ on: 'hover' }).textDecoration('underline')}
                >
                  {invoice.job_title}
                </Link>
              </>
            ) : null}
          </p>
          <p
            className={cm.cn(cm.textSize('xs'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
          >
            {invoice.sent_at
              ? t(
                  'invoices.detail.sentAt',
                  { at: formatDateTime(invoice.sent_at) },
                  { defaultValue: 'Sent {{at}}' },
                )
              : t('invoices.detail.notSent', {}, { defaultValue: 'Not sent yet' })}
            {invoice.paid_at
              ? ` · ${t('invoices.detail.paidAt', { at: formatDateTime(invoice.paid_at) }, { defaultValue: 'Paid {{at}}' })}`
              : ''}
          </p>
        </div>
        <StatusBadge
          status={invoice.status}
          tone={INVOICE_TONE[invoice.status] ?? 'neutral'}
          translationKeyPrefix="invoices.status"
        />
      </header>

      <section className={cm.cn(cm.card(), cm.overflow('auto', 'x'))}>
        <table className={cm.cn(cm.w('full'), cm.textAlign('left'), cm.textSize('sm'))}>
          <thead>
            <tr
              className={cm.cn(
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant'),
              )}
            >
              <th
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t('quotes.form.col.description', {}, { defaultValue: 'Description' })}
              </th>
              <th
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textAlign('right'),
                )}
              >
                {t('quotes.form.col.qty', {}, { defaultValue: 'Qty' })}
              </th>
              <th
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textAlign('right'),
                )}
              >
                {t('quotes.form.col.rate', {}, { defaultValue: 'Rate' })}
              </th>
              <th
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textAlign('right'),
                )}
              >
                {t('quotes.form.col.lineTotal', {}, { defaultValue: 'Line total' })}
              </th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((it) => (
              <tr
                key={it.id}
                className={cm.cn(
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant'),
                  cm.when({ last: true }).borderWidth(0, 'bottom'),
                )}
              >
                <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 3))}>
                  {it.description}
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.display('block'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('quotes.detail.perUnit', {}, { defaultValue: 'per' })} {it.unit}
                  </span>
                </td>
                <td
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.textAlign('right'),
                    cm.fontFamily('mono'),
                  )}
                >
                  {it.qty}
                </td>
                <td
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.textAlign('right'),
                    cm.fontFamily('mono'),
                  )}
                >
                  {formatMoney(it.rate_cents)}
                </td>
                <td
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.textAlign('right'),
                    cm.fontFamily('mono'),
                  )}
                >
                  {formatMoney(Math.round(it.qty * it.rate_cents))}
                </td>
              </tr>
            ))}
            <tr>
              <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 4), cm.fontWeight('semibold'))}>
                {t('quotes.form.total', {}, { defaultValue: 'Total' })}
              </td>
              <td />
              <td />
              <td
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 4),
                  cm.textAlign('right'),
                  cm.fontFamily('mono'),
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                )}
              >
                {formatMoney(invoice.total_cents)}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
        {t(
          'invoices.detail.statusIsDataNote',
          {},
          {
            defaultValue:
              'Invoice status is record-keeping only — no payment is processed by this template.',
          },
        )}
      </p>

      {error && invoice ? (
        <p className={cm.cn(cm.textColor('error'), cm.textSize('sm'))} role="alert">
          {error}
        </p>
      ) : null}

      <div className={cm.flex({ gap: 'sm', wrap: 'wrap' })}>
        {invoice.status === 'draft' ? (
          <button
            type="button"
            disabled={acting || !id}
            onClick={() => act('send')}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.cornerRadius('md'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            {t('invoices.detail.send', {}, { defaultValue: 'Send invoice' })}
          </button>
        ) : null}
        {invoice.status === 'sent' ? (
          <button
            type="button"
            disabled={acting || !id}
            onClick={() => act('pay')}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.bgColor('success'),
              'text-on-success',
              cm.cornerRadius('md'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            {t('invoices.detail.markPaid', {}, { defaultValue: 'Mark paid' })}
          </button>
        ) : null}
      </div>
    </div>
  )
}
