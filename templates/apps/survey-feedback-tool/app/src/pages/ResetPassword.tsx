import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useAuth, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthShell } from '../components/AuthShell.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { login } = useAuth()
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()

  const [token] = useConsumedSearchParam('token')
  const [manualToken, setManualToken] = useState('')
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

  const loading = confirmStatus === 'pending'
  const error =
    confirmError instanceof Error
      ? confirmError.message
      : confirmError
        ? t(
            'resetPassword.failed',
            {},
            { defaultValue: 'Could not reset password. The link may be expired.' },
          )
        : null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await confirmReset({ token: token || manualToken, password })
      try {
        await login({ email, password })
      } catch (_error) {
        // OK if auto-login fails — user can sign in manually below
      }
      clearAuthForm()
      navigate('/surveys', { replace: true })
    } catch (_error) {
      // Error tracked in hook state — no additional handling needed here
    }
  }

  return (
    <AuthShell
      heading={t(
        'auth.resetPassword.chooseNewPassword',
        {},
        { defaultValue: 'Choose a new password' },
      )}
      subheading={t(
        'resetPassword.subheading',
        { app: APP_NAME },
        { defaultValue: 'Pick something at least 8 characters and unique to {{app}}.' },
      )}
      footer={
        <>
          <span>{t('resetPassword.remembered', {}, { defaultValue: 'Already updated?' })}</span>
          <Link
            to="/login"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
          </Link>
        </>
      }
    >
      <form className={cm.cn(cm.flex({ direction: 'col', gap: 4 }))} onSubmit={handleSubmit}>
        {error && (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.cornerRadius('md'),
              cm.bgColor('error-light'),
              cm.textColor({ var: '--color-on-error' }),
            )}
          >
            {error}
          </div>
        )}
        {!token && (
          <label className={cm.cn(cm.flex({ direction: 'col', gap: 1 }))}>
            <span
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('auth.resetPassword.resetToken', {}, { defaultValue: 'Reset token' })}
            </span>
            <input
              type="text"
              required
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.h(12),
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor({ var: '--color-border' }),
                cm.bgColor('surface-secondary'),
                cm.textColor('on-surface'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 15),
              )}
              placeholder={t(
                'auth.resetPassword.pasteTokenFromEmail',
                {},
                { defaultValue: 'Paste the token from your email' },
              )}
            />
          </label>
        )}
        <label className={cm.cn(cm.flex({ direction: 'col', gap: 1 }))}>
          <span
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          </span>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.sp('px', 4),
              cm.h(12),
              cm.cornerRadius('md'),
              cm.borderWidth(),
              cm.borderColor({ var: '--color-border' }),
              cm.bgColor('surface-secondary'),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
              cm.when({ on: 'focus-within' }).ring(2),
              cm.when({ on: 'focus-within' }).ringColor('primary', 15),
              cm.transition('shadow'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
              style={{ fontSize: 18 }}
              aria-hidden="true"
            >
              mail
            </span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={cm.cn(
                cm.flex1,
                cm.sp('p', 0),
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(0),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              )}
              placeholder={t(
                'auth.passwordPlaceholderCompanyEmail',
                {},
                { defaultValue: 'you@company.com' },
              )}
            />
          </div>
        </label>
        <label className={cm.cn(cm.flex({ direction: 'col', gap: 1 }))}>
          <span
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('resetPassword.passwordLabel', {}, { defaultValue: 'New password' })}
          </span>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.sp('px', 4),
              cm.h(12),
              cm.cornerRadius('md'),
              cm.borderWidth(),
              cm.borderColor({ var: '--color-border' }),
              cm.bgColor('surface-secondary'),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
              cm.when({ on: 'focus-within' }).ring(2),
              cm.when({ on: 'focus-within' }).ringColor('primary', 15),
              cm.transition('shadow'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
              style={{ fontSize: 18 }}
              aria-hidden="true"
            >
              lock
            </span>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={cm.cn(
                cm.flex1,
                cm.sp('p', 0),
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(0),
                cm.textColor('on-surface'),
              )}
              placeholder={t(
                'common.atLeast8Characters',
                {},
                { defaultValue: 'At least 8 characters' },
              )}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              aria-label={
                showPassword
                  ? t('resetPassword.hidePassword', {}, { defaultValue: 'Hide password' })
                  : t('resetPassword.showPassword', {}, { defaultValue: 'Show password' })
              }
            >
              <span
                className="material-symbols-outlined"
                style={{ fontSize: 18 }}
                aria-hidden="true"
              >
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </label>
        <button
          type="submit"
          disabled={loading}
          className={cm.cn(
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.cornerRadius('md'),
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('white'),
            cm.shadow('md'),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.when({ on: 'hover' }).opacity(95),
            cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
            cm.transition('all'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          {loading
            ? t('resetPassword.submitting', {}, { defaultValue: 'Updating password…' })
            : t('auth.resetPassword.updatePassword', {}, { defaultValue: 'Update password' })}
        </button>
      </form>
    </AuthShell>
  )
}

export default ResetPassword
