import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { FloatingInput } from '../components/FloatingInput.js'
import { StillpointAuthShell } from '../components/StillpointAuthShell.js'
import { loadContent } from '../config.js'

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
  const [confirmPassword, setConfirmPassword] = useState('')

  const isSubmitting = confirmStatus === 'pending'
  const passwordsMatch = password === confirmPassword || confirmPassword.length === 0

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!passwordsMatch) return
    try {
      await confirmReset({ token, password })
      await login({ email, password })
      clearAuthForm()
      navigate('/home', { replace: true })
    } catch (_error) {
      // Error tracked in hook state via resetError / loginError
    }
  }

  return (
    <StillpointAuthShell
      heading={t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
      subheading={t(
        'stillpoint.reset.subheading',
        {},
        { defaultValue: 'Enter the token from your email and a new password.' },
      )}
      footer={
        <Link
          to="/login"
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
        <FloatingInput
          type="email"
          value={email}
          onChange={({ currentTarget }) => {
            if (currentTarget instanceof HTMLInputElement) setEmail(currentTarget.value)
          }}
          autoComplete="email"
          required
          placeholder={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
        />
        <FloatingInput
          type="text"
          value={token}
          onChange={({ currentTarget }) => {
            if (currentTarget instanceof HTMLInputElement) setToken(currentTarget.value)
          }}
          required
          placeholder={t('auth.resetPassword.resetToken', {}, { defaultValue: 'Reset token' })}
        />
        <FloatingInput
          type="password"
          value={password}
          onChange={({ currentTarget }) => {
            if (currentTarget instanceof HTMLInputElement) setPassword(currentTarget.value)
          }}
          autoComplete="new-password"
          required
          placeholder={t('stillpoint.reset.newPassword', {}, { defaultValue: 'New password' })}
        />
        <FloatingInput
          type="password"
          value={confirmPassword}
          onChange={({ currentTarget }) => {
            if (currentTarget instanceof HTMLInputElement) setConfirmPassword(currentTarget.value)
          }}
          autoComplete="new-password"
          required
          placeholder={t(
            'auth.signup.confirmNewPassword',
            {},
            { defaultValue: 'Confirm new password' },
          )}
        />

        {!passwordsMatch ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.fontWeight('medium'))}>
            {t(
              'auth.signup.passwordsDontMatchPeriod',
              {},
              { defaultValue: "Passwords don't match." },
            )}
          </p>
        ) : null}

        {confirmError ? (
          <div
            className={cm.cn(
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
            )}
          >
            {confirmError.message}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting || !passwordsMatch}
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.w('full'),
            cm.h({ px: 48 }),
            cm.bgColor('accent'),
            cm.when({ on: 'hover' }).bgColor('accent', 90),
            cm.textColor('on-accent'),
            cm.cornerRadius('xl'),
            cm.shadow('sm'),
            cm.shadowColor('accent', 20),
            cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            cm.transition('all'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringOffset(2),
            cm.when({ on: 'focus' }).ringColor('accent'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.sp('mt', 2),
            cm.when({ on: 'disabled' }).opacity(60),
            cm.when({ on: 'disabled' }).cursor('not-allowed'),
          )}
        >
          {isSubmitting
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
        </button>
      </form>

      <div
        className={cm.cn(
          cm.flex({ wrap: 'wrap', align: 'center', justify: 'center', gap: 'md' }),
          cm.sp('mt', 2),
        )}
      >
        <LegalModalLinks
          linkClassName={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
          )}
          appName={APP_NAME}
          loadContent={loadContent}
          privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
          termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
        />
      </div>
    </StillpointAuthShell>
  )
}
