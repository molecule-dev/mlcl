import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router'
import { useAuth, useLogin, useTranslation } from '@molecule/app-react'
import { Button, Form } from '@molecule/app-ui-react'
import { getClassMap } from '@molecule/app-ui'
import { FloatingInput } from '../components/FloatingInput.js'
{{#feature oauth}}
import { OAuthButtons } from '../components/OAuthButtons.js'
{{/feature}}

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const rawFrom = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname
  const from = rawFrom && rawFrom.startsWith('/') && !rawFrom.startsWith('//') ? rawFrom : '/'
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
      {/* Screen-reader-only page heading — every page needs exactly one h1
            (axe page-has-heading-one); the visual design has no heading. */}
      <h1 className={cm.srOnly}>{t('auth.login.logIn')}</h1>
      <div className={cm.authFormWrapper}>
        {/* Form catches rejected onFormSubmit promises and displays serverErrorMessage in a role="alert" banner. */}
        <Form onFormSubmit={handleSubmit}>
          <div className={cm.authField}>
            <FloatingInput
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
{{#feature two-factor}}
          <div className={cm.authField}>
            <FloatingInput
              type="number"
              value={twoFactorToken}
              onChange={({ currentTarget }) => {
                if (currentTarget instanceof HTMLInputElement)
                  setTwoFactorToken(currentTarget.value)
              }}
              autoComplete="one-time-code"
              placeholder={t('auth.login.twoFactor')}
            />
          </div>
{{/feature}}
          <div className={cm.authButtonRow}>
            <Button
              type="button"
              size="lg"
              className={isLoggingIn ? cm.authHidden : cm.authLoginSignup}
              disabled={isLoggingIn}
              onClick={() => navigate('/signup')}
            >
              {t('auth.login.signUp')}
            </Button>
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
          <button
            type="button"
            onClick={() => navigate('/forgot-password')}
            className={cm.forgotPasswordLink}
          >
            {t('auth.login.forgotPassword')}
          </button>
        </div>
{{/feature}}
{{#feature oauth}}
        <OAuthButtons />
{{/feature}}
      </div>
    </section>
  )
}
