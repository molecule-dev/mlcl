import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ProfileFormActionsProps {
  onSave: () => void
  onDiscard: () => void
  saving: boolean
}
function ProfileFormActions({ onSave, onDiscard, saving }: ProfileFormActionsProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'end', gap: 4 }),
        cm.sp('pt', 6),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('outline-variant', undefined, 10),
      )}
    >
      <button
        className={cm.cn(
          cm.sp('px', 5),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.sp('py', 2.5),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('on-surface'),
          cm.transition('colors'),
        )}
        type="button"
        onClick={onDiscard}
      >
        {t('common.discard', {}, { defaultValue: 'Discard' })}
      </button>
      <button
        data-testid="profile-save"
        className={cm.cn(
          cm.sp('px', 6),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.sp('py', 2.5),
          cm.cornerRadius('lg'),
          cm.textColor('on-primary'),
          cm.gradientDirection('r'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.when({ on: 'hover' }).opacity(90),
          cm.transition('opacity'),
          cm.shadow({ x: 0, y: 0, blur: 20, color: { rgb: [124, 58, 237], alpha: 0.3 } }),
          cm.when({ on: 'disabled' }).opacity(50),
        )}
        type="button"
        onClick={onSave}
        disabled={saving}
      >
        {saving
          ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
          : t('common.save', {}, { defaultValue: 'Save Changes' })}
      </button>
    </div>
  )
}

export default ProfileFormActions
export { ProfileFormActions }
