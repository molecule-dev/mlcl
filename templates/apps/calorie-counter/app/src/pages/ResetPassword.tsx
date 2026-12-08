import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { NoshAuthShell } from '../components/NoshAuthShell.js'
import { NoshTextField } from '../components/NoshTextField.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [token] = useConsumedSearchParam('token')
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()

  const [password, setPassword] = useState('')
  const [confirmValue, setConfirmValue] = useState('')
  const [mismatchError, setMismatchError] = useState<string | null>(null)
  const isSubmitting = confirmStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const submittedPassword = (formData.get('password') as string | null) ?? password
    const submittedConfirm = (formData.get('confirmPassword') as string | null) ?? confirmValue
    if (submittedPassword !== submittedConfirm) {
      setMismatchError(
        t('auth.signup.passwordsDoNotMatchPeriod', {}, { defaultValue: 'Passwords do not match.' }),
      )
      return
    }
    if (submittedPassword.length < 8) {
      setMismatchError(
        t('nosh.reset.tooShort', {}, { defaultValue: 'Password must be at least 8 characters.' }),
      )
      return
    }
    if (!token) {
      setMismatchError(
        t('nosh.reset.missingToken', {}, { defaultValue: 'Reset link is invalid or expired.' }),
      )
      return
    }
    setMismatchError(null)
    try {
      await confirmReset({ token, password: submittedPassword })
      navigate('/login', { replace: true })
    } catch (_error) {
      // Error tracked in hook state via usePasswordReset
    }
  }

  return (
    <NoshAuthShell
      heading={t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
      subheading={t(
        'nosh.reset.subheading',
        {},
        { defaultValue: 'Your new password must be at least 8 characters.' },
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
          {t('auth.backToSignInArrow', {}, { defaultValue: '← Back to sign in' })}
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
        <NoshTextField
          label={t('nosh.reset.newPassword', {}, { defaultValue: 'New password' })}
          type="password"
          name="password"
          autoComplete="new-password"
          required
          withPasswordToggle
          placeholder={t(
            'common.atLeast8Characters',
            {},
            { defaultValue: 'At least 8 characters' },
          )}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <NoshTextField
          label={t('auth.signup.confirmNewPassword', {}, { defaultValue: 'Confirm new password' })}
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          required
          withPasswordToggle
          placeholder={t(
            'nosh.reset.confirmPlaceholder',
            {},
            { defaultValue: 'Re-enter your password' },
          )}
          value={confirmValue}
          onChange={(e) => setConfirmValue(e.target.value)}
        />

        {mismatchError ? (
          <div
            className={cm.cn(
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.bgColor('warning-container'),
              cm.textColor('on-warning-container'),
            )}
          >
            {mismatchError}
          </div>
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
          disabled={isSubmitting}
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.w('full'),
            cm.h({ px: 48 }),
            cm.bgColor('accent'),
            cm.when({ on: 'hover' }).bgColor('accent', 90),
            cm.textColor('on-accent'),
            cm.cornerRadius('lg'),
            cm.shadow('sm'),
            cm.shadowColor('orange-500', 20),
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
    </NoshAuthShell>
  )
}
