import { type FormEvent, useState } from 'react'

import {
  useLocation,
  useLogin,
  useNavigate,
  usePasswordReset,
  useTranslation,
} from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Button } from '@molecule/app-ui-react'

import { FloatingInput } from './FloatingInput.js'
import { Icon } from './Icon.js'
import { AstroPageShell } from './Providers.js'

export function ResetPasswordPage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const searchParams = new URLSearchParams(location.search)
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const { login } = useLogin()

  const [token, setToken] = useState(searchParams.get('token') || '')
  const [email, setEmail] = useState(searchParams.get('email') || '')
  const [password, setPassword] = useState('')
{{#feature two-factor}}
  const [twoFactorToken, setTwoFactorToken] = useState('')
{{/feature}}

  const isLoggingIn = confirmStatus === 'pending'

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await confirmReset({ token, password })
{{#feature two-factor}}
      const result = await login({
        email,
        password,
        ...(twoFactorToken.trim() ? { twoFactorToken: twoFactorToken.trim() } : {}),
      })
      // An account with two-factor on and no code typed signs in on the login page, which asks for it.
      navigate(result.twoFactorRequired ? '/login' : '/', { replace: true })
{{/feature}}
{{^feature two-factor}}
      await login({ email, password })
      navigate('/', { replace: true })
{{/feature}}
    } catch (_error) {
      // Error tracked in hook state
    }
  }

  return (
    <section className={cm.authPageBody}>
      <div className={cm.authFormWrapper}>
        <h1 className={cm.cn(cm.pageHeaderTitle, cm.authField)}>
          {t('auth.resetPassword.submit')}
        </h1>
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
              placeholder={t('auth.resetPassword.twoFactor')}
            />
          </div>
{{/feature}}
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
        {confirmError && (
          <div className={cm.authFormError} role="alert">
            {confirmError.message}
          </div>
        )}
      </div>
    </section>
  )
}

export function ResetPasswordIsland({ initialPath }: { initialPath?: string }) {
  return (
    <AstroPageShell initialPath={initialPath}>
      <ResetPasswordPage />
    </AstroPageShell>
  )
}
