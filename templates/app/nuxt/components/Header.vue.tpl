<script setup lang="ts">
import { computed } from 'vue'

import { AppHeader, type AppHeaderNavigation } from '@molecule/app-header-vue'
import { useAuth, useLocation, useTranslation } from '@molecule/app-vue'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import UserMenu from './UserMenu.vue'

const location = useLocation()
const { isAuthenticated } = useAuth()
const { t } = useTranslation()

const navigation = computed<AppHeaderNavigation | undefined>(() => {
  if (!isAuthenticated.value) return undefined
  const dashboardLink = {
    children: t('nav.dashboard', undefined, { defaultValue: 'Dashboard' }),
    'aria-current': location.value.pathname === '/' ? 'page' : undefined,
  }
  return {
    label: t('appShell.primaryNav', undefined, { defaultValue: 'Primary' }),
    links: {
      '/': dashboardLink,
    },
  }
})
</script>

<template>
  <AppHeader :app-name="APP_NAME" :logo-size="LOGO_SIZE" :navigation="navigation">
    <template #userMenu>
      <UserMenu />
    </template>
  </AppHeader>
</template>
