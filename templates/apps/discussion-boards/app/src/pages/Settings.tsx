import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ThemeToggle } from '@molecule/app-ui-react'

import { SettingsPanel } from '../components/SettingsPanel.js'

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.stack(6), cm.sp('mx', 'auto'), cm.w('full'), cm.maxW({ px: 820 }))}>
      <header className={cm.stack(2)}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.3 }),
            cm.textColor('primary'),
          )}
        >
          {t('settings.account', {}, { defaultValue: 'Account' })}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'settings.subtitle',
            {},
            {
              defaultValue:
                'Profile, security, notifications, devices, and danger-zone controls — all in one place.',
            },
          )}
        </p>
      </header>
      <div
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <SettingsPanel onClose={() => {}} />
      </div>
      <section
        className={cm.cn(cm.sp('p', 8), cm.bgColor('surface-container-low'), cm.cornerRadius('xl'))}
      >
        <div className={cm.sp('mb', 6)}>
          <h3
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.textColor('on-surface'))}
          >
            {t('settings.appearance.title', {}, { defaultValue: 'Appearance' })}
          </h3>
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'settings.appearance.description',
              {},
              { defaultValue: 'Toggle between light and dark mode.' },
            )}
          </p>
        </div>
        <ThemeToggle />
      </section>
    </div>
  )
}

export default Settings
