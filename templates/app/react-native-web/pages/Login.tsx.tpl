import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { serverErrorMessage } from '@molecule/app-http'
import { useAuth, useLogin, useTranslation } from '@molecule/app-react'
import { Button, Flex, FormArea } from '@molecule/app-ui-react-native'
import { getClassMap } from '@molecule/app-ui'
import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { FloatingInput } from '../components/FloatingInput.js'
{{#feature oauth}}
import { OAuthButtons } from '../components/OAuthButtons.js'
{{/feature}}
import { Footer } from '../components/Footer.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const rawFrom = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname
  const from =
    rawFrom && rawFrom.startsWith('/') && !rawFrom.startsWith('//') && !rawFrom.includes('\\')
      ? rawFrom
      : '/'
  const { isAuthenticated } = useAuth()
  const { status, error, login } = useLogin()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
{{#feature two-factor}}
  const [twoFactorToken, setTwoFactorToken] = useState('')
  const [twoFactorRequired, setTwoFactorRequired] = useState(false)
{{/feature}}

  useEffect(() => {
    if (isAuthenticated) navigate(from, { replace: true })
  }, [isAuthenticated, navigate, from])

  const handleSubmit = async () => {
    try {
{{#feature two-factor}}
      // Progressive 2FA disclosure: only reveal the authenticator code field when
      // the server challenges this account with `twoFactorRequired`.
      const result = await login({
        email,
        password,
        ...(twoFactorToken.trim() ? { twoFactorToken: twoFactorToken.trim() } : {}),
      })
      if (result.twoFactorRequired) {
        setTwoFactorRequired(true)
        return
      }
      navigate(from, { replace: true })
{{/feature}}
{{^feature two-factor}}
      await login({ email, password })
      navigate(from, { replace: true })
{{/feature}}
    } catch (_error) {
      // Error tracked in hook state
    }
  }

  const isLoggingIn = status === 'pending'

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
          <h1 className={cm.cn(cm.pageHeaderTitle, cm.authField)}>{t('auth.login.logIn')}</h1>
          <FormArea as="form" onSubmit={handleSubmit}>
            <div className={cm.authField}>
              <FloatingInput
                id="login-email"
                type="email"
                name="email"
                value={email}
                onValueChange={setEmail}
                autoComplete="email"
                required
                placeholder={t('auth.login.email')}
              />
            </div>
            <div className={cm.authField}>
              <FloatingInput
                id="login-password"
                type="password"
                name="password"
                value={password}
                onValueChange={setPassword}
                autoComplete="current-password"
                required
                placeholder={t('auth.login.password')}
              />
            </div>
{{#feature two-factor}}
            {twoFactorRequired && (
              <>
                <div className={cm.authField}>
                  <FloatingInput
                    id="login-two-factor"
                    type="text"
                    pattern="[0-9]*"
                    name="twoFactorToken"
                    value={twoFactorToken}
                    onValueChange={setTwoFactorToken}
                    autoComplete="one-time-code"
                    required
                    placeholder={t('auth.login.twoFactor')}
                  />
                </div>
                <div className={cm.authFormError} role="alert">
                  {t('user.error.tokenRequired', undefined, {
                    defaultValue: 'Token is required.',
                  })}
                </div>
              </>
            )}
{{/feature}}
            <div className={cm.authButtonRow}>
              {!isLoggingIn && (
                <Link
                  to="/signup"
                  state={location.state}
                  className={cm.cn(
                    cm.button({ variant: 'solid', color: 'primary', size: 'lg' }),
                    cm.authLoginSignup,
                  )}
                >
                  {t('auth.login.signUp')}
                </Link>
              )}
              <Button
                type="submit"
                size="lg"
                color="success"
                className={isLoggingIn ? cm.authLoginSubmitFull : cm.authLoginSubmit}
                disabled={isLoggingIn}
              >
                {isLoggingIn ? t('auth.login.loggingIn') : t('auth.login.logIn')}
              </Button>
            </div>
            {error && (
              <div className={cm.authFormError} role="alert">
                {serverErrorMessage(error) ??
                  t('auth.error.loginFailed', {}, { defaultValue: 'Login failed' })}
              </div>
            )}
          </FormArea>
{{#feature emails}}
          <div className={cm.authAfterSubmit}>
            <Link to="/forgot-password" className={cm.forgotPasswordLink}>
              {t('auth.login.forgotPassword')}
            </Link>
          </div>
{{/feature}}
{{#feature oauth}}
          <OAuthButtons />
{{/feature}}
        </div>
      </main>
      <Footer />
    </div>
  )
}
