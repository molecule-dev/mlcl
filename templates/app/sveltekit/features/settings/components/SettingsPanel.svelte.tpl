<script lang="ts">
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
  } from '@molecule/app-settings-panel-svelte'
{{#feature push}}
  import { NotificationsSection } from '@molecule/app-settings-panel-svelte/notifications'
{{/feature}}
  import { Link, useTranslation } from '@molecule/app-svelte'
  import { getClassMap } from '@molecule/app-ui'
  import { Separator, usePanelClose } from '@molecule/app-ui-svelte'

{{#feature footer}}
  import Footer from './Footer.svelte'
{{/feature}}

  let { onClose = undefined }: { onClose?: () => void } = $props()

  const cm = getClassMap()
  const { t } = useTranslation()

  // Rendered inside UserMenu's drawer the close callback arrives via context
  // (no prop-threading from the trigger); standalone mounts pass it explicitly.
  // The context is read HERE, during component initialisation — `getContext`
  // throws anywhere else (an event handler runs after init) — and the closure
  // then calls the captured callback.
  const panelClose = usePanelClose()
  function close(): void {
    if (onClose) {
      onClose()
      return
    }
    panelClose()
  }
</script>

<SettingsContainer onClose={close}>
  <!-- The full profile page: the drawer's sections update one field at a time, while
      `/settings` edits the whole profile as one native form (and is where the app's
      own profile fields belong). Close the drawer first so navigation is not hidden. -->
  <Link
    to="/settings"
    onclick={close}
    class={cm.cn(cm.button({ variant: 'outline' }), cm.sp('mb', 3))}
    data-mol-id="settings-page-link"
  >
    {t('nav.editProfile', undefined, { defaultValue: 'Edit profile' })}
  </Link>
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
