import React, { useState } from 'react'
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
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({})
  const [submitting, setSubmitting] = useState(false)
  const inputCls = cm.cn(
    cm.w('full'),
    cm.sp('py', 3),
    cm.sp('px', 4),
    cm.display('block'),
    cm.cornerRadius({ px: 12 }),
    cm.borderWidth(0),
    cm.bgColor('surface-container-low'),
    cm.textColor('on-surface'),
    cm.shadow('sm'),
    cm.ring(1),
    cm.ringInset,
    cm.ringColor('outline-variant', 20),
    cm.when({ part: 'placeholder' }).textColor('outline'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringInset,
    cm.when({ on: 'focus' }).ringColor('primary'),
    cm.when({ from: 'sm' }).textSize('sm'),
    cm.when({ from: 'sm' }).lineHeight(6),
    cm.transition('all'),
    cm.duration(200),
  )
  const passwordInputCls = cm.cn(
    cm.w('full'),
    cm.sp('py', 3),
    cm.sp('px', 4),
    cm.sp('pr', 10),
    cm.display('block'),
    cm.cornerRadius({ px: 12 }),
    cm.borderWidth(0),
    cm.bgColor('surface-container-low'),
    cm.textColor('on-surface'),
    cm.shadow('sm'),
    cm.ring(1),
    cm.ringInset,
    cm.ringColor('outline-variant', 20),
    cm.when({ part: 'placeholder' }).textColor('outline'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringInset,
    cm.when({ on: 'focus' }).ringColor('primary'),
    cm.when({ from: 'sm' }).textSize('sm'),
    cm.when({ from: 'sm' }).lineHeight(6),
    cm.transition('all'),
    cm.duration(200),
  )

  function validate() {
    const next: typeof errors = {}
    if (!email) next.email = t('validation.emailRequired', {}, { defaultValue: 'Email required' })
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
      next.email = t('validation.emailInvalid', {}, { defaultValue: 'Enter a valid email' })
    if (!password)
      next.password = t('validation.passwordRequired', {}, { defaultValue: 'Password required' })
    else if (password.length < 8)
      next.password = t('common.atLeast8Characters', {}, { defaultValue: 'At least 8 characters' })
    return next
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const v = validate()
    setErrors(v)
    if (Object.keys(v).length > 0) return
    setSubmitting(true)
    try {
      await login({ email, password })
      clearAuthForm()
      navigate('/dashboard')
    } catch (err) {
      setErrors({
        form:
          err instanceof Error
            ? err.message
            : t('auth.error.loginFailed', {}, { defaultValue: 'Login failed' }),
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className={cm.cn(cm.w('full'), cm.stack(5))} onSubmit={handleSubmit}>
      {/* Email */}
      <div className={cm.stack(1)}>
        <label
          className={cm.cn(
            cm.fontWeight('medium'),
            cm.display('block'),
            cm.fontFamily('label'),
            cm.textSize({ px: 11 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.05 }),
            cm.textColor('on-surface-variant'),
          )}
          htmlFor="email"
        >
          {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
        </label>
        <div className={cm.position('relative')}>
          <input
            autoComplete="email"
            className={inputCls}
            id="email"
            name="email"
            required={true}
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setErrors((er) => ({ ...er, email: undefined }))
            }}
            aria-invalid={!!errors.email}
          />
        </div>
        {errors.email && (
          <p role="alert" className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}>
            {errors.email}
          </p>
        )}
      </div>
      {/* Password */}
      <div className={cm.stack(1)}>
        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <label
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.display('block'),
              cm.fontFamily('label'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.05 }),
              cm.textColor('on-surface-variant'),
            )}
            htmlFor="password"
          >
            {t('auth.login.password', {}, { defaultValue: 'Password' })}
          </label>
          <Link
            className={cm.cn(
              cm.fontFamily('label'),
              cm.textSize({ px: 11 }),
              cm.fontWeight('medium'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textColor('primary-container'),
              cm.transition('colors'),
            )}
            to="/forgot-password"
          >
            {t('login.forgotPassword', {}, { defaultValue: 'Forgot Password?' })}
          </Link>
        </div>
        <div className={cm.position('relative')}>
          <input
            autoComplete="current-password"
            className={passwordInputCls}
            id="password"
            name="password"
            required={true}
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setErrors((er) => ({ ...er, password: undefined }))
            }}
            aria-invalid={!!errors.password}
          />
          <button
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
        {errors.password && (
          <p role="alert" className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}>
            {errors.password}
          </p>
        )}
      </div>
      {errors.form && (
        <p
          role="alert"
          data-mol-id="login-error"
          className={cm.cn(cm.textSize('xs'), cm.textCenter, cm.textColor('error'))}
        >
          {errors.form}
        </p>
      )}
      {/* Submit Button */}
      <div className={cm.sp('pt', 2)}>
        <button
          className={cm.cn(
            cm.w('full'),
            cm.flex({ justify: 'center' }),
            cm.sp('py', 3),
            cm.sp('px', 4),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            'btn-gradient',
            cm.cornerRadius({ px: 12 }),
            cm.textColor('on-primary'),
            cm.shadow('sm'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.when({ on: 'focus-visible' }).outline(),
            cm.when({ on: 'focus-visible' }).outline(2),
            cm.when({ on: 'focus-visible' }).outlineOffset(2),
            cm.when({ on: 'focus-visible' }).outlineColor('primary'),
            cm.transition('all'),
            cm.duration(200),
            cm
              .when({ on: 'hover' })
              .shadow({ x: 0, y: 8, blur: 32, color: { rgb: [26, 26, 46], alpha: 0.12 } }),
            cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
          )}
          type="submit"
          disabled={submitting}
        >
          {submitting
            ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
            : t('login.submit', {}, { defaultValue: 'Sign In' })}
        </button>
      </div>
    </form>
  )
}

export default LoginForm
export { LoginForm }
