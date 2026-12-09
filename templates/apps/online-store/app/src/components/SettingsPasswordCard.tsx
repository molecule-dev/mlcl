import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface SettingsPasswordCardProps {
  currentPassword: string
  setCurrentPassword: (v: string) => void
  newPassword: string
  setNewPassword: (v: string) => void
  onSave: () => void
  saving: boolean
  error: string | null
}
function SettingsPasswordCard({
  currentPassword,
  setCurrentPassword,
  newPassword,
  setNewPassword,
  onSave,
  saving,
  error,
}: SettingsPasswordCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [showPassword, setShowPassword] = useState(false)
  return (
    <section
      className={cm.cn(
        cm.sp('p', 6),
        cm.stack(6),
        cm.bgColor('surface'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
      )}
      data-mol-id="section-password"
      id="security"
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.sp('mb', 2))}>
        <span className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}>lock</span>
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
          {t('settingsPasswordCard.title', {}, { defaultValue: 'Security & Password' })}
        </h2>
      </div>
      <div
        className={cm.cn(cm.grid({ cols: 1, gap: 'md' }), cm.when({ from: 'md' }).gridColumns(2))}
      >
        <div className={cm.stack(2)}>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.display('block'),
              cm.textColor('foreground-secondary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.sp('mb', 1.5),
            )}
          >
            {t(
              'settings.changePasswordModal.currentPassword',
              {},
              { defaultValue: 'Current Password' },
            )}
          </label>
          <div className={cm.cn(cm.position('relative'))}>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('p', 3),
                cm.textSize('sm'),
                cm.bgColor('surface-secondary'),
                cm.borderStyle('none'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('green-500'),
              )}
              data-mol-id="input-current-password"
              type={showPassword ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <button
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', 3),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('foreground-tertiary'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              type="button"
              onClick={() => setShowPassword((v) => !v)}
            >
              <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </div>
        <div className={cm.stack(2)}>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.display('block'),
              cm.textColor('foreground-secondary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.sp('mb', 1.5),
            )}
          >
            {t('settings.changePasswordModal.newPassword', {}, { defaultValue: 'New Password' })}
          </label>
          <input
            className={cm.cn(
              cm.w('full'),
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.bgColor('surface-secondary'),
              cm.borderStyle('none'),
              cm.cornerRadius('lg'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('green-500'),
            )}
            data-mol-id="input-new-password"
            placeholder={t(
              'settingsPasswordCard.minLengthHint',
              { minLength: 8 },
              { defaultValue: 'Min. {{minLength}} characters' },
            )}
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </div>
      </div>
      {error && (
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('error'))} role="alert">
          {error}
        </p>
      )}
      <div className={cm.cn(cm.flex({ justify: 'end' }))}>
        <button
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.bgColor('primary'),
            cm.textColor('white'),
            cm.cornerRadius('md'),
            cm.shadow('sm'),
            cm.when({ on: 'hover' }).bgColor('primary-hover'),
            cm.transition('all'),
          )}
          data-mol-id="save-password"
          onClick={onSave}
          disabled={saving}
        >
          {saving
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t('settingsPasswordCard.updatePassword', {}, { defaultValue: 'Update Password' })}
        </button>
      </div>
    </section>
  )
}

export default SettingsPasswordCard
export { SettingsPasswordCard }
