import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useAuth, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Button, Flex } from '@molecule/app-ui-react'

import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { FloatingInput } from '../components/FloatingInput.js'
import { Footer } from '../components/Footer.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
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
      : '/dashboard'
  const { isAuthenticated } = useAuth()
  const { status, error, login } = useLogin()
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [password, setPassword] = useState('')
  const [twoFactorToken, setTwoFactorToken] = useState('')
  const [twoFactorRequired, setTwoFactorRequired] = useState(false)

  useEffect(() => {
    if (isAuthenticated) navigate(from, { replace: true })
  }, [isAuthenticated, navigate, from])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const result = await login({
        email,
        password,
        ...(twoFactorToken.trim() ? { twoFactorToken: twoFactorToken.trim() } : {}),
      })
      if (result.twoFactorRequired) {
        setTwoFactorRequired(true)
        return
      }
      clearAuthForm()
      navigate(from, { replace: true })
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
            <Link to="/" className={cm.flex({ align: 'center', gap: 'xs' })}>
              <BrandWordmark as="span" size="sm" />
            </Link>
            <ThemeToggle />
          </Flex>
        </div>
      </header>
      <main className={cm.authPageBody}>
        <div className={cm.authFormWrapper}>
          <div className={cm.cn(cm.sp('mb', 6))}>
            <AuthBrandHeader />
          </div>
          <form onSubmit={handleSubmit}>
            <div className={cm.authField}>
              <FloatingInput
                id="login-email"
                name="email"
                type="email"
                value={email}
                onChange={({ currentTarget }) => {
                  if (currentTarget instanceof HTMLInputElement) setEmail(currentTarget.value)
                }}
                autoComplete="email"
                required
                placeholder={t('auth.login.email')}
              />
            </div>
            <div className={cm.authField}>
              <FloatingInput
                id="login-password"
                name="password"
                type="password"
                value={password}
                onChange={({ currentTarget }) => {
                  if (currentTarget instanceof HTMLInputElement) setPassword(currentTarget.value)
                }}
                autoComplete="current-password"
                required
                placeholder={t('auth.login.password')}
              />
            </div>
            {twoFactorRequired && (
              <>
                <div className={cm.authField}>
                  <FloatingInput
                    id="login-two-factor"
                    name="twoFactorToken"
                    type="text"
                    pattern="[0-9]*"
                    value={twoFactorToken}
                    onChange={({ currentTarget }) => {
                      if (currentTarget instanceof HTMLInputElement)
                        setTwoFactorToken(currentTarget.value)
                    }}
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
                {error.message}
              </div>
            )}
          </form>
          <div className={cm.authAfterSubmit}>
            <Link to="/forgot-password" className={cm.forgotPasswordLink}>
              {t('auth.login.forgotPassword')}
            </Link>
          </div>
          <OAuthButtons />
        </div>
      </main>
      <Footer />
    </div>
  )
}
