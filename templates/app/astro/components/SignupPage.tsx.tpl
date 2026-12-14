import { useEffect, useState } from 'react'

import { useAuth, useLocation, useNavigate, useSignup, useTranslation } from '@molecule/app-react'
import { Link } from '@molecule/app-react/link'
import { getClassMap } from '@molecule/app-ui'
import { Button, Form } from '@molecule/app-ui-react'

import { getSafeRedirectFrom } from './AuthGuard.js'
import { FloatingInput } from './FloatingInput.js'
import { Icon } from './Icon.js'
{{#feature oauth}}
import { OAuthButtons } from './OAuthButtons.js'
{{/feature}}
import { AstroPageShell } from './Providers.js'

export function SignupPage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from = getSafeRedirectFrom(location.state)
  const { status, signup } = useSignup()
  const { isAuthenticated } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')

  // Route into the app whenever a session exists — covers the OAuth callback
  // completing on this page (its exchange sets auth state without a submit)
  // and an already-authenticated user landing on /signup directly.
  useEffect(() => {
    if (isAuthenticated) navigate(from, { replace: true })
  }, [isAuthenticated, from, navigate])

  const isSigningUp = status === 'pending'

  const handleSubmit = async () => {
    await signup({ email, password, name: name || undefined })
    navigate(from, { replace: true })
  }

  return (
    <section className={cm.authPageBody}>
      <div className={cm.authFormWrapper}>
        <h1 className={cm.cn(cm.pageHeaderTitle, cm.authField)}>{t('auth.signup.signUp')}</h1>
        {/* Form catches rejected onFormSubmit promises and displays serverErrorMessage in a role="alert" banner. */}
        <Form onFormSubmit={handleSubmit}>
          <div className={cm.authField}>
            <FloatingInput
              id="signup-email"
              name="email"
              type="email"
              value={email}
              onValueChange={setEmail}
              autoComplete="email"
              required
              placeholder={t('auth.signup.email')}
            />
          </div>
          <div className={cm.authField}>
            <FloatingInput
              id="signup-password"
              name="password"
              type="password"
              value={password}
              onValueChange={setPassword}
              autoComplete="new-password"
              minLength={8}
              aria-describedby="signup-password-hint"
              required
              placeholder={t('auth.signup.password')}
            />
            <p id="signup-password-hint" className={cm.textMuted}>
              {t(
                'forms.minLength',
                { minLength: 8 },
                { defaultValue: 'Must be at least 8 characters' },
              )}
            </p>
          </div>
          <div className={cm.authField}>
            <FloatingInput
              id="signup-name"
              name="name"
              type="text"
              value={name}
              onValueChange={setName}
              autoComplete="name"
              placeholder={t('auth.signup.name')}
            />
          </div>
          <div className={cm.authButtonRow}>
            {!isSigningUp && (
              <Link
                to="/login"
                state={location.state}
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
              color="primary"
              className={isSigningUp ? cm.authLoginSubmitFull : cm.authSubmitButton}
              disabled={isSigningUp}
            >
              {isSigningUp ? t('auth.signup.signingUp') : t('auth.signup.signUp')}
            </Button>
          </div>
        </Form>
{{#feature oauth}}
        <OAuthButtons />
{{/feature}}
      </div>
    </section>
  )
}

export function SignupIsland({ initialPath }: { initialPath?: string }) {
  return (
    <AstroPageShell initialPath={initialPath}>
      <SignupPage />
    </AstroPageShell>
  )
}
