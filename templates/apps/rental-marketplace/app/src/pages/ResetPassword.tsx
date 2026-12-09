import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { RoostAuthShell } from '../components/RoostAuthShell.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [token] = useConsumedSearchParam('token')
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [mismatch, setMismatch] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) {
      setMismatch(true)
      return
    }
    setMismatch(false)
    try {
      await confirmReset({ token, password })
      navigate('/login', { replace: true })
    } catch (_error) {
      // Error is tracked in hook state (confirmError); no additional handling needed.
    }
  }

  const isPending = confirmStatus === 'pending'
  const error = confirmError

  return (
    <RoostAuthShell
      eyebrow={t('resetPassword.eyebrow', {}, { defaultValue: 'Almost there' })}
      heading={t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
      subheading={t(
        'resetPassword.subheading',
        {},
        { defaultValue: "Pick something memorable. We'll sign you in once you save." },
      )}
      footer={
        <Link
          to="/login"
          className={cm.cn(
            cm.textColor('accent-on-surface'),
            cm.fontWeight('bold'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
        <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('resetPassword.passwordLabel', {}, { defaultValue: 'New password' })}
          </span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.outline('none'),
              cm.transition('colors'),
            )}
          />
        </label>
        <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
          </span>
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            required
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.outline('none'),
              cm.transition('colors'),
            )}
          />
        </label>

        {mismatch || error ? (
          <p
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error', 10),
              cm.textColor('error'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
            )}
          >
            {mismatch
              ? t(
                  'auth.signup.passwordsDontMatchPeriod',
                  {},
                  { defaultValue: "Passwords don't match." },
                )
              : error?.message}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isPending}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center', gap: 'sm', justify: 'center' }),
            cm.w('full'),
            cm.cornerRadius('xl'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary-container'),
            cm.transition('colors'),
            cm.shadow('lg'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          {isPending
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            lock_reset
          </span>
        </button>
      </form>
    </RoostAuthShell>
  )
}
