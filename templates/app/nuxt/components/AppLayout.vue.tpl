<script setup lang="ts">
import { AppShellLayout } from '@molecule/app-shell-layout-vue'

{{#feature footer}}
import Footer from './Footer.vue'
{{/feature}}
import Header from './Header.vue'
</script>

<template>
  <AppShellLayout>
    <template #header>
      <Header />
    </template>
{{#feature footer}}
    <template #footer>
      <Footer />
    </template>
{{/feature}}
    <slot />
  </AppShellLayout>
</template>
