import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface SettingsActionsBarProps {
  onSave: () => void
  onCancel: () => void
  loading: boolean
  savedAt: number | null
}
function SettingsActionsBar({ onSave, onCancel, loading, savedAt }: SettingsActionsBarProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('py', 6),
        cm.position('fixed'),
        cm.offset('bottom', 0),
        cm.offset('left', 0),
        cm.when({ from: 'md' }).offset('left', { px: 260 }),
        cm.offset('right', 0),
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 12),
        cm.bgColor('surface', 90),
        cm.backdropBlur('md'),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('border'),
        cm.zIndex(40),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 2 }),
          cm.textColor('foreground-tertiary'),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
          cm.minW(0),
        )}
      >
        <span
          className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
          data-icon="info"
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          info
        </span>
        <p className={cm.textSize('xs')}>
          {t(
            'settingsActionsBar.lastUpdated',
            { timeAgo: '4 days ago', location: 'London, UK' },
            { defaultValue: 'Last updated {{timeAgo}} from a device in {{location}}.' },
          )}
        </p>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 6 }))}>
        {savedAt && (
          <span
            className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'), cm.textColor('success'))}
          >
            {t('common.saved', {}, { defaultValue: 'Saved' })}
          </span>
        )}
        <button
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textColor('foreground-secondary'),
            cm.when({ on: 'hover' }).textColor('foreground'),
            cm.fontFamily('headline'),
            cm.transition('colors'),
          )}
          onClick={onCancel}
          type="button"
        >
          {t('common.cancel', {}, { defaultValue: 'Cancel' })}
        </button>
        <button
          className={cm.cn(
            cm.sp('px', 10),
            cm.sp('py', 4),
            cm.fontWeight('bold'),
            'primary-gradient',
            cm.textColor('on-primary'),
            cm.cornerRadius('xl'),
            cm.shadow('xl'),
            cm.shadowColor('blue-200'),
            cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
            cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            cm.transition('all'),
            cm.fontFamily('headline'),
          )}
          onClick={onSave}
          disabled={loading}
          type="button"
        >
          {loading
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t('common.save', {}, { defaultValue: 'Save Changes' })}
        </button>
      </div>
    </div>
  )
}

export default SettingsActionsBar
export { SettingsActionsBar }
