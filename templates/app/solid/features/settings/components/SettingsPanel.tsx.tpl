import { A } from '@solidjs/router'

import {
  AccountSection,
  AuthSection,
{{#feature devices}}
  DevicesSection,
{{/feature}}
  LogOutDeleteSection,
  SettingsContainer,
{{#feature devices}}
  ThisDeviceSection,
{{/feature}}
{{#feature billing}}
  TiersUpgradeSection,
{{/feature}}
} from '@molecule/app-settings-panel-solid'
{{#feature push}}
import { NotificationsSection } from '@molecule/app-settings-panel-solid/notifications'
{{/feature}}
import { useTranslation } from '@molecule/app-solid'
import { getClassMap } from '@molecule/app-ui'
import { Separator } from '@molecule/app-ui-solid'

{{#feature footer}}
import { Footer } from './Footer.js'
{{/feature}}

export function SettingsPanel(props: { onClose: () => void }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <SettingsContainer onClose={props.onClose}>
      {/* The full profile page: the drawer's sections update one field at a time, while
          `/settings` edits the whole profile as one native form (and is where the app's
          own profile fields belong). Close the drawer first so navigation is not hidden. */}
      <A
        href="/settings"
        onClick={props.onClose}
        class={cm.cn(cm.button({ variant: 'outline' }), cm.sp('mb', 3))}
        data-mol-id="settings-page-link"
      >
        {t('nav.editProfile', undefined, { defaultValue: 'Edit profile' })}
      </A>
      <AccountSection />
{{#feature two-factor}}
      <AuthSection />
{{/feature}}
{{^feature two-factor}}
      <AuthSection twoFactor={false} />
{{/feature}}
{{#feature push}}
      <NotificationsSection />
{{/feature}}
{{#feature billing}}
      <TiersUpgradeSection />
{{/feature}}
{{#feature devices}}
      <DevicesSection />
      <ThisDeviceSection />
{{/feature}}
      <Separator />
      <LogOutDeleteSection />
{{#feature footer}}
      <Footer />
{{/feature}}
    </SettingsContainer>
  )
}
