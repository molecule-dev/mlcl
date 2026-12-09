import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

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
  const mismatch = confirm.length > 0 && password !== confirm
  const tooShort = password.length > 0 && password.length < 12

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (mismatch || tooShort) return
    try {
      await confirmReset({ token, password })
      await login({ email, password })
      clearAuthForm()
      navigate('/vaults', { replace: true })
    } catch (_error) {
      /* error rendered below via resetError/loginError hook state */
    }
  }

  return (
    <AuthShell
      heading={t('resetPassword.heading', {}, { defaultValue: 'Set new credentials' })}
      tagline={t(
        'resetPassword.tagline',
        {},
        { defaultValue: 'Choose a strong password — minimum 12 characters.' },
      )}
      footer={
        <Link
          to="/login"
          className={cm.cn(
            cm.fontFamily('headline'),
            cm.fontWeight('medium'),
            'text-text',
            cm.textDecoration('underline'),
            cm.decorationColor('border'),
            cm.underlineOffset(4),
            cm.transition('colors'),
            cm.when({ on: 'hover' }).textColor('primary'),
          )}
        >
          {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
        </Link>
      }
    >
      <form
        className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(5))}
        onSubmit={handleSubmit}
      >
        <Field
          id="reset-email"
          icon="mail"
          label={t('resetPassword.email', {}, { defaultValue: 'Account email' })}
          placeholder="you@arcanum.dev"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
        />
        <Field
          id="reset-token"
          icon="vpn_key"
          label={t('auth.resetPassword.resetToken', {}, { defaultValue: 'Reset token' })}
          placeholder="••••-••••-••••"
          type="text"
          value={token}
          onChange={setToken}
        />
        <Field
          id="reset-password"
          icon="lock"
          label={t('resetPassword.newPassword', {}, { defaultValue: 'New master password' })}
          placeholder="•••••••••••• (min 12 characters)"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
        />
        <Field
          id="reset-confirm"
          icon="lock"
          label={t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
          placeholder="••••••••••••"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={setConfirm}
        />

        {(mismatch || tooShort) && (
          <div
            role="alert"
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('warning', undefined, 30),
              cm.bgColor('warning', 10),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textColor('warning'),
            )}
          >
            {mismatch
              ? t(
                  'auth.signup.passwordsDoNotMatchPeriod',
                  {},
                  { defaultValue: 'Passwords do not match.' },
                )
              : t(
                  'resetPassword.tooShort',
                  {},
                  { defaultValue: 'Password must be at least 12 characters.' },
                )}
          </div>
        )}

        {confirmError && (
          <div
            role="alert"
            data-mol-id="reset-error"
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
              cm.bgColor('error', 10),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textColor('error'),
            )}
          >
            {confirmError.message}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting || mismatch || tooShort}
          className={cm.cn(
            cm.display('flex'),
            cm.h(10),
            cm.w('full'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.gap(2),
            cm.cornerRadius('md'),
            cm.bgColor('primary'),
            cm.fontFamily('headline'),
            cm.fontWeight('bold'),
            cm.textColor('on-primary'),
            cm.transition('all'),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
            cm.when({ on: 'focus' }).outline('none'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringColor('primary'),
            cm.when({ on: 'focus' }).ringOffset(2),
            cm.when({ on: 'focus' }).ringOffsetColor('surface'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          {isSubmitting
            ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
            : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
        </button>
      </form>
    </AuthShell>
  )
}

interface FieldProps {
  id: string
  icon: string
  label: string
  placeholder: string
  type: string
  autoComplete?: string
  value: string
  onChange: (v: string) => void
}

function Field({ id, icon, label, placeholder, type, autoComplete, value, onChange }: FieldProps) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.display('block'),
          cm.fontFamily('mono'),
          cm.textSize({ px: 11 }),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          'text-muted',
        )}
      >
        {label}
      </label>
      <div className={cm.cn(cm.position('relative'), cm.display('flex'), cm.alignItems('center'))}>
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.iconGlyphFont,
            cm.pointerEvents('none'),
            cm.position('absolute'),
            cm.offset('left', 3),
            cm.textSize('lg'),
            'text-muted/60',
          )}
        >
          {icon}
        </span>
        <input
          id={id}
          type={type}
          autoComplete={autoComplete}
          required
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cm.cn(
            cm.h(10),
            cm.w('full'),
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.borderColor('border'),
            cm.bgColor('background'),
            cm.sp('pl', 10),
            cm.sp('pr', 3),
            cm.fontFamily('mono'),
            cm.textSize('sm'),
            'text-text',
            'placeholder:text-muted/40',
            cm.transition('all'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.when({ on: 'focus' }).ring(1),
            cm.when({ on: 'focus' }).ringColor('primary'),
          )}
        />
      </div>
    </div>
  )
}

export default ResetPassword
