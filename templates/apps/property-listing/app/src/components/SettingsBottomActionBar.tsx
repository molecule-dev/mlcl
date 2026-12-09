import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface SettingsBottomActionBarProps {
  onSave: () => void
  onDiscard: () => void
  saving?: boolean
  successMessage?: string
  errorMessage?: string
}
function SettingsBottomActionBar({
  onSave,
  onDiscard,
  saving,
  successMessage,
  errorMessage,
}: SettingsBottomActionBarProps) {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.flex({ justify: 'end' }),
        cm.sp('px', 12),
        cm.sp('py', 6),
        cm.position('fixed'),
        cm.offset('bottom', 0),
        cm.offset('left', 0),
        cm.when({ from: 'md' }).offset('left', 64),
        cm.offset('right', 0),
        cm.bgColor('background', 90),
        cm.backdropBlur('md'),
        cm.zIndex(40),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('border', undefined, 10),
      )}
    >
      <div className={cm.flex({ align: 'center', gap: 'md' })}>
        {errorMessage && (
          <p
            role="alert"
            className={cm.cn(cm.textSize('sm'), cm.sp('mr', 2), cm.textColor('error'))}
          >
            {errorMessage}
          </p>
        )}
        {successMessage && (
          <p
            role="status"
            className={cm.cn(cm.textSize('sm'), cm.sp('mr', 2), cm.textColor('success'))}
          >
            {successMessage}
          </p>
        )}
        <button
          className={cm.cn(
            cm.sp('px', 10),
            cm.sp('py', 4),
            cm.textPrimary,
            cm.fontWeight('bold'),
            cm.roundedFull,
            cm.when({ on: 'hover' }).bgColor('surface-container-high'),
            cm.transition('colors'),
          )}
          onClick={onDiscard}
          disabled={saving}
        >
          {t('common.discard', {}, { defaultValue: 'Discard Changes' })}
        </button>
        <button
          className={cm.cn(
            cm.sp('px', 12),
            cm.sp('py', 4),
            cm.fontWeight('bold'),
            cm.roundedFull,
            'bg-primary-gradient',
            cm.textColor('on-primary'),
            cm.shadow('2xl'),
            cm.shadowColor('primary', 20),
            cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
            cm.when({ on: 'active' }).scale(95),
            cm.transition('all'),
          )}
          onClick={onSave}
          disabled={saving}
        >
          {saving
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t('common.save', {}, { defaultValue: 'Save Changes' })}
        </button>
      </div>
    </div>
  )
}

export default SettingsBottomActionBar
export { SettingsBottomActionBar }
