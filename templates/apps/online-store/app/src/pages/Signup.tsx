import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useAuth, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { register } = useAuth()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/', { replace: true })
  }, [isAuthenticated, navigate])
  // Cross-view auth form persistence via the shared @molecule hook: the
  // non-secret identity fields (email, name) are shared across the auth
  // views (Login/Signup/Forgot/Reset) and cleared on success. Secrets
  // (password) are deliberately kept in LOCAL state, never shared — see
  // useAuthFormState's docs for the rationale.
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const name = authFormFields.name ?? ''
  const setName = (value: string): void => setAuthFormField('name', value)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await register({ name, email, password })
      clearAuthForm()
      navigate('/')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('signup.genericError', {}, { defaultValue: 'Signup failed' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('p', 4),
        cm.minH('screen'),
        cm.surfaceSecondary,
      )}
    >
      {/* Auth Card */}
      <main
        className={cm.cn(
          cm.w('full'),
          cm.maxW('[420px]'),
          cm.stack(8),
          cm.bgColor('surface'),
          cm.cornerRadius('lg'),
          'shadow-ambient',
          cm.sp('px', { px: 48 }),
          cm.sp('py', { px: 44 }),
        )}
      >
        {/* Header */}
        <header className={cm.textCenter}>
          <h1
            className={cm.cn(
              cm.sp('mb', 1),
              cm.textSize({ px: 28 }),
              cm.fontWeight(900),
              cm.textColor({ var: '--mol-color-secondary' }),
              cm.lineHeight('tight'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('signup.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
          </h1>
          <h2
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.sp('mb', 1),
              cm.textSize({ px: 22 }),
              cm.textColor({ var: '--mol-color-secondary' }),
            )}
          >
            {t('auth.signup.createAnAccount', {}, { defaultValue: 'Create an account' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('status-refunded'))}>
            {t('signup.subtitle', {}, { defaultValue: 'Sign up to get started' })}
          </p>
        </header>
        {/* Form */}
        <form className={cm.stack(4)} onSubmit={handleSubmit}>
          {error && (
            <div
              className={cm.cn(
                cm.sp('p', 3),
                cm.textCenter,
                cm.bgColor('error-light'),
                cm.textColor('error'),
                cm.cornerRadius({ px: 8 }),
                cm.textSize({ px: 14 }),
              )}
              role="alert"
            >
              {error}
            </div>
          )}
          {/* Name Input */}
          <div className={cm.flex({ direction: 'col' })}>
            <label
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textSize({ px: 14 }),
                cm.textColor({ var: '--color-label-text' }),
                cm.sp('mb', 1.5),
              )}
              htmlFor="name"
            >
              {t('form.name', {}, { defaultValue: 'Name' })}
            </label>
            <input
              className={cm.cn(
                cm.sp('px', 3),
                cm.h('[44px]'),
                cm.bgColor('surface-secondary'),
                cm.borderColor({ var: '--color-star-empty' }),
                cm.borderWidth(),
                cm.cornerRadius({ px: 8 }),
                cm.textSize({ px: 14 }),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.transition('all'),
                cm.when({ part: 'placeholder' }).textColor('price-original'),
              )}
              data-mol-id="signup-name-input"
              id="name"
              name="name"
              onChange={(e) => setName(e.target.value)}
              placeholder={t('auth.signup.name', {}, { defaultValue: 'Your name' })}
              required={true}
              type="text"
              value={name}
            />
          </div>
          {/* Email Input */}
          <div className={cm.flex({ direction: 'col' })}>
            <label
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textSize({ px: 14 }),
                cm.textColor({ var: '--color-label-text' }),
                cm.sp('mb', 1.5),
              )}
              htmlFor="email"
            >
              {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
            </label>
            <input
              className={cm.cn(
                cm.sp('px', 3),
                cm.h('[44px]'),
                cm.bgColor('surface-secondary'),
                cm.borderColor({ var: '--color-star-empty' }),
                cm.borderWidth(),
                cm.cornerRadius({ px: 8 }),
                cm.textSize({ px: 14 }),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.transition('all'),
                cm.when({ part: 'placeholder' }).textColor('price-original'),
              )}
              data-mol-id="signup-email-input"
              id="email"
              name="email"
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t(
                'auth.passwordPlaceholderEmail',
                {},
                { defaultValue: 'you@example.com' },
              )}
              required={true}
              type="email"
              value={email}
            />
          </div>
          {/* Password Input */}
          <div className={cm.flex({ direction: 'col' })}>
            <label
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textSize({ px: 14 }),
                cm.textColor({ var: '--color-label-text' }),
                cm.sp('mb', 1.5),
              )}
              htmlFor="password"
            >
              {t('auth.login.password', {}, { defaultValue: 'Password' })}
            </label>
            <input
              className={cm.cn(
                cm.sp('px', 3),
                cm.h('[44px]'),
                cm.bgColor('surface-secondary'),
                cm.borderColor({ var: '--color-star-empty' }),
                cm.borderWidth(),
                cm.cornerRadius({ px: 8 }),
                cm.textSize({ px: 14 }),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.transition('all'),
                cm.when({ part: 'placeholder' }).textColor('price-original'),
              )}
              data-mol-id="signup-password-input"
              id="password"
              name="password"
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
              required={true}
              type="password"
              value={password}
            />
          </div>
          {/* Submit Button */}
          <div className={cm.sp('pt', 2)}>
            <button
              className={cm.cn(
                cm.w('full'),
                cm.fontWeight('semibold'),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.h('[44px]'),
                cm.bgColor('primary'),
                cm.textColor('white'),
                cm.textSize({ px: 15 }),
                cm.cornerRadius({ px: 8 }),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                cm.transition('all'),
              )}
              data-mol-id="signup-submit-button"
              disabled={loading}
              type="submit"
            >
              {loading
                ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
                : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
            </button>
          </div>
        </form>
        <OAuthButtons />
        {/* Footer Link */}
        <footer className={cm.textCenter}>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('status-refunded'))}>
            {t('auth.login.alreadyHaveAccount', {}, { defaultValue: 'Already have an account?' })}{' '}
            <Link
              className={cm.cn(
                cm.textColor('in-stock'),
                cm.fontWeight('semibold'),
                cm.when({ on: 'hover' }).textColor('primary-dark'),
                cm.transition('colors'),
              )}
              data-mol-id="signup-signin-link"
              to="/login"
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
          </p>
        </footer>
      </main>
    </div>
  )
}

export default Signup
export { Signup, Signup as SignupPage }
