import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { VersalAuthShell } from '../components/VersalAuthShell.js'
import { VersalInput } from '../components/VersalInput.js'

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

  const isResetting = confirmStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await confirmReset({ token, password })
      await login({ email, password })
      clearAuthForm()
      navigate('/library', { replace: true })
    } catch (_error) {
      // Error tracked in hook state — usePasswordReset surfaces it via confirmError
    }
  }

  return (
    <VersalAuthShell
      eyebrow={t('reset.eyebrow', {}, { defaultValue: 'Almost back to the page' })}
      headline={t('reset.headline', {}, { defaultValue: 'Set a new password.' })}
      subline={t(
        'reset.subline',
        {},
        {
          defaultValue:
            "Enter the code we just emailed you and pick something memorable. We'll sign you in once it's saved.",
        },
      )}
      formTitle={t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
      formSubtitle={t(
        'reset.formSubtitle',
        {},
        { defaultValue: "You'll be signed in once it's saved." },
      )}
      footer={
        <p className={cm.cn(cm.textAlign('center'), cm.textColor('on-surface-variant'))}>
          {t('reset.changedMind', {}, { defaultValue: 'Changed your mind?' })}{' '}
          <Link
            to="/login"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).opacity(80),
              cm.transition('opacity'),
            )}
          >
            {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(5))}>
        <VersalInput
          label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
          placeholder="you@example.com"
        />
        <VersalInput
          label={t('auth.resetPassword.resetCode', {}, { defaultValue: 'Reset code' })}
          type="text"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          required
          placeholder="123456"
          hint={t('reset.tokenHint', {}, { defaultValue: 'Pasted from your inbox.' })}
        />
        <VersalInput
          label={t('reset.newPassword', {}, { defaultValue: 'New password' })}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          required
          placeholder="••••••••"
          hint={t('reset.passwordHint', {}, { defaultValue: 'At least 8 characters.' })}
        />
        <button
          type="submit"
          disabled={isResetting}
          className={cm.cn(
            cm.sp('py', 3),
            cm.cornerRadius('xl'),
            cm.fontWeight('bold'),
            cm.textColor('white'),
            cm.shadow('md'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.when({ on: 'hover' }).opacity(95),
            cm.transition('opacity'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          {isResetting
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
        </button>
        {confirmError ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.fontWeight('semibold'))}>
            {confirmError.message}
          </p>
        ) : null}
      </form>
    </VersalAuthShell>
  )
}

export default ResetPassword
