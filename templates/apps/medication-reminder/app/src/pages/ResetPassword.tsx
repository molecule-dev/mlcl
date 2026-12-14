import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'
import { Button, Flex, Icon } from '@molecule/app-ui-react'

import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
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

  const [token, setToken] = useConsumedSearchParam('token')
  const urlEmail = searchParams.get('email') ?? undefined
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState(urlEmail ? { initialFields: { email: urlEmail } } : undefined)
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [password, setPassword] = useState('')
  const [twoFactorToken, setTwoFactorToken] = useState('')

  const isLoggingIn = confirmStatus === 'pending' || loginStatus === 'pending'
  const submitError = confirmError ?? loginError

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await confirmReset({ token, password })
      const result = await login({
        email,
        password,
        ...(twoFactorToken.trim() ? { twoFactorToken: twoFactorToken.trim() } : {}),
      })
      clearAuthForm()
      navigate(result.twoFactorRequired ? '/login' : '/dashboard', { replace: true })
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
                id="reset-password-email"
                name="email"
                type="email"
                value={email}
                onChange={({ currentTarget }) => {
                  if (currentTarget instanceof HTMLInputElement) setEmail(currentTarget.value)
                }}
                autoComplete="email"
                required
                placeholder={t('auth.resetPassword.email')}
              />
            </div>
            <div className={cm.authField}>
              <FloatingInput
                id="reset-password-token"
                name="token"
                type="text"
                value={token}
                onChange={({ currentTarget }) => {
                  if (currentTarget instanceof HTMLInputElement) setToken(currentTarget.value)
                }}
                autoComplete="one-time-code"
                required
                placeholder={t('auth.resetPassword.token')}
              />
            </div>
            <div className={cm.authField}>
              <FloatingInput
                id="reset-password-new"
                name="password"
                type="password"
                value={password}
                onChange={({ currentTarget }) => {
                  if (currentTarget instanceof HTMLInputElement) setPassword(currentTarget.value)
                }}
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
            <div className={cm.authField}>
              <FloatingInput
                id="reset-password-two-factor"
                name="twoFactorToken"
                type="text"
                pattern="[0-9]*"
                value={twoFactorToken}
                onChange={({ currentTarget }) => {
                  if (currentTarget instanceof HTMLInputElement)
                    setTwoFactorToken(currentTarget.value)
                }}
                autoComplete="one-time-code"
                placeholder={t('auth.resetPassword.twoFactor')}
              />
            </div>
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
          </form>
          {submitError && (
            <div className={cm.authFormError} role="alert">
              {submitError.message}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
