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
  const [showPassword, setShowPassword] = useState(false)
  const isPending = confirmStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await confirmReset({ token, password })
      await login({ email, password })
      clearAuthForm()
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // error is tracked in confirmError from usePasswordReset hook state
    }
  }

  return (
    <AuthShell
      footer={
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <Link
            to="/login"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.decorationThickness(2),
              cm.underlineOffset(4),
            )}
          >
            {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
          </Link>
          <span className={cm.cn(cm.sp('mx', 3), cm.textColor('on-surface-variant', 40))}>|</span>
          <Link
            to="/forgot-password"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.decorationThickness(2),
              cm.underlineOffset(4),
            )}
          >
            {t('common.requestANewLink', {}, { defaultValue: 'Request a new link' })}
          </Link>
        </p>
      }
    >
      <div className={cm.textCenter}>
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('bold'),
            cm.sp('mb', 2),
            cm.fontFamily('display'),
            cm.textColor('on-surface'),
          )}
        >
          {t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'resetPassword.subtitle',
            {},
            { defaultValue: 'Enter your new password to regain access to the kitchen.' },
          )}
        </p>
      </div>
      <form className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(6))} onSubmit={handleSubmit}>
        <Field
          id="email"
          type="email"
          autoComplete="email"
          icon="mail"
          label={t('resetPassword.emailLabel', {}, { defaultValue: 'Email Address' })}
          value={email}
          onChange={setEmail}
        />
        <Field
          id="token"
          type="text"
          icon="vpn_key"
          label={t('resetPassword.tokenLabel', {}, { defaultValue: 'Reset Token' })}
          placeholder={t(
            'auth.resetPassword.fromTheEmailWeSent',
            {},
            { defaultValue: 'From the email we sent' },
          )}
          value={token}
          onChange={setToken}
        />

        <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
          <label
            htmlFor="password"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.sp('ml', 1),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('settings.changePasswordModal.newPassword', {}, { defaultValue: 'New Password' })}
          </label>
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('px', 4),
              cm.position('relative'),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('lg', 'top'),
              cm.sp('py', 3.5),
              cm.borderWidth(2, 'bottom'),
              cm.borderColor('transparent'),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
            )}
          >
            <span
              className={cm.cn(
                cm.sp('mr', 3),
                cm.textSize('xl'),
                cm.iconGlyphFont,
                cm.textColor('outline'),
              )}
            >
              lock
            </span>
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              minLength={8}
              required
              placeholder={t(
                'common.atLeast8Characters',
                {},
                { defaultValue: 'At least 8 characters' },
              )}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={cm.cn(
                cm.w('full'),
                cm.sp('p', 0),
                cm.fontWeight('medium'),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).ring(0),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('outline', 60),
              )}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={
                showPassword
                  ? t('resetPassword.hidePassword', {}, { defaultValue: 'Hide password' })
                  : t('resetPassword.showPassword', {}, { defaultValue: 'Show password' })
              }
              className={cm.cn(
                cm.sp('ml', 2),
                cm.textColor('outline'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </div>

        {confirmError && (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.textCenter,
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
              cm.cornerRadius('xl'),
            )}
          >
            {confirmError.message}
          </div>
        )}

        <button
          type="submit"
          disabled={isPending}
          className={cm.cn(
            cm.sp('py', 4),
            cm.roundedFull,
            cm.textSize('lg'),
            cm.sp('mt', 2),
            cm.fontWeight('bold'),
            cm.textColor('on-primary'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('tertiary'),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.when({ on: 'hover' }).shadowColor('primary', 20),
            cm.when({ on: 'active' }).scale(95),
            cm.transition('all'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          {isPending
            ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
            : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
        </button>
      </form>
    </AuthShell>
  )
}

interface FieldProps {
  id: string
  type: string
  icon: string
  label: string
  value: string
  onChange: (v: string) => void
  autoComplete?: string
  placeholder?: string
}

function Field({ id, type, icon, label, value, onChange, autoComplete, placeholder }: FieldProps) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.sp('ml', 1),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </label>
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.sp('px', 4),
          cm.position('relative'),
          cm.bgColor('surface-container-low'),
          cm.cornerRadius('lg', 'top'),
          cm.sp('py', 3.5),
          cm.borderWidth(2, 'bottom'),
          cm.borderColor('transparent'),
          cm.when({ on: 'focus-within' }).borderColor('primary'),
        )}
      >
        <span
          className={cm.cn(
            cm.sp('mr', 3),
            cm.textSize('xl'),
            cm.iconGlyphFont,
            cm.textColor('outline'),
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
            cm.w('full'),
            cm.sp('p', 0),
            cm.fontWeight('medium'),
            cm.bgColor('transparent'),
            cm.borderStyle('none'),
            cm.when({ on: 'focus' }).ring(0),
            cm.textColor('on-surface'),
            cm.when({ part: 'placeholder' }).textColor('outline', 60),
          )}
        />
      </div>
    </div>
  )
}
