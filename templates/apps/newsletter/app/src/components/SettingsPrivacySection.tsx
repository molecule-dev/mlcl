import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Switch } from '@molecule/app-ui-react'
interface SettingsPrivacySectionProps {
  profileVisible: boolean
  showEmail: boolean
  onToggleVisibility: (checked: boolean) => void
  onToggleShowEmail: (checked: boolean) => void
}
function SettingsPrivacySection({
  profileVisible,
  showEmail,
  onToggleVisibility,
  onToggleShowEmail,
}: SettingsPrivacySectionProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.grid({ cols: 1, gap: 'none' }),
        cm.when({ from: 'md' }).gridColumns(12),
        cm.alignItems('start'),
        cm.columnGap(10),
        cm.rowGap(6),
      )}
    >
      <div className={cm.fvf71e6921}>
        <h3
          className={cm.cn(cm.textSize('xl'), cm.fontWeight('semibold'), cm.fontFamily('headline'))}
        >
          {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
        </h3>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 2),
            cm.textColor('on-surface-variant'),
            cm.fontFamily('label'),
          )}
        >
          {t(
            'settingsPrivacySection.description',
            {},
            { defaultValue: 'Control the visibility of your data and presence.' },
          )}
        </p>
      </div>
      <div
        className={cm.cn(
          cm.sp('p', 8),
          cm.stack(6),
          cm.when({ from: 'md' }).columnSpan(8),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('xl'),
          'editorial-shadow',
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('py', 2),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('surface-container-low'),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.fontFamily('label'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'settingsPrivacySection.profileVisibilityLabel',
                {},
                { defaultValue: 'Public Profile Visibility' },
              )}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'settingsPrivacySection.profileVisibilityHint',
                {},
                { defaultValue: 'Allow search engines to index your profile.' },
              )}
            </p>
          </div>
          <Switch
            checked={profileVisible}
            onChange={(e) => onToggleVisibility((e.target as HTMLInputElement).checked)}
            data-mol-id="toggle-visibility"
            aria-label={t(
              'settingsPrivacySection.profileVisibilityLabel',
              {},
              { defaultValue: 'Public Profile Visibility' },
            )}
          />
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('py', 2))}>
          <div>
            <p
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.fontFamily('label'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'settingsPrivacySection.showEmailLabel',
                {},
                { defaultValue: 'Show Email on Profile' },
              )}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'settingsPrivacySection.showEmailHint',
                {},
                { defaultValue: 'Display your professional email to other readers.' },
              )}
            </p>
          </div>
          <Switch
            checked={showEmail}
            onChange={(e) => onToggleShowEmail((e.target as HTMLInputElement).checked)}
            data-mol-id="toggle-show-email"
            aria-label={t(
              'settingsPrivacySection.showEmailLabel',
              {},
              { defaultValue: 'Show Email on Profile' },
            )}
          />
        </div>
      </div>
    </section>
  )
}

export default SettingsPrivacySection
export { SettingsPrivacySection }
