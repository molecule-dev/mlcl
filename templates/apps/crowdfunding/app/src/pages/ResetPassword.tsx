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

  const isSubmitting = confirmStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await confirmReset({ token, password })
      await login({ email, password })
      clearAuthForm()
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // Error tracked in hook state
    }
  }

  return (
    <AuthShell
      altLink={
        <span>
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
        </span>
      }
    >
      <div className={cm.textCenter}>
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('bold'),
            cm.sp('mb', 2),
            cm.textColor('on-surface'),
          )}
        >
          {t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'resetPassword.subtitle',
            {},
            { defaultValue: 'Choose a strong password to regain access.' },
          )}
        </p>
      </div>
      <form className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(5))} onSubmit={handleSubmit}>
        <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
            htmlFor="email"
          >
            {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          </label>
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('px', 4),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('lg'),
              cm.sp('py', 3),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
              cm.when({ on: 'focus-within' }).ring(2),
              cm.when({ on: 'focus-within' }).ringColor('primary', 20),
              cm.transition('all'),
            )}
          >
            <span
              className={cm.cn(
                cm.sp('mr', 3),
                cm.textSize('xl'),
                cm.iconGlyphFont,
                cm.textColor('outline'),
              )}
              aria-hidden="true"
            >
              mail
            </span>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.fontWeight('medium'),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.outline('none'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 50),
              )}
              id="email"
              type="email"
              autoComplete="email"
              required
              placeholder={t(
                'auth.passwordPlaceholderEmail',
                {},
                { defaultValue: 'you@example.com' },
              )}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
            htmlFor="token"
          >
            {t('auth.resetPassword.resetToken', {}, { defaultValue: 'Reset token' })}
          </label>
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('px', 4),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('lg'),
              cm.sp('py', 3),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
              cm.when({ on: 'focus-within' }).ring(2),
              cm.when({ on: 'focus-within' }).ringColor('primary', 20),
              cm.transition('all'),
            )}
          >
            <span
              className={cm.cn(
                cm.sp('mr', 3),
                cm.textSize('xl'),
                cm.iconGlyphFont,
                cm.textColor('outline'),
              )}
              aria-hidden="true"
            >
              vpn_key
            </span>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.fontWeight('medium'),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.outline('none'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 50),
              )}
              id="token"
              type="text"
              required
              placeholder={t(
                'auth.resetPassword.fromTheEmailWeSent',
                {},
                { defaultValue: 'From the email we sent' },
              )}
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </div>
        </div>

        <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
            htmlFor="password"
          >
            {t('resetPassword.passwordLabel', {}, { defaultValue: 'New password' })}
          </label>
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('px', 4),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('lg'),
              cm.sp('py', 3),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
              cm.when({ on: 'focus-within' }).ring(2),
              cm.when({ on: 'focus-within' }).ringColor('primary', 20),
              cm.transition('all'),
            )}
          >
            <span
              className={cm.cn(
                cm.sp('mr', 3),
                cm.textSize('xl'),
                cm.iconGlyphFont,
                cm.textColor('outline'),
              )}
              aria-hidden="true"
            >
              lock
            </span>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.fontWeight('medium'),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.outline('none'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 50),
              )}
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
            data-mol-id="reset-error"
            role="alert"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.textCenter,
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
              cm.cornerRadius('lg'),
            )}
          >
            {confirmError.message}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className={cm.cn(
            cm.sp('py', 4),
            cm.textSize('base'),
            cm.fontWeight('bold'),
            cm.sp('mt', 2),
            cm.cornerRadius('lg'),
            cm.textColor('white'),
            cm.shadow('md'),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            cm.transition('all'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
          style={{
            background: 'linear-gradient(135deg, var(--color-primary), var(--color-primary-dark))',
          }}
        >
          {isSubmitting
            ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
            : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
        </button>
      </form>
    </AuthShell>
  )
}
