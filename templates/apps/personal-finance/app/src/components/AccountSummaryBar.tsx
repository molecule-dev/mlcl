import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
function formatCurrency(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
}
function AccountSummaryBar({
  totalAssets = 0,
  totalLiabilities = 0,
  netWorth = 0,
}: {
  totalAssets?: number
  totalLiabilities?: number
  netWorth?: number
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  // A zero liabilities line must read "$0.00", not "-$0.00" — the sign is
  // part of the translation default ('-{{amount}}'), so it is only applied
  // when there is something to subtract.
  const liabilitiesDisplay =
    totalLiabilities > 0
      ? t(
          'accountSummaryBar.liabilitiesAmount',
          { amount: formatCurrency(totalLiabilities) },
          { defaultValue: '-{{amount}}' },
        )
      : formatCurrency(0)
  return (
    <div
      className={cm.cn(
        cm.grid({ cols: 1, gap: 'xs' }),
        cm.when({ from: 'md' }).gridColumns(3),
        cm.bgColor('surface-container-low'),
        cm.cornerRadius('2xl'),
        cm.overflow('hidden'),
      )}
      data-mol-id="summary-bar"
    >
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', justify: 'between' }),
          cm.sp('p', 8),
          cm.bgColor('surface-container-lowest'),
        )}
        data-mol-id="stat-assets"
      >
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontFamily('label'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('foreground-tertiary'),
          )}
          data-mol-id="stat-label-1"
        >
          {t('accountSummaryBar.assetsLabel', {}, { defaultValue: 'Total Assets' })}
        </span>
        <div className={cm.sp('mt', 4)}>
          <span
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontFamily('headline'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
            data-mol-id="stat-val-1"
          >
            {formatCurrency(totalAssets)}
          </span>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', justify: 'between' }),
          cm.sp('p', 8),
          cm.bgColor('surface-container-lowest'),
        )}
        data-mol-id="stat-liabilities"
      >
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontFamily('label'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('foreground-tertiary'),
          )}
          data-mol-id="stat-label-2"
        >
          {t('accountSummaryBar.liabilitiesLabel', {}, { defaultValue: 'Total Liabilities' })}
        </span>
        <div className={cm.sp('mt', 4)}>
          <span
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontFamily('headline'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('tertiary'),
            )}
            data-mol-id="stat-val-2"
          >
            {liabilitiesDisplay}
          </span>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('sm'),
              cm.sp('mt', 2),
              cm.fontWeight('medium'),
              cm.textColor('foreground-tertiary'),
            )}
          >
            <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>remove</span>
            <span>
              {t('accountSummaryBar.liabilitiesTrend', {}, { defaultValue: 'No change' })}
            </span>
          </div>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', justify: 'between' }),
          cm.sp('p', 8),
          cm.bgColor('surface-container-lowest'),
        )}
        data-mol-id="stat-networth"
      >
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontFamily('label'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('foreground-tertiary'),
          )}
          data-mol-id="stat-label-3"
        >
          {t('accountSummaryBar.netWorthLabel', {}, { defaultValue: 'Net Worth' })}
        </span>
        <div className={cm.sp('mt', 4)}>
          <span
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontFamily('headline'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('success'),
            )}
            data-mol-id="stat-val-3"
          >
            {formatCurrency(netWorth)}
          </span>
        </div>
      </div>
    </div>
  )
}
export default AccountSummaryBar
export { AccountSummaryBar }
