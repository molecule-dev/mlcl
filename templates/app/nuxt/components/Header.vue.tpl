<script setup lang="ts">
import { computed } from 'vue'

import { AppHeader, type AppHeaderNavigation } from '@molecule/app-header-vue'
{{#feature auth}}
import { useAuth, useLocation, useTranslation } from '@molecule/app-vue'
{{/feature}}
{{^feature auth}}
import { useLocation, useTranslation } from '@molecule/app-vue'
{{/feature}}

import { APP_NAME, LOGO_SIZE } from '../branding.js'
{{#feature auth}}
import UserMenu from './UserMenu.vue'
{{/feature}}

const location = useLocation()
{{#feature auth}}
const { isAuthenticated } = useAuth()
{{/feature}}
const { t } = useTranslation()

const navigation = computed<AppHeaderNavigation | undefined>(() => {
{{#feature auth}}
  if (!isAuthenticated.value) return undefined
{{/feature}}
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

{{#feature auth}}
<template>
  <AppHeader :app-name="APP_NAME" :logo-size="LOGO_SIZE" :navigation="navigation">
    <template #userMenu>
      <UserMenu />
    </template>
  </AppHeader>
</template>
{{/feature}}
{{^feature auth}}
<template>
  <AppHeader :app-name="APP_NAME" :logo-size="LOGO_SIZE" :navigation="navigation" />
</template>
{{/feature}}
