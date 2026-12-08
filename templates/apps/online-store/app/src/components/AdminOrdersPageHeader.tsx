import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
export default function AdminOrdersPageHeader() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(cm.flex({ justify: 'between', align: 'end' }), cm.sp('mb', 8))}
      data-mol-id="page-header"
    >
      <div>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.textColor('foreground'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('adminOrdersPageHeader.title', {}, { defaultValue: 'Orders' })}
        </h1>
        <p className={cm.cn(cm.sp('mt', 1), cm.textColor('foreground-secondary'))}>
          {t(
            'adminOrdersPageHeader.subtitle',
            {},
            { defaultValue: 'Manage and track all customer orders' },
          )}
        </p>
      </div>
      <Link
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(2),
          cm.sp('px', 4),
          cm.sp('py', 2.5),
          cm.bgColor('surface'),
          cm.borderWidth(),
          cm.borderColor('border'),
          cm.cornerRadius('lg'),
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.textColor('foreground'),
          cm.when({ on: 'hover' }).bgColor('surface-secondary'),
          cm.transition('colors'),
          cm.shadow('sm'),
        )}
        data-mol-id="export-btn"
        to="/orders"
      >
        <span
          className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
          data-icon="download"
        >
          download
        </span>

        {t('adminOrdersPageHeader.export', {}, { defaultValue: 'Export Orders' })}
      </Link>
    </div>
  )
}
export { AdminOrdersPageHeader }
