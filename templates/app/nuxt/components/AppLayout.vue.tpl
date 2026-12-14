<script setup lang="ts">
import { AppShellLayout } from '@molecule/app-shell-layout-vue'
import { useTranslation } from '@molecule/app-vue'

{{#feature footer}}
import Footer from './Footer.vue'
{{/feature}}
import Header from './Header.vue'

const { t } = useTranslation()
</script>

<template>
  <a href="#main-content" class="mol-skip-link">
    {{ t('common.skipToContent', undefined, { defaultValue: 'Skip to content' }) }}
  </a>
  <AppShellLayout>
    <template #header>
      <Header />
    </template>
{{#feature footer}}
    <template #footer>
      <Footer />
    </template>
{{/feature}}
    <div id="main-content" tabindex="-1">
      <slot />
    </div>
  </AppShellLayout>
</template>
