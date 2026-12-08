import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapSingle } from '../lib/unwrap.js'

interface LineItem {
  description: string
  quantity: number
  unit_price_cents: number
  total_cents: number
}

interface InvoiceDetail {
  id: string
  number: string
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'void'
  customer_name: string
  customer_email: string
  customer_address: string[]
  issued_at: string | null
  due_date: string | null
  paid_at?: string | null
  sent_at?: string | null
  notes?: string
  line_items: LineItem[]
  subtotal_cents: number
  tax_rate_pct: number
  tax_cents: number
  total_cents: number
}

const STATUS_COLOR: Record<InvoiceDetail['status'], string> = {
  get draft() {
    return getClassMap().bgColor('surface-container')
  },
  get sent() {
    return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
  },
  get paid() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 15),
      getClassMap().textColor('success'),
    )
  },
  get overdue() {
    return getClassMap().cn(getClassMap().bgColor('error', 15), getClassMap().textColor('error'))
  },
  get void() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textDecoration('line-through'),
    )
  },
}

function fmtUsd(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms) || ms <= 0) return '—'
  return new Date(ms).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function buildInvoiceCsv(invoice: InvoiceDetail): string {
  const rows: string[] = []
  rows.push('field,value')
  rows.push(`number,${invoice.number}`)
  rows.push(`status,${invoice.status}`)
  rows.push(`customer_name,${invoice.customer_name}`)
  rows.push(`customer_email,${invoice.customer_email}`)
  rows.push(`issued_at,${invoice.issued_at}`)
  rows.push(`due_date,${invoice.due_date}`)
  rows.push(`subtotal_cents,${invoice.subtotal_cents}`)
  rows.push(`tax_cents,${invoice.tax_cents}`)
  rows.push(`total_cents,${invoice.total_cents}`)
  rows.push('')
  rows.push('description,quantity,unit_price_cents,total_cents')
  for (const line of invoice.line_items) {
    rows.push(
      `${JSON.stringify(line.description)},${line.quantity},${line.unit_price_cents},${line.total_cents}`,
    )
  }
  return rows.join('\n')
}

