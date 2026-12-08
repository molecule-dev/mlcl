import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface SettingsDangerZoneProps {
  onDeactivate: () => void
  deactivating: boolean
}

function SettingsDangerZone({ onDeactivate, deactivating }: SettingsDangerZoneProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('mt', 16),
        cm.sp('pt', 8),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('border'),
      )}
    >
      <h3
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.sp('mb', 4),
          cm.textColor('error'),
          cm.textTransform('uppercase'),
          cm.letterSpacing({ em: 0.15 }),
        )}
      >
        {t('settingsDangerZone.heading', {}, { defaultValue: 'Danger Zone' })}
      </h3>
      <div
        className={cm.cn(
          cm.sp('p', 6),
          cm.flex({ align: 'center', justify: 'between' }),
          cm.bgColor('error-container', 20),
          cm.cornerRadius('xl'),
        )}
      >
        <div>
          <p
            className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
          >
            {t('settingsDangerZone.deactivateTitle', {}, { defaultValue: 'Deactivate Account' })}
          </p>
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'settingsDangerZone.deactivateDescription',
              {},
              { defaultValue: 'Temporarily disable your account and hide your profile.' },
            )}
          </p>
        </div>
        <button
          onClick={onDeactivate}
          disabled={deactivating}
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 2),
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.cornerRadius('xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 20),
            cm.textColor('error'),
            cm.when({ on: 'hover' }).bgColor('error'),
            cm.when({ on: 'hover' }).textColor('white'),
            cm.transition('all'),
          )}
        >
          {deactivating
            ? t('settingsDangerZone.deactivating', {}, { defaultValue: 'Deactivating...' })
            : t('settingsDangerZone.deactivate', {}, { defaultValue: 'Deactivate' })}
        </button>
      </div>
    </div>
  )
}

export default SettingsDangerZone
export { SettingsDangerZone }
