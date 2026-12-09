import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

/** Kinds the log-transaction form can submit (the API's POST/PUT enum). */
type TransactionInputKind = 'buy' | 'sell' | 'transfer_in' | 'transfer_out' | 'reward' | 'fee'

/** Kinds that can come BACK from the API: rows are stored in a narrower
 *  vocabulary (the schema CHECK allows buy|sell|dividend|split), so e.g. a
 *  seeded `reward` round-trips as `dividend`. Rendering must cover both —
 *  an unknown kind falls through `t()` to its raw key. */
type TransactionStoredKind = TransactionInputKind | 'dividend' | 'split'

interface Transaction {
  id: string
  occurred_at: string
  kind: TransactionStoredKind
  symbol: string
  amount: number
  price_usd: number
  total_usd: number
  fee_usd?: number
  exchange: string
  notes?: string
}

const KIND_LABEL: Record<TransactionStoredKind, string> = {
  buy: 'Buy',
  sell: 'Sell',
  transfer_in: 'Transfer in',
  transfer_out: 'Transfer out',
  reward: 'Reward',
  fee: 'Fee',
  dividend: 'Dividend',
  split: 'Split',
}

const KIND_COLOR: Record<TransactionStoredKind, string> = {
  get buy() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 15),
      getClassMap().textColor('success'),
    )
  },
  get sell() {
    return getClassMap().cn(getClassMap().bgColor('error', 15), getClassMap().textColor('error'))
  },
  get transfer_in() {
    return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
  },
  get transfer_out() {
    return getClassMap().bgColor('surface-container')
  },
  get reward() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 15),
      getClassMap().textColor('primary'),
    )
  },
  get fee() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 15),
      getClassMap().textColor('warning'),
    )
  },
  get dividend() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 15),
      getClassMap().textColor('primary'),
    )
  },
  get split() {
    return getClassMap().bgColor('surface-container')
  },
}

