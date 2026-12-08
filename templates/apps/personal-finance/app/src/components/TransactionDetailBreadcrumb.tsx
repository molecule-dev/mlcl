import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function TransactionDetailBreadcrumb() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <>
      {/* Breadcrumb */}
      <nav
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'md' }),
          cm.sp('mb', 10),
          cm.textColor('foreground-secondary'),
        )}
      >
        <Link
          to="/transactions"
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.sp('p', 2),
            cm.cornerRadius('full'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>arrow_back</span>
        </Link>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.fontFamily('label'),
            cm.letterSpacing('widest'),
            cm.textTransform('uppercase'),
          )}
        >
          <Link
            to="/transactions"
            className={cm.cn(
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.cursor('pointer'),
              cm.transition('colors'),
            )}
          >
            {t('nav.transactions', {}, { defaultValue: 'Transactions' })}
          </Link>
          <span className={cm.cn(cm.textColor('foreground-tertiary'))}>
            {t('common.separator', {}, { defaultValue: '/' })}
          </span>
          <span className={cm.cn(cm.textColor('foreground'), cm.fontWeight('extrabold'))}>
            {t('transactionDetailBreadcrumb.pageTitle', {}, { defaultValue: 'Transaction Detail' })}
          </span>
        </div>
      </nav>
    </>
  )
}

export default TransactionDetailBreadcrumb
export { TransactionDetailBreadcrumb }
