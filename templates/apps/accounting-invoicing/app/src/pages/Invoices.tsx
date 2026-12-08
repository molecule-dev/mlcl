import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface Invoice {
  id: string
  number: string
  customer_name: string
  issued_at: string | null
  due_date: string | null
  amount_cents: number
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'void'
}

const STATUSES = ['all', 'draft', 'sent', 'paid', 'overdue', 'void'] as const
type Status = (typeof STATUSES)[number]

const STATUS_TONE: Record<Invoice['status'], { bg: string; text: string }> = {
  draft: {
    get bg() {
      return getClassMap().bgColor('surface-container')
    },
    get text() {
      return getClassMap().textColor('on-surface-variant')
    },
  },
  sent: {
    get bg() {
      return getClassMap().bgColor('info', 15)
    },
    get text() {
      return getClassMap().textColor('info')
    },
  },
  paid: {
    get bg() {
      return getClassMap().bgColor('success', 15)
    },
    get text() {
      return getClassMap().textColor('success')
    },
  },
  overdue: {
    get bg() {
      return getClassMap().bgColor('error', 15)
    },
    get text() {
      return getClassMap().textColor('error')
    },
  },
  void: {
    get bg() {
      return getClassMap().bgColor('surface-container')
    },
    get text() {
      return getClassMap().textColor('on-surface-variant')
    },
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

export function Invoices() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [filter, setFilter] = useState<Status>('all')
  const [filterTick, setFilterTick] = useState(0)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/invoices')
      .then((res) => {
        if (!cancelled) setInvoices(unwrapList<Invoice>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('invoices.loadError', {}, { defaultValue: 'Failed to load invoices.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const filtered = useMemo(() => {
    let rows = invoices
    if (filter !== 'all') rows = rows.filter((i) => i.status === filter)
    if (query.trim()) {
      const q = query.toLowerCase().trim()
      rows = rows.filter(
        (i) => i.number.toLowerCase().includes(q) || i.customer_name.toLowerCase().includes(q),
      )
    }
    return rows
  }, [invoices, filter, query])

  const counts = useMemo(() => {
    const c = invoices.reduce(
      (acc, inv) => {
        acc[inv.status] = (acc[inv.status] ?? 0) + 1
        return acc
      },
      {} as Record<Invoice['status'], number>,
    )
    return c
  }, [invoices])

  const totals = useMemo(() => {
    const outstanding = invoices
      .filter((i) => i.status === 'sent' || i.status === 'overdue')
      .reduce((sum, i) => sum + i.amount_cents, 0)
    const overdue = invoices
      .filter((i) => i.status === 'overdue')
      .reduce((sum, i) => sum + i.amount_cents, 0)
    const paid = invoices
      .filter((i) => i.status === 'paid')
      .reduce((sum, i) => sum + i.amount_cents, 0)
    return { outstanding, overdue, paid }
  }, [invoices])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(8, 'vertical'))}>
      <header className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('mb', 1),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.2 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('invoices.eyebrow', {}, { defaultValue: 'Accounts receivable' })}
          </p>
          <h1
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {filter === 'all'
              ? t('nav.invoices', {}, { defaultValue: 'Invoices' })
              : t(
                  `invoices.heading.${filter}`,
                  { filter },
                  { defaultValue: `Invoices · {{filter}}` },
                )}
            {filterTick > 0 ? (
              <span
                className={cm.cn(
                  cm.sp('ml', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.verticalAlign('middle'),
                )}
              >
                {t('invoices.tick', { count: filterTick }, { defaultValue: '#{{count}}' })}
              </span>
            ) : null}
          </h1>
        </div>
        <Link
          to="/invoices/new"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('full'),
            cm.when({ on: 'hover' }).bgColor('primary-dark'),
            cm.transition('colors'),
          )}
        >
          {t('nav.newInvoice', {}, { defaultValue: 'New invoice' })}
        </Link>
      </header>

      <section
        className={cm.cn(
          cm.grid({ gap: 'md' }),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridColumns(3),
        )}
      >
        <SummaryStat
          label={t('status.outstanding', {}, { defaultValue: 'Outstanding' })}
          value={fmtUsd(totals.outstanding)}
          tone="warning"
        />
        <SummaryStat
          label={t('status.overdue', {}, { defaultValue: 'Overdue' })}
          value={fmtUsd(totals.overdue)}
          tone="error"
        />
        <SummaryStat
          label={t('invoices.summary.paid', {}, { defaultValue: 'Paid this period' })}
          value={fmtUsd(totals.paid)}
          tone="success"
        />
      </section>

      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
        <div className={cm.cn(cm.flex({ gap: 'sm', align: 'center' }), cm.flexWrap('wrap'))}>
          {STATUSES.map((s) => {
            const isActive = filter === s
            const count = s === 'all' ? invoices.length : (counts[s as Invoice['status']] ?? 0)
            return (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setFilter(s)
                  setFilterTick((prev) => prev + 1)
                }}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.transition('colors'),
                  isActive
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                    : cm.cn(
                        cm.bgColor('surface-container'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                      ),
                )}
              >
                {s}{' '}
                <span className={cm.cn(cm.sp('ml', 1), cm.opacity(70), cm.fontWeight('normal'))}>
                  {count}
                </span>
              </button>
            )
          })}
        </div>
        <div className={cm.position('relative')}>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              'invoices.searchPlaceholder',
              {},
              { defaultValue: 'Search invoice # or customer…' },
            )}
            className={cm.cn(
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.w('full'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
            )}
          />
        </div>
      </div>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : filtered.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('invoices.empty', {}, { defaultValue: 'No invoices match.' })}
        </p>
      ) : (
        <section
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.overflow('hidden'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
          )}
        >
          <table className={cm.cn(cm.w('full'))}>
            <thead
              className={cm.cn(
                cm.bgColor('surface-container'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <tr>
                <th
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.textAlign('left'),
                  )}
                >
                  {t('invoices.col.number', {}, { defaultValue: 'Invoice #' })}
                </th>
                <th
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.textAlign('left'),
                  )}
                >
                  {t('nav.customer', {}, { defaultValue: 'Customer' })}
                </th>
                <th
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.textAlign('left'),
                  )}
                >
                  {t('invoices.col.issued', {}, { defaultValue: 'Issued' })}
                </th>
                <th
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.textAlign('left'),
                  )}
                >
                  {t('form.due', {}, { defaultValue: 'Due' })}
                </th>
                <th
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.textAlign('right'),
                  )}
                >
                  {t('form.amount', {}, { defaultValue: 'Amount' })}
                </th>
                <th
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.textAlign('left'),
                  )}
                >
                  {t('nav.status', {}, { defaultValue: 'Status' })}
                </th>
              </tr>
            </thead>
            <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant'))}>
              {filtered.map((i) => {
                const tone = STATUS_TONE[i.status]
                return (
                  <tr
                    key={i.id}
                    className={cm.cn(
                      cm.when({ on: 'hover' }).bgColor('surface-container', 40),
                      cm.transition('colors'),
                    )}
                  >
                    <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 4))}>
                      <Link
                        to={`/invoices/${i.id}`}
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                          cm.fontFamily('mono'),
                          cm.textColor('primary'),
                        )}
                      >
                        {i.number}
                      </Link>
                    </td>
                    <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 4), cm.textSize('sm'))}>
                      {i.customer_name}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 4),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.whiteSpace('nowrap'),
                      )}
                    >
                      {fmtDate(i.issued_at)}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 4),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.whiteSpace('nowrap'),
                      )}
                    >
                      {fmtDate(i.due_date)}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 4),
                        cm.fontWeight('bold'),
                        cm.textAlign('right'),
                        cm.tabularNumbers,
                      )}
                    >
                      {fmtUsd(i.amount_cents)}
                    </td>
                    <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 4))}>
                      <span
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.roundedFull,
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          tone.bg,
                          tone.text,
                        )}
                      >
                        {i.status}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}

interface SummaryStatProps {
  label: string
  value: string
  tone: 'success' | 'warning' | 'error'
}

function SummaryStat({ label, value, tone }: SummaryStatProps) {
  const cm = getClassMap()
  const text =
    tone === 'success'
      ? cm.textColor('success')
      : tone === 'warning'
        ? cm.textColor('warning')
        : cm.textColor('error')
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.accentCard({ tone }),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
      )}
    >
      <p className={cm.cn(cm.accentCardLabel({ tone }), cm.sp('mb', 2))}>{label}</p>
      <p
        className={cm.cn(
          cm.textSize('3xl'),
          cm.fontWeight('bold'),
          cm.tabularNumbers,
          cm.letterSpacing('tight'),
          text,
        )}
      >
        {value}
      </p>
    </div>
  )
}
