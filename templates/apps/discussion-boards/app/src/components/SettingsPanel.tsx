import { useTranslation } from '@molecule/app-react'
import {
  BillingSection,
  DevicesSection,
  LogOutDeleteSection,
  SettingsContainer,
  ThisDeviceSection,
} from '@molecule/app-settings-panel-react'
import { NotificationsSection } from '@molecule/app-settings-panel-react/notifications'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, Separator } from '@molecule/app-ui-react'

import { Footer } from './Footer.js'
import { SettingsAccountSection } from './SettingsAccountSection.js'
import { SettingsAuthSection } from './SettingsAuthSection.js'

function LanguageSection() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section>
      <h3 className={cm.cn(cm.sectionHeading, cm.sp('mb', 3))}>
        {t('footer.language', {}, { defaultValue: 'Language' })}
      </h3>
      <p className={cm.cn(cm.textSize('sm'), cm.sp('mb', 4), cm.textColor('on-surface-variant'))}>
        {t(
          'common.chooseTheLanguage',
          {},
          { defaultValue: 'Choose the language used throughout the app.' },
        )}
      </p>
      <LanguagePicker />
    </section>
  )
}

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  return (
    <SettingsContainer onClose={onClose}>
      <SettingsAccountSection />
      <SettingsAuthSection />
      <NotificationsSection />
      <LanguageSection />
      <BillingSection upgradeTo="/pricing" />
      <DevicesSection />
      <ThisDeviceSection />
      <Separator />
      <LogOutDeleteSection />
      <Footer />
    </SettingsContainer>
  )
}
