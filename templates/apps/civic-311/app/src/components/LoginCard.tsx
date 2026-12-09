import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { OAuthProviderLogo } from '@molecule/app-oauth-logos-react'
import { useAuth, useOAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { oauthConfig } from '../config.js'

function LoginCard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { login } = useAuth()
  const { redirect } = useOAuth(oauthConfig)
  const navigate = useNavigate()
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
      navigate('/')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('auth.error.loginFailed', {}, { defaultValue: 'Login failed' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.shadow('sm'),
        cm.overflow('hidden'),
      )}
    >
      <div className={cm.cn(cm.sp('p', 8), cm.when({ from: 'md' }).sp('p', 10), cm.stack(10))}>
        <header className={cm.stack(2)}>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ rem: 2.25 }),
              cm.lineHeight('tight'),
              cm.letterSpacing({ em: -0.02 }),
              cm.textColor('on-surface'),
            )}
          >
            {t('login.cardTitle', {}, { defaultValue: 'Sign in to CivicPulse' })}
          </h2>
          <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
            {t(
              'login.welcomeSubheading',
              {},
              {
                defaultValue:
                  'Manage your reported municipal issues, subscribe to neighborhood alerts, and access Riverton 311 services.',
              },
            )}
          </p>
        </header>
        {error && (
          <div
            data-mol-id="login-error"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.textCenter,
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
              cm.cornerRadius('lg'),
            )}
            role="alert"
          >
            {error}
          </div>
        )}
        <form className={cm.stack(6)} onSubmit={handleSubmit}>
          {/* Email Field */}
          <div className={cm.stack(2)}>
            <label
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.display('block'),
                cm.textColor('on-surface-variant'),
                cm.letterSpacing('wide'),
                cm.textTransform('uppercase'),
              )}
              htmlFor="email"
            >
              {t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
            </label>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3.5),
                cm.bgColor('surface-container-low'),
                cm.borderStyle('none'),
                cm.cornerRadius('lg'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('outline'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary-container'),
                cm.transition('all'),
              )}
              id="email"
              name="email"
              placeholder={t(
                'auth.passwordPlaceholderNameCompany',
                {},
                { defaultValue: 'name@company.com' },
              )}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          {/* Password Field */}
          <div className={cm.stack(2)}>
            <div className={cm.flex({ align: 'center', justify: 'between', gap: 3, wrap: 'wrap' })}>
              <label
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.display('block'),
                  cm.textColor('on-surface-variant'),
                  cm.letterSpacing('wide'),
                  cm.textTransform('uppercase'),
                )}
                htmlFor="password"
              >
                {t('auth.login.password', {}, { defaultValue: 'Password' })}
              </label>
              <Link
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textColor('primary-container'),
                  cm.transition('colors'),
                )}
                to="/forgot-password"
              >
                {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
              </Link>
            </div>
            <div className={cm.cn(cm.position('relative'))}>
              <input
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 3.5),
                  cm.bgColor('surface-container-low'),
                  cm.borderStyle('none'),
                  cm.cornerRadius('lg'),
                  cm.textColor('on-surface'),
                  cm.when({ part: 'placeholder' }).textColor('outline'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary-container'),
                  cm.transition('all'),
                )}
                id="password"
                name="password"
                placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('right', 4),
                  cm.offset('top', '1/2'),
                  cm.translateY('-1/2'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.transition('colors'),
                )}
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={
                  showPassword
                    ? t('login.hidePassword', {}, { defaultValue: 'Hide password' })
                    : t('login.showPassword', {}, { defaultValue: 'Show password' })
                }
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                  data-icon="visibility"
                >
                  {showPassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>
          {/* Sign In Button */}
          <button
            className={cm.cn(
              cm.w('full'),
              cm.sp('py', 4),
              cm.sp('px', 6),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              'bg-login-gradient',
              cm.textColor('white'),
              cm.letterSpacing('wide'),
              cm.transition('all'),
              cm.when({ on: 'hover' }).opacity(95),
              cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
              'login-card-shadow',
            )}
            type="submit"
            disabled={loading}
          >
            {loading
              ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
              : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </button>
        </form>
        {/* Divider */}
        <div className={cm.cn(cm.position('relative'))}>
          <div
            aria-hidden="true"
            className={cm.cn(cm.flex({ align: 'center' }), cm.position('absolute'), cm.inset(0))}
          >
            <div
              className={cm.cn(
                cm.w('full'),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('surface-container-high'),
              )}
            ></div>
          </div>
          <div
            className={cm.cn(
              cm.flex({ justify: 'center' }),
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.position('relative'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            <span
              className={cm.cn(
                cm.sp('px', 4),
                cm.bgColor('surface-container-lowest'),
                cm.textColor('outline'),
              )}
            >
              {t('login.continueWith', {}, { defaultValue: 'or continue with' })}
            </span>
          </div>
        </div>
        {/* Social Logins */}
        <div className={cm.grid({ cols: 3, gap: 'md' })}>
          {(['google', 'github', 'gitlab'] as const).map((provider) => {
            const labelKey = `login.continueWith${provider[0].toUpperCase()}${provider.slice(1)}`
            const fallback = `Continue with ${provider[0].toUpperCase()}${provider.slice(1)}`
            return (
              <button
                key={provider}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.sp('py', 3),
                  cm.sp('px', 4),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-high'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-variant'),
                  cm.transition('colors'),
                  'group',
                )}
                onClick={() => {
                  redirect(provider)
                }}
                aria-label={t(labelKey, {}, { defaultValue: fallback })}
              >
                <span
                  className={cm.cn(
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                  )}
                >
                  <OAuthProviderLogo provider={provider} size={22} ariaLabel="" />
                </span>
              </button>
            )
          })}
        </div>
      </div>
      {/* Card Footer */}
      <div
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('py', 5),
          cm.textCenter,
          cm.bgColor('surface-container-low'),
        )}
      >
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('auth.login.dontHaveAccount', {}, { defaultValue: "Don't have an account?" })}
          <Link
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textColor('primary-container'),
              cm.transition('colors'),
              cm.sp('ml', 1),
            )}
            to="/signup"
          >
            {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
          </Link>
        </p>
      </div>
    </div>
  )
}

export default LoginCard
export { LoginCard }
