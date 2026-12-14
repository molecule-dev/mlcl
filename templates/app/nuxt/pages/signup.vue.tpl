<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { getClassMap } from '@molecule/app-ui'
import { Button, Form } from '@molecule/app-ui-vue'
import {
  Link as AppLink,
  useAuth,
  useLocation,
  useRouter,
  useSignup,
  useTranslation,
} from '@molecule/app-vue'

import { getSafeRedirectFrom } from '../components/AuthGuard.js'
import { FloatingInput } from '../components/FloatingInput.js'
import { Icon } from '../components/Icon.js'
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
const { status, signup } = useSignup()
const { isAuthenticated } = useAuth()
const email = ref('')
const password = ref('')
const name = ref('')

const isSigningUp = computed(() => status.value === 'pending')

// Route into the app whenever a session exists — covers the OAuth callback
// completing on this page (its exchange sets auth state without a submit)
// and an already-authenticated user landing on /signup directly.
watch(
  [isAuthenticated, from],
  ([authenticated, target]) => {
    if (authenticated) navigate(target, { replace: true })
  },
  { immediate: true },
)

async function handleSubmit(): Promise<void> {
  await signup({ email: email.value, password: password.value, name: name.value || undefined })
  navigate(from.value, { replace: true })
}
</script>

<template>
  <section :class="cm.authPageBody">
    <div :class="cm.authFormWrapper">
      <h1 :class="cm.cn(cm.pageHeaderTitle, cm.authField)">{{ t('auth.signup.signUp') }}</h1>
      <!-- A rejected submit renders an accessible server-error list and a new
          submit clears the previous failure; the fieldset is disabled while
          the handler runs (all of that is the shared Form's job). -->
      <Form @form-submit="handleSubmit">
        <div :class="cm.authField">
          <FloatingInput
            id="signup-email"
            name="email"
            :value="email"
            type="email"
            autocomplete="email"
            required
            :placeholder="t('auth.signup.email')"
            @value-change="email = $event"
          />
        </div>
        <div :class="cm.authField">
          <FloatingInput
            id="signup-password"
            name="password"
            :value="password"
            type="password"
            autocomplete="new-password"
            minlength="8"
            aria-describedby="signup-password-hint"
            required
            :placeholder="t('auth.signup.password')"
            @value-change="password = $event"
          />
          <p id="signup-password-hint" :class="cm.textMuted">
            {{
              t(
                'forms.minLength',
                { minLength: 8 },
                { defaultValue: 'Must be at least 8 characters' },
              )
            }}
          </p>
        </div>
        <div :class="cm.authField">
          <FloatingInput
            id="signup-name"
            name="name"
            :value="name"
            type="text"
            autocomplete="name"
            :placeholder="t('auth.signup.name')"
            @value-change="name = $event"
          />
        </div>
        <div :class="cm.authButtonRow">
          <AppLink
            v-if="!isSigningUp"
            to="/login"
            :state="redirectState"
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
            :class="isSigningUp ? cm.authLoginSubmitFull : cm.authSubmitButton"
            :disabled="isSigningUp"
          >
            {{ isSigningUp ? t('auth.signup.signingUp') : t('auth.signup.signUp') }}
          </Button>
        </div>
      </Form>
{{#feature oauth}}
      <OAuthButtons />
{{/feature}}
    </div>
  </section>
</template>
