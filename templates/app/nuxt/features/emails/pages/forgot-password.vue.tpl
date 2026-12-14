<script setup lang="ts">
import { computed, ref } from 'vue'

import { getClassMap } from '@molecule/app-ui'
import { Button, Form } from '@molecule/app-ui-vue'
import { Link as AppLink, usePasswordReset, useTranslation } from '@molecule/app-vue'

import { FloatingInput } from '../components/FloatingInput.js'
import { Icon } from '../components/Icon.js'

const cm = getClassMap()
const { t } = useTranslation()
const { requestStatus, requestReset } = usePasswordReset()
const email = ref('')
const submitted = ref(false)
const message = ref('')

const isSubmitting = computed(() => requestStatus.value === 'pending')

async function handleSubmit(): Promise<void> {
  await requestReset({ email: email.value })
  message.value = t('auth.forgotPassword.success')
  submitted.value = true
}
</script>

<template>
  <section :class="cm.authPageBody">
    <div :class="cm.authFormWrapper">
      <h1 :class="cm.cn(cm.pageHeaderTitle, cm.authField)">{{ t('auth.login.forgotPassword') }}</h1>
      <template v-if="!submitted">
        <Form @form-submit="handleSubmit">
          <div :class="cm.authField">
            <FloatingInput
              id="forgot-email"
              name="email"
              :value="email"
              type="email"
              autocomplete="email"
              required
              :placeholder="t('auth.forgotPassword.email')"
              @value-change="email = $event"
            />
          </div>
          <div :class="cm.authButtonRow">
            <AppLink
              v-if="!isSubmitting"
              to="/login"
              :class="
                cm.cn(
                  cm.button({ variant: 'solid', color: 'secondary', size: 'lg' }),
                  cm.authBackButton,
                )
              "
              :aria-label="t('common.goBack')"
            >
              <Icon name="arrow-left" :size="25" />
            </AppLink>
            <Button
              type="submit"
              size="lg"
              color="primary"
              :class="isSubmitting ? cm.authLoginSubmitFull : cm.authSubmitButton"
              :disabled="isSubmitting"
            >
              {{ isSubmitting ? t('auth.forgotPassword.submitting') : t('common.submit') }}
            </Button>
          </div>
        </Form>
      </template>
      <template v-else>
        <p :class="cm.authField">{{ message }}</p>
        <div :class="cm.authButtonRow">
          <AppLink
            to="/login"
            :class="
              cm.cn(
                cm.button({ variant: 'solid', color: 'secondary', size: 'lg' }),
                cm.authBackButton,
              )
            "
            :aria-label="t('common.goBack')"
          >
            <Icon name="arrow-left" :size="25" />
          </AppLink>
          <AppLink
            to="/reset-password"
            :class="
              cm.cn(
                cm.button({ variant: 'solid', color: 'primary', size: 'lg' }),
                cm.authSubmitButton,
              )
            "
          >
            {{ t('common.continue') }}
            <Icon name="arrow-right" :size="20" :class="cm.authArrowIcon" />
          </AppLink>
        </div>
      </template>
    </div>
  </section>
</template>
