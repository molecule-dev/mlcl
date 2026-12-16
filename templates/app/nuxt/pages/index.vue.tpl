<script setup lang="ts">
/**
 * A page: one component per route, auto-registered by Nuxt file-based routing.
 *
 * Load data with `useQuery` from `@molecule/app-query-vue` (add `@molecule/app-query` and a
 * bond such as `@molecule/app-query-memory`, which the scaffold's `src/bonds/` wires), not with a
 * hand-written watcher + `fetch`.
 */
{{#feature auth}}
import type { UserProfile } from '@molecule/app-auth'
import { getClassMap } from '@molecule/app-ui'
import { useAuth, useTranslation } from '@molecule/app-vue'
{{/feature}}
{{^feature auth}}
import { getClassMap } from '@molecule/app-ui'
import { useTranslation } from '@molecule/app-vue'
{{/feature}}

const { t } = useTranslation()
const cm = getClassMap()
{{#feature auth}}
const { user } = useAuth<UserProfile>()
{{/feature}}
</script>

<template>
  <div :class="cm.cn(cm.textCenter, cm.sp('py', 12))">
    <h1 :class="cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))">
{{#feature auth}}
      {{ t('home.greeting') }}{{ user?.name || user?.email || t('home.world') }}!
{{/feature}}
{{^feature auth}}
      {{ t('home.greeting') }}{{ t('home.world') }}!
{{/feature}}
    </h1>
  </div>
</template>
