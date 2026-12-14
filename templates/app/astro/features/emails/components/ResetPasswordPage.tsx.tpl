import { useState } from 'react'

import {
  useLocation,
  useLogin,
  useNavigate,
  usePasswordReset,
  useTranslation,
} from '@molecule/app-react'
import { Link } from '@molecule/app-react/link'
import { getClassMap } from '@molecule/app-ui'
import { Button, Form } from '@molecule/app-ui-react'

import { FloatingInput } from './FloatingInput.js'
import { Icon } from './Icon.js'
import { AstroPageShell } from './Providers.js'

export function ResetPasswordPage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const searchParams = new URLSearchParams(location.search)
  const { confirmStatus, confirmReset } = usePasswordReset()
  const { status: loginStatus, login } = useLogin()

  const [token, setToken] = useState(searchParams.get('token') || '')
  const [email, setEmail] = useState(searchParams.get('email') || '')
  const [password, setPassword] = useState('')
{{#feature two-factor}}
  const [twoFactorToken, setTwoFactorToken] = useState('')
{{/feature}}

  const isLoggingIn = confirmStatus === 'pending' || loginStatus === 'pending'

  const handleSubmit = async () => {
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
  }

  return (
    <section className={cm.authPageBody}>
      <div className={cm.authFormWrapper}>
        <h1 className={cm.cn(cm.pageHeaderTitle, cm.authField)}>
          {t('auth.resetPassword.submit')}
        </h1>
        <Form onFormSubmit={handleSubmit}>
          <div className={cm.authField}>
            <FloatingInput
              id="reset-email"
              name="email"
              type="email"
              value={email}
              onValueChange={setEmail}
              autoComplete="email"
              required
              placeholder={t('auth.resetPassword.email')}
            />
          </div>
          <div className={cm.authField}>
            <FloatingInput
              id="reset-token"
              name="token"
              type="text"
              value={token}
              onValueChange={setToken}
              autoComplete="one-time-code"
              required
              placeholder={t('auth.resetPassword.token')}
            />
          </div>
          <div className={cm.authField}>
            <FloatingInput
              id="reset-password"
              name="password"
              type="password"
              value={password}
              onValueChange={setPassword}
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
{{#feature two-factor}}
          <div className={cm.authField}>
            <FloatingInput
              id="reset-two-factor"
              name="twoFactorToken"
              type="text"
              pattern="[0-9]*"
              value={twoFactorToken}
              onValueChange={setTwoFactorToken}
              autoComplete="one-time-code"
              placeholder={t('auth.resetPassword.twoFactor')}
            />
          </div>
{{/feature}}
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
        </Form>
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
