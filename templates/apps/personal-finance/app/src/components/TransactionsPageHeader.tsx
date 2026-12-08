import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type TransactionsRange = 'today' | 'month' | 'all'

function TransactionsPageHeader({
  activeRange = 'all',
  onRangeChange,
}: {
  /** Selected date range — drives the page's transaction fetch. */
  activeRange?: TransactionsRange
  onRangeChange?: (range: TransactionsRange) => void
} = {}) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const rangeButtonClass = (active: boolean) =>
    cm.cn(
      cm.sp('px', 4),
      cm.sp('py', 2),
      cm.textSize('sm'),
      cm.fontWeight('bold'),
      cm.cornerRadius('xl'),
      cm.transition('all'),
      active
        ? cm.cn(cm.textColor('success'), cm.bgColor('surface'), cm.shadow('sm'))
        : cm.cn(cm.textColor('foreground-secondary'), cm.when({ on: 'hover' }).bgColor('surface')),
    )

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between', gap: 'lg' }),
        cm.flexWrap('wrap'),
        cm.when({ from: 'md' }).flexDirection('row'),
        cm.when({ from: 'md' }).alignItems('end'),
      )}
    >
      <div>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.sp('mb', 2),
            cm.fontWeight('extrabold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('nav.transactions', {}, { defaultValue: 'Transactions' })}
        </h1>
        <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
          {t(
            'transactionsPageHeader.subtitle',
            {},
            { defaultValue: 'Detailed record of your financial movement.' },
          )}
        </p>
      </div>
      {/* Date Range Picker */}
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.bgColor('surface-container-low'),
          cm.sp('p', 1.5),
          cm.cornerRadius('xl'),
        )}
      >
        <button
          className={rangeButtonClass(activeRange === 'today')}
          onClick={() => onRangeChange?.('today')}
        >
          {t('status.today', {}, { defaultValue: 'Today' })}
        </button>
        <button
          className={rangeButtonClass(activeRange === 'month')}
          onClick={() => onRangeChange?.('month')}
        >
          {t('transactionsPageHeader.rangeThisMonth', {}, { defaultValue: 'This Month' })}
        </button>
        <button
          className={cm.cn(
            rangeButtonClass(activeRange === 'all'),
            cm.flex({ align: 'center', gap: 'sm' }),
          )}
          onClick={() => onRangeChange?.('all')}
        >
          <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
            calendar_month
          </span>
          {t('transactionsPageHeader.rangeAllTime', {}, { defaultValue: 'All Time' })}
        </button>
      </div>
    </div>
  )
}

export default TransactionsPageHeader
export { TransactionsPageHeader }
