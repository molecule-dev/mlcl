import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthBrandPanel } from '../components/AuthBrandPanel.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/dashboard'
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate(from, { replace: true })
  }, [isAuthenticated, navigate, from])
  const { status, error, login } = useLogin()
  // Cross-view auth form persistence (email shared across Login/Signup/
  // Forgot/Reset, cleared on success) via the shared @molecule hook.
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [password, setPassword] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await login({ email, password })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      // Error tracked in hook state — surfaced via useLogin().error
    }
  }

  const isLoggingIn = status === 'pending'

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.grid({ cols: 1 }),
        cm.when({ from: 'lg' }).gridColumns(2),
        cm.bgColor('surface-container-lowest'),
      )}
    >
      <AuthBrandPanel />
      <main
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
          cm.sp('p', 8),
        )}
      >
        <div className={cm.cn(cm.maxW('md'), cm.w('full'), cm.stack(8))}>
          <header className={cm.stack(2)}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('auth.eyebrow', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })}
            </h1>
            <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
              {t('auth.loginSubtitle', {}, { defaultValue: 'Sign in to your workspace' })}
            </p>
          </header>

          <form onSubmit={handleSubmit} className={cm.stack(4)}>
            <FormField
              label={t('auth.workEmail', {}, { defaultValue: 'Work email' })}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <FormField
              label={t('auth.login.password', {}, { defaultValue: 'Password' })}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <div className={cm.flex({ justify: 'end' })}>
              <Link
                to="/forgot-password"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('secondary'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
              </Link>
            </div>
            <button
              type="submit"
              disabled={isLoggingIn}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.w('full'),
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('on-primary'),
                cm.shadow('md'),
                cm.shadowColor('primary', 25),
                cm.when({ on: 'hover' }).shadow('lg'),
                cm.when({ on: 'hover' }).shadowColor('primary', 40),
                cm.transition('all'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {isLoggingIn
                ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
                : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </button>
            {error && (
              <div
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('error', 10),
                  cm.textColor('error'),
                  cm.borderWidth(),
                  cm.borderColor('error', undefined, 20),
                )}
              >
                {error.message}
              </div>
            )}
          </form>

          <OAuthButtons />

          <p
            className={cm.cn(cm.textCenter, cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t('auth.noAccount', {}, { defaultValue: "Don't have a workspace?" })}{' '}
            <Link
              to="/signup"
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textColor('secondary'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}

interface FormFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string
}

export function FormField({ label, ...inputProps }: FormFieldProps) {
  const cm = getClassMap()
  return (
    <label className={cm.stack(2)}>
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </span>
      <input
        {...inputProps}
        className={cm.cn(
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.textSize('base'),
          cm.cornerRadius('xl'),
          cm.bgColor('surface-container-low'),
          cm.borderWidth(),
          cm.borderColor('outline-variant'),
          cm.when({ on: 'focus' }).borderColor('primary'),
          cm.when({ on: 'focus' }).ring(2),
          cm.when({ on: 'focus' }).ringColor('primary', 30),
          cm.when({ on: 'focus' }).outline('none'),
          cm.transition('all'),
          cm.textColor('on-surface'),
          cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 50),
        )}
      />
    </label>
  )
}
