import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useAuth, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthSplitLayout } from '../components/AuthSplitLayout.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { login } = useAuth()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, navigate])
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
  const [keepSignedIn, setKeepSignedIn] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await login({ email, password })
      clearAuthForm()
      navigate('/dashboard')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(
              'login.failed',
              {},
              { defaultValue: 'Sign in failed. Check your email and password.' },
            ),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplitLayout
      heading={t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })}
      subheading={t(
        'login.subheading',
        {},
        { defaultValue: 'Sign in to keep every dollar on the job.' },
      )}
      footer={
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('login.noAccount', { appName: APP_NAME }, { defaultValue: 'New to {{appName}}?' })}{' '}
          <Link
            to="/signup"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textPrimary,
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('auth.signup.createAnAccount', {}, { defaultValue: 'Create an account' })}
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className={cm.stack(5)}>
        {error ? (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error', 10),
              cm.textColor('error'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 20),
            )}
          >
            {error}
          </div>
        ) : null}

        <AuthField
          id="email"
          label={t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
          icon="mail"
        >
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t(
              'auth.passwordPlaceholderEmail',
              {},
              { defaultValue: 'you@example.com' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.fontWeight('medium'),
              cm.bgColor('transparent'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(0),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
            )}
          />
        </AuthField>

        <AuthField
          id="password"
          label={t('auth.login.password', {}, { defaultValue: 'Password' })}
          icon="lock"
          trailingLabel={
            <Link
              to="/forgot-password"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textPrimary,
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('auth.login.forgotShort', {}, { defaultValue: 'Forgot?' })}
            </Link>
          }
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={
                showPassword
                  ? t('login.hidePassword', {}, { defaultValue: 'Hide password' })
                  : t('login.showPassword', {}, { defaultValue: 'Show password' })
              }
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          }
        >
          <input
            id="password"
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
            className={cm.cn(
              cm.w('full'),
              cm.fontWeight('medium'),
              cm.bgColor('transparent'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(0),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
            )}
          />
        </AuthField>

        <label
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.textSize('sm'),
            cm.cursor('pointer'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <input
            type="checkbox"
            checked={keepSignedIn}
            onChange={(e) => setKeepSignedIn(e.target.checked)}
            className={cm.cn(
              cm.h(4),
              cm.w(4),
              cm.cornerRadius('default'),
              cm.borderColor('outline'),
              cm.textColor('primary'),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
            )}
          />
          <span>{t('login.keepSignedIn', {}, { defaultValue: 'Keep me signed in' })}</span>
        </label>

        <button
          type="submit"
          disabled={loading}
          className={cm.cn(
            cm.w('full'),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('base'),
            cm.cornerRadius('xl'),
            cm.bgColor('primary'),
            cm.textColor('white'),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
            cm.when({ on: 'disabled' }).opacity(60),
            cm.transition('colors'),
            cm.shadow('sm'),
            cm.when({ on: 'hover' }).shadow('md'),
          )}
        >
          {loading
            ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
            : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
        </button>
      </form>

      <OAuthButtons />
    </AuthSplitLayout>
  )
}

interface AuthFieldProps {
  id: string
  label: string
  icon: string
  children: ReactNode
  trailing?: ReactNode
  trailingLabel?: ReactNode
}

export function AuthField({ id, label, icon, children, trailing, trailingLabel }: AuthFieldProps) {
  const cm = getClassMap()
  return (
    <div className={cm.stack(2)}>
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('px', 1))}>
        <label
          htmlFor={id}
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('extrabold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {label}
        </label>
        {trailingLabel}
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.cornerRadius('xl'),
          cm.bgColor('surface-container-low'),
          cm.borderWidth(),
          cm.borderColor('transparent'),
          cm.when({ on: 'focus-within' }).borderColor('primary'),
          cm.when({ on: 'focus-within' }).bgColor('surface'),
          cm.transition('all'),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('xl'),
            cm.iconGlyphFont,
            cm.textColor('on-surface-variant'),
            cm.flexShrink(0),
          )}
          aria-hidden="true"
        >
          {icon}
        </span>
        <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>{children}</div>
        {trailing}
      </div>
    </div>
  )
}
