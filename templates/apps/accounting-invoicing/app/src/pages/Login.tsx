import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useAuth, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthBrandPanel } from '../components/AuthBrandPanel.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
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
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    // Yield a frame so the spinner DOM update flushes before the network
    // request fires. Avoids racing the response error past the spinner
    // mutation in tooling that watches for "first observable effect".
    await new Promise((resolve) => setTimeout(resolve, 80))
    try {
      await login({ email, password })
      clearAuthForm()
      navigate('/dashboard')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('login.failed', {}, { defaultValue: 'Sign in failed.' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({}),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.flexDirection('col'),
        cm.when({ from: 'md' }).flexDirection('row'),
      )}
    >
      <AuthBrandPanel />
      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
          cm.w('full'),
          cm.when({ from: 'md' }).w({ percent: 45 }),
          cm.when({ from: 'lg' }).sp('p', 16),
          cm.position('relative'),
        )}
      >
        <div className={cm.cn(cm.hiddenFrom('md'), cm.alignSelf('start'), cm.sp('mb', 12))}>
          <BrandWordmark as="span" size="lg" />
        </div>

        <div className={cm.cn(cm.w('full'), cm.maxW({ px: 440 }))}>
          <header
            className={cm.cn(
              cm.sp('mb', 10),
              cm.textAlign('center'),
              cm.when({ from: 'md' }).textAlign('left'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mb', 3),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.3 }),
                cm.textColor('primary'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.sp('mb', 2),
                cm.letterSpacing('tight'),
              )}
            >
              {t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })}
            </h1>
            <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
              {t('login.subheading', {}, { defaultValue: 'Sign in to manage your books.' })}
            </p>
          </header>

          {error ? (
            <div
              role="alert"
              aria-live="assertive"
              className={cm.cn(
                cm.sp('p', 3),
                cm.sp('mb', 4),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.bgColor('error', 10),
                cm.textColor('error'),
              )}
            >
              {error}
            </div>
          ) : null}

          <form className={cm.cn(cm.spaceBetween(6, 'vertical'))} onSubmit={handleSubmit}>
            <div>
              <label
                htmlFor="login-email"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 2),
                  cm.display('block'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
              </label>
              <div className={cm.position('relative')}>
                <span
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0, 'y'),
                    cm.offset('left', 0),
                    cm.sp('px', 3),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.textColor('on-surface-variant'),
                    cm.pointerEvents('none'),
                  )}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>mail</span>
                </span>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t(
                    'auth.passwordPlaceholderCompanyEmail',
                    {},
                    { defaultValue: 'you@company.com' },
                  )}
                  className={cm.cn(
                    cm.sp('pl', 10),
                    cm.sp('pr', 3),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.w('full'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.cornerRadius('lg'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.transition('colors'),
                  )}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 2),
                  cm.display('block'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('auth.login.password', {}, { defaultValue: 'Password' })}
              </label>
              <div className={cm.position('relative')}>
                <span
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0, 'y'),
                    cm.offset('left', 0),
                    cm.sp('px', 3),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.textColor('on-surface-variant'),
                    cm.pointerEvents('none'),
                  )}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>lock</span>
                </span>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
                  className={cm.cn(
                    cm.sp('pl', 10),
                    cm.sp('pr', 10),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.w('full'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.cornerRadius('lg'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.transition('colors'),
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0, 'y'),
                    cm.offset('right', 0),
                    cm.sp('px', 3),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.when({ on: 'focus' }).outline('none'),
                  )}
                  aria-label={
                    showPassword
                      ? t('login.hidePassword', {}, { defaultValue: 'Hide password' })
                      : t('login.showPassword', {}, { defaultValue: 'Show password' })
                  }
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            <div
              className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.textSize('sm'))}
            >
              <label
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.cursor('pointer'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className={cm.cn(
                    cm.h(4),
                    cm.w(4),
                    cm.cornerRadius('default'),
                    cm.borderColor('outline-variant'),
                    cm.textColor('primary'),
                    cm.when({ on: 'focus' }).ringColor('primary'),
                  )}
                />
                {t('auth.login.rememberMe', {}, { defaultValue: 'Remember me' })}
              </label>
              <Link
                to="/forgot-password"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).opacity(80),
                )}
                style={{ color: 'var(--color-accent-text, var(--color-accent))' }}
              >
                {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={cm.cn(
                cm.sp('py', 3),
                cm.sp('px', 4),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.w('full'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'hover' }).bgColor('primary-dark'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringOffset(2),
                cm.when({ on: 'focus' }).ringColor('primary'),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {loading
                ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
                : t('login.submit', {}, { defaultValue: 'Sign In' })}
            </button>
          </form>

          <div className={cm.cn(cm.sp('mt', 8))}>
            <OAuthButtons />
          </div>

          <p
            className={cm.cn(
              cm.sp('mt', 10),
              cm.textSize('sm'),
              cm.textCenter,
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('login.noAccount', { appName: APP_NAME }, { defaultValue: 'New to {{appName}}?' })}{' '}
            <Link
              to="/signup"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).opacity(80),
              )}
              style={{ color: 'var(--color-accent-text, var(--color-accent))' }}
            >
              {t('login.signupCta', {}, { defaultValue: 'Start your free trial' })}
            </Link>
          </p>
        </div>
      </section>
    </div>
  )
}

export default Login
