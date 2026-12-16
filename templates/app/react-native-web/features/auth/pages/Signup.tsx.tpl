import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { serverErrorMessage } from '@molecule/app-http'
import { useAuth, useSignup, useTranslation } from '@molecule/app-react'
import { Button, Flex, FormArea } from '@molecule/app-ui-react-native'
import { getClassMap } from '@molecule/app-ui'
import { Icon } from '../components/Icon.js'
import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { FloatingInput } from '../components/FloatingInput.js'
{{#feature oauth}}
import { OAuthButtons } from '../components/OAuthButtons.js'
{{/feature}}
import { Footer } from '../components/Footer.js'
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
      : '/'
  const { isAuthenticated } = useAuth()
  const { status, error, signup } = useSignup()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')

  useEffect(() => {
    if (isAuthenticated) navigate(from, { replace: true })
  }, [isAuthenticated, navigate, from])

  const isSigningUp = status === 'pending'

  const handleSubmit = async () => {
    try {
      await signup({ email, password, name: name || undefined })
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
          <h1 className={cm.cn(cm.pageHeaderTitle, cm.authField)}>{t('auth.signup.signUp')}</h1>
          <FormArea as="form" onSubmit={handleSubmit}>
            <div className={cm.authField}>
              <FloatingInput
                id="signup-email"
                type="email"
                name="email"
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
                type="password"
                name="password"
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
                type="text"
                name="name"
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
            {error && (
              <div className={cm.authFormError} role="alert">
                {serverErrorMessage(error) ??
                  t('auth.error.registrationFailed', {}, { defaultValue: 'Registration failed' })}
              </div>
            )}
          </FormArea>
{{#feature oauth}}
          <OAuthButtons />
{{/feature}}
        </div>
      </main>
      <Footer />
    </div>
  )
}
