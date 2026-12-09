import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { PortfolioHeroCard } from '../components/PortfolioHeroCard.js'
import { deltaClass, fmtPct, fmtUsd } from '../lib/format.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Holding {
  symbol: string
  name: string
  amount: number
  cost_basis_usd: number
  current_value_usd: number
  pnl_usd: number
  pnl_pct: number
  allocation_pct: number
}

interface PortfolioStats {
  total_value_usd: number
  change_24h_pct: number
  change_24h_usd: number
  cost_basis_usd: number
  total_pnl_usd: number
  total_pnl_pct: number
  asset_count: number
}

export function Portfolio() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [stats, setStats] = useState<PortfolioStats | null>(null)
  const [holdings, setHoldings] = useState<Holding[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)
  const [showAdd, setShowAdd] = useState(false)
  const [formSymbol, setFormSymbol] = useState('')
  const [formAmount, setFormAmount] = useState('')
  const [formCost, setFormCost] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get('/api/reports/portfolio_stats').catch(() => null),
      http.get('/api/portfolio').catch(() => null),
    ])
      .then(([statsRes, holdingsRes]) => {
        if (cancelled) return
        setStats(unwrapSingle<PortfolioStats>(statsRes))
        setHoldings(unwrapList<Holding>(holdingsRes))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('portfolio.loadError', {}, { defaultValue: 'Failed to load portfolio.' }))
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

  const submitHolding = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    const amount = Number(formAmount)
    const cost = Number(formCost)
    if (
      !formSymbol.trim() ||
      Number.isNaN(amount) ||
      amount <= 0 ||
      Number.isNaN(cost) ||
      cost < 0
    ) {
      setFormError(
        t('portfolio.addError', {}, { defaultValue: 'Enter symbol, positive amount, and cost.' }),
      )
      return
    }
    setSubmitting(true)
    try {
      await http.post('/api/portfolio', {
        symbol: formSymbol.trim().toLowerCase(),
        amount,
        cost_basis_usd: cost,
      })
      void track({
        name: 'holding.added',
        properties: { symbol: formSymbol.trim().toLowerCase(), amount, cost_basis_usd: cost },
      })
      setShowAdd(false)
      setFormSymbol('')
      setFormAmount('')
      setFormCost('')
      setRefreshTick((n) => n + 1)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err))
    } finally {
      setSubmitting(false)
    }
  }

  const sparklineHistory = holdings.slice(0, 7).map((h, i) => 1 + i + (h.pnl_pct ?? 0) / 100)

  return (
    <div
      className={cm.cn(
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.when({ from: 'lg' }).sp('px', 10),
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <header className={cm.flex({ align: 'center', justify: 'between', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('portfolio.eyebrow', { appName: APP_NAME }, { defaultValue: '{{appName}} ledger' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.sp('mt', 1),
              cm.letterSpacing('tight'),
            )}
          >
            {t('portfolio.heading', {}, { defaultValue: 'Portfolio' })}
          </h1>
        </div>
        <button
          type="button"
          data-testid="portfolio-add-holding"
          onClick={() => setShowAdd(true)}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('bold'),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
            cm.transition('colors'),
          )}
        >
          {t('portfolio.addHoldingCta', {}, { defaultValue: '+ Add holding' })}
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
            aria-labelledby="portfolio-add-title"
            className={cm.cn(cm.w('full'), cm.maxW('md'))}
          >
            <form
              onSubmit={submitHolding}
              data-testid="portfolio-add-form"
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
                id="portfolio-add-title"
                className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}
              >
                {t('portfolio.addModal.heading', {}, { defaultValue: 'Add holding' })}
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
                  {t('portfolio.addModal.symbol', {}, { defaultValue: 'Symbol' })}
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
                  {t('portfolio.addModal.cost', {}, { defaultValue: 'Cost basis (USD)' })}
                </span>
                <input
                  type="number"
                  step="any"
                  value={formCost}
                  onChange={(e) => setFormCost(e.target.value)}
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
                    : t('portfolio.addModal.save', {}, { defaultValue: 'Save holding' })}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {stats ? (
        <PortfolioHeroCard
          totalValueUsd={stats.total_value_usd}
          changePct={stats.change_24h_pct}
          changeUsd={stats.change_24h_usd}
          costBasisUsd={stats.cost_basis_usd}
          totalPnlUsd={stats.total_pnl_usd}
          totalPnlPct={stats.total_pnl_pct}
          assetCount={stats.asset_count}
          history={sparklineHistory}
        />
      ) : null}

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : holdings.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('portfolio.empty', {}, { defaultValue: 'No holdings yet.' })}
        </p>
      ) : (
        <section
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
            cm.overflow('hidden'),
          )}
        >
          <header
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 4),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('portfolio.holdingsHeading', {}, { defaultValue: 'Holdings' })}
            </h2>
          </header>
          {/* Wide holdings table: scroll horizontally on small screens
              instead of overflowing the card. */}
          <div className={cm.overflow('auto', 'x')}>
            <table className={cm.cn(cm.w('full'))}>
              <thead>
                <tr
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.bgColor('surface-container', 40),
                  )}
                >
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                    {t('portfolio.col.coin', {}, { defaultValue: 'Coin' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                    {t('portfolio.col.amount', {}, { defaultValue: 'Holdings' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                    {t('portfolio.col.value', {}, { defaultValue: 'Value' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                    {t('portfolio.col.cost', {}, { defaultValue: 'Cost basis' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                    {t('portfolio.col.pnl', {}, { defaultValue: 'P/L' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                    {t('portfolio.col.allocation', {}, { defaultValue: 'Allocation' })}
                  </th>
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
                {holdings.map((h) => (
                  <tr
                    key={h.symbol}
                    className={cm.cn(
                      cm.when({ on: 'hover' }).bgColor('surface-container', 60),
                      cm.transition('colors'),
                      cm.duration(150),
                    )}
                  >
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 4))}>
                      <Link
                        to={`/coin/${h.symbol}`}
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 'sm' }),
                          cm.fontWeight('semibold'),
                          cm.when({ on: 'hover' }).textColor('primary'),
                          cm.transition('colors'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.w(8),
                            cm.h(8),
                            cm.roundedFull,
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.textSize('xs'),
                            cm.bgColor('primary-container'),
                            cm.textColor('on-primary-container'),
                            cm.fontWeight('extrabold'),
                            cm.textTransform('uppercase'),
                            cm.tabularNumbers,
                          )}
                          aria-hidden="true"
                        >
                          {h.symbol.slice(0, 2)}
                        </span>
                        <span>
                          {h.name}
                          <span
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.sp('ml', 2),
                              cm.textTransform('uppercase'),
                              cm.fontFamily('mono'),
                              cm.tabularNumbers,
                              cm.textColor('on-surface-variant'),
                              cm.letterSpacing('wider'),
                            )}
                          >
                            {h.symbol}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 4),
                        cm.textAlign('right'),
                        cm.tabularNumbers,
                        cm.fontFamily('mono'),
                      )}
                    >
                      {h.amount.toFixed(4)}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 4),
                        cm.textAlign('right'),
                        cm.tabularNumbers,
                        cm.fontWeight('semibold'),
                      )}
                    >
                      {fmtUsd(h.current_value_usd)}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 4),
                        cm.textAlign('right'),
                        cm.tabularNumbers,
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {fmtUsd(h.cost_basis_usd)}
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 4), cm.textAlign('right'))}>
                      <div
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.tabularNumbers,
                          deltaClass(h.pnl_usd),
                        )}
                      >
                        {fmtUsd(h.pnl_usd)}
                      </div>
                      <div
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.tabularNumbers,
                          deltaClass(h.pnl_pct),
                        )}
                      >
                        {fmtPct(h.pnl_pct)}
                      </div>
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 4), cm.textAlign('right'))}>
                      <div className={cm.cn(cm.tabularNumbers, cm.fontWeight('semibold'))}>
                        {h.allocation_pct.toFixed(1)}%
                      </div>
                      <div
                        className={cm.cn(
                          cm.sp('mt', 1),
                          cm.h(1.5),
                          cm.w(24),
                          cm.sp('ml', 'auto'),
                          cm.cornerRadius('full'),
                          cm.bgColor('surface-container'),
                          cm.overflow('hidden'),
                        )}
                      >
                        <div
                          className={cm.cn(cm.h('full'), cm.bgColor('primary'))}
                          style={{ width: `${Math.min(100, h.allocation_pct)}%` }}
                        />
                      </div>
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
