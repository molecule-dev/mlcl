import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ExpenseRow, type ExpenseRowItem } from '../components/ExpenseRow.js'
import { ListSkeleton } from '../components/ListSkeleton.js'

const CATEGORY_FILTERS = [
  { key: 'all', icon: 'receipt_long', label: 'All' },
  { key: 'meals', icon: 'restaurant', label: 'Meals' },
  { key: 'travel', icon: 'flight', label: 'Travel' },
  { key: 'lodging', icon: 'hotel', label: 'Lodging' },
  { key: 'transport', icon: 'directions_car', label: 'Transport' },
  { key: 'supplies', icon: 'inventory_2', label: 'Supplies' },
  { key: 'software', icon: 'memory', label: 'Software' },
  { key: 'entertainment', icon: 'theater_comedy', label: 'Client meals' },
  { key: 'other', icon: 'more_horiz', label: 'Other' },
] as const

const FALLBACK: ExpenseRowItem[] = [
  {
    id: 'e-100',
    merchant: 'Lufthansa LH 9020',
    category: 'travel',
    date: '2026-04-12T08:30:00Z',
    amountCents: 88_400,
    receiptUrl: null,
  },
  {
    id: 'e-101',
    merchant: 'Hotel Adlon Kempinski',
    category: 'lodging',
    date: '2026-04-13T22:00:00Z',
    amountCents: 92_500,
    receiptUrl: null,
  },
  {
    id: 'e-102',
    merchant: 'Restaurant Tim Raue',
    category: 'meals',
    date: '2026-04-14T20:48:00Z',
    amountCents: 18_650,
    receiptUrl: null,
  },
  {
    id: 'e-103',
    merchant: 'Berlin S-Bahn day pass',
    category: 'transport',
    date: '2026-04-14T07:15:00Z',
    amountCents: 950,
    receiptUrl: null,
  },
  {
    id: 'e-104',
    merchant: 'WeWork Friedrichstraße',
    category: 'supplies',
    date: '2026-04-15T11:00:00Z',
    amountCents: 34_050,
    receiptUrl: null,
  },
  {
    id: 'e-105',
    merchant: 'AWS · April compute',
    category: 'software',
    date: '2026-04-30T10:00:00Z',
    amountCents: 142_900,
    receiptUrl: null,
  },
]

const formatUsd = (cents: number): string =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(cents / 100)

export function Expenses() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [expenses, setExpenses] = useState<ExpenseRowItem[] | null>(null)
  const [filter, setFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get<ExpenseRowItem[]>('/api/expenses')
      .then((response) => {
        if (cancelled) return
        const data = response?.data
        // An empty list is a valid result — show the empty state, not the
        // curated fallback rows.
        if (Array.isArray(data)) setExpenses(data)
        else setExpenses(FALLBACK)
        setError(null)
      })
      .catch(() => {
        if (cancelled) return
        setExpenses(FALLBACK)
        setError('list')
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const visible = useMemo(() => expenses ?? [], [expenses])
  const filtered = useMemo(() => {
    return visible.filter((expense) => {
      if (filter !== 'all' && expense.category.toLowerCase() !== filter) return false
      if (
        search &&
        !expense.merchant.toLowerCase().includes(search.toLowerCase()) &&
        !expense.category.toLowerCase().includes(search.toLowerCase())
      ) {
        return false
      }
      return true
    })
  }, [visible, filter, search])

  const totalCents = filtered.reduce((sum, item) => sum + item.amountCents, 0)

  return (
    <div data-mol-id="page-expenses" className={cm.stack(8)}>
      <header className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('expenses.eyebrow', {}, { defaultValue: 'Receipts and reimbursable items' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.sp('mt', 1),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('expenses.title', {}, { defaultValue: 'Expenses' })}
          </h1>
        </div>
        <Link
          to="/expenses/new"
          data-mol-id="btn-add-expense"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.textColor('white'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.transition('colors'),
            cm.shadow('sm'),
          )}
          style={{
            background:
              'linear-gradient(135deg, var(--color-primary-hover), var(--color-gradient-end))',
          }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            add
          </span>
          {t('expenses.addExpense', {}, { defaultValue: 'Add expense' })}
        </Link>
      </header>

      {error ? (
        <div
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('warning-container', 40),
            cm.textColor('on-warning-container'),
          )}
        >
          {t(
            'expenses.listFallback',
            {},
            { defaultValue: 'Live list unavailable — showing curated demo data.' },
          )}
        </div>
      ) : null}

      <section
        className={cm.cn(
          cm.flex({ align: 'center', wrap: 'wrap', gap: 'sm' }),
          cm.sp('p', 4),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div className={cm.cn(cm.position('relative'), cm.flexFactor(1), cm.minW({ rem: 12 }))}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('on-surface-variant'),
              cm.textSize('base'),
            )}
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              'expenses.searchPlaceholder',
              {},
              { defaultValue: 'Search merchant or category…' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.outline('none'),
            )}
          />
        </div>
        <ul className={cm.cn(cm.flex({ align: 'center', wrap: 'wrap', gap: 'xs' }))}>
          {CATEGORY_FILTERS.map((cat) => {
            const active = filter === cat.key
            return (
              <li key={cat.key}>
                <button
                  type="button"
                  data-mol-id={`filter-${cat.key}`}
                  onClick={() => setFilter(cat.key)}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2.5),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('full'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.transition('colors'),
                    active
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('white'), cm.shadow('sm'))
                      : cm.cn(
                          cm.bgColor('surface-container-low'),
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                        ),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    {cat.icon}
                  </span>
                  {t(`expenses.filter.${cat.key}`, {}, { defaultValue: cat.label })}
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section
        data-mol-id="expense-list"
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.bgColor('surface'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.overflow('hidden'),
          cm.divider('y'),
          cm.dividerColor('outline-variant', 40),
        )}
      >
        {expenses === null ? (
          <ListSkeleton rows={5} />
        ) : (
          filtered.map((expense) => <ExpenseRow key={expense.id} item={expense} />)
        )}
        {expenses !== null && filtered.length === 0 ? (
          <div
            className={cm.cn(
              cm.sp('p', 8),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('expenses.empty', {}, { defaultValue: 'No expenses match your filters.' })}
          </div>
        ) : null}
        {filtered.length > 0 ? (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('px', 5),
              cm.sp('py', 4),
              cm.bgColor('surface-container-low'),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
            )}
          >
            <span
              className={cm.cn(
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'expenses.subtotal',
                { count: filtered.length },
                { defaultValue: '{{count}} expenses · subtotal' },
              )}
            </span>
            <span
              className={cm.cn(
                cm.textSize('base'),
                cm.fontWeight('bold'),
                cm.tabularNumbers,
                cm.textColor('on-surface'),
                cm.letterSpacing('tight'),
              )}
            >
              {formatUsd(totalCents)}
            </span>
          </div>
        ) : null}
      </section>
    </div>
  )
}
