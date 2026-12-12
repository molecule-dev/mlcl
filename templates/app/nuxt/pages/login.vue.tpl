<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { getClassMap } from '@molecule/app-ui'
import { Button, Form } from '@molecule/app-ui-vue'
import {
  Link as AppLink,
  useAuth,
  useLocation,
  useLogin,
  useRouter,
  useTranslation,
} from '@molecule/app-vue'

import { getSafeRedirectFrom } from '../components/AuthGuard.js'
import { FloatingInput } from '../components/FloatingInput.js'
{{#feature oauth}}
import OAuthButtons from '../components/OAuthButtons.vue'
{{/feature}}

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

function handleSignupLinkClick(event: MouseEvent): void {
  if (isLoggingIn.value) event.preventDefault()
}

{{#feature two-factor}}
// The 2FA field is always rendered; only send a token when the user
// typed one (a 2FA-enabled account gets `twoFactorRequired` back and
// stays on this page until a valid code is entered).
async function handleSubmit(): Promise<void> {
  const result = await login({
    email: email.value,
    password: password.value,
    ...(twoFactorToken.value.trim() ? { twoFactorToken: twoFactorToken.value.trim() } : {}),
  })
  if (result.twoFactorRequired) return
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
  <section :class="cm.authPageBody">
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
        <div :class="cm.authField">
          <FloatingInput
            id="login-two-factor"
            name="twoFactorToken"
            :value="twoFactorToken"
            type="number"
            autocomplete="one-time-code"
            :placeholder="t('auth.login.twoFactor')"
            @value-change="twoFactorToken = $event"
          />
        </div>
{{/feature}}
        <div :class="cm.authButtonRow">
          <AppLink
            to="/signup"
            :state="redirectState"
            :class="
              cm.cn(
                cm.button({ variant: 'solid', size: 'lg' }),
                isLoggingIn ? cm.authHidden : cm.authLoginSignup,
              )
            "
            :aria-disabled="isLoggingIn || undefined"
            :tabindex="isLoggingIn ? -1 : undefined"
            @click="handleSignupLinkClick"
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
  </section>
</template>
