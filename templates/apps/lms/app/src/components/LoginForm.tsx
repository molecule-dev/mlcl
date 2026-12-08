import { useState } from 'react'
import { Link } from 'react-router'
import { useNavigate } from 'react-router'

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
  const [rememberMe, setRememberMe] = useState(false)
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
          : t('login.errorInvalidCredentials', {}, { defaultValue: 'Invalid email or password.' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <form className={cm.stack(6)} onSubmit={handleSubmit}>
      {error && (
        <div
          data-mol-id="login-error"
          role="alert"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
          )}
        >
          {error}
        </div>
      )}
      {/* Email Field */}
      <div>
        <label
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.sp('mb', 2),
            cm.display('block'),
            cm.textSize({ rem: 0.6875 }),
            cm.textColor('on-surface-variant'),
            cm.letterSpacing({ em: 0.05 }),
            cm.fontFamily('label'),
          )}
          htmlFor="email"
        >
          {t('login.email', {}, { defaultValue: 'EMAIL' })}
        </label>
        <div className={cm.cn(cm.position('relative'))}>
          <input
            className={cm.cn(
              cm.w('full'),
              cm.sp('py', 4),
              cm.sp('px', 5),
              cm.textSize('sm'),
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.cornerRadius('xl'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('outline'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.transition('all'),
            )}
            id="email"
            name="email"
            placeholder={t('login.emailPlaceholder', {}, { defaultValue: 'Enter your email' })}
            required={true}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
      </div>
      {/* Password Field */}
      <div>
        <label
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.sp('mb', 2),
            cm.display('block'),
            cm.textSize({ rem: 0.6875 }),
            cm.textColor('on-surface-variant'),
            cm.letterSpacing({ em: 0.05 }),
            cm.fontFamily('label'),
          )}
          htmlFor="password"
        >
          {t('login.password', {}, { defaultValue: 'PASSWORD' })}
        </label>
        <div className={cm.cn(cm.position('relative'))}>
          <input
            className={cm.cn(
              cm.w('full'),
              cm.sp('py', 4),
              cm.sp('px', 5),
              cm.sp('pr', 12),
              cm.textSize('sm'),
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.cornerRadius('xl'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('outline'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.transition('all'),
            )}
            id="password"
            name="password"
            placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
            required={true}
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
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
            data-mol-id="btn-toggle-password"
            aria-label={
              showPassword
                ? t('login.hidePassword', {}, { defaultValue: 'Hide password' })
                : t('login.showPassword', {}, { defaultValue: 'Show password' })
            }
            onClick={() => setShowPassword((v) => !v)}
          >
            <span className={cm.cn('material-symbols-outlined')}>
              {showPassword ? 'visibility_off' : 'visibility'}
            </span>
          </button>
        </div>
      </div>
      {/* Remember & Forgot */}
      <div className={cm.flex({ align: 'center', justify: 'between' })}>
        <label className={cm.cn(cm.flex({ align: 'center' }), cm.cursorPointer, 'group')}>
          <div className={cm.cn(cm.flex({ align: 'center' }), cm.position('relative'))}>
            <input
              className={cm.cn(
                cm.h(5),
                cm.w(5),
                cm.textPrimary,
                'peer',
                cm.cornerRadius('default'),
                cm.borderStyle('none'),
                cm.bgColor('surface-container-low'),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.transition('all'),
              )}
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.cornerRadius('default'),
                cm.pointerEvents('none'),
                cm.borderWidth(2),
                cm.borderColor('transparent'),
                cm.when({ peer: 'checked' }).borderColor('primary'),
                cm.opacity(0),
                cm.when({ peer: 'checked' }).opacity(100),
                cm.transition('opacity'),
              )}
            ></div>
          </div>
          <span
            className={cm.cn(
              cm.sp('ml', 2),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.when({ group: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            {t('auth.login.rememberMe', {}, { defaultValue: 'Remember me' })}
          </span>
        </label>
        <Link
          className={cm.cn(
            cm.textSize({ rem: 0.875 }),
            cm.fontWeight('semibold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).opacity(80),
            cm.transition('opacity'),
          )}
          to="/forgot-password"
        >
          {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
        </Link>
      </div>
      {/* CTA Button */}
      <button
        className={cm.cn(
          cm.w('full'),
          cm.fontWeight('semibold'),
          cm.sp('py', 4),
          cm.flex({ align: 'center', justify: 'center', gap: 2 }),
          'scholar-gradient',
          cm.textColor('on-primary'),
          cm.cornerRadius('xl'),
          cm.shadow('lg'),
          cm.shadowColor('primary', 20),
          cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
          cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
          cm.transition('all'),
          'group',
        )}
        type="submit"
        data-mol-id="btn-login"
        disabled={loading}
      >
        <span>
          {loading
            ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
            : t('login.signIn', {}, { defaultValue: 'Sign In' })}
        </span>
        {!loading && (
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ rem: 1.2 }),
              cm.when({ group: 'hover' }).translateX(1),
              cm.transition('transform'),
            )}
          >
            arrow_forward
          </span>
        )}
      </button>
    </form>
  )
}

export default LoginForm
export { LoginForm }
