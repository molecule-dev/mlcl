import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthInput } from '../components/AuthInput.js'
import { AuthShell } from '../components/AuthShell.js'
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

  const isLoggingIn = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await login({ email, password })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      // Error tracked in hook state — useLogin surfaces it via error
    }
  }

  return (
    <AuthShell
      eyebrow={t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })}
      heading={t(
        'login.heading',
        { appName: APP_NAME },
        { defaultValue: 'Sign in to {{appName}}' },
      )}
      subheading={t(
        'login.subheading',
        {},
        { defaultValue: 'Pick up your nights right where you left off.' },
      )}
      footer={
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('login.signupPrompt', { appName: APP_NAME }, { defaultValue: 'New to {{appName}}?' })}{' '}
          <Link to="/signup" className={cm.cn(cm.fontWeight('bold'), cm.textPrimary)}>
            {t('login.signupLink', {}, { defaultValue: 'Start tracking tonight' })}
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
        <AuthInput
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
          icon="mail"
          placeholder={t('auth.passwordPlaceholderEmail', {}, { defaultValue: 'you@example.com' })}
          label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
        />
        <AuthInput
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
          icon="lock"
          placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
          label={t('auth.login.password', {}, { defaultValue: 'Password' })}
        />
        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <label
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.cursor('pointer'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <input
              type="checkbox"
              className={cm.cn(
                cm.w(4),
                cm.h(4),
                cm.cornerRadius('default'),
                cm.borderColor('outline-variant'),
                cm.accentColor('primary'),
              )}
            />
            {t('login.rememberMe', {}, { defaultValue: 'Keep me signed in' })}
          </label>
          <Link
            to="/forgot-password"
            className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), cm.textPrimary)}
          >
            {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
          </Link>
        </div>

        {error ? (
          <div
            className={cm.cn(
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
            )}
          >
            {error.message}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={isLoggingIn}
          className={cm.cn(
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('base'),
            cm.w('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('xl'),
            cm.shadow('md'),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.transition('all'),
            cm.when({ on: 'disabled' }).opacity(60),
            cm.when({ on: 'disabled' }).cursor('not-allowed'),
          )}
        >
          {isLoggingIn
            ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
            : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
        </button>

        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('my', 4))}>
          <div className={cm.cn(cm.flexFactor(1), cm.h('px'), cm.bgColor('outline-variant'))} />
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('common.or', {}, { defaultValue: 'or' })}
          </span>
          <div className={cm.cn(cm.flexFactor(1), cm.h('px'), cm.bgColor('outline-variant'))} />
        </div>

        <OAuthButtons />
      </form>
    </AuthShell>
  )
}
