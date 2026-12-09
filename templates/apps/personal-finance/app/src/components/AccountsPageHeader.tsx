import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function AccountsPageHeader({ onAddAccount }: { onAddAccount?: () => void }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between', gap: 'lg' }),
        cm.when({ from: 'md' }).flexDirection('row'),
        cm.when({ from: 'md' }).alignItems('end'),
      )}
      data-mol-id="accounts-header"
    >
      <div>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mb', 2),
            cm.fontFamily('label'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.2 }),
            cm.textColor('foreground-secondary'),
            cm.display('block'),
          )}
          data-mol-id="meta-label"
        >
          {t('accountsPageHeader.subtitle', {}, { defaultValue: 'Financial Overview' })}
        </span>
        <h2
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
          data-mol-id="page-title"
        >
          {t('accountsPageHeader.title', {}, { defaultValue: 'Your Accounts' })}
        </h2>
      </div>
      <button
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('px', 6),
          cm.sp('py', 3),
          cm.fontWeight('bold'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.textColor('white'),
          cm.cornerRadius('xl'),
          cm.shadow('lg'),
          cm.shadowColor('primary', 20),
          cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
          cm.when({ on: 'active' }).scale(95),
          cm.transition('all'),
        )}
        data-mol-id="add-account-btn"
        onClick={onAddAccount}
      >
        <span className={cm.cn('material-symbols-outlined')} data-icon="add">
          add
        </span>
        {t('accountsPageHeader.addButton', {}, { defaultValue: 'Add Account' })}
      </button>
    </div>
  )
}

export default AccountsPageHeader
export { AccountsPageHeader }
