import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
function SettingsFooter() {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <footer
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('px', 12),
        cm.sp('py', 8),
        cm.sp('mt', 20),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('border'),
        cm.textColor('foreground-tertiary'),
      )}
    >
      <p className={cm.cn(cm.textSize('xs'), cm.fontWeight('medium'))}>
        {t(
          'settingsFooter.copyright',
          { year: new Date().getFullYear(), appName: APP_NAME },
          { defaultValue: '© {{year}} {{appName}} Financial Services. All rights reserved.' },
        )}
      </p>
      <div className={cm.cn(cm.flex({ gap: 'lg' }))}>
        <LegalModalLinks
          linkClassName={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
          appName={APP_NAME}
          loadContent={loadContent}
          privacyLabel={t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
          termsLabel={t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
        />
      </div>
    </footer>
  )
}

export default SettingsFooter
export { SettingsFooter }
