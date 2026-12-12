import { useEffect, useState } from 'react'

import { useAuth, useLocation, useLogin, useNavigate, useTranslation } from '@molecule/app-react'
import { Link } from '@molecule/app-react/link'
import { getClassMap } from '@molecule/app-ui'
import { Button, Form } from '@molecule/app-ui-react'

import { getSafeRedirectFrom } from './AuthGuard.js'
import { FloatingInput } from './FloatingInput.js'
{{#feature oauth}}
import { OAuthButtons } from './OAuthButtons.js'
{{/feature}}
import { AstroPageShell } from './Providers.js'

export function LoginPage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from = getSafeRedirectFrom(location.state)
  const { status, login } = useLogin()
  const { isAuthenticated } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
{{#feature two-factor}}
  const [twoFactorToken, setTwoFactorToken] = useState('')
{{/feature}}

  // Route into the app whenever a session exists — covers the OAuth callback
  // completing on this page (its exchange sets auth state without a submit)
  // and an already-authenticated user landing on /login directly.
  useEffect(() => {
    if (isAuthenticated) navigate(from, { replace: true })
  }, [isAuthenticated, from, navigate])

  const handleSubmit = async () => {
{{#feature two-factor}}
    // The 2FA field is always rendered; only send a token when the user
    // typed one (a 2FA-enabled account gets `twoFactorRequired` back and
    // stays on this page until a valid code is entered).
    const result = await login({
      email,
      password,
      ...(twoFactorToken.trim() ? { twoFactorToken: twoFactorToken.trim() } : {}),
    })
    if (result.twoFactorRequired) return
{{/feature}}
{{^feature two-factor}}
    await login({ email, password })
{{/feature}}
    navigate(from, { replace: true })
  }

  const isLoggingIn = status === 'pending'

  return (
    <section className={cm.authPageBody}>
      <div className={cm.authFormWrapper}>
        <h1 className={cm.cn(cm.pageHeaderTitle, cm.authField)}>{t('auth.login.logIn')}</h1>
        {/* Form catches rejected onFormSubmit promises and displays serverErrorMessage in a role="alert" banner. */}
        <Form onFormSubmit={handleSubmit}>
          <div className={cm.authField}>
            <FloatingInput
              id="login-email"
              name="email"
              type="email"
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
              name="password"
              type="password"
              value={password}
              onValueChange={setPassword}
              autoComplete="current-password"
              required
              placeholder={t('auth.login.password')}
            />
          </div>
{{#feature two-factor}}
          <div className={cm.authField}>
            <FloatingInput
              id="login-two-factor"
              name="twoFactorToken"
              type="number"
              value={twoFactorToken}
              onValueChange={setTwoFactorToken}
              autoComplete="one-time-code"
              placeholder={t('auth.login.twoFactor')}
            />
          </div>
{{/feature}}
          <div className={cm.authButtonRow}>
            <Link
              to="/signup"
              state={location.state}
              className={cm.cn(
                cm.button({ variant: 'solid', size: 'lg' }),
                isLoggingIn ? cm.authHidden : cm.authLoginSignup,
              )}
              aria-disabled={isLoggingIn || undefined}
              tabIndex={isLoggingIn ? -1 : undefined}
              onClick={(event) => {
                if (isLoggingIn) event.preventDefault()
              }}
            >
              {t('auth.login.signUp')}
            </Link>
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
        </Form>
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
    </section>
  )
}

export function LoginIsland({ initialPath }: { initialPath?: string }) {
  return (
    <AstroPageShell initialPath={initialPath}>
      <LoginPage />
    </AstroPageShell>
  )
}
