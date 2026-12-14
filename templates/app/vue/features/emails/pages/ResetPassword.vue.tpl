<script setup lang="ts">
import { computed, ref } from 'vue'

import { getClassMap } from '@molecule/app-ui'
import { Button, Flex, Form } from '@molecule/app-ui-vue'
import {
  Link as AppLink,
  useLogin,
  usePasswordReset,
  useQuery,
  useRouter,
  useTranslation,
} from '@molecule/app-vue'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { FloatingInput } from '../components/FloatingInput.js'
{{#feature footer}}
import Footer from '../components/Footer.vue'
{{/feature}}
import { Icon } from '../components/Icon.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

const cm = getClassMap()
const { t } = useTranslation()
const { navigate } = useRouter()
const query = useQuery()
const { confirmStatus, confirmReset } = usePasswordReset()
const { status: loginStatus, login } = useLogin()

/** The first value of a query parameter, as react-router's searchParams.get did. */
const first = (value: string | string[] | undefined): string =>
  Array.isArray(value) ? (value[0] ?? '') : (value ?? '')

const token = ref(first(query.value.token))
const email = ref(first(query.value.email))
const password = ref('')
{{#feature two-factor}}
const twoFactorToken = ref('')
{{/feature}}

const isLoggingIn = computed(
  () => confirmStatus.value === 'pending' || loginStatus.value === 'pending',
)

async function handleSubmit(): Promise<void> {
  await confirmReset({ token: token.value, password: password.value })
{{#feature two-factor}}
  const result = await login({
    email: email.value,
    password: password.value,
    ...(twoFactorToken.value.trim() ? { twoFactorToken: twoFactorToken.value.trim() } : {}),
  })
  // An account with two-factor on and no code typed signs in on the login page, which asks for it.
  navigate(result.twoFactorRequired ? '/login' : '/', { replace: true })
{{/feature}}
{{^feature two-factor}}
  await login({ email: email.value, password: password.value })
  navigate('/', { replace: true })
{{/feature}}
}
</script>

<template>
  <div :class="cm.cn(cm.page, cm.flex({ direction: 'col' }))">
    <header :class="cm.cn(cm.headerBar, cm.headerFixed)">
      <div :class="cm.authHeaderInner">
        <Flex align="center" justify="between" :class="cm.h('full')">
          <Flex align="center" gap="xs">
            <img
              src="/logo.svg"
              :width="LOGO_SIZE"
              :height="LOGO_SIZE"
              alt=""
              :class="cm.logoIcon"
            />
            <span :class="cm.logoText">{{ APP_NAME }}</span>
          </Flex>
          <ThemeToggle />
        </Flex>
      </div>
    </header>
    <main :class="cm.authPageBody">
      <div :class="cm.authFormWrapper">
        <h1 :class="cm.cn(cm.pageHeaderTitle, cm.authField)">
          {{ t('auth.resetPassword.submit') }}
        </h1>
        <Form @form-submit="handleSubmit">
          <div :class="cm.authField">
            <FloatingInput
              id="reset-password-email"
              name="email"
              :value="email"
              type="email"
              autocomplete="email"
              required
              :placeholder="t('auth.resetPassword.email')"
              @value-change="email = $event"
            />
          </div>
          <div :class="cm.authField">
            <FloatingInput
              id="reset-password-token"
              name="token"
              :value="token"
              type="text"
              autocomplete="one-time-code"
              required
              :placeholder="t('auth.resetPassword.token')"
              @value-change="token = $event"
            />
          </div>
          <div :class="cm.authField">
            <FloatingInput
              id="reset-password-new"
              name="password"
              :value="password"
              type="password"
              autocomplete="new-password"
              minlength="8"
              aria-describedby="reset-password-hint"
              required
              :placeholder="t('auth.resetPassword.newPassword')"
              @value-change="password = $event"
            />
            <p id="reset-password-hint" :class="cm.textMuted">
              {{
                t(
                  'forms.minLength',
                  { minLength: 8 },
                  { defaultValue: 'Must be at least 8 characters' },
                )
              }}
            </p>
          </div>
{{#feature two-factor}}
          <div :class="cm.authField">
            <FloatingInput
              id="reset-password-two-factor"
              name="twoFactorToken"
              :value="twoFactorToken"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              :placeholder="t('auth.resetPassword.twoFactor')"
              @value-change="twoFactorToken = $event"
            />
          </div>
{{/feature}}
          <div :class="cm.authButtonRow">
            <AppLink
              v-if="!isLoggingIn"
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
              color="success"
              :class="isLoggingIn ? cm.authLoginSubmitFull : cm.authSubmitButton"
              :disabled="isLoggingIn"
            >
              {{ isLoggingIn ? t('auth.resetPassword.loggingIn') : t('auth.resetPassword.submit') }}
            </Button>
          </div>
        </Form>
      </div>
    </main>
{{#feature footer}}
    <Footer />
{{/feature}}
  </div>
</template>
