import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useAuth, useSignup, useTranslation } from '@molecule/app-react'
import { Button, Form } from '@molecule/app-ui-react'
import { getClassMap } from '@molecule/app-ui'
import { Icon } from '../components/Icon.js'
import { FloatingInput } from '../components/FloatingInput.js'
{{#feature oauth}}
import { OAuthButtons } from '../components/OAuthButtons.js'
{{/feature}}

function readRedirectFrom(state: unknown): string | undefined {
  if (!state || typeof state !== 'object' || !('from' in state)) return undefined
  const fromValue = state.from
  if (typeof fromValue === 'string') return fromValue
  if (fromValue && typeof fromValue === 'object' && 'pathname' in fromValue) {
    return typeof fromValue.pathname === 'string' ? fromValue.pathname : undefined
  }
  return undefined
}

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const rawFrom = readRedirectFrom(location.state)
  const from =
    rawFrom && rawFrom.startsWith('/') && !rawFrom.startsWith('//') && !rawFrom.includes('\\')
      ? rawFrom
      : '/'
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
              type="text"
              value={name}
              onValueChange={setName}
              autoComplete="name"
              placeholder={t('auth.signup.name')}
            />
          </div>
          <div className={cm.authButtonRow}>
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
            <Button
              type="submit"
              size="lg"
              color="success"
              className={cm.authSubmitButton}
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
