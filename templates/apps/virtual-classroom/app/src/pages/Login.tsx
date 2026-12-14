import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AulaAuthShell } from '../components/AulaAuthShell.js'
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
  const [showPassword, setShowPassword] = useState(false)

  const isLoggingIn = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await login({ email, password })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      // error is tracked in the hook's error state — no local handling needed
    }
  }

  return (
    <AulaAuthShell
      eyebrow={t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })}
      title={t('login.title', {}, { defaultValue: 'Sign in to your classroom' })}
      subtitle={t(
        'login.subtitle',
        {},
        { defaultValue: 'Pick up the lecture, the lab, or the cohort exactly where you left off.' },
      )}
      footer={
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.textAlign('center'),
          )}
        >
          {t('login.footerPrompt', { appName: APP_NAME }, { defaultValue: 'New to {{appName}}?' })}{' '}
          <Link
            to="/signup"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('auth.signup.createAnAccount', {}, { defaultValue: 'Create an account' })}
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className={cm.stack(5)}>
        {error && (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
            )}
          >
            {error.message}
          </div>
        )}
        <label className={cm.stack(2)}>
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          </span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            placeholder={t('login.emailPlaceholder', {}, { defaultValue: 'you@school.edu' })}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(0),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 70),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.outline('none'),
              cm.transition('all'),
            )}
          />
        </label>
        <label className={cm.stack(2)}>
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.login.password', {}, { defaultValue: 'Password' })}
          </span>
          <div className={cm.cn(cm.position('relative'))}>
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.sp('pr', 12),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(0),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 70),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
                cm.outline('none'),
                cm.transition('all'),
              )}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={
                showPassword
                  ? t('login.hidePassword', {}, { defaultValue: 'Hide password' })
                  : t('login.showPassword', {}, { defaultValue: 'Show password' })
              }
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', 3),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </label>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
          <label className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.textSize('sm'))}>
            <input
              type="checkbox"
              className={cm.cn(
                cm.h(4),
                cm.w(4),
                cm.cornerRadius('default'),
                cm.borderColor('outline-variant'),
                cm.textColor('primary'),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
              )}
            />
            <span className={cm.cn(cm.textColor('on-surface-variant'))}>
              {t('login.rememberMe', {}, { defaultValue: 'Keep me signed in' })}
            </span>
          </label>
          <Link
            to="/forgot-password"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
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
            cm.fontWeight('bold'),
            cm.sp('py', 3),
            cm.sp('px', 5),
            cm.w('full'),
            cm.cornerRadius('xl'),
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-dark'),
            cm.textColor('on-primary'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
            cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
            cm.transition('transform'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
          data-mol-id="btn-sign-in"
        >
          <span>
            {isLoggingIn
              ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
              : t(
                  'login.signIn',
                  { appName: APP_NAME },
                  { defaultValue: 'Sign in to {{appName}}' },
                )}
          </span>
          {!isLoggingIn && (
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>arrow_forward</span>
          )}
        </button>
        <OAuthButtons />
      </form>
    </AulaAuthShell>
  )
}

export default Login
