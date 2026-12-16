{{#feature auth}}
<script setup lang="ts">
// Entry-point providers (plugins/molecule.ts) and access boundary, kept separate
// from page routes. The access policy lives in components/AuthGuard.ts.
//
// Client hydration gate: SSR renders the shell placeholder without reading
// browser-only theme/storage/auth state so server and client HTML always match
// with zero hydration warnings and zero cross-request auth singleton leakage.
// Once mounted in the browser, `initializeAuth()` restores any cookie/token
// session and `SessionReady` + `RouteAccess` reveal the routed layout and page.
import { onMounted, ref } from 'vue'

import { SessionReady } from '@molecule/app-vue'

import { RouteAccess } from './components/AuthGuard.js'
import { initializeAuth } from './main.js'

const hydrated = ref(false)

onMounted(() => {
  hydrated.value = true
  initializeAuth()
})
</script>

<template>
  <div v-if="!hydrated" data-mol-id="nuxt-shell" />
  <SessionReady v-else>
    <RouteAccess>
      <NuxtLayout>
        <NuxtPage />
      </NuxtLayout>
    </RouteAccess>
  </SessionReady>
</template>
{{/feature}}
{{^feature auth}}
<script setup lang="ts">
// Client hydration gate: SSR renders the shell placeholder without reading
// browser-only theme/storage state so server and client HTML always match
// with zero hydration warnings.
import { onMounted, ref } from 'vue'

const hydrated = ref(false)

onMounted(() => {
  hydrated.value = true
})
</script>

<template>
  <div v-if="!hydrated" data-mol-id="nuxt-shell" />
  <NuxtLayout v-else>
    <NuxtPage />
  </NuxtLayout>
</template>
{{/feature}}
