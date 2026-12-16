import { A, useLocation, useNavigate } from '@solidjs/router'
import { createEffect, createSignal, Show } from 'solid-js'

import { useAuth, useSignup, useTranslation } from '@molecule/app-solid'
import { getClassMap } from '@molecule/app-ui'
import { Button, Flex, Form } from '@molecule/app-ui-solid'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { getSafeRedirectFrom } from '../components/AuthGuard.js'
import { FloatingInput } from '../components/FloatingInput.js'
{{#feature footer}}
import { Footer } from '../components/Footer.js'
{{/feature}}
import { Icon } from '../components/Icon.js'
{{#feature oauth}}
import { OAuthButtons } from '../components/OAuthButtons.js'
{{/feature}}
import { ThemeToggle } from '../components/ThemeToggle.js'

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (): string => getSafeRedirectFrom(location.state)
  const { status, signup } = useSignup()
  const { isAuthenticated } = useAuth()
  const [email, setEmail] = createSignal('')
  const [password, setPassword] = createSignal('')
  const [name, setName] = createSignal('')

  // Route into the app whenever a session exists — covers the OAuth callback
  // completing on this page (its exchange sets auth state without a submit)
  // and an already-authenticated user landing on /signup directly.
  createEffect(() => {
    if (isAuthenticated()) navigate(from(), { replace: true })
  })

  const isSigningUp = (): boolean => status() === 'pending'

  const handleSubmit = async () => {
    await signup({ email: email(), password: password(), name: name() || undefined })
    navigate(from(), { replace: true })
  }

  return (
    <div class={cm.cn(cm.page, cm.flex({ direction: 'col' }))}>
      <header class={cm.cn(cm.headerBar, cm.headerFixed)}>
        <div class={cm.authHeaderInner}>
          <Flex align="center" justify="between" className={cm.h('full')}>
            <Flex align="center" gap="xs">
              <img
                src="/logo.svg"
                width={LOGO_SIZE}
                height={LOGO_SIZE}
                alt=""
                class={cm.logoIcon}
              />
              <span class={cm.logoText}>{APP_NAME}</span>
            </Flex>
            <ThemeToggle />
          </Flex>
        </div>
      </header>
      <main class={cm.authPageBody}>
        <div class={cm.authFormWrapper}>
          <h1 class={cm.cn(cm.pageHeaderTitle, cm.authField)}>{t('auth.signup.signUp')}</h1>
          {/* A rejected signup renders the failure list inside the shared `Form`;
              a new submit clears it. */}
          <Form onFormSubmit={handleSubmit}>
            <div class={cm.authField}>
              <FloatingInput
                id="signup-email"
                name="email"
                type="email"
                value={email()}
                onValueChange={setEmail}
                autocomplete="email"
                required
                placeholder={t('auth.signup.email')}
              />
            </div>
            <div class={cm.authField}>
              <FloatingInput
                id="signup-password"
                name="password"
                type="password"
                value={password()}
                onValueChange={setPassword}
                autocomplete="new-password"
                minLength={8}
                aria-describedby="signup-password-hint"
                required
                placeholder={t('auth.signup.password')}
              />
              <p id="signup-password-hint" class={cm.textMuted}>
                {t(
                  'forms.minLength',
                  { minLength: 8 },
                  { defaultValue: 'Must be at least 8 characters' },
                )}
              </p>
            </div>
            <div class={cm.authField}>
              <FloatingInput
                id="signup-name"
                name="name"
                type="text"
                value={name()}
                onValueChange={setName}
                autocomplete="name"
                placeholder={t('auth.signup.name')}
              />
            </div>
            <div class={cm.authButtonRow}>
              <Show when={!isSigningUp()}>
                <A
                  href="/login"
                  state={location.state}
                  class={cm.cn(
                    cm.button({ variant: 'solid', color: 'secondary', size: 'lg' }),
                    cm.authBackButton,
                  )}
                  aria-label={t('common.goBack')}
                >
                  <Icon name="arrow-left" size={25} />
                </A>
              </Show>
              <Button
                type="submit"
                size="lg"
                color="primary"
                className={isSigningUp() ? cm.authLoginSubmitFull : cm.authSubmitButton}
                disabled={isSigningUp()}
              >
                {isSigningUp() ? t('auth.signup.signingUp') : t('auth.signup.signUp')}
              </Button>
            </div>
          </Form>
{{#feature oauth}}
          <OAuthButtons />
{{/feature}}
        </div>
      </main>
{{#feature footer}}
      <Footer />
{{/feature}}
    </div>
  )
}
