import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useAuth, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthShell } from '../components/AuthShell.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { loadContent } from '../config.js'

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/', { replace: true })
  }, [isAuthenticated, navigate])
  const location = useLocation() as { state?: { from?: { pathname?: string } } }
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
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await login({ email, password })
      const from = location.state?.from?.pathname ?? '/my-learning'
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('login.errorInvalidCredentials', {}, { defaultValue: 'Invalid email or password.' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      heading={t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })}
      subheading={t('login.subheading', {}, { defaultValue: 'Access your scholarly archive.' })}
      footer={
        <>
          <span className={cm.cn(cm.textColor('on-surface-variant'))}>
            {t('login.newPrompt', { appName: APP_NAME }, { defaultValue: 'New to {{appName}}?' })}
          </span>{' '}
          <Link
            to="/signup"
            className={cm.cn(
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textColor('primary-container'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.decorationThickness(2),
              cm.underlineOffset(4),
              cm.transition('all'),
            )}
          >
            {t('login.startLearning', {}, { defaultValue: 'Start learning today' })}
          </Link>
          {/* Privacy/Terms open IN-PLACE modals instead of navigating away — the
              standalone /privacy and /terms routes still exist for deep links. */}
          <div
            className={cm.cn(
              cm.sp('mt', 4),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.gap(4),
              cm.textSize('xs'),
            )}
          >
            <LegalModalLinks
              linkClassName={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
            />
          </div>
        </>
      }
    >
      <form className={cm.cn(cm.spaceBetween(5, 'vertical'))} onSubmit={handleSubmit}>
        {error && (
          <div
            role="alert"
            data-mol-id="login-error"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
              cm.textSize('sm'),
            )}
          >
            {error}
          </div>
        )}
        <div>
          <label
            htmlFor="email"
            className={cm.cn(
              cm.display('block'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 2),
            )}
          >
            {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          </label>
          <div className={cm.cn(cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
              )}
              aria-hidden="true"
            >
              mail
            </span>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="scholar@institution.edu"
              className={cm.cn(
                cm.w('full'),
                cm.sp('pl', 12),
                cm.sp('pr', 4),
                cm.sp('py', 3.5),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('xl'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('outline'),
                cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).shadow({
                  inset: true,
                  x: 0,
                  y: 0,
                  blur: 0,
                  spread: 2,
                  color: { rgb: [75, 8, 201], alpha: 0.4 },
                }),
                cm.transition('all'),
              )}
            />
          </div>
        </div>
        <div>
          <label
            htmlFor="password"
            className={cm.cn(
              cm.display('block'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 2),
            )}
          >
            {t('auth.login.password', {}, { defaultValue: 'Password' })}
          </label>
          <div className={cm.cn(cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
              )}
              aria-hidden="true"
            >
              lock
            </span>
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={cm.cn(
                cm.w('full'),
                cm.sp('pl', 12),
                cm.sp('pr', 12),
                cm.sp('py', 3.5),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('xl'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('outline'),
                cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).shadow({
                  inset: true,
                  x: 0,
                  y: 0,
                  blur: 0,
                  spread: 2,
                  color: { rgb: [75, 8, 201], alpha: 0.4 },
                }),
                cm.transition('all'),
              )}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              data-mol-id="toggle-password"
              aria-label={
                showPassword
                  ? t('login.hidePassword', {}, { defaultValue: 'Hide password' })
                  : t('login.showPassword', {}, { defaultValue: 'Show password' })
              }
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn('material-symbols-outlined')}>
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.textSize('sm'),
          )}
        >
          <label
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cursor('pointer'),
            )}
          >
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className={cm.cn(
                cm.w(4),
                cm.h(4),
                cm.cornerRadius('default'),
                cm.textColor('primary'),
                cm.when({ on: 'focus' }).ringColor('primary', 40),
                cm.borderColor('outline-variant', undefined, 30),
                cm.bgColor('surface-container-low'),
              )}
            />
            <span className={cm.cn(cm.textColor('on-surface-variant'), cm.fontWeight('medium'))}>
              {t('auth.login.rememberMe', {}, { defaultValue: 'Remember me' })}
            </span>
          </label>
          <Link
            to="/forgot-password"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textColor('primary-container'),
              cm.transition('colors'),
            )}
          >
            {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
          </Link>
        </div>
        <button
          type="submit"
          data-mol-id="btn-login"
          disabled={loading}
          className={cm.cn(
            cm.w('full'),
            cm.sp('py', 3.5),
            cm.sp('px', 4),
            cm.bgColor('primary-container'),
            cm.textColor('on-primary'),
            cm.fontWeight('bold'),
            cm.cornerRadius('xl'),
            cm.shadow({ x: 0, y: 8, blur: 24, color: { rgb: [99, 54, 224], alpha: 0.25 } }),
            cm.when({ on: 'hover' }).bgColor('primary'),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            cm.transition('all'),
            cm.when({ on: 'disabled' }).opacity(70),
          )}
        >
          {loading
            ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
            : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
        </button>
      </form>
      <div className={cm.cn(cm.sp('mt', 6))}>
        <OAuthButtons />
      </div>
    </AuthShell>
  )
}

export default Login
