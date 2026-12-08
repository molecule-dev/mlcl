import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function SettingsPageHeader() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <header>
      <h2
        className={cm.cn(
          cm.textSize('4xl'),
          cm.fontFamily('headline'),
          cm.fontWeight('extrabold'),
          cm.textColor('on-surface'),
          cm.letterSpacing('tight'),
        )}
      >
        {t('nav.settings', {}, { defaultValue: 'Settings' })}
      </h2>
    </header>
  )
}

export default SettingsPageHeader
export { SettingsPageHeader }
