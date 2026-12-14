import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { serverErrorMessage } from '@molecule/app-http'
import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { Button, Flex, FormArea } from '@molecule/app-ui-react-native'
import { getClassMap } from '@molecule/app-ui'
import { Icon } from '../components/Icon.js'
import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { FloatingInput } from '../components/FloatingInput.js'
import { Footer } from '../components/Footer.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const { status: loginStatus, error: loginError, login } = useLogin()

  const [token, setToken] = useState(searchParams.get('token') || '')
  const [email, setEmail] = useState(searchParams.get('email') || '')
  const [password, setPassword] = useState('')
{{#feature two-factor}}
  const [twoFactorToken, setTwoFactorToken] = useState('')
{{/feature}}

  const isLoggingIn = confirmStatus === 'pending' || loginStatus === 'pending'
  const submitError = confirmError ?? loginError

  const handleSubmit = async () => {
    try {
      await confirmReset({ token, password })
{{#feature two-factor}}
      const result = await login({
        email,
        password,
        ...(twoFactorToken.trim() ? { twoFactorToken: twoFactorToken.trim() } : {}),
      })
      // An account with two-factor on and no code typed signs in on the login page, which asks for it.
      navigate(result.twoFactorRequired ? '/login' : '/', { replace: true })
{{/feature}}
{{^feature two-factor}}
      await login({ email, password })
      navigate('/', { replace: true })
{{/feature}}
    } catch (_error) {
      // Error tracked in hook state
    }
  }

  return (
    <div className={cm.cn(cm.page, cm.flex({ direction: 'col' }))}>
      <header className={cm.cn(cm.headerBar, cm.headerFixed)}>
        <div className={cm.authHeaderInner}>
          <Flex align="center" justify="between" className={cm.h('full')}>
            <Flex align="center" gap="xs">
              <img
                src="/logo.svg"
                width={LOGO_SIZE}
                height={LOGO_SIZE}
                alt=""
                className={cm.logoIcon}
              />
              <span className={cm.logoText}>{APP_NAME}</span>
            </Flex>
            <ThemeToggle />
          </Flex>
        </div>
      </header>
      <main className={cm.authPageBody}>
        <div className={cm.authFormWrapper}>
          <h1 className={cm.cn(cm.pageHeaderTitle, cm.authField)}>
            {t('auth.resetPassword.submit')}
          </h1>
          <FormArea as="form" onSubmit={handleSubmit}>
            <div className={cm.authField}>
              <FloatingInput
                id="reset-password-email"
                type="email"
                name="email"
                value={email}
                onValueChange={setEmail}
                autoComplete="email"
                required
                placeholder={t('auth.resetPassword.email')}
              />
            </div>
            <div className={cm.authField}>
              <FloatingInput
                id="reset-password-token"
                type="text"
                name="token"
                value={token}
                onValueChange={setToken}
                autoComplete="one-time-code"
                required
                placeholder={t('auth.resetPassword.token')}
              />
            </div>
            <div className={cm.authField}>
              <FloatingInput
                id="reset-password-new"
                type="password"
                name="password"
                value={password}
                onValueChange={setPassword}
                autoComplete="new-password"
                minLength={8}
                aria-describedby="reset-password-hint"
                required
                placeholder={t('auth.resetPassword.newPassword')}
              />
              <p id="reset-password-hint" className={cm.textMuted}>
                {t(
                  'forms.minLength',
                  { minLength: 8 },
                  { defaultValue: 'Must be at least 8 characters' },
                )}
              </p>
            </div>
{{#feature two-factor}}
            <div className={cm.authField}>
              <FloatingInput
                id="reset-password-two-factor"
                type="text"
                pattern="[0-9]*"
                name="twoFactorToken"
                value={twoFactorToken}
                onValueChange={setTwoFactorToken}
                autoComplete="one-time-code"
                placeholder={t('auth.resetPassword.twoFactor')}
              />
            </div>
{{/feature}}
            <div className={cm.authButtonRow}>
              {!isLoggingIn && (
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.button({ variant: 'solid', color: 'secondary', size: 'lg' }),
                    cm.authBackButton,
                  )}
                  aria-label={t('common.goBack')}
                >
                  <Icon name="arrow-left" size={25} />
                </Link>
              )}
              <Button
                type="submit"
                size="lg"
                color="success"
                className={isLoggingIn ? cm.authLoginSubmitFull : cm.authSubmitButton}
                disabled={isLoggingIn}
              >
                {isLoggingIn ? t('auth.resetPassword.loggingIn') : t('auth.resetPassword.submit')}
              </Button>
            </div>
          </FormArea>
          {submitError && (
            <div className={cm.authFormError} role="alert">
              {serverErrorMessage(submitError) ??
                t('auth.error.requestFailed', {}, { defaultValue: 'Request failed' })}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