function fmtUsd(n: number): string {
  return `$${Math.abs(n).toFixed(2)}`
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function Transactions() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [txs, setTxs] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)
  const [showAdd, setShowAdd] = useState(false)
  const [formKind, setFormKind] = useState<TransactionInputKind>('buy')
  const [formSymbol, setFormSymbol] = useState('')
  const [formAmount, setFormAmount] = useState('')
  const [formPrice, setFormPrice] = useState('')
  const [formExchange, setFormExchange] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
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
  }, [http, t, refreshTick])

  useEffect(() => {
    if (!showAdd) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAdd(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [showAdd])

  const submitTx = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    const amount = Number(formAmount)
    const price = Number(formPrice)
    if (
      !formSymbol.trim() ||
      Number.isNaN(amount) ||
      amount <= 0 ||
      Number.isNaN(price) ||
      price < 0
    ) {
      setFormError(
        t(
          'transactions.addError',
          {},
          { defaultValue: 'Enter symbol, positive amount, and price.' },
        ),
      )
      return
    }
    setSubmitting(true)
    try {
      await http.post('/api/transactions', {
        kind: formKind,
        symbol: formSymbol.trim().toLowerCase(),
        amount,
        price_usd: price,
        total_usd: amount * price,
        exchange: formExchange.trim() || 'manual',
        occurred_at: new Date().toISOString(),
      })
      void track({
        name: 'transaction.logged',
        properties: {
          kind: formKind,
          symbol: formSymbol.trim().toLowerCase(),
          amount,
          total_usd: amount * price,
        },
      })
      setShowAdd(false)
      setFormSymbol('')
      setFormAmount('')
      setFormPrice('')
      setFormExchange('')
      setRefreshTick((n) => n + 1)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.when({ from: 'lg' }).sp('px', 10),
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header className={cm.flex({ align: 'center', justify: 'between' })}>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
          {t('nav.transactions', {}, { defaultValue: 'Transactions' })}
        </h1>
        <button
          type="button"
          data-testid="transactions-log"
          onClick={() => setShowAdd(true)}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('md'),
          )}
        >
          {t('transactions.addCta', {}, { defaultValue: 'Log transaction' })}
        </button>
      </header>

      {showAdd ? (
        <div
          role="presentation"
          className={cm.cn(
            cm.position('fixed'),
            cm.inset(0),
            cm.zIndex(40),
            cm.bgColor('foreground', 50),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.sp('p', 4),
          )}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAdd(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="transactions-add-title"
            className={cm.cn(cm.w('full'), cm.maxW('md'))}
          >
            <form
              onSubmit={submitTx}
              data-testid="transactions-form"
              className={cm.cn(
                cm.w('full'),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.shadow('xl'),
                cm.sp('p', 6),
                cm.spaceBetween(4, 'vertical'),
              )}
            >
              <h2
                id="transactions-add-title"
                className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}
              >
                {t('transactions.addModal.heading', {}, { defaultValue: 'Log transaction' })}
              </h2>
              <label className={cm.display('block')}>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.display('block'),
                    cm.sp('mb', 1),
                  )}
                >
                  {t('form.kind', {}, { defaultValue: 'Kind' })}
                </span>
                <select
                  value={formKind}
                  onChange={(e) => setFormKind(e.target.value as TransactionInputKind)}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.w('full'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.cornerRadius('md'),
                  )}
                >
                  {Object.entries(KIND_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {t(`transactions.kind.${value}`, {}, { defaultValue: label })}
                    </option>
                  ))}
                </select>
              </label>
              <label className={cm.display('block')}>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.display('block'),
                    cm.sp('mb', 1),
                  )}
                >
                  {t('transactions.addModal.symbol', {}, { defaultValue: 'Symbol' })}
                </span>
                <input
                  type="text"
                  value={formSymbol}
                  onChange={(e) => setFormSymbol(e.target.value.toUpperCase())}
                  required
                  placeholder="BTC"
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.w('full'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.cornerRadius('md'),
                    cm.textTransform('uppercase'),
                  )}
                />
              </label>
              <label className={cm.display('block')}>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.display('block'),
                    cm.sp('mb', 1),
                  )}
                >
                  {t('form.amount', {}, { defaultValue: 'Amount' })}
                </span>
                <input
                  type="number"
                  step="any"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  required
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.w('full'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.cornerRadius('md'),
                    cm.tabularNumbers,
                  )}
                />
              </label>
              <label className={cm.display('block')}>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.display('block'),
                    cm.sp('mb', 1),
                  )}
                >
                  {t('transactions.addModal.price', {}, { defaultValue: 'Price (USD)' })}
                </span>
                <input
                  type="number"
                  step="any"
                  value={formPrice}
                  onChange={(e) => setFormPrice(e.target.value)}
                  required
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.w('full'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.cornerRadius('md'),
                    cm.tabularNumbers,
                  )}
                />
              </label>
              <label className={cm.display('block')}>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.display('block'),
                    cm.sp('mb', 1),
                  )}
                >
                  {t('transactions.addModal.exchange', {}, { defaultValue: 'Exchange' })}
                </span>
                <input
                  type="text"
                  value={formExchange}
                  onChange={(e) => setFormExchange(e.target.value)}
                  placeholder="manual"
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.w('full'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.cornerRadius('md'),
                  )}
                />
              </label>
              {formError ? (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('error'),
                    cm.fontWeight('semibold'),
                  )}
                >
                  {formError}
                </p>
              ) : null}
              <div className={cm.cn(cm.flex({ gap: 'sm', justify: 'end' }))}>
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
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
                  {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('md'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                >
                  {submitting
                    ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                    : t('transactions.addModal.save', {}, { defaultValue: 'Save transaction' })}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : txs.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('transactions.empty', {}, { defaultValue: 'No transactions yet.' })}
        </p>
      ) : (
        <section className={cm.cn(cm.card(), cm.overflow('hidden'))}>
          {/* Wide ledger table: scroll horizontally on small screens. */}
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
                    {t('form.kind', {}, { defaultValue: 'Kind' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                    {t('transactions.col.coin', {}, { defaultValue: 'Coin' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                    {t('form.amount', {}, { defaultValue: 'Amount' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                    {t('form.price', {}, { defaultValue: 'Price' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                    {t('nav.total', {}, { defaultValue: 'Total' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                    {t('transactions.col.exchange', {}, { defaultValue: 'Exchange' })}
                  </th>
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant'))}>
                {txs.map((tx) => (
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
                        cm.whiteSpace('nowrap'),
                      )}
                    >
                      {fmtDate(tx.occurred_at)}
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.roundedFull,
                          KIND_COLOR[tx.kind],
                        )}
                      >
                        {t(
                          `transactions.kind.${tx.kind}`,
                          {},
                          { defaultValue: KIND_LABEL[tx.kind] },
                        )}
                      </span>
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.fontWeight('semibold'),
                        cm.textTransform('uppercase'),
                      )}
                    >
                      {tx.symbol}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textAlign('right'),
                        cm.tabularNumbers,
                      )}
                    >
                      {tx.amount.toFixed(6)}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textAlign('right'),
                        cm.tabularNumbers,
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {fmtUsd(tx.price_usd)}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textAlign('right'),
                        cm.tabularNumbers,
                        cm.fontWeight('semibold'),
                      )}
                    >
                      {fmtUsd(tx.total_usd)}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {tx.exchange}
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
