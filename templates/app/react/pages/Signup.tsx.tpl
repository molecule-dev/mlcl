import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuth, useSignup, useTranslation } from '@molecule/app-react'
import { Button, Form } from '@molecule/app-ui-react'
import { getClassMap } from '@molecule/app-ui'
import { Icon } from '../components/Icon.js'
import { FloatingInput } from '../components/FloatingInput.js'
{{#feature oauth}}
import { OAuthButtons } from '../components/OAuthButtons.js'
{{/feature}}

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { status, signup } = useSignup()
  const { isAuthenticated } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')

  // Route into the app whenever a session exists — covers the OAuth callback
  // completing on this page (its exchange sets auth state without a submit)
  // and an already-authenticated user landing on /signup directly.
  useEffect(() => {
    if (isAuthenticated) navigate('/', { replace: true })
  }, [isAuthenticated, navigate])

  const isSigningUp = status === 'pending'

  const handleSubmit = async () => {
    await signup({ email, password, name: name || undefined })
    navigate('/', { replace: true })
  }

  return (
    <section className={cm.authPageBody}>
      {/* Screen-reader-only page heading — every page needs exactly one h1
            (axe page-has-heading-one); the visual design has no heading. */}
      <h1 className={cm.srOnly}>{t('auth.signup.signUp')}</h1>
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
              placeholder={t('auth.signup.email')}
            />
          </div>
          <div className={cm.authField}>
            <FloatingInput
              type="password"
              value={password}
              onChange={({ currentTarget }) => {
                if (currentTarget instanceof HTMLInputElement) setPassword(currentTarget.value)
              }}
              autoComplete="new-password"
              required
              placeholder={t('auth.signup.password')}
            />
          </div>
          <div className={cm.authField}>
            <FloatingInput
              type="text"
              value={name}
              onChange={({ currentTarget }) => {
                if (currentTarget instanceof HTMLInputElement) setName(currentTarget.value)
              }}
              autoComplete="name"
              placeholder={t('auth.signup.name')}
            />
          </div>
          <div className={cm.authButtonRow}>
            <Button
              type="button"
              size="lg"
              color="secondary"
              className={cm.authBackButton}
              onClick={() => navigate('/login')}
              aria-label={t('common.goBack')}
            >
              <Icon name="arrow-left" size={25} />
            </Button>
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
