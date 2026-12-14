{{#feature settings}}
<script setup lang="ts">
import { computed, defineAsyncComponent, defineComponent, h } from 'vue'
import { RouterLink } from 'vue-router'

import { getClassMap } from '@molecule/app-ui'
import { usePanelClose, UserMenu as MoleculeUserMenu } from '@molecule/app-ui-vue'
import { useAuth, useLocation, useTranslation } from '@molecule/app-vue'

{{#feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup', '/forgot-password', '/reset-password'])
{{/feature}}
{{^feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup'])
{{/feature}}

function isAuthPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return AUTH_PATHS.has(normalized)
}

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

const cm = getClassMap()
const { isAuthenticated } = useAuth()
const location = useLocation()
const { t } = useTranslation()
const onAuthPage = computed(() => isAuthPath(location.value.pathname))
</script>

<template>
  <MoleculeUserMenu v-if="isAuthenticated">
    <UserMenuPanel />
  </MoleculeUserMenu>
  <div v-else-if="!onAuthPage" :class="cm.flex({ direction: 'row', align: 'center', gap: 'sm' })">
    <RouterLink
      to="/login"
      :class="cm.button({ variant: 'outline', color: 'success', size: 'sm' })"
      data-mol-id="log-in"
    >
      {{ t('auth.login.logIn', undefined, { defaultValue: 'Log in' }) }}
    </RouterLink>
    <RouterLink
      to="/signup"
      :class="cm.button({ variant: 'solid', color: 'primary', size: 'sm' })"
      data-mol-id="sign-up"
    >
      {{ t('auth.login.signUp', undefined, { defaultValue: 'Sign up' }) }}
    </RouterLink>
  </div>
</template>
{{/feature}}
{{^feature settings}}
<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import type { UserProfile } from '@molecule/app-auth'
import { getClassMap } from '@molecule/app-ui'
import { Button } from '@molecule/app-ui-vue'
import { useAuth, useLocation, useTranslation } from '@molecule/app-vue'

{{#feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup', '/forgot-password', '/reset-password'])
{{/feature}}
{{^feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup'])
{{/feature}}

function isAuthPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return AUTH_PATHS.has(normalized)
}

// Header account controls: Log in / Sign up links on non-auth public pages for signed-out
// visitors (omitted on auth pages where the form already renders them), and the signed-in user's
// name plus a Log out button when authenticated. A settings page and drawer come with the settings
// panel package (`npx mlcl add @molecule/app-settings-panel-vue --inject`).
const cm = getClassMap()
const { user, isAuthenticated, logout } = useAuth<UserProfile & { username?: string }>()
const location = useLocation()
const { t } = useTranslation()
const loggingOut = ref(false)
const onAuthPage = computed(() => isAuthPath(location.value.pathname))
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
  <template v-if="!isAuthenticated">
    <div v-if="!onAuthPage" :class="cm.flex({ direction: 'row', align: 'center', gap: 'sm' })">
      <RouterLink
        to="/login"
        :class="cm.button({ variant: 'outline', color: 'success', size: 'sm' })"
        data-mol-id="log-in"
      >
        {{ t('auth.login.logIn', undefined, { defaultValue: 'Log in' }) }}
      </RouterLink>
      <RouterLink
        to="/signup"
        :class="cm.button({ variant: 'solid', color: 'primary', size: 'sm' })"
        data-mol-id="sign-up"
      >
        {{ t('auth.login.signUp', undefined, { defaultValue: 'Sign up' }) }}
      </RouterLink>
    </div>
  </template>
  <div v-else :class="cm.flex({ direction: 'row', align: 'center', gap: 'sm' })">
    <span
      v-if="displayName"
      :class="cm.cn(cm.textSize('sm'), cm.textMuted)"
      data-mol-id="user-display-name"
    >
      {{ displayName }}
    </span>
    <Button
      variant="outline"
      size="sm"
      data-mol-id="log-out"
      :disabled="loggingOut"
      @click="void handleLogout()"
    >
      {{ t('userMenu.logOut', undefined, { defaultValue: 'Log out' }) }}
    </Button>
  </div>
</template>
{{/feature}}
