{{#feature settings}}
<script setup lang="ts">
import { defineAsyncComponent, defineComponent, h } from 'vue'

import { usePanelClose, UserMenu as MoleculeUserMenu } from '@molecule/app-ui-vue'

// The settings panel is split out of the entry: it mounts only when the user
// opens the drawer, and it is the heaviest thing the app shell can pull in
// (account, auth, billing, devices and notifications sections plus their
// translation bundles). A static import here ships all of that on every page.
const SettingsPanel = defineAsyncComponent(() => import('./SettingsPanel.vue'))

// Rendered inside MoleculeUserMenu's drawer, so it can read the drawer's close
// callback via usePanelClose() (no onClose prop-threading from the trigger).
// Vue's defineAsyncComponent holds its own chunk-loading fallback, so there is
// no Suspense wrapper around it here.
const UserMenuPanel = defineComponent({
  name: 'UserMenuPanel',
  setup() {
    const onClose = usePanelClose()
    return () => h(SettingsPanel, { onClose })
  },
})
</script>

<template>
  <MoleculeUserMenu>
    <UserMenuPanel />
  </MoleculeUserMenu>
</template>
{{/feature}}
{{^feature settings}}
<script setup lang="ts">
import { computed, ref } from 'vue'

import type { UserProfile } from '@molecule/app-auth'
import { getClassMap } from '@molecule/app-ui'
import { Button } from '@molecule/app-ui-vue'
import { Link, useAuth, useTranslation } from '@molecule/app-vue'

// Header account controls: Log in / Sign up links for signed-out visitors, and the signed-in
// user's name plus a Log out button when authenticated. A settings page and drawer come with
// the settings panel package (`npx mlcl add @molecule/app-settings-panel-vue --inject`).
const cm = getClassMap()
const { user, isAuthenticated, logout } = useAuth<UserProfile & { username?: string }>()
const { t } = useTranslation()
const loggingOut = ref(false)
const displayName = computed(
  () => user.value?.name?.trim() || user.value?.username?.trim() || user.value?.email?.trim(),
)

async function handleLogout(): Promise<void> {
  if (loggingOut.value) return
  loggingOut.value = true
  try {
    await logout()
  } catch (_error) {
    // Logout failure keeps the control interactive so the user can retry.
  } finally {
    loggingOut.value = false
  }
}
</script>

<template>
  <div v-if="!isAuthenticated" :class="cm.flex({ direction: 'row', align: 'center', gap: 'sm' })">
    <Link to="/login" :class="cm.button({ variant: 'ghost', size: 'sm' })" data-mol-id="log-in">
      {{ t('auth.login.logIn', undefined, { defaultValue: 'Log in' }) }}
    </Link>
    <Link
      to="/signup"
      :class="cm.button({ variant: 'solid', color: 'primary', size: 'sm' })"
      data-mol-id="sign-up"
    >
      {{ t('auth.login.signUp', undefined, { defaultValue: 'Sign up' }) }}
    </Link>
  </div>
  <div v-else :class="cm.flex({ direction: 'row', align: 'center', gap: 'sm' })">
    <span
      v-if="displayName"
      :class="cm.cn(cm.textSize('sm'), cm.textMuted)"
      data-mol-id="user-display-name"
    >
      {{ displayName }}
    </span>
    <Button
      type="button"
      variant="ghost"
      size="sm"
      data-mol-id="log-out"
      :disabled="loggingOut"
      @click="handleLogout()"
    >
      {{ t('userMenu.logOut', undefined, { defaultValue: 'Log out' }) }}
    </Button>
  </div>
</template>
{{/feature}}
