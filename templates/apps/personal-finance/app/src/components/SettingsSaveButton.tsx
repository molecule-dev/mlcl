import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function SettingsSaveButton({ onSave, saving }: { onSave: () => void; saving: boolean }) {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.sp('mt', 12), cm.flex({ justify: 'center' }), cm.hiddenFrom('lg'))}>
      <button
        className={cm.cn(
          cm.w('full'),
          cm.sp('py', 4),
          cm.fontWeight('bold'),
          cm.textSize('base'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.textColor('white'),
          cm.cornerRadius('xl'),
          cm.letterSpacing('wide'),
          'ambient-shadow',
          cm.when({ on: 'active' }).scale(95),
          cm.transition('all'),
        )}
        onClick={onSave}
        disabled={saving}
      >
        {saving ? t('common.saving') : t('common.saveChanges')}
      </button>
    </div>
  )
}

export default SettingsSaveButton
export { SettingsSaveButton }
