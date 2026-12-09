import { useState } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatMoney } from '../lib/money.js'

const CATEGORY_ICONS: Record<string, string> = {
  groceries: 'shopping_bag',
  income: 'payments',
  dining: 'coffee',
  dining_out: 'coffee',
  utilities: 'electric_bolt',
  transport: 'directions_car',
  transportation: 'directions_car',
  entertainment: 'subscriptions',
}
const getCategoryIcon = (cat: string) => CATEGORY_ICONS[(cat ?? '').toLowerCase()] ?? 'receipt_long'

function AccountRecentTransactions({
  transactions,
  currency,
}: {
  transactions: {
    id: string
    amount: number
    type: string
    description: string
    date: string
    category_name: string
  }[]
  currency?: string
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const filtered = search
    ? transactions.filter(
        (tx) =>
          tx.description.toLowerCase().includes(search.toLowerCase()) ||
          tx.category_name.toLowerCase().includes(search.toLowerCase()),
      )
    : transactions
  return (
    <section
      className={cm.cn(
        cm.sp('p', 10),
        cm.columnSpan(12),
        cm.bgColor('surface-container-low'),
        cm.cornerRadius({ rem: 2 }),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 8))}>
        <h3 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.textColor('on-surface'))}>
          {t('accountRecentTransactions.title', {}, { defaultValue: 'Recent Transactions' })}
        </h3>
        <div className={cm.cn(cm.position('relative'), 'group')}>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('foreground-tertiary'),
            )}
          >
            search
          </span>
          <input
            className={cm.cn(
              cm.sp('pl', 10),
              cm.sp('pr', 6),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.roundedFull,
              cm.w(64),
              cm.bgColor('surface-container-lowest'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.ringColor('primary', 20),
              cm.when({ part: 'placeholder' }).textColor('foreground-tertiary'),
            )}
            aria-label={t(
              'accountRecentTransactions.searchAriaLabel',
              {},
              { defaultValue: 'Search activity' },
            )}
            placeholder={t(
              'accountRecentTransactions.searchPlaceholder',
              {},
              { defaultValue: 'Search activity...' },
            )}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      <div className={cm.stack(4)}>
        {filtered.map((tx) => {
          const isIncome = tx.type === 'income' || tx.amount > 0
          const icon = getCategoryIcon(tx.category_name)
          return (
            <Link
              key={tx.id}
              to={`/transactions/${tx.id}`}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('p', 5),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.when({ on: 'hover' }).shadow('xl'),
                cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
                cm.transition('all'),
                cm.duration(300),
                'group',
              )}
            >
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
                <div
                  className={cm.cn(
                    cm.w(12),
                    cm.h(12),
                    cm.roundedFull,
                    cm.flex({ align: 'center', justify: 'center' }),
                    isIncome ? cm.bgColor('success-light') : cm.bgColor('surface-secondary'),
                  )}
                >
                  <span
                    className={cm.cn(
                      'material-symbols-outlined',
                      isIncome ? cm.textColor('success') : cm.textColor('foreground-secondary'),
                    )}
                  >
                    {icon}
                  </span>
                </div>
                <div>
                  <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                    {tx.description}
                  </p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('foreground-tertiary'))}>
                    {t(
                      'accountRecentTransactions.transactionMeta',
                      {
                        date: new Date(tx.date).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        }),
                        category: tx.category_name,
                      },
                      { defaultValue: '{{date}} • {{category}}' },
                    )}
                  </p>
                </div>
              </div>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  `${isIncome ? cm.textColor('primary') : cm.textColor('tertiary')}`,
                )}
              >
                {isIncome
                  ? t('accountRecentTransactions.incomeSign', {}, { defaultValue: '+ ' })
                  : t('accountRecentTransactions.expenseSign', {}, { defaultValue: '- ' })}
                {formatMoney(Math.abs(tx.amount), currency)}
              </span>
            </Link>
          )
        })}
      </div>
      <Link
        className={cm.cn(
          cm.display('block'),
          cm.w('full'),
          cm.sp('mt', 8),
          cm.sp('py', 4),
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.textAlign('center'),
          cm.textColor('foreground-secondary'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
        )}
        to="/transactions"
      >
        {t('accountRecentTransactions.viewAll', {}, { defaultValue: 'View All Transactions' })}
      </Link>
    </section>
  )
}

export default AccountRecentTransactions
export { AccountRecentTransactions }
