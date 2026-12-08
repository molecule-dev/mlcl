import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function LoginForm() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { login } = useAuth()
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
    <form className={cm.cn(cm.w('full'), cm.stack(6))} onSubmit={handleSubmit}>
      {/* Email Field */}
      <div className={cm.stack(2)}>
        <label
          htmlFor="login-email"
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.sp('ml', 1),
            cm.display('block'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('login.email', {}, { defaultValue: 'Email Address' })}
        </label>
        <div className={cm.cn(cm.position('relative'))}>
          <input
            className={cm.cn(
              cm.w('full'),
              cm.sp('px', 4),
              cm.bgColor('surface-container-high'),
              cm.borderWidth(0),
              'rounded-DEFAULT',
              cm.sp('py', 3.5),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('outline'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary-container'),
              cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
              cm.transition('all'),
              cm.duration(300),
            )}
            id="login-email"
            name="email"
            autoComplete="email"
            placeholder={t(
              'auth.passwordPlaceholderEmail',
              {},
              { defaultValue: 'you@example.com' },
            )}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
      </div>
      {/* Password Field */}
      <div className={cm.stack(2)}>
        <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }), cm.sp('px', 1))}>
          <label
            htmlFor="login-password"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.login.password', {}, { defaultValue: 'Password' })}
          </label>
          <Link
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('tertiary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.transition('all'),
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
              cm.bgColor('surface-container-high'),
              cm.borderWidth(0),
              'rounded-DEFAULT',
              cm.sp('py', 3.5),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('outline'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary-container'),
              cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
              cm.transition('all'),
              cm.duration(300),
            )}
            id="login-password"
            name="password"
            autoComplete="current-password"
            placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
            aria-label={
              showPassword
                ? t('login.hidePassword', {}, { defaultValue: 'Hide password' })
                : t('login.showPassword', {}, { defaultValue: 'Show password' })
            }
            aria-pressed={showPassword}
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', 4),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('outline'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
            type="button"
            onClick={() => setShowPassword(!showPassword)}
          >
            <span
              className={cm.cn('material-symbols-outlined')}
              data-icon={showPassword ? 'visibility_off' : 'visibility'}
            >
              {showPassword ? 'visibility_off' : 'visibility'}
            </span>
          </button>
        </div>
      </div>
      {error && (
        <div
          data-mol-id="login-error"
          role="alert"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textCenter,
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.roundedFull,
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
          )}
        >
          {error}
        </div>
      )}
      {/* CTA Button */}
      <button
        className={cm.cn(
          cm.w('full'),
          cm.sp('py', 4),
          cm.sp('px', 6),
          cm.roundedFull,
          cm.fontWeight('bold'),
          cm.textSize('lg'),
          cm.sp('mt', 2),
          cm.gradientDirection('r'),
          cm.gradientFrom('primary'),
          cm.gradientTo('secondary'),
          cm.textColor('white'),
          cm.shadow('lg'),
          cm.when({ on: 'hover' }).opacity(90),
          cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
          cm.transition('all'),
          cm.duration(200),
          cm.when({ on: 'disabled' }).opacity(60),
        )}
        type="submit"
        disabled={loading}
      >
        {loading
          ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
          : t('login.submit', {}, { defaultValue: 'Sign In' })}
      </button>
    </form>
  )
}

export default LoginForm
export { LoginForm }
