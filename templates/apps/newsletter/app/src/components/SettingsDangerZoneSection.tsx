import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'
interface SettingsDangerZoneSectionProps {
  onDelete: () => void | Promise<void>
}
function SettingsDangerZoneSection({ onDelete }: SettingsDangerZoneSectionProps) {
  const { t } = useTranslation()
  const cm = getClassMap()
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
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('semibold'),
            cm.fontFamily('headline'),
            cm.textColor('error'),
          )}
        >
          {t('settingsDangerZoneSection.title', {}, { defaultValue: 'Danger Zone' })}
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
            'settingsDangerZoneSection.description',
            {},
            { defaultValue: 'Critical account actions. Handle with care.' },
          )}
        </p>
      </div>
      <div
        className={cm.cn(
          cm.sp('p', 8),
          cm.stack(6),
          cm.when({ from: 'md' }).columnSpan(8),
          cm.borderWidth(2),
          cm.borderColor('error-container'),
          cm.bgColor('error-container', 10),
          cm.cornerRadius('xl'),
          'editorial-shadow',
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'between', gap: 'lg' }),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.when({ from: 'md' }).alignItems('center'),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.fontFamily('label'),
                cm.textColor('on-surface'),
              )}
            >
              {t('settings.deleteAccountModal.title', {}, { defaultValue: 'Delete Account' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 1),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('body'),
                cm.italic,
              )}
            >
              {t(
                'settingsDangerZoneSection.deleteWarning',
                {},
                {
                  defaultValue:
                    'This action is permanent and cannot be undone. All essays, comments, and data will be erased from our servers.',
                },
              )}
            </p>
          </div>
          <ConfirmButton
            label={t('settings.deleteAccountModal.title', {}, { defaultValue: 'Delete Account' })}
            confirmLabel={t(
              'settings.deleteAccountConfirm',
              {},
              {
                defaultValue:
                  'Are you sure you want to permanently delete your account? This cannot be undone.',
              },
            )}
            onConfirm={onDelete}
            color="error"
            disarmSeconds={8}
            testId="delete-account"
            data-mol-id="delete-account"
            aria-label={t(
              'settingsDangerZoneSection.deleteAriaLabel',
              {},
              { defaultValue: 'Permanently delete my account' },
            )}
          />
        </div>
      </div>
    </section>
  )
}

export default SettingsDangerZoneSection
export { SettingsDangerZoneSection }
