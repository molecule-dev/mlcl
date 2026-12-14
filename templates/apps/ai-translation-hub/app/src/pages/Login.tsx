import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { AuthShell } from '../components/AuthShell.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from =
    (location.state as { from?: { pathname: string } } | null)?.from?.pathname || '/dashboard'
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

  const isLoggingIn = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await login({ email, password })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      // Error tracked in hook state (loginError is surfaced in the UI)
    }
  }

  return (
    <AuthShell>
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'lg' }),
          cm.sp('p', 10),
          cm.cornerRadius({ rem: 1.5 }),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('surface-container', undefined, 50),
          cm.shadow('2xl'),
          cm.shadowColor('primary', 10),
        )}
      >
        <AuthBrandHeader />
        <div className={cm.cn(cm.textCenter)}>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('semibold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })}
          </h2>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t('login.subtitle', {}, { defaultValue: 'Sign in to continue translating.' })}
          </p>
        </div>

        <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
          <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
            <label
              htmlFor="email"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('login.emailPlaceholder', {}, { defaultValue: 'you@workspace.com' })}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 0),
                cm.sp('py', 2),
                cm.fontWeight('medium'),
                cm.h(12),
                cm.bgColor('transparent'),
                cm.borderWidth(0),
                cm.borderWidth(2, 'bottom'),
                cm.borderColor('surface-dim'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(0),
                cm.when({ on: 'focus' }).outline('none'),
                cm.textSize('base'),
                cm.when({ part: 'placeholder' }).textColor('outline-variant'),
                cm.transition('colors'),
                cm.duration(300),
              )}
            />
          </div>

          <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
            <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
              <label
                htmlFor="password"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('auth.login.password', {}, { defaultValue: 'Password' })}
              </label>
              <Link
                to="/forgot-password"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textColor('primary-container'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
              </Link>
            </div>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 0),
                cm.sp('py', 2),
                cm.fontWeight('medium'),
                cm.h(12),
                cm.bgColor('transparent'),
                cm.borderWidth(0),
                cm.borderWidth(2, 'bottom'),
                cm.borderColor('surface-dim'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(0),
                cm.when({ on: 'focus' }).outline('none'),
                cm.textSize('base'),
                cm.when({ part: 'placeholder' }).textColor('outline-variant'),
                cm.transition('colors'),
                cm.duration(300),
              )}
            />
          </div>

          {error && (
            <div
              role="alert"
              data-mol-id="login-error"
              className={cm.cn(
                cm.sp('p', 3),
                cm.textSize('sm'),
                cm.textCenter,
                cm.cornerRadius('xl'),
                cm.bgColor('error-container'),
                cm.textColor('on-error-container'),
              )}
            >
              {error.message}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoggingIn}
            className={cm.cn(
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.sp('mt', 2),
              cm.w('full'),
              cm.cornerRadius('xl'),
              cm.textColor('on-primary'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('all'),
              cm.shadow('md'),
              cm.shadowColor('primary', 30),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            {isLoggingIn
              ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
              : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </button>
        </form>

        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(3))}>
          <span
            className={cm.cn(cm.flexFactor(1), cm.h('px'), cm.bgColor('surface-container-high'))}
          />
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('common.or', {}, { defaultValue: 'or' })}
          </span>
          <span
            className={cm.cn(cm.flexFactor(1), cm.h('px'), cm.bgColor('surface-container-high'))}
          />
        </div>

        <OAuthButtons />

        <p className={cm.cn(cm.textCenter, cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('login.noAccount', {}, { defaultValue: 'Don\u2019t have an account?' })}{' '}
          <Link
            to="/signup"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('ml', 1),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}

export default Login
export { Login as LoginPage }