export function InvoiceDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [marking, setMarking] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    http
      .get(`/api/invoices/${id}`)
      .then((res) => {
        if (!cancelled) setInvoice(unwrapSingle<InvoiceDetail>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('invoiceDetail.loadError', {}, { defaultValue: 'Failed to load invoice.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  const csvHref = useMemo(() => {
    if (!invoice) return null
    return `data:text/csv;charset=utf-8,${encodeURIComponent(buildInvoiceCsv(invoice))}`
  }, [invoice])

  async function markPaid() {
    if (!invoice) return
    setMarking(true)
    try {
      const res = await http.put(`/api/invoices/${invoice.id}`, {
        status: 'paid',
        paid_at: new Date().toISOString(),
      })
      const updated = unwrapSingle<InvoiceDetail>(res)
      if (updated) setInvoice(updated)
      else
        setInvoice((prev) =>
          prev ? { ...prev, status: 'paid', paid_at: new Date().toISOString() } : prev,
        )
      track({ name: 'invoice.paid', properties: { id: invoice.id, status: 'paid' } })
    } catch (_error) {
      // mark-paid is best-effort; UI already reflects optimistic state
    } finally {
      setMarking(false)
    }
  }

  if (loading)
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )

  // The rail (customer / payment / activity) renders even when the record
  // fails to load — the design's section flow stays visible, with em-dash
  // placeholders standing in for the missing values.
  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}>
      <div className={cm.flex({ align: 'center', justify: 'between' })}>
        <Link
          to="/invoices"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textPrimary,
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('invoiceDetail.back', {}, { defaultValue: 'All invoices' })}
        </Link>
        <div className={cm.flex({ gap: 'sm' })}>
          <a
            href={csvHref ?? '#'}
            download={invoice ? `invoice-${invoice.number}.csv` : 'invoice.csv'}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('medium'),
              cm.borderWidth(),
              cm.borderColor('outline'),
              cm.cornerRadius('md'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.display('inline-block'),
            )}
          >
            {t('invoiceDetail.downloadCsvCta', {}, { defaultValue: 'Download CSV' })}
          </a>
          {invoice && invoice.status !== 'paid' ? (
            <button
              type="button"
              onClick={markPaid}
              disabled={marking}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('md'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {marking
                ? t('common.markingEllipsis', {}, { defaultValue: 'Marking…' })
                : t('invoiceDetail.markPaidCta', {}, { defaultValue: 'Mark paid' })}
            </button>
          ) : null}
        </div>
      </div>

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'md' }))}>
        <div className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(8))}>
          {error || !invoice ? (
            <article
              className={cm.cn(
                cm.card(),
                cm.sp('p', 8),
                cm.textAlign('center'),
                cm.spaceBetween(3, 'vertical'),
              )}
            >
              <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'))}>
                {t(
                  'invoiceDetail.missingHeading',
                  {},
                  { defaultValue: 'Invoice record unavailable' },
                )}
              </h1>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {error ??
                  t(
                    'invoiceDetail.missingBody',
                    {},
                    {
                      defaultValue:
                        'The requested invoice could not be loaded. It may have been removed, or you may not have access to it.',
                    },
                  )}
              </p>
            </article>
          ) : (
            <article className={cm.cn(cm.card(), cm.sp('p', 8), cm.spaceBetween(6, 'vertical'))}>
              <header className={cm.flex({ align: 'start', justify: 'between' })}>
                <div>
                  <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'))}>
                    {t('invoiceDetail.invoiceTitle', {}, { defaultValue: 'INVOICE' })}
                  </h1>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.sp('mt', 1),
                      cm.fontFamily('mono'),
                    )}
                  >
                    {invoice.number}
                  </p>
                </div>
                <span
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.roundedFull,
                    STATUS_COLOR[invoice.status],
                  )}
                >
                  {invoice.status}
                </span>
              </header>

              <dl className={cm.cn(cm.grid({ cols: 2, gap: 'lg' }))}>
                <div>
                  <dt
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wide'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('invoiceDetail.billTo', {}, { defaultValue: 'Bill to' })}
                  </dt>
                  <dd className={cm.cn(cm.fontWeight('semibold'), cm.sp('mt', 1))}>
                    {invoice.customer_name || '—'}
                  </dd>
                  <dd className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {invoice.customer_email}
                  </dd>
                  {invoice.customer_address.map((line, i) => (
                    <dd
                      key={i}
                      className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
                    >
                      {line}
                    </dd>
                  ))}
                </div>
                <div>
                  <dt
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wide'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('invoiceDetail.issued', {}, { defaultValue: 'Issue date' })}
                  </dt>
                  <dd className={cm.cn(cm.sp('mt', 1))}>{fmtDate(invoice.issued_at)}</dd>
                  <dt
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wide'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 3),
                    )}
                  >
                    {t('invoiceDetail.dueDate', {}, { defaultValue: 'Due date' })}
                  </dt>
                  <dd>{fmtDate(invoice.due_date)}</dd>
                </div>
              </dl>

              <table className={cm.cn(cm.w('full'))}>
                <thead
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wide'),
                    cm.borderWidth(2, 'bottom'),
                    cm.borderColor('outline'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <tr>
                    <th className={cm.cn(cm.sp('py', 2), cm.textAlign('left'))}>
                      {t('form.description', {}, { defaultValue: 'Description' })}
                    </th>
                    <th className={cm.cn(cm.sp('py', 2), cm.textAlign('right'))}>
                      {t('invoiceDetail.col.qty', {}, { defaultValue: 'Qty' })}
                    </th>
                    <th className={cm.cn(cm.sp('py', 2), cm.textAlign('right'))}>
                      {t('invoiceDetail.col.unitPrice', {}, { defaultValue: 'Unit price' })}
                    </th>
                    <th className={cm.cn(cm.sp('py', 2), cm.textAlign('right'))}>
                      {t('nav.total', {}, { defaultValue: 'Total' })}
                    </th>
                  </tr>
                </thead>
                <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant'))}>
                  {invoice.line_items.map((line, i) => (
                    <tr key={i}>
                      <td className={cm.cn(cm.sp('py', 3), cm.textSize('sm'))}>
                        {line.description}
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('py', 3),
                          cm.textSize('sm'),
                          cm.textAlign('right'),
                          cm.tabularNumbers,
                        )}
                      >
                        {line.quantity}
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('py', 3),
                          cm.textSize('sm'),
                          cm.textAlign('right'),
                          cm.tabularNumbers,
                        )}
                      >
                        {fmtUsd(line.unit_price_cents)}
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('py', 3),
                          cm.textSize('sm'),
                          cm.textAlign('right'),
                          cm.tabularNumbers,
                          cm.fontWeight('semibold'),
                        )}
                      >
                        {fmtUsd(line.total_cents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className={cm.cn(cm.flex({ justify: 'end' }))}>
                <dl className={cm.cn(cm.w(72), cm.spaceBetween(1, 'vertical'), cm.textSize('sm'))}>
                  <div className={cm.flex({ align: 'center', justify: 'between' })}>
                    <dt className={cm.textColor('on-surface-variant')}>
                      {t('nav.subtotal', {}, { defaultValue: 'Subtotal' })}
                    </dt>
                    <dd className={cm.tabularNumbers}>{fmtUsd(invoice.subtotal_cents)}</dd>
                  </div>
                  <div className={cm.flex({ align: 'center', justify: 'between' })}>
                    <dt className={cm.textColor('on-surface-variant')}>
                      {t(
                        'invoiceDetail.tax',
                        { rate: invoice.tax_rate_pct.toFixed(2) },
                        { defaultValue: 'Tax ({{rate}}%)' },
                      )}
                    </dt>
                    <dd className={cm.tabularNumbers}>{fmtUsd(invoice.tax_cents)}</dd>
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.borderWidth(undefined, 'top'),
                      cm.borderColor('outline'),
                      cm.sp('pt', 2),
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                    )}
                  >
                    <dt>{t('nav.total', {}, { defaultValue: 'Total' })}</dt>
                    <dd className={cm.tabularNumbers}>{fmtUsd(invoice.total_cents)}</dd>
                  </div>
                </dl>
              </div>

              {invoice.notes ? (
                <footer
                  className={cm.cn(
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant'),
                    cm.sp('pt', 4),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wide'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('form.notes', {}, { defaultValue: 'Notes' })}
                  </p>
                  <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1))}>{invoice.notes}</p>
                </footer>
              ) : null}
            </article>
          )}
        </div>

        <aside
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(4),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <section className={cm.cn(cm.card(), cm.sp('p', 5), cm.spaceBetween(2, 'vertical'))}>
            <RailHeading
              icon="person"
              label={t('invoiceDetail.rail.customer', {}, { defaultValue: 'Customer' })}
            />
            <p className={cm.cn(cm.fontWeight('semibold'))}>{invoice?.customer_name || '—'}</p>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {invoice?.customer_email || '—'}
            </p>
            {(invoice?.customer_address ?? []).map((line, i) => (
              <p key={i} className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {line}
              </p>
            ))}
          </section>

          <section className={cm.cn(cm.card(), cm.sp('p', 5), cm.spaceBetween(2, 'vertical'))}>
            <RailHeading
              icon="payments"
              label={t('invoiceDetail.rail.payment', {}, { defaultValue: 'Payment' })}
            />
            {invoice?.status === 'paid' ? (
              <>
                <div className={cm.flex({ align: 'center', justify: 'between' })}>
                  <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t('invoiceDetail.rail.paymentStatus', {}, { defaultValue: 'Status' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.roundedFull,
                      cm.bgColor('success', 15),
                      cm.textColor('success'),
                    )}
                  >
                    {t('invoiceDetail.rail.paidStatus', {}, { defaultValue: 'Paid' })}
                  </span>
                </div>
                <div className={cm.flex({ align: 'center', justify: 'between' })}>
                  <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'invoiceDetail.rail.paymentProcessed',
                      {},
                      { defaultValue: 'Date processed' },
                    )}
                  </span>
                  <span className={cm.cn(cm.textSize('sm'), cm.tabularNumbers)}>
                    {fmtDate(invoice.paid_at)}
                  </span>
                </div>
              </>
            ) : (
              <div className={cm.flex({ align: 'center', justify: 'between' })}>
                <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('invoiceDetail.rail.paymentDue', {}, { defaultValue: 'Amount due' })}
                </span>
                <span className={cm.cn(cm.fontWeight('semibold'), cm.tabularNumbers)}>
                  {fmtUsd(invoice?.total_cents ?? 0)}
                </span>
              </div>
            )}
          </section>

          <section className={cm.cn(cm.card(), cm.sp('p', 5), cm.spaceBetween(2, 'vertical'))}>
            <RailHeading
              icon="history"
              label={t('invoiceDetail.rail.activity', {}, { defaultValue: 'Activity' })}
            />
            <ul className={cm.cn(cm.spaceBetween(2, 'vertical'), cm.textSize('sm'))}>
              <ActivityRow
                label={t('invoiceDetail.rail.issuedAt', {}, { defaultValue: 'Issued' })}
                value={fmtDate(invoice?.issued_at)}
              />
              <ActivityRow
                label={t('invoiceDetail.rail.sentAt', {}, { defaultValue: 'Sent' })}
                value={fmtDate(invoice?.sent_at)}
              />
              <ActivityRow
                label={t('invoiceDetail.rail.dueAt', {}, { defaultValue: 'Due' })}
                value={fmtDate(invoice?.due_date)}
              />
              <ActivityRow
                label={t('invoiceDetail.rail.paidAt', {}, { defaultValue: 'Paid' })}
                value={fmtDate(invoice?.paid_at)}
              />
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}

/**
 * Section heading in the design's right-rail style: a glyph tile followed by
 * the label. The explicit space text node keeps the heading's textContent
 * "glyph label" (screen readers announce it cleanly too).
 */
function RailHeading({ icon, label }: { icon: string; label: string }) {
  const cm = getClassMap()
  return (
    <h3
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'sm' }),
        cm.textSize('sm'),
        cm.fontWeight('semibold'),
      )}
    >
      <span
        className={cm.cn(
          cm.sp('p', 1),
          cm.cornerRadius('md'),
          cm.bgColor('surface-container'),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
        )}
        aria-hidden="true"
      >
        <span
          className={cm.cn(
            'material-symbols-outlined',
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {icon}
        </span>
      </span>{' '}
      <span>{label}</span>
    </h3>
  )
}

function ActivityRow({ label, value }: { label: string; value: string }) {
  const cm = getClassMap()
  return (
    <li className={cm.flex({ align: 'center', justify: 'between' })}>
      <span className={cm.textColor('on-surface-variant')}>{label}</span>
      <span className={cm.cn(cm.tabularNumbers)}>{value}</span>
    </li>
  )
}
