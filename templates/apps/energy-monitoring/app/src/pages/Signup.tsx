import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useAuth, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Button, Flex, Icon } from '@molecule/app-ui-react'

import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { FloatingInput } from '../components/FloatingInput.js'
import { Footer } from '../components/Footer.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

export function Signup() {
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
  const { status, error, signup } = useSignup()
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const name = authFormFields.name ?? ''
  const setName = (value: string): void => setAuthFormField('name', value)
  const [password, setPassword] = useState('')

  useEffect(() => {
    if (isAuthenticated) navigate(from, { replace: true })
  }, [isAuthenticated, navigate, from])

  const isSigningUp = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await signup({ email, password, name: name || undefined })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      // Error tracked in hook state
    }
  }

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
                id="signup-email"
                name="email"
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
                id="signup-password"
                name="password"
                type="password"
                value={password}
                onChange={({ currentTarget }) => {
                  if (currentTarget instanceof HTMLInputElement) setPassword(currentTarget.value)
                }}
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
                onChange={({ currentTarget }) => {
                  if (currentTarget instanceof HTMLInputElement) setName(currentTarget.value)
                }}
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
            {error && (
              <div className={cm.authFormError} role="alert">
                {error.message}
              </div>
            )}
          </form>
          <OAuthButtons />
        </div>
      </main>
      <Footer />
    </div>
  )
}
