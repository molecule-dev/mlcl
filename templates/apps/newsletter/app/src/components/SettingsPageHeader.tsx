import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
function SettingsPageHeader() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <header className={cm.cn(cm.sp('mb', 16))}>
      <h1
        className={cm.cn(
          cm.textSize('5xl'),
          cm.fontWeight('bold'),
          cm.sp('mb', 2),
          cm.fontFamily('headline'),
          cm.letterSpacing('tight'),
          cm.textColor('on-background'),
        )}
      >
        {t('settingsPageHeader.title', {}, { defaultValue: 'Account Settings' })}
      </h1>
      <p
        className={cm.cn(
          cm.textSize('lg'),
          cm.textColor('on-surface-variant'),
          cm.fontFamily('body'),
        )}
      >
        {t(
          'settingsPageHeader.subtitle',
          {},
          { defaultValue: 'Manage your publication identity and account preferences.' },
        )}
      </p>
    </header>
  )
}

export default SettingsPageHeader
export { SettingsPageHeader }
