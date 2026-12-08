import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatDate, formatMoney, getCurrency, getDateFormat } from '../lib/format.js'
import { unwrapList } from '../lib/unwrap.js'

interface Transaction {
  id: string
  posted_at: string
  payee: string
  category: string
  account_name: string
  amount_cents: number
  memo?: string
  cleared: boolean
}

function fmt(cents: number): string {
  return formatMoney(cents, getCurrency(), { grouping: false })
}

function fmtDate(iso: string): string {
  return formatDate(iso, getDateFormat())
}

export function Transactions() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [txs, setTxs] = useState<Transaction[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/transactions')
      .then((res) => {
        if (!cancelled) setTxs(unwrapList<Transaction>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(
            t('transactions.loadError', {}, { defaultValue: 'Failed to load transactions.' }),
          )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const filtered = useMemo(() => {
    if (!query.trim()) return txs
    const q = query.trim().toLowerCase()
    return txs.filter(
      (tx) =>
        tx.payee.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        tx.account_name.toLowerCase().includes(q),
    )
  }, [txs, query])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}>
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
          cm.flexWrap('wrap'),
        )}
      >
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.minW(0))}>
          {t('nav.transactions', {}, { defaultValue: 'Transactions' })}
        </h1>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <Link
            to="/import"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('medium'),
              cm.borderWidth(),
              cm.borderColor('outline'),
              cm.cornerRadius('md'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
            )}
          >
            {t('transactions.importCta', {}, { defaultValue: 'Import' })}
          </Link>
          <Link
            to="/transactions/new"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.cornerRadius('md'),
            )}
          >
            {t('transactions.addCta', {}, { defaultValue: 'Add transaction' })}
          </Link>
        </div>
      </header>

      <div className={cm.cn(cm.card(), cm.sp('p', 4))}>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t(
            'transactions.searchPlaceholder',
            {},
            { defaultValue: 'Search payee, category, account…' },
          )}
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.w('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.cornerRadius('md'),
          )}
        />
      </div>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : filtered.length === 0 ? (
        <div className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.spaceBetween(3, 'vertical'))}>
          <p className={cm.textColor('on-surface-variant')}>
            {query.trim()
              ? t('transactions.empty', {}, { defaultValue: 'No transactions match.' })
              : t(
                  'transactions.emptyYet',
                  {},
                  { defaultValue: 'No transactions yet — log your first one.' },
                )}
          </p>
          {!query.trim() ? (
            <Link
              to="/transactions/new"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('md'),
                cm.display('inline-block'),
              )}
            >
              {t('transactions.emptyCta', {}, { defaultValue: 'Log your first transaction' })}
            </Link>
          ) : null}
        </div>
      ) : (
        <section className={cm.cn(cm.card(), cm.overflow('hidden'))}>
          {/* Five money columns don't fit 390px — scroll the table, keep the card. */}
          <div className={cm.overflow('auto', 'x')}>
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
                    {t('transactions.col.payee', {}, { defaultValue: 'Payee' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                    {t('form.category', {}, { defaultValue: 'Category' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                    {t('settings.account', {}, { defaultValue: 'Account' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                    {t('form.amount', {}, { defaultValue: 'Amount' })}
                  </th>
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant'))}>
                {filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    className={cm.cn(cm.when({ on: 'hover' }).bgColor('surface-container'))}
                  >
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                        cm.whiteSpace('nowrap'),
                      )}
                    >
                      {fmtDate(tx.posted_at)}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                      )}
                    >
                      <Link
                        to={`/transactions/${tx.id}`}
                        className={cm.cn(
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                          cm.when({ on: 'hover' }).textColor('primary'),
                          cm.transition('colors'),
                        )}
                      >
                        {tx.payee}
                      </Link>
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {tx.category}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {tx.account_name}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textAlign('right'),
                        cm.tabularNumbers,
                        tx.amount_cents >= 0 ? cm.textColor('success') : '',
                      )}
                    >
                      {fmt(tx.amount_cents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
