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
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/home'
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
      // Error tracked in hook state via login error; no additional handling needed.
    }
  }

  const isLoggingIn = status === 'pending'

  return (
    <AuthShell
      eyebrow={t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })}
      heading={t('login.heading', {}, { defaultValue: 'Sign in to your cairn' })}
      subheading={t(
        'login.subheading',
        {},
        { defaultValue: 'Pick up where the team left off — your last edit is two minutes old.' },
      )}
      meta={
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('login.signupPrompt', {}, { defaultValue: "Don't have a workspace yet?" })}{' '}
          <Link
            to="/signup"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('login.signupLink', {}, { defaultValue: 'Start one' })}
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className={cm.stack(4)}>
        <label className={cm.stack(2)}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.workEmail', {}, { defaultValue: 'Work email' })}
          </span>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.h(12),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface-container-lowest'),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
              cm.when({ on: 'focus-within' }).ring(2),
              cm.when({ on: 'focus-within' }).ringColor('primary', 30),
              cm.transition('all'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 20 }),
                cm.textColor('on-surface-variant'),
              )}
              aria-hidden="true"
            >
              mail
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              placeholder="you@team.com"
              className={cm.cn(
                cm.flexFactor(1),
                cm.bgColor('transparent'),
                cm.textSize('base'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                cm.when({ on: 'focus' }).outline('none'),
              )}
            />
          </div>
        </label>
        <label className={cm.stack(2)}>
          <span className={cm.flex({ align: 'center', justify: 'between' })}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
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
              {t('auth.login.forgotShort', {}, { defaultValue: 'Forgot?' })}
            </Link>
          </span>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.h(12),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface-container-lowest'),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
              cm.when({ on: 'focus-within' }).ring(2),
              cm.when({ on: 'focus-within' }).ringColor('primary', 30),
              cm.transition('all'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 20 }),
                cm.textColor('on-surface-variant'),
              )}
              aria-hidden="true"
            >
              lock
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              placeholder="••••••••"
              className={cm.cn(
                cm.flexFactor(1),
                cm.bgColor('transparent'),
                cm.textSize('base'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                cm.when({ on: 'focus' }).outline('none'),
              )}
            />
          </div>
        </label>

        {error ? (
          <p
            data-testid="login-error"
            role="alert"
            className={cm.cn(
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.cornerRadius('md'),
              cm.bgColor('error', 10),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 40),
              cm.textColor('on-surface'),
            )}
          >
            {error.message}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isLoggingIn}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
            cm.h(12),
            cm.cornerRadius('lg'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.textSize('base'),
            cm.fontWeight('semibold'),
            cm.when({ on: 'hover' }).bgColor('primary-hover'),
            cm.when({ on: 'disabled' }).opacity(60),
            cm.transition('colors'),
          )}
        >
          {isLoggingIn ? (
            <>
              <span
                className={cm.cn(cm.iconGlyphFont, cm.animation('spin'), cm.textSize({ px: 18 }))}
                aria-hidden="true"
              >
                progress_activity
              </span>
              {t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })}
            </>
          ) : (
            t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })
          )}
        </button>
      </form>

      <OAuthButtons />
    </AuthShell>
  )
}
