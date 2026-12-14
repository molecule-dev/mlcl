import { A, useLocation, useNavigate } from '@solidjs/router'
import { createEffect, createSignal, Show } from 'solid-js'

import { useAuth, useLogin, useTranslation } from '@molecule/app-solid'
import { getClassMap } from '@molecule/app-ui'
import { Button, Flex, Form } from '@molecule/app-ui-solid'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { getSafeRedirectFrom } from '../components/AuthGuard.js'
import { FloatingInput } from '../components/FloatingInput.js'
{{#feature oauth}}
import { OAuthButtons } from '../components/OAuthButtons.js'
{{/feature}}
{{#feature footer}}
import { Footer } from '../components/Footer.js'
{{/feature}}
import { ThemeToggle } from '../components/ThemeToggle.js'

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (): string => getSafeRedirectFrom(location.state)
  const { status, login } = useLogin()
  const { isAuthenticated } = useAuth()
  const [email, setEmail] = createSignal('')
  const [password, setPassword] = createSignal('')
{{#feature two-factor}}
  const [twoFactorToken, setTwoFactorToken] = createSignal('')
  const [twoFactorRequired, setTwoFactorRequired] = createSignal(false)
{{/feature}}

  // Route into the app whenever a session exists — covers the OAuth callback
  // completing on this page (its exchange sets auth state without a submit)
  // and an already-authenticated user landing on /login directly.
  createEffect(() => {
    if (isAuthenticated()) navigate(from(), { replace: true })
  })

  const handleSubmit = async () => {
{{#feature two-factor}}
    // Progressive 2FA disclosure: only reveal the authenticator code field when
    // the server challenges this account with `twoFactorRequired`.
    const token = twoFactorToken().trim()
    const result = await login({
      email: email(),
      password: password(),
      ...(token ? { twoFactorToken: token } : {}),
    })
    if (result.twoFactorRequired) {
      setTwoFactorRequired(true)
      return
    }
{{/feature}}
{{^feature two-factor}}
    await login({ email: email(), password: password() })
{{/feature}}
    navigate(from(), { replace: true })
  }

  const isLoggingIn = (): boolean => status() === 'pending'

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
          <h1 class={cm.cn(cm.pageHeaderTitle, cm.authField)}>{t('auth.login.logIn')}</h1>
          {/* A rejected submit (bad credentials, a server failure) renders the
              failure list inside the shared `Form`; a new submit clears it. */}
          <Form onFormSubmit={handleSubmit}>
            <div class={cm.authField}>
              <FloatingInput
                id="login-email"
                name="email"
                type="email"
                value={email()}
                onValueChange={setEmail}
                autocomplete="email"
                required
                placeholder={t('auth.login.email')}
              />
            </div>
            <div class={cm.authField}>
              <FloatingInput
                id="login-password"
                name="password"
                type="password"
                value={password()}
                onValueChange={setPassword}
                autocomplete="current-password"
                required
                placeholder={t('auth.login.password')}
              />
            </div>
{{#feature two-factor}}
            <Show when={twoFactorRequired()}>
              <div class={cm.authField}>
                <FloatingInput
                  id="login-two-factor"
                  name="twoFactorToken"
                  type="text"
                  inputMode="numeric"
                  value={twoFactorToken()}
                  onValueChange={setTwoFactorToken}
                  autocomplete="one-time-code"
                  required
                  placeholder={t('auth.login.twoFactor')}
                />
              </div>
              <div class={cm.authFormError} role="alert">
                {t('user.error.tokenRequired', undefined, {
                  defaultValue: 'Token is required.',
                })}
              </div>
            </Show>
{{/feature}}
            <div class={cm.authButtonRow}>
              <Show when={!isLoggingIn()}>
                <A
                  href="/signup"
                  state={location.state}
                  class={cm.cn(
                    cm.button({ variant: 'solid', color: 'primary', size: 'lg' }),
                    cm.authLoginSignup,
                  )}
                >
                  {t('auth.login.signUp')}
                </A>
              </Show>
              <Button
                type="submit"
                size="lg"
                color="success"
                className={isLoggingIn() ? cm.authLoginSubmitFull : cm.authLoginSubmit}
                disabled={isLoggingIn()}
              >
                {isLoggingIn() ? t('auth.login.loggingIn') : t('auth.login.logIn')}
              </Button>
            </div>
          </Form>
{{#feature emails}}
          <div class={cm.authAfterSubmit}>
            <A href="/forgot-password" class={cm.forgotPasswordLink}>
              {t('auth.login.forgotPassword')}
            </A>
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
  )
}
