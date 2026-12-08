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
  const [rememberMe, setRememberMe] = useState(false)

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
          : t('login.failed', {}, { defaultValue: 'Invalid email or password' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <form data-mol-id="login-form" className={cm.stack(6)} onSubmit={handleSubmit}>
      <div className={cm.stack(4)}>
        <div>
          <label
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.sp('ml', 1),
              cm.display('block'),
              cm.textSize({ rem: 0.6875 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface'),
              cm.sp('mb', 1.5),
            )}
            htmlFor="email"
          >
            {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          </label>
          <div className={cm.position('relative')}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.sp('pl', 3),
                cm.sp('pr', 3),
                cm.position('absolute'),
                cm.inset(0, 'y'),
                cm.offset('left', 0),
                cm.pointerEvents('none'),
                cm.textColor('outline'),
              )}
            >
              <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>mail</span>
            </span>
            <input
              data-mol-id="login-email"
              className={cm.cn(
                cm.w('full'),
                cm.sp('pl', 10),
                cm.sp('pr', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.bgColor('surface-container-low'),
                cm.borderColor('transparent'),
                cm.cornerRadius('xl'),
                cm.textColor('on-surface'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
                cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                cm.when({ on: 'focus' }).borderColor('transparent'),
                cm.transition('all'),
                cm.duration(300),
              )}
              id="email"
              name="email"
              placeholder={t('login.emailPlaceholder', {}, { defaultValue: 'agent@rapport.io' })}
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.sp('ml', 1),
              cm.display('block'),
              cm.textSize({ rem: 0.6875 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface'),
              cm.sp('mb', 1.5),
            )}
            htmlFor="password"
          >
            {t('auth.login.password', {}, { defaultValue: 'Password' })}
          </label>
          <div className={cm.position('relative')}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.sp('pl', 3),
                cm.sp('pr', 3),
                cm.position('absolute'),
                cm.inset(0, 'y'),
                cm.offset('left', 0),
                cm.pointerEvents('none'),
                cm.textColor('outline'),
              )}
            >
              <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>lock</span>
            </span>
            <input
              data-mol-id="login-password"
              className={cm.cn(
                cm.w('full'),
                cm.sp('pl', 10),
                cm.sp('pr', 10),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.bgColor('surface-container-low'),
                cm.borderColor('transparent'),
                cm.cornerRadius('xl'),
                cm.textColor('on-surface'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
                cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                cm.when({ on: 'focus' }).borderColor('transparent'),
                cm.transition('all'),
                cm.duration(300),
              )}
              id="password"
              name="password"
              placeholder="••••••••"
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              data-mol-id="login-toggle-password"
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.sp('pl', 3),
                cm.sp('pr', 3),
                cm.position('absolute'),
                cm.inset(0, 'y'),
                cm.offset('right', 0),
                cm.textColor('outline'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={t(
                'login.togglePassword',
                {},
                { defaultValue: 'Toggle password visibility' },
              )}
              aria-pressed={showPassword}
            >
              <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </div>
      </div>
      <div className={cm.flex({ align: 'center', justify: 'between' })}>
        <div className={cm.flex({ align: 'center' })}>
          <input
            data-mol-id="login-remember"
            className={cm.cn(
              cm.w(4),
              cm.h(4),
              cm.textColor('primary'),
              cm.bgColor('surface-container-low'),
              cm.borderColor('transparent'),
              cm.cornerRadius('default'),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
            )}
            id="remember-me"
            name="remember-me"
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          />
          <label
            className={cm.cn(
              cm.sp('ml', 2),
              cm.textSize('sm'),
              cm.display('block'),
              cm.textColor('on-surface-variant'),
            )}
            htmlFor="remember-me"
          >
            {t('auth.login.rememberMe', {}, { defaultValue: 'Remember me' })}
          </label>
        </div>
        <div className={cm.textSize('sm')}>
          <Link
            data-mol-id="login-forgot-link"
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textColor('primary-container'),
              cm.transition('colors'),
            )}
            to="/forgot-password"
          >
            {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
          </Link>
        </div>
      </div>
      {error && (
        <p
          data-mol-id="login-error"
          role="alert"
          className={cm.cn(cm.textSize('sm'), cm.textCenter, cm.textColor('error'))}
        >
          {error}
        </p>
      )}
      <div>
        <button
          data-mol-id="login-submit"
          className={cm.cn(
            cm.w('full'),
            cm.flex({ justify: 'center' }),
            cm.sp('px', 4),
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.sp('py', 3.5),
            cm.borderWidth(),
            cm.borderColor('transparent'),
            cm.cornerRadius('xl'),
            cm.textColor('on-primary'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
            cm.transition('transform'),
            cm.duration(300),
            cm.ease('out'),
            cm.shadow({
              x: 0,
              y: 8,
              blur: 16,
              spread: -4,
              color: { rgb: [37, 99, 235], alpha: 0.2 },
            }),
          )}
          type="submit"
          disabled={loading}
        >
          {loading
            ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
            : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
        </button>
      </div>
    </form>
  )
}

export default LoginForm
export { LoginForm }
