import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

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
      // error is surfaced via the auth hook's own state — no local handling needed
    }
  }

  return (
    <AuthShell
      heading={t('login.heading', {}, { defaultValue: 'Welcome back to your decks' })}
      subtitle={t(
        'login.subtitle',
        {},
        { defaultValue: 'Pick up where you left off — your streak is waiting.' },
      )}
      footer={
        <p className={cm.textCenter}>
          {t('login.signupPrompt', {}, { defaultValue: 'New here?' })}{' '}
          <Link
            to="/signup"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('login.signupLink', {}, { defaultValue: 'Start studying free' })}
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
        <AuthField
          id="login-email"
          type="email"
          label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          icon="mail"
          value={email}
          onChange={setEmail}
          autoComplete="email"
          required
        />
        <AuthField
          id="login-password"
          type="password"
          label={t('auth.login.password', {}, { defaultValue: 'Password' })}
          icon="lock"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          required
        />

        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <Link
            to="/forgot-password"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
            data-mol-id="login-forgot"
          >
            {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
          </Link>
        </div>

        {error && (
          <p
            className={cm.cn(
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container', 50),
              cm.textColor('on-error-container'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
            )}
            role="alert"
          >
            {error.message}
          </p>
        )}

        <button
          type="submit"
          disabled={isLoggingIn}
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.fontWeight('bold'),
            cm.cornerRadius('2xl'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.textSize('sm'),
            cm.shadow('md'),
            cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
            cm.transition('transform'),
            cm.when({ on: 'disabled' }).opacity(50),
            cm.when({ on: ['disabled', 'hover'] }).scale(100),
          )}
          data-mol-id="login-submit"
        >
          {isLoggingIn
            ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
            : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
        </button>
      </form>

      <AuthDivider label={t('login.orDivider', {}, { defaultValue: 'or continue with' })} />
      <OAuthButtons />
    </AuthShell>
  )
}

interface AuthFieldProps {
  id: string
  type: 'email' | 'password' | 'text'
  label: string
  icon: string
  value: string
  onChange: (v: string) => void
  autoComplete?: string
  required?: boolean
}

function AuthField({
  id,
  type,
  label,
  icon,
  value,
  onChange,
  autoComplete,
  required,
}: AuthFieldProps) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing({ em: 0.25 }),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </label>
      <div className={cm.position('relative')}>
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.iconGlyphFont,
            cm.position('absolute'),
            cm.offset('left', 4),
            cm.offset('top', '1/2'),
            cm.translateY('-1/2'),
            cm.textColor('on-surface-variant'),
            cm.textSize('lg'),
            cm.pointerEvents('none'),
          )}
        >
          {icon}
        </span>
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          required={required}
          className={cm.cn(
            cm.sp('py', 3),
            cm.w('full'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.bgColor('surface-container-lowest'),
            cm.sp('pl', 12),
            cm.sp('pr', 4),
            cm.textSize('base'),
            cm.textColor('on-surface'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringColor('primary', 30),
            cm.transition('all'),
          )}
        />
      </div>
    </div>
  )
}

function AuthDivider({ label }: { label: string }) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('my', 6))}>
      <span className={cm.cn(cm.h('px'), cm.flexFactor(1), cm.bgColor('outline-variant', 40))} />
      <span
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing({ em: 0.3 }),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </span>
      <span className={cm.cn(cm.h('px'), cm.flexFactor(1), cm.bgColor('outline-variant', 40))} />
    </div>
  )
}

export { AuthDivider, AuthField }
