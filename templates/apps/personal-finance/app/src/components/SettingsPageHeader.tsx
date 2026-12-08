import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function SettingsPageHeader({
  onSave,
  saving,
  savedAt,
}: {
  onSave: () => void
  saving: boolean
  savedAt: number | null
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.flex({ justify: 'between', align: 'end' }))}>
      <div>
        <h1
          className={cm.cn(
            cm.sp('mb', 2),
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('settingsPageHeader.title')}
        </h1>
        <p className={cm.cn(cm.textColor('on-surface-variant'))}>
          {t('settingsPageHeader.subtitle')}
        </p>
      </div>
      <div className={cm.flex({ align: 'center', gap: 'sm' })}>
        {savedAt && (
          <span
            className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), cm.textColor('success'))}
          >
            {t('common.saved')}
          </span>
        )}
        <button
          className={cm.cn(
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
          onClick={onSave}
          disabled={saving}
        >
          {saving ? t('common.saving') : t('common.saveChanges')}
        </button>
      </div>
    </div>
  )
}

export default SettingsPageHeader
export { SettingsPageHeader }
