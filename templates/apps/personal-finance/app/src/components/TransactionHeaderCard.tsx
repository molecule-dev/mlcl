import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Transaction {
  account_name: string
  amount: number
  type: string
  description: string
  date: string
  category_name: string
  status: string
}

interface Props {
  transaction: Transaction
  formatCurrency: (amount: number) => string
}

function TransactionHeaderCard({ transaction, formatCurrency }: Props) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isExpense = transaction.amount < 0
  const dateStr = transaction.date
    ? new Date(transaction.date).toLocaleString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : ''
  return (
    <section
      className={cm.cn(
        cm.sp('p', 10),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius({ rem: 2 }),
      )}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 8))}>
        <div>
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.sp('mb', 4),
              cm.roundedFull,
              cm.textPrimary,
              cm.fontWeight('bold'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.bgColor('success-light'),
              cm.textSize({ px: 10 }),
              cm.letterSpacing('wider'),
              cm.textTransform('uppercase'),
            )}
          >
            {transaction.status ?? t('common.completed', {}, { defaultValue: 'Completed' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.sp('mb', 1),
              cm.fontFamily('headline'),
              cm.fontWeight('extrabold'),
              cm.textColor('on-surface'),
              cm.letterSpacing('tight'),
            )}
          >
            {transaction.description}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('foreground-secondary'),
              cm.fontFamily('label'),
            )}
          >
            {dateStr}
          </p>
        </div>
        <div className={cm.textRight}>
          <div
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontFamily('headline'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              isExpense ? cm.textColor('tertiary') : cm.textColor('success'),
            )}
          >
            {isExpense ? '-' : '+'}
            {formatCurrency(transaction.amount)}
          </div>
          <div
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mt', 2),
              cm.textSize({ px: 10 }),
              cm.textColor('foreground-tertiary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {transaction.type ??
              t('transactionHeaderCard.unknownType', {}, { defaultValue: 'Personal Expense' })}
          </div>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.sp('mb', 8),
          cm.w('full'),
          cm.h('px'),
          cm.bgColor('surface-container-low'),
        )}
      ></div>
      <div className={cm.grid({ cols: 2, gap: 'xl' })}>
        <div className={cm.flex({ align: 'center', gap: 'md' })}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(12),
              cm.h(12),
              cm.textPrimary,
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
            )}
          >
            <span className={cm.cn('material-symbols-outlined')} data-icon="shopping_basket">
              shopping_basket
            </span>
          </div>
          <div>
            <div
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textColor('foreground-tertiary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('form.category', {}, { defaultValue: 'Category' })}
            </div>
            <div
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {transaction.category_name ??
                t('transactionHeaderCard.uncategorized', {}, { defaultValue: 'Uncategorized' })}
            </div>
          </div>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'md' })}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(12),
              cm.h(12),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.textColor('secondary'),
            )}
          >
            <span className={cm.cn('material-symbols-outlined')} data-icon="account_balance_wallet">
              account_balance_wallet
            </span>
          </div>
          <div>
            <div
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textColor('foreground-tertiary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('settings.account', {}, { defaultValue: 'Account' })}
            </div>
            <div
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {transaction.account_name ??
                t('status.unassigned', {}, { defaultValue: 'Unassigned' })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default TransactionHeaderCard
export { TransactionHeaderCard }
