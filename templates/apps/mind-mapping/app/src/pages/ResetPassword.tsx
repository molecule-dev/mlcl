import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { DendriteAuthCard } from '../components/DendriteAuthCard.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const { login } = useLogin()

  const [token, setToken] = useConsumedSearchParam('token')
  // Cross-view auth form persistence (email shared across Login/Signup/
  // Forgot/Reset, cleared on success). The reset link's ?email= seeds it
  // and wins over any stored value; otherwise the email typed on Forgot
  // carries over.
  const urlEmail = searchParams.get('email') ?? undefined
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState(urlEmail ? { initialFields: { email: urlEmail } } : undefined)
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [password, setPassword] = useState('')

  const isSubmitting = confirmStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await confirmReset({ token, password })
      await login({ email, password })
      clearAuthForm()
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // tracked in hook state via confirmError
    }
  }

  const fieldClass = cm.cn(
    cm.w('full'),
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.textSize('sm'),
    cm.cornerRadius('xl'),
    cm.bgColor('surface-container-low'),
    cm.borderWidth(0),
    cm.outline('none'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary', 30),
    cm.transition('all'),
  )

  return (
    <DendriteAuthCard
      heading={t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
      subheading={t(
        'resetPassword.subheading',
        {},
        { defaultValue: 'Pick something memorable. We’ll log you back in automatically.' },
      )}
      footer={
        <span>
          <Link
            to="/login"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
          </Link>
        </span>
      }
    >
      <form className={cm.cn(cm.stack(5))} onSubmit={handleSubmit}>
        {confirmError && (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container', 40),
              cm.textColor('on-error-container'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
            )}
          >
            {confirmError.message}
          </div>
        )}
        <div className={cm.stack(2)}>
          <label
            htmlFor="reset-email"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.letterSpacing('wide'),
              cm.textColor('on-surface'),
            )}
          >
            {t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
          </label>
          <input
            id="reset-email"
            type="email"
            autoComplete="email"
            required
            disabled={isSubmitting}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t(
              'auth.passwordPlaceholderNameCompany',
              {},
              { defaultValue: 'name@company.com' },
            )}
            className={fieldClass}
          />
        </div>
        <div className={cm.stack(2)}>
          <label
            htmlFor="reset-token"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.letterSpacing('wide'),
              cm.textColor('on-surface'),
            )}
          >
            {t('auth.resetPassword.resetToken', {}, { defaultValue: 'Reset token' })}
          </label>
          <input
            id="reset-token"
            type="text"
            required
            disabled={isSubmitting}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder={t(
              'resetPassword.tokenPlaceholder',
              {},
              { defaultValue: 'Pasted from your email' },
            )}
            className={fieldClass}
          />
        </div>
        <div className={cm.stack(2)}>
          <label
            htmlFor="reset-password"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.letterSpacing('wide'),
              cm.textColor('on-surface'),
            )}
          >
            {t('resetPassword.newPassword', {}, { defaultValue: 'New password' })}
          </label>
          <input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            required
            disabled={isSubmitting}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t(
              'common.atLeast8Characters',
              {},
              { defaultValue: 'At least 8 characters' },
            )}
            className={fieldClass}
          />
        </div>
        <button
          type="submit"
          disabled={isSubmitting}
          className={cm.cn(
            cm.w('full'),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
            cm.cornerRadius('xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('on-primary'),
            cm.shadow('md'),
            cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
            cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            cm.when({ on: 'disabled' }).opacity(60),
            cm.when({ on: 'disabled' }).cursor('not-allowed'),
            cm.transition('transform'),
          )}
        >
          {isSubmitting
            ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
            : t('resetPassword.submit', {}, { defaultValue: 'Reset password & sign in' })}
          <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>check</span>
        </button>
      </form>
    </DendriteAuthCard>
  )
}

export default ResetPassword
