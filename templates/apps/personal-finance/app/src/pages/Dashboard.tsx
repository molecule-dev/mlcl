import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import DashboardTopNavBar from '../components/DashboardTopNavBar.js'
import FinanceShell from '../components/FinanceShell.js'

interface Account {
  id: string
  name: string
  type: string
  balance: number
  currency?: string
}

interface Transaction {
  id: string
  account_id?: string
  amount: number
  type?: string
  description?: string
  date?: string
  category_name?: string
}

interface Budget {
  id: string
  category_id?: string
  category_name?: string
  amount: number
  spent?: number
  icon?: string
}

interface Goal {
  id: string
  name: string
  target_amount: number
  current_amount: number
}

const ACCOUNT_TYPE_TO_KIND: Record<string, 'cash' | 'investments' | 'other'> = {
  checking: 'cash',
  savings: 'cash',
  cash: 'cash',
  investment: 'investments',
  brokerage: 'investments',
  retirement: 'investments',
  crypto: 'investments',
  credit: 'other',
  credit_card: 'other',
  loan: 'other',
}

function formatMoney(amount: number): string {
  const sign = amount < 0 ? '-' : ''
  const value = Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${sign}$${value}`
}

function iconForAccountType(type: string): string {
  switch (type) {
    case 'savings':
      return 'savings'
    case 'credit':
    case 'credit_card':
      return 'credit_card'
    case 'investment':
    case 'brokerage':
    case 'retirement':
      return 'trending_up'
    default:
      return 'account_balance'
  }
}

function iconForCategory(name: string | undefined): string {
  const norm = (name || '').toLowerCase()
  if (norm.includes('groc')) return 'local_grocery_store'
  if (norm.includes('din') || norm.includes('restaurant') || norm.includes('food'))
    return 'restaurant'
  if (norm.includes('rent') || norm.includes('home') || norm.includes('housing')) return 'home'
  if (norm.includes('transport') || norm.includes('uber') || norm.includes('lyft')) return 'commute'
  if (norm.includes('entertain') || norm.includes('netflix') || norm.includes('movie'))
    return 'theater_comedy'
  if (norm.includes('health') || norm.includes('gym') || norm.includes('fitness'))
    return 'fitness_center'
  if (norm.includes('shop') || norm.includes('amazon')) return 'shopping_bag'
  if (norm.includes('income') || norm.includes('salary') || norm.includes('payroll'))
    return 'payments'
  if (norm.includes('utility') || norm.includes('elec') || norm.includes('water')) return 'flash_on'
  return 'category'
}

function Dashboard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [accounts, setAccounts] = useState<Account[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Month shown in the top bar — drives the budget-progress fetch.
  const [currentDate, setCurrentDate] = useState(() => new Date())

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const month = currentDate.getMonth() + 1
        const year = currentDate.getFullYear()
        const [aRes, tRes, bRes, gRes] = await Promise.all([
          http.get('/api/accounts').catch(() => []),
          http.get('/api/transactions?limit=8').catch(() => []),
          http.get(`/api/budgets?month=${month}&year=${year}`).catch(() => []),
          http.get('/api/goals').catch(() => []),
        ])
        if (cancelled) return
        const arr = <T,>(res: unknown): T[] =>
          Array.isArray(res)
            ? (res as T[])
            : Array.isArray((res as { data?: T[] })?.data)
              ? (res as { data: T[] }).data
              : []
        setAccounts(arr<Account>(aRes))
        setTransactions(arr<Transaction>(tRes))
        setBudgets(arr<Budget>(bRes))
        setGoals(arr<Goal>(gRes))
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : t('dashboard.loadError', {}, { defaultValue: 'Failed to load dashboard data.' }),
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http, currentDate]) // t is a stable ref; re-fetch is driven by http/month changes only
  const netWorth = useMemo(
    () => accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0),
    [accounts],
  )

  const allocation = useMemo(() => {
    const totals: Record<'cash' | 'investments' | 'other', number> = {
      cash: 0,
      investments: 0,
      other: 0,
    }
    let totalAbs = 0
    accounts.forEach((a) => {
      const kind = ACCOUNT_TYPE_TO_KIND[a.type] || 'other'
      const v = Math.abs(Number(a.balance || 0))
      totals[kind] += v
      totalAbs += v
    })
    if (totalAbs === 0) {
      return { cash: 0, investments: 0, other: 0 }
    }
    return {
      cash: Math.round((totals.cash / totalAbs) * 100),
      investments: Math.round((totals.investments / totalAbs) * 100),
      other: Math.round((totals.other / totalAbs) * 100),
    }
  }, [accounts])

  const featuredAccounts = accounts.slice(0, 3)
  const featuredGoal = goals[0]

  return (
    <div
      data-mol-id="dashboard"
      className={cm.cn(
        cm.bgColor('background'),
        cm.textColor('on-background'),
        cm.when({ part: 'selection' }).bgColor('primary-fixed'),
        cm.when({ part: 'selection' }).textColor('on-primary-fixed'),
      )}
      aria-label={t('nav.dashboard', {}, { defaultValue: 'Dashboard' })}
    >
      <FinanceShell>
        <DashboardTopNavBar
          currentDate={currentDate}
          onPrevMonth={() => setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
          onNextMonth={() => setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
        />
        <div
          className={cm.cn(cm.sp('p', 8))}
          aria-label={t('dashboard.mainRegion', {}, { defaultValue: 'Dashboard main content' })}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}>
            {error && (
              <div role="alert" className={cm.alert({ variant: 'error' })}>
                <div className={cm.alertDescription}>{error}</div>
              </div>
            )}

            {/* Net worth + Allocation */}
            <section
              className={cm.cn(
                cm.grid({ cols: 1, gap: 'lg' }),
                cm.when({ from: 'lg' }).gridColumns(12),
                cm.alignItems('stretch'),
              )}
            >
              <div
                data-mol-id="dashboard-net-worth"
                className={cm.cn(
                  cm.flex({ direction: 'col', justify: 'between' }),
                  cm.sp('p', 10),
                  cm.minH({ px: 320 }),
                  cm.when({ from: 'lg' }).columnSpan(8),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.cornerRadius({ rem: 2 }),
                  cm.textColor('white'),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                )}
              >
                <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
                  <h2
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.sp('mb', 2),
                      cm.fontFamily('headline'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('primary-fixed', 80),
                    )}
                  >
                    {t('netWorthCard.title', {}, { defaultValue: 'Total Net Worth' })}
                  </h2>
                  <span
                    data-mol-id="dashboard-net-worth-amount"
                    className={cm.cn(
                      cm.textSize('6xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tighter'),
                    )}
                  >
                    {loading ? '—' : formatMoney(netWorth)}
                  </span>
                  {!loading && accounts.length === 0 && (
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.sp('mt', 4),
                        cm.textColor('white', 80),
                      )}
                    >
                      {t(
                        'dashboard.noAccounts',
                        {},
                        {
                          defaultValue:
                            'Add your first account to start tracking your financial picture.',
                        },
                      )}{' '}
                      <Link to="/accounts" className={cm.textDecoration('underline')}>
                        {t('dashboard.addAccountLink', {}, { defaultValue: 'Add an account →' })}
                      </Link>
                    </p>
                  )}
                </div>
                {/* Mock trend chart + abstract background shapes, per design */}
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.zIndex(10),
                    cm.sp('mt', 12),
                    cm.h(24),
                    cm.w('full'),
                    cm.display('flex'),
                    cm.alignItems('end'),
                    cm.gap(2),
                  )}
                >
                  <svg
                    className={cm.cn(cm.w('full'), cm.h('full'), cm.opacity(30))}
                    viewBox="0 0 400 100"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M0,80 Q50,60 100,70 T200,30 T300,50 T400,10 L400,100 L0,100 Z"
                      fill="white"
                    />
                    <path
                      d="M0,80 Q50,60 100,70 T200,30 T300,50 T400,10"
                      fill="none"
                      stroke="white"
                      strokeWidth="3"
                    />
                  </svg>
                </div>
                <div
                  className={cm.cn(
                    cm.w(80),
                    cm.h(80),
                    cm.roundedFull,
                    cm.position('absolute'),
                    cm.offset('right', -20),
                    cm.offset('bottom', -20),
                    cm.bgColor('surface', 10),
                    cm.blur('3xl'),
                  )}
                ></div>
                <div
                  className={cm.cn(
                    cm.w(20),
                    cm.h(20),
                    cm.roundedFull,
                    cm.position('absolute'),
                    cm.offset('right', 10),
                    cm.offset('top', 10),
                    cm.bgColor('primary-fixed', 20),
                    cm.blur('xl'),
                  )}
                  aria-hidden="true"
                ></div>
              </div>

              <div
                data-mol-id="dashboard-asset-allocation"
                className={cm.cn(
                  cm.flex({ direction: 'col', justify: 'center' }),
                  cm.sp('p', 8),
                  cm.when({ from: 'lg' }).columnSpan(4),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('3xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                )}
              >
                <h3
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                    cm.sp('mb', 6),
                    cm.fontFamily('headline'),
                  )}
                >
                  {t('assetAllocationCard.title', {}, { defaultValue: 'Asset Allocation' })}
                </h3>
                <div className={cm.stack(6)}>
                  {(['cash', 'investments', 'other'] as const).map((kind) => (
                    <div
                      key={kind}
                      className={cm.flex({ align: 'center', justify: 'between' })}
                      data-mol-id={`dashboard-allocation-${kind}`}
                    >
                      <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                        <div
                          className={cm.cn(
                            cm.roundedFull,
                            cm.w(3),
                            cm.h(3),
                            kind === 'cash'
                              ? cm.bgColor('primary')
                              : kind === 'investments'
                                ? cm.bgColor('secondary')
                                : cm.bgColor('tertiary'),
                          )}
                        ></div>
                        <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                          {kind === 'cash'
                            ? t('assetAllocationCard.cash', {}, { defaultValue: 'Cash' })
                            : kind === 'investments'
                              ? t(
                                  'assetAllocationCard.investments',
                                  {},
                                  { defaultValue: 'Investments' },
                                )
                              : t('assetAllocationCard.other', {}, { defaultValue: 'Other' })}
                        </span>
                      </div>
                      <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                        {allocation[kind]}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Account overview */}
            <section
              data-mol-id="dashboard-account-overview"
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {featuredAccounts.length === 0 && !loading ? (
                <div
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.when({ from: 'md' }).columnSpan(3),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('2xl'),
                    cm.textAlign('center'),
                  )}
                >
                  <p className={cm.textMuted}>
                    {t(
                      'dashboard.noAccountsHint',
                      {},
                      { defaultValue: 'No accounts yet — head to Accounts to add one.' },
                    )}
                  </p>
                </div>
              ) : (
                featuredAccounts.map((a) => (
                  <Link
                    key={a.id}
                    to={`/accounts/${a.id}`}
                    data-mol-id="dashboard-account-card"
                    className={cm.cn(
                      cm.sp('p', 6),
                      cm.cursorPointer,
                      cm.bgColor('surface-container-low'),
                      cm.cornerRadius('2xl'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
                      cm.transition('all'),
                      'group',
                      cm.display('block'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.flex({ justify: 'between', align: 'start' }),
                        cm.sp('mb', 6),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.sp('p', 3),
                          cm.textPrimary,
                          cm.bgColor('surface'),
                          cm.cornerRadius('xl'),
                          cm.shadow('sm'),
                          cm.when({ group: 'hover' }).scale(110),
                          cm.transition('transform'),
                        )}
                      >
                        <span className={cm.cn('material-symbols-outlined')}>
                          {iconForAccountType(a.type)}
                        </span>
                      </div>
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('foreground-tertiary'),
                        )}
                      >
                        {a.name}
                      </span>
                    </div>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.sp('mb', 1),
                        cm.textColor('foreground-secondary'),
                        cm.textTransform('capitalize'),
                      )}
                    >
                      {a.type.replace(/_/g, ' ')}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('3xl'),
                        'font-manrope',
                        cm.fontWeight('extrabold'),
                        a.balance < 0 ? cm.textColor('tertiary') : '',
                      )}
                    >
                      {formatMoney(Number(a.balance || 0))}
                    </p>
                  </Link>
                ))
              )}
            </section>

            {/* Activity + Budgets/Goals */}
            <div
              className={cm.cn(
                cm.grid({ cols: 1, gap: 'xl' }),
                cm.when({ from: 'lg' }).gridColumns(12),
              )}
            >
              {/* Recent Activity */}
              <div
                data-mol-id="dashboard-recent-activity"
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.when({ from: 'lg' }).columnSpan(8),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ justify: 'between', align: 'center' }),
                    cm.sp('mb', 4),
                  )}
                >
                  <h3
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                      cm.fontFamily('headline'),
                    )}
                  >
                    {t('dashboard.recentActivity', {}, { defaultValue: 'Recent Activity' })}
                  </h3>
                  <Link
                    to="/transactions"
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('primary'),
                      cm.fontWeight('medium'),
                    )}
                  >
                    {t('dashboard.viewAll', {}, { defaultValue: 'View All' })}
                  </Link>
                </div>
                {loading && (
                  <div className={cm.stack(2)}>
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div
                        key={i}
                        className={cm.cn(
                          cm.h(14),
                          cm.cornerRadius('xl'),
                          cm.bgColor('surface-container-low'),
                          cm.animation('pulse'),
                        )}
                      />
                    ))}
                  </div>
                )}
                {!loading && transactions.length === 0 && (
                  <p className={cm.textMuted} data-mol-id="dashboard-no-transactions">
                    {t(
                      'dashboard.noTransactions',
                      {},
                      {
                        defaultValue:
                          'No transactions yet — add one from the Add Transaction page to get started.',
                      },
                    )}
                  </p>
                )}
                {!loading && transactions.length > 0 && (
                  <ul className={cm.stack(2)}>
                    {transactions.map((tx) => {
                      const positive = (tx.type ?? '').toLowerCase() === 'income' || tx.amount > 0
                      return (
                        <li key={tx.id}>
                          <Link
                            to={`/transactions/${tx.id}`}
                            data-mol-id="dashboard-transaction-row"
                            className={cm.cn(
                              cm.flex({ align: 'center', justify: 'between' }),
                              cm.sp('p', 3),
                              cm.cursorPointer,
                              cm.cornerRadius('xl'),
                              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                            )}
                          >
                            <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                              <span
                                className={cm.cn(
                                  cm.flex({ align: 'center', justify: 'center' }),
                                  cm.w(10),
                                  cm.h(10),
                                  cm.roundedFull,
                                  cm.iconGlyphFont,
                                  cm.bgColor('surface-container'),
                                  cm.textColor('on-surface-variant'),
                                )}
                              >
                                {iconForCategory(tx.category_name)}
                              </span>
                              <div>
                                <p className={cm.cn(cm.fontWeight('semibold'))}>
                                  {tx.description || tx.category_name || '—'}
                                </p>
                                <div
                                  className={cm.cn(
                                    cm.flex({ gap: 'sm' }),
                                    cm.textSize('xs'),
                                    cm.textColor('foreground-secondary'),
                                  )}
                                >
                                  {tx.category_name && <span>{tx.category_name}</span>}
                                  {tx.date && <span>{new Date(tx.date).toLocaleDateString()}</span>}
                                </div>
                              </div>
                            </div>
                            <span
                              className={cm.cn(
                                cm.fontWeight('bold'),
                                positive ? cm.textColor('secondary') : cm.textColor('on-surface'),
                              )}
                            >
                              {positive ? '+' : '-'}${Math.abs(Number(tx.amount || 0)).toFixed(2)}
                            </span>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>

              {/* Budgets & Goals sidebar */}
              <aside
                data-mol-id="dashboard-budget-goals"
                className={cm.cn(cm.stack(6), cm.when({ from: 'lg' }).columnSpan(4))}
              >
                <div
                  data-mol-id="dashboard-budget-progress"
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                  )}
                >
                  <h3
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                      cm.sp('mb', 4),
                      cm.fontFamily('headline'),
                    )}
                  >
                    {t('dashboard.budgetProgress', {}, { defaultValue: 'Budget Progress' })}
                  </h3>
                  {loading && (
                    <div
                      className={cm.cn(
                        cm.h(16),
                        cm.cornerRadius('xl'),
                        cm.bgColor('surface-container-low'),
                        cm.animation('pulse'),
                      )}
                    />
                  )}
                  {!loading && budgets.length === 0 && (
                    <p className={cm.textMuted}>
                      {t(
                        'dashboard.noBudgets',
                        {},
                        { defaultValue: 'No budgets yet for this month.' },
                      )}{' '}
                      <Link
                        to="/budgets"
                        className={cm.cn(
                          cm.textColor('primary'),
                          cm.textDecoration('underline'),
                          cm.underlineOffset(2),
                        )}
                      >
                        {t('dashboard.addBudgetLink', {}, { defaultValue: 'Add one' })}
                      </Link>
                    </p>
                  )}
                  {!loading && budgets.length > 0 && (
                    <ul className={cm.stack(4)}>
                      {budgets.slice(0, 4).map((b) => {
                        const pct = b.amount > 0 ? Math.round(((b.spent || 0) / b.amount) * 100) : 0
                        const over = pct > 100
                        return (
                          <li key={b.id} data-mol-id="dashboard-budget-row">
                            <div
                              className={cm.cn(
                                cm.flex({ justify: 'between', align: 'center' }),
                                cm.sp('mb', 1),
                              )}
                            >
                              <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                                <span className={cm.cn('material-symbols-outlined')}>
                                  {iconForCategory(b.category_name)}
                                </span>
                                <span
                                  className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}
                                >
                                  {b.category_name || '—'}
                                </span>
                              </div>
                              <span
                                className={cm.cn(
                                  cm.textSize('xs'),
                                  cm.textColor('foreground-secondary'),
                                )}
                              >
                                ${Number(b.spent || 0).toFixed(2)} / $
                                {Number(b.amount || 0).toFixed(2)}
                              </span>
                            </div>
                            <div
                              className={cm.cn(
                                cm.h(1.5),
                                cm.w('full'),
                                cm.cornerRadius('full'),
                                cm.bgColor('surface-container-highest'),
                              )}
                            >
                              <div
                                className={cm.cn(
                                  cm.h(1.5),
                                  cm.cornerRadius('full'),
                                  over ? cm.bgColor('tertiary') : cm.bgColor('primary'),
                                )}
                                style={{ width: `${Math.min(pct, 100)}%` }}
                              />
                            </div>
                            {over && (
                              <p
                                className={cm.cn(
                                  cm.textSize('xs'),
                                  cm.fontWeight('bold'),
                                  cm.italic,
                                  cm.letterSpacing('wide'),
                                  cm.textColor('tertiary'),
                                )}
                              >
                                {t(
                                  'dashboard.overBudget',
                                  { amount: formatMoney(Math.abs((b.spent || 0) - b.amount)) },
                                  {
                                    defaultValue: 'You\u2019ve exceeded this budget by {{amount}}',
                                  },
                                )}
                              </p>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>

                {featuredGoal && (
                  <Link
                    to="/goals"
                    data-mol-id="dashboard-goal"
                    className={cm.cn(
                      cm.sp('p', 8),
                      cm.position('relative'),
                      cm.display('block'),
                      cm.overflow('hidden'),
                      cm.bgColor('secondary'),
                      cm.cornerRadius('3xl'),
                      cm.textColor('white'),
                      'group',
                    )}
                  >
                    <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('white', 60),
                        )}
                      >
                        {t('dashboard.savingGoal', {}, { defaultValue: 'Saving Goal' })}
                      </p>
                      <h4
                        className={cm.cn(cm.fontWeight('bold'), cm.textSize('xl'), cm.sp('mt', 1))}
                      >
                        {featuredGoal.name}
                      </h4>
                      <div
                        className={cm.cn(
                          cm.flex({ justify: 'between', align: 'end' }),
                          cm.sp('mt', 4),
                          cm.sp('mb', 2),
                          cm.textSize('sm'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.textSize('3xl'),
                            cm.fontWeight('extrabold'),
                            cm.tabularNumbers,
                          )}
                        >
                          ${Number(featuredGoal.current_amount || 0).toFixed(2)}
                        </span>
                        <span className={cm.cn(cm.fontWeight('medium'), cm.textColor('white', 80))}>
                          {t('dashboard.goalTarget', {}, { defaultValue: 'Target' })}: $
                          {Number(featuredGoal.target_amount || 0).toFixed(2)}
                        </span>
                      </div>
                      <div
                        className={cm.cn(
                          cm.h(2),
                          cm.w('full'),
                          cm.cornerRadius('full'),
                          cm.bgColor('white', 20),
                          cm.overflow('hidden'),
                        )}
                      >
                        <div
                          className={cm.cn(cm.h(2), cm.cornerRadius('full'), cm.bgColor('white'))}
                          style={{
                            width: `${
                              featuredGoal.target_amount > 0
                                ? Math.min(
                                    100,
                                    Math.round(
                                      (Number(featuredGoal.current_amount || 0) /
                                        Number(featuredGoal.target_amount)) *
                                        100,
                                    ),
                                  )
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('top', -10),
                        cm.offset('right', -10),
                        cm.w(40),
                        cm.h(40),
                        cm.cornerRadius('full'),
                        cm.bgColor('white', 10),
                        cm.blur('2xl'),
                      )}
                      aria-hidden="true"
                    />
                  </Link>
                )}
              </aside>
            </div>
          </div>
        </div>
      </FinanceShell>
    </div>
  )
}

export default Dashboard
export { Dashboard, Dashboard as DashboardPage }
