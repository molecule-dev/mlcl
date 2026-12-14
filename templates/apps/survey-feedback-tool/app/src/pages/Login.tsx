import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useAuth, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthShell } from '../components/AuthShell.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/surveys'
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate(from, { replace: true })
  }, [isAuthenticated, navigate, from])
  const { login } = useAuth()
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
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await login({ email, password })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('login.failed', {}, { defaultValue: 'Login failed. Please try again.' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      heading={t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })}
      subheading={t(
        'login.subheading',
        {},
        { defaultValue: 'Sign in to keep listening to your audience.' },
      )}
      footer={
        <>
          <span>
            {t('login.noAccount', { app: APP_NAME }, { defaultValue: 'New to {{app}}?' })}
          </span>
          <Link
            to="/signup"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('login.signUpLink', {}, { defaultValue: 'Start a free trial' })}
          </Link>
        </>
      }
    >
      <form className={cm.cn(cm.flex({ direction: 'col', gap: 4 }))} onSubmit={handleSubmit}>
        {error && (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.cornerRadius('md'),
              cm.bgColor('error-light'),
              cm.textColor({ var: '--color-on-error' }),
            )}
          >
            {error}
          </div>
        )}
        <label className={cm.cn(cm.flex({ direction: 'col', gap: 1 }))}>
          <span
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
          </span>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.sp('px', 4),
              cm.h(12),
              cm.cornerRadius('md'),
              cm.borderWidth(),
              cm.borderColor({ var: '--color-border' }),
              cm.bgColor('surface-secondary'),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
              cm.when({ on: 'focus-within' }).ring(2),
              cm.when({ on: 'focus-within' }).ringColor('primary', 15),
              cm.transition('shadow'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
              style={{ fontSize: 18 }}
              aria-hidden="true"
            >
              mail
            </span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={cm.cn(
                cm.flex1,
                cm.sp('p', 0),
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(0),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              )}
              placeholder={t(
                'auth.passwordPlaceholderCompanyEmail',
                {},
                { defaultValue: 'you@company.com' },
              )}
            />
          </div>
        </label>
        <label className={cm.cn(cm.flex({ direction: 'col', gap: 1 }))}>
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
            <span
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('auth.login.password', {}, { defaultValue: 'Password' })}
            </span>
            <Link
              to="/forgot-password"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.sp('px', 4),
              cm.h(12),
              cm.cornerRadius('md'),
              cm.borderWidth(),
              cm.borderColor({ var: '--color-border' }),
              cm.bgColor('surface-secondary'),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
              cm.when({ on: 'focus-within' }).ring(2),
              cm.when({ on: 'focus-within' }).ringColor('primary', 15),
              cm.transition('shadow'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
              style={{ fontSize: 18 }}
              aria-hidden="true"
            >
              lock
            </span>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={cm.cn(
                cm.flex1,
                cm.sp('p', 0),
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(0),
                cm.textColor('on-surface'),
              )}
              placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              aria-label={
                showPassword
                  ? t('login.hidePassword', {}, { defaultValue: 'Hide password' })
                  : t('login.showPassword', {}, { defaultValue: 'Show password' })
              }
            >
              <span
                className="material-symbols-outlined"
                style={{ fontSize: 18 }}
                aria-hidden="true"
              >
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </label>
        <button
          type="submit"
          disabled={loading}
          className={cm.cn(
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.cornerRadius('md'),
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('white'),
            cm.shadow('md'),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.when({ on: 'hover' }).opacity(95),
            cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
            cm.transition('all'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          {loading
            ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
            : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
        </button>
        <OAuthButtons />
      </form>
    </AuthShell>
  )
}

export default Login
