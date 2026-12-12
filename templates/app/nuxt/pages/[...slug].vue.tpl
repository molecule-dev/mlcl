<script setup lang="ts">
import { getClassMap } from '@molecule/app-ui'
import { Link, useTranslation } from '@molecule/app-vue'

const cm = getClassMap()
const { t } = useTranslation()
</script>

<template>
  <section :class="cm.cn(cm.textCenter, cm.sp('py', 12))">
    <h1 :class="cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.sp('mb', 4))">
      {{ t('notFound.title', undefined, { defaultValue: 'Page not found' }) }}
    </h1>
    <Link to="/" :class="cm.link">
      {{ t('common.goBack', undefined, { defaultValue: 'Go back' }) }}
    </Link>
  </section>
</template>
