import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { AuthShell } from '../components/AuthShell.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const { login } = useLogin()

  const [token, setToken] = useConsumedSearchParam('token')
  const urlEmail = searchParams.get('email') ?? undefined
  // Cross-view auth form persistence — the reset link's ?email= seeds it and
  // wins; the email also carries from the Forgot/Login views. Cleared on success.
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState(urlEmail ? { initialFields: { email: urlEmail } } : undefined)
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')

  const isSubmitting = confirmStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) return
    try {
      await confirmReset({ token, password })
      await login({ email, password })
      clearAuthForm()
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // error is tracked in hook state (confirmError) and surfaced by the form
    }
  }

  const inputClass = cm.cn(
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.fontWeight('medium'),
    cm.textSize('sm'),
    cm.bgColor('surface-container-low'),
    cm.borderWidth(),
    cm.borderColor('outline-variant', undefined, 40),
    cm.cornerRadius('xl'),
    cm.when({ on: 'focus' }).bgColor('surface'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary', 30),
    cm.transition('all'),
    cm.outline('none'),
  )
  const labelClass = cm.cn(
    cm.fontWeight('bold'),
    cm.textSize('xs'),
    cm.textTransform('uppercase'),
    cm.letterSpacing('widest'),
    cm.textColor('on-surface-variant'),
  )

  return (
    <AuthShell
      eyebrow={t(
        'auth.resetPassword.setNewPasswordShort',
        {},
        { defaultValue: 'Set new password' },
      )!}
      heading={t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })!}
      subheading={t(
        'reset.subheading',
        {},
        { defaultValue: 'Choose a strong password — at least 8 characters with one number.' },
      )!}
      bottomLink={{
        to: '/login',
        prompt: t('reset.backPrompt', {}, { defaultValue: 'Need a different email?' })!,
        cta: t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })!,
      }}
    >
      <form onSubmit={handleSubmit} data-mol-id="reset-form" className={cm.cn(cm.stack(5))}>
        <label className={cm.cn(cm.stack(2))}>
          <span className={labelClass}>
            {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          </span>
          <input
            id="reset-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            className={inputClass}
          />
        </label>
        <label className={cm.cn(cm.stack(2))}>
          <span className={labelClass}>
            {t('auth.resetPassword.resetToken', {}, { defaultValue: 'Reset token' })}
          </span>
          <input
            id="reset-token"
            type="text"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            required
            placeholder={t(
              'auth.resetPassword.pasteTokenFromEmail',
              {},
              { defaultValue: 'Paste the token from your email' },
            )!}
            className={inputClass}
          />
        </label>
        <label className={cm.cn(cm.stack(2))}>
          <span className={labelClass}>
            {t('reset.password', {}, { defaultValue: 'New password' })}
          </span>
          <input
            id="reset-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
            className={inputClass}
          />
        </label>
        <label className={cm.cn(cm.stack(2))}>
          <span className={labelClass}>
            {t('auth.signup.confirmNewPassword', {}, { defaultValue: 'Confirm new password' })}
          </span>
          <input
            id="reset-confirm"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            required
            className={inputClass}
          />
          {confirm && confirm !== password && (
            <span
              className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'), cm.textColor('error'))}
            >
              {t(
                'auth.signup.passwordsDoNotMatchPeriod',
                {},
                { defaultValue: 'Passwords do not match.' },
              )}
            </span>
          )}
        </label>
        {confirmError && (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('p', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container', 40),
              cm.textColor('on-error-container'),
            )}
          >
            {confirmError.message}
          </div>
        )}
        <button
          type="submit"
          disabled={
            isSubmitting || (confirm !== '' && confirm !== password) || password !== confirm
          }
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('white'),
            cm.cornerRadius('xl'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
            cm.transition('transform'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          {isSubmitting
            ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
            : t('reset.cta', {}, { defaultValue: 'Reset password & sign in' })}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>arrow_forward</span>
        </button>
      </form>
    </AuthShell>
  )
}

export default ResetPassword
