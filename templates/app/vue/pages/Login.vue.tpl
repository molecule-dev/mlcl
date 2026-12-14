<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { getClassMap } from '@molecule/app-ui'
import { Button, Flex, Form } from '@molecule/app-ui-vue'
import {
  Link as AppLink,
  useAuth,
  useLocation,
  useLogin,
  useRouter,
  useTranslation,
} from '@molecule/app-vue'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { getSafeRedirectFrom } from '../components/AuthGuard.js'
import { FloatingInput } from '../components/FloatingInput.js'
{{#feature footer}}
import Footer from '../components/Footer.vue'
{{/feature}}
{{#feature oauth}}
import OAuthButtons from '../components/OAuthButtons.vue'
{{/feature}}
import { ThemeToggle } from '../components/ThemeToggle.js'

const cm = getClassMap()
const { t } = useTranslation()
const { navigate } = useRouter()
const location = useLocation()
const from = computed(() => getSafeRedirectFrom(location.value.state))
const redirectState = computed(() =>
  from.value !== '/' ? { from: { pathname: from.value } } : undefined,
)
const { status, login } = useLogin()
const { isAuthenticated } = useAuth()
const email = ref('')
const password = ref('')
{{#feature two-factor}}
const twoFactorToken = ref('')
const twoFactorRequired = ref(false)
{{/feature}}

const isLoggingIn = computed(() => status.value === 'pending')

// Route into the app whenever a session exists — covers the OAuth callback
// completing on this page (its exchange sets auth state without a submit)
// and an already-authenticated user landing on /login directly.
watch(
  [isAuthenticated, from],
  ([authenticated, target]) => {
    if (authenticated) navigate(target, { replace: true })
  },
  { immediate: true },
)

{{#feature two-factor}}
// Progressive 2FA disclosure: only reveal the authenticator code field when
// the server challenges this account with `twoFactorRequired`.
async function handleSubmit(): Promise<void> {
  const result = await login({
    email: email.value,
    password: password.value,
    ...(twoFactorToken.value.trim() ? { twoFactorToken: twoFactorToken.value.trim() } : {}),
  })
  if (result.twoFactorRequired) {
    twoFactorRequired.value = true
    return
  }
  navigate(from.value, { replace: true })
}
{{/feature}}
{{^feature two-factor}}
async function handleSubmit(): Promise<void> {
  await login({ email: email.value, password: password.value })
  navigate(from.value, { replace: true })
}
{{/feature}}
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
        <h1 :class="cm.cn(cm.pageHeaderTitle, cm.authField)">{{ t('auth.login.logIn') }}</h1>
        <!-- A rejected submit renders an accessible server-error list and a new
            submit clears the previous failure; the fieldset is disabled while
            the handler runs (all of that is the shared Form's job). -->
        <Form @form-submit="handleSubmit">
          <div :class="cm.authField">
            <FloatingInput
              id="login-email"
              name="email"
              :value="email"
              type="email"
              autocomplete="email"
              required
              :placeholder="t('auth.login.email')"
              @value-change="email = $event"
            />
          </div>
          <div :class="cm.authField">
            <FloatingInput
              id="login-password"
              name="password"
              :value="password"
              type="password"
              autocomplete="current-password"
              required
              :placeholder="t('auth.login.password')"
              @value-change="password = $event"
            />
          </div>
{{#feature two-factor}}
          <template v-if="twoFactorRequired">
            <div :class="cm.authField">
              <FloatingInput
                id="login-two-factor"
                name="twoFactorToken"
                :value="twoFactorToken"
                type="text"
                inputmode="numeric"
                autocomplete="one-time-code"
                required
                :placeholder="t('auth.login.twoFactor')"
                @value-change="twoFactorToken = $event"
              />
            </div>
            <div :class="cm.authFormError" role="alert">
              {{
                t('user.error.tokenRequired', undefined, {
                  defaultValue: 'Token is required.',
                })
              }}
            </div>
          </template>
{{/feature}}
          <div :class="cm.authButtonRow">
            <AppLink
              v-if="!isLoggingIn"
              to="/signup"
              :state="redirectState"
              :class="
                cm.cn(
                  cm.button({ variant: 'solid', color: 'primary', size: 'lg' }),
                  cm.authLoginSignup,
                )
              "
            >
              {{ t('auth.login.signUp') }}
            </AppLink>
            <Button
              type="submit"
              size="lg"
              color="success"
              :class="isLoggingIn ? cm.authLoginSubmitFull : cm.authLoginSubmit"
              :disabled="isLoggingIn"
            >
              {{ isLoggingIn ? t('auth.login.loggingIn') : t('auth.login.logIn') }}
            </Button>
          </div>
        </Form>
{{#feature emails}}
        <div :class="cm.authAfterSubmit">
          <AppLink to="/forgot-password" :class="cm.forgotPasswordLink">
            {{ t('auth.login.forgotPassword') }}
          </AppLink>
        </div>
{{/feature}}
{{#feature oauth}}
        <OAuthButtons />
{{/feature}}
      </div>
    </main>
{{#feature footer}}
    <Footer />
{{/feature}}
  </div>
</template>
