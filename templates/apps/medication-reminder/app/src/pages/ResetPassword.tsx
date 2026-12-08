import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'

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
  const { login } = useLogin()

  const [token, setToken] = useConsumedSearchParam('token')
  // Cross-view auth form persistence (email shared across Login/Signup/
  // Forgot/Reset, cleared on success). The reset link's ?email= seeds it
  // and wins over any stored value; otherwise the email typed on Forgot
  // carries over.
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

  const isLoggingIn = confirmStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await confirmReset({ token, password })
      await login({ email, password })
      clearAuthForm()
      navigate('/', { replace: true })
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
              <BrandWordmark as="span" size="sm" />
            </Flex>
            <ThemeToggle />
          </Flex>
        </div>
      </header>
      <div className={cm.authPageBody}>
        <div className={cm.authFormWrapper}>
          <AuthBrandHeader />
          <p
            className={cm.cn(
              cm.sp('mt', 6),
              cm.sp('mb', 4),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'auth.resetPassword.subtitle',
              {},
              { defaultValue: 'Set a new password to finish recovering your account.' },
            )}
          </p>
          <form onSubmit={handleSubmit}>
            <div className={cm.authField}>
              <FloatingInput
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
                type="password"
                value={token}
                onChange={({ currentTarget }) => {
                  if (currentTarget instanceof HTMLInputElement) setToken(currentTarget.value)
                }}
                required
                placeholder={t('auth.resetPassword.token')}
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
                placeholder={t('auth.resetPassword.newPassword')}
              />
            </div>
            <div className={cm.authField}>
              <FloatingInput
                type="number"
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
                disabled={isLoggingIn}
              >
                {isLoggingIn ? t('auth.resetPassword.loggingIn') : t('auth.resetPassword.submit')}
              </Button>
            </div>
          </form>
          {confirmError && <div className={cm.authFormError}>{confirmError.message}</div>}
        </div>
      </div>
      <Footer />
    </div>
  )
}
