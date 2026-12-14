import { A, useNavigate, useSearchParams } from '@solidjs/router'
import { createSignal, Show } from 'solid-js'

import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-solid'
import { getClassMap } from '@molecule/app-ui'
import { Button, Flex, Form } from '@molecule/app-ui-solid'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { FloatingInput } from '../components/FloatingInput.js'
{{#feature footer}}
import { Footer } from '../components/Footer.js'
{{/feature}}
import { Icon } from '../components/Icon.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { confirmStatus, confirmReset } = usePasswordReset()
  const { status: loginStatus, login } = useLogin()

  // `searchParams.get()` answers the first value; the router's record can hold
  // the repeated query's array, so take its head the same way.
  const param = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || ''
  const [token, setToken] = createSignal(param(searchParams.token))
  const [email, setEmail] = createSignal(param(searchParams.email))
  const [password, setPassword] = createSignal('')
{{#feature two-factor}}
  const [twoFactorToken, setTwoFactorToken] = createSignal('')
{{/feature}}

  const isLoggingIn = (): boolean => confirmStatus() === 'pending' || loginStatus() === 'pending'

  const handleSubmit = async () => {
    await confirmReset({ token: token(), password: password() })
{{#feature two-factor}}
    const code = twoFactorToken().trim()
    const result = await login({
      email: email(),
      password: password(),
      ...(code ? { twoFactorToken: code } : {}),
    })
    // An account with two-factor on and no code typed signs in on the login page, which asks for it.
    navigate(result.twoFactorRequired ? '/login' : '/', { replace: true })
{{/feature}}
{{^feature two-factor}}
    await login({ email: email(), password: password() })
    navigate('/', { replace: true })
{{/feature}}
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
          <h1 class={cm.cn(cm.pageHeaderTitle, cm.authField)}>{t('auth.resetPassword.submit')}</h1>
          <Form onFormSubmit={handleSubmit}>
            <div class={cm.authField}>
              <FloatingInput
                id="reset-password-email"
                name="email"
                type="email"
                value={email()}
                onValueChange={setEmail}
                autocomplete="email"
                required
                placeholder={t('auth.resetPassword.email')}
              />
            </div>
            <div class={cm.authField}>
              <FloatingInput
                id="reset-password-token"
                name="token"
                type="text"
                value={token()}
                onValueChange={setToken}
                autocomplete="one-time-code"
                required
                placeholder={t('auth.resetPassword.token')}
              />
            </div>
            <div class={cm.authField}>
              <FloatingInput
                id="reset-password-new"
                name="password"
                type="password"
                value={password()}
                onValueChange={setPassword}
                autocomplete="new-password"
                minLength={8}
                aria-describedby="reset-password-hint"
                required
                placeholder={t('auth.resetPassword.newPassword')}
              />
              <p id="reset-password-hint" class={cm.textMuted}>
                {t(
                  'forms.minLength',
                  { minLength: 8 },
                  { defaultValue: 'Must be at least 8 characters' },
                )}
              </p>
            </div>
{{#feature two-factor}}
            <div class={cm.authField}>
              <FloatingInput
                id="reset-password-two-factor"
                name="twoFactorToken"
                type="text"
                inputMode="numeric"
                value={twoFactorToken()}
                onValueChange={setTwoFactorToken}
                autocomplete="one-time-code"
                placeholder={t('auth.resetPassword.twoFactor')}
              />
            </div>
{{/feature}}
            <div class={cm.authButtonRow}>
              <Show when={!isLoggingIn()}>
                <A
                  href="/login"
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
                color="success"
                className={isLoggingIn() ? cm.authLoginSubmitFull : cm.authSubmitButton}
                disabled={isLoggingIn()}
              >
                {isLoggingIn() ? t('auth.resetPassword.loggingIn') : t('auth.resetPassword.submit')}
              </Button>
            </div>
          </Form>
        </div>
      </main>
{{#feature footer}}
      <Footer />
{{/feature}}
    </div>
  )
}
