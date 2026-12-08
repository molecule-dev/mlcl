import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { RushesAuthShell } from '../components/RushesAuthShell.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [token] = useConsumedSearchParam('token')
  const { confirmReset, confirmStatus, confirmError } = usePasswordReset()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [mismatch, setMismatch] = useState(false)

  const isSubmitting = confirmStatus === 'pending'
  const error = confirmError
    ? confirmError instanceof Error
      ? confirmError.message
      : String(confirmError)
    : null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirmPassword) {
      setMismatch(true)
      return
    }
    setMismatch(false)
    try {
      await confirmReset({ token, password })
      navigate('/login', { replace: true })
    } catch (_error) {
      // error is tracked in hook state via confirmReset's own error handling
    }
  }

  const fieldClass = cm.cn(
    cm.w('full'),
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.textSize('sm'),
    cm.cornerRadius('lg'),
    cm.bgColor({ var: '--video-input-bg' }),
    cm.textColor({ var: '--video-text-primary' }),
    cm.borderWidth(),
    cm.borderColor({ var: '--video-border-subtle' }),
    cm.when({ on: 'focus' }).borderColor({ var: '--video-cta-from' }),
    cm.when({ on: 'focus' }).ring(1),
    cm.when({ on: 'focus' }).ringColor({ var: '--video-cta-from' }, 40),
    cm.when({ on: 'focus' }).outline('none'),
    cm.transition('colors'),
    cm.when({ part: 'placeholder' }).textColor({ var: '--video-text-dim' }),
  )
  const labelClass = cm.cn(
    cm.textSize('xs'),
    cm.display('block'),
    cm.fontFamily('mono'),
    cm.textTransform('uppercase'),
    cm.letterSpacing('widest'),
    cm.textColor({ var: '--video-text-muted-alt' }),
    cm.sp('mb', 1.5),
  )

  return (
    <RushesAuthShell
      heading={t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
      subheading={t(
        'resetPassword.subheading',
        {},
        { defaultValue: 'Choose something only you would remember.' },
      )}
      footer={
        <Link
          to="/login"
          className={cm.cn(
            cm.textColor({ var: '--video-link' }),
            cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
            cm.fontWeight('medium'),
            cm.transition('colors'),
          )}
        >
          {t('auth.backToSignInArrow', {}, { defaultValue: '← Back to sign in' })}
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className={cm.stack(5)} data-mol-id="reset-password-form">
        <div>
          <label htmlFor="password" className={labelClass}>
            {t('resetPassword.newPassword', {}, { defaultValue: 'New password' })}
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            placeholder={t(
              'common.atLeast8Characters',
              {},
              { defaultValue: 'At least 8 characters' },
            )}
            className={fieldClass}
          />
        </div>

        <div>
          <label htmlFor="confirm-password" className={labelClass}>
            {t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
          </label>
          <input
            id="confirm-password"
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            placeholder={t('resetPassword.repeat', {}, { defaultValue: 'Repeat password' })}
            className={fieldClass}
          />
        </div>

        {mismatch && (
          <p
            role="alert"
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor({ var: '--video-error-text' }),
              cm.fontFamily('mono'),
            )}
          >
            {t(
              'auth.signup.passwordsDoNotMatchPeriod',
              {},
              { defaultValue: 'Passwords do not match.' },
            )}
          </p>
        )}
        {!token && (
          <p
            role="alert"
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor({ var: '--video-error-text' }),
              cm.fontFamily('mono'),
            )}
          >
            {t(
              'resetPassword.missingToken',
              {},
              { defaultValue: 'Reset token missing — request a new link.' },
            )}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor({ var: '--video-error-text' }),
              cm.fontFamily('mono'),
            )}
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting || !token}
          data-mol-id="reset-password-submit"
          className={cm.cn(
            cm.w('full'),
            cm.sp('py', 3),
            cm.sp('px', 4),
            cm.fontWeight('semibold'),
            cm.flex({ align: 'center', justify: 'center', gap: 2 }),
            cm.cornerRadius('lg'),
            cm.textColor('white'),
            cm.gradientDirection('r'),
            cm.gradientFrom({ var: '--video-cta-from' }),
            cm.gradientTo({ var: '--video-cta-to' }),
            cm.when({ on: 'hover' }).gradientFrom({ var: '--video-cta-from-hover' }),
            cm.when({ on: 'hover' }).gradientTo({ var: '--video-cta-to-hover' }),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(50),
            cm.when({ on: 'disabled' }).cursor('not-allowed'),
          )}
        >
          <span>
            {isSubmitting
              ? t('common.updatingEllipsis', {}, { defaultValue: 'Updating…' })
              : t('auth.resetPassword.updatePassword', {}, { defaultValue: 'Update password' })}
          </span>
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>lock_reset</span>
        </button>
      </form>
    </RushesAuthShell>
  )
}

export default ResetPassword
