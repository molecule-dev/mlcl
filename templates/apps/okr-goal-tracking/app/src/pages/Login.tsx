import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthShell } from '../components/AuthShell.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { loadContent } from '../config.js'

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
      // tracked in hook state — the hook surfaces error; no action needed here
    }
  }

  const isLoggingIn = status === 'pending'

  return (
    <AuthShell
      heading={t('login.heading', {}, { defaultValue: 'Welcome back, climber.' })}
      subheading={t(
        'login.subheading',
        {},
        {
          defaultValue:
            'Pick up where you left off — your check-ins, KRs, and reviews are waiting.',
        },
      )}
      footerPrompt={
        <span>
          {t(
            'login.noAccountPrompt',
            { appName: APP_NAME },
            { defaultValue: 'New to {{appName}}? ' },
          )}
          <Link
            to="/signup"
            className={cm.cn(
              // py: bare text link is ~16px tall — under the mobile tap-target
              // floor (fleet-qa 2026-09-22).
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textColor('indigo-700'),
              cm.when({ on: 'hover' }).textColor('indigo-900'),
            )}
          >
            {t('auth.signup.createAnAccount', {}, { defaultValue: 'Create an account' })}
          </Link>
        </span>
      }
    >
      <form onSubmit={handleSubmit} className={cm.cn(cm.stack(4))}>
        <label className={cm.cn(cm.stack(1))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.workEmail', {}, { defaultValue: 'Work email' })}
          </span>
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t('login.emailPlaceholder', {}, { defaultValue: 'you@team.com' })}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.w('full'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface'),
              cm.textSize('sm'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
              cm.when({ on: 'focus' }).borderColor('indigo-500'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(4),
              cm.when({ on: 'focus' }).ringColor('indigo-100'),
              cm.transition('all'),
            )}
          />
        </label>
        <label className={cm.cn(cm.stack(1))}>
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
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
                // py: bare text link is ~16px tall — under the mobile
                // tap-target floor (fleet-qa 2026-09-22).
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('indigo-700'),
                cm.when({ on: 'hover' }).textColor('indigo-900'),
              )}
            >
              {t('auth.login.forgotShort', {}, { defaultValue: 'Forgot?' })}
            </Link>
          </div>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.w('full'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface'),
              cm.textSize('sm'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
              cm.when({ on: 'focus' }).borderColor('indigo-500'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(4),
              cm.when({ on: 'focus' }).ringColor('indigo-100'),
              cm.transition('all'),
            )}
          />
        </label>
        {error && (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('p', 3),
              cm.cornerRadius('lg'),
              cm.bgColor('error-light'),
              cm.textColor('error'),
              cm.borderWidth(),
              cm.borderColor('red-200'),
            )}
          >
            {error.message}
          </p>
        )}
        <button
          type="submit"
          disabled={isLoggingIn}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.w('full'),
            cm.cornerRadius('xl'),
            cm.textColor('white'),
            cm.shadow('lg'),
            cm.transition('transform'),
            cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
            cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
          style={{
            background:
              'linear-gradient(135deg, var(--color-primary-hover) 0%, var(--color-secondary) 100%)',
          }}
        >
          {isLoggingIn
            ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
            : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
        </button>
      </form>
      <div className={cm.cn(cm.stack(3))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.when({ part: 'before' }).flexFactor(1),
            cm.when({ part: 'before' }).h('px'),
            cm.when({ part: 'before' }).bgColor('outline-variant'),
            cm.when({ part: 'after' }).flexFactor(1),
            cm.when({ part: 'after' }).h('px'),
            cm.when({ part: 'after' }).bgColor('outline-variant'),
          )}
        >
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('login.orContinueWith', {}, { defaultValue: 'or continue with' })}
          </span>
        </div>
        <OAuthButtons />
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'center', gap: 'md' }))}>
        <LegalModalLinks
          linkClassName={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            // py lifts the ~16px trigger buttons to the mobile tap-target floor
            // (fleet-qa 2026-09-22).
            cm.sp('py', 2),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
          )}
          appName={APP_NAME}
          loadContent={loadContent}
          privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
          termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
        />
      </div>
    </AuthShell>
  )
}

export default Login
