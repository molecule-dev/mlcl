import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { authClient } from '../bonds/index.js'
import { AuthShell } from '../components/AuthShell.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [token] = useConsumedSearchParam('token')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError(
        t('reset.errorTooShort', {}, { defaultValue: 'Password must be at least 8 characters.' }),
      )
      return
    }
    if (password !== confirm) {
      setError(
        t('auth.signup.passwordsDoNotMatchPeriod', {}, { defaultValue: 'Passwords do not match.' }),
      )
      return
    }
    setLoading(true)
    try {
      await authClient.confirmPasswordReset({ token, password })
      navigate('/login', { replace: true })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(
              'reset.errorGeneric',
              {},
              { defaultValue: 'Could not reset password. Request a new link.' },
            ),
      )
    } finally {
      setLoading(false)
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
        'reset.subheading',
        {},
        { defaultValue: 'Pick something memorable but hard to guess.' },
      )}
      footer={
        <>
          <span className={cm.cn(cm.textColor('on-surface-variant'))}>
            {t('reset.backPrompt', {}, { defaultValue: 'Changed your mind?' })}
          </span>{' '}
          <Link
            to="/login"
            className={cm.cn(
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textColor('primary-container'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.decorationThickness(2),
              cm.underlineOffset(4),
              cm.transition('all'),
            )}
          >
            {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
          </Link>
        </>
      }
    >
      <form className={cm.cn(cm.spaceBetween(5, 'vertical'))} onSubmit={handleSubmit}>
        {error && (
          <div
            role="alert"
            data-mol-id="reset-error"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
              cm.textSize('sm'),
            )}
          >
            {error}
          </div>
        )}
        {!token && (
          <div
            role="alert"
            data-mol-id="reset-missing-token"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('xl'),
              cm.bgColor('tertiary-container'),
              cm.textColor('on-tertiary-container'),
              cm.textSize('sm'),
            )}
          >
            {t(
              'reset.missingToken',
              {},
              {
                defaultValue:
                  'No reset token detected. Request a fresh reset link from the sign-in page.',
              },
            )}
          </div>
        )}
        <div>
          <label
            htmlFor="password"
            className={cm.cn(
              cm.display('block'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 2),
            )}
          >
            {t('reset.newPassword', {}, { defaultValue: 'New password' })}
          </label>
          <div className={cm.cn(cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
              )}
              aria-hidden="true"
            >
              lock
            </span>
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t(
                'common.atLeast8Characters',
                {},
                { defaultValue: 'At least 8 characters' },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.sp('pl', 12),
                cm.sp('pr', 12),
                cm.sp('py', 3.5),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('xl'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('outline'),
                cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).shadow({
                  inset: true,
                  x: 0,
                  y: 0,
                  blur: 0,
                  spread: 2,
                  color: { rgb: [75, 8, 201], alpha: 0.4 },
                }),
                cm.transition('all'),
              )}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              data-mol-id="toggle-password"
              aria-label={
                showPassword
                  ? t('reset.hidePassword', {}, { defaultValue: 'Hide password' })
                  : t('reset.showPassword', {}, { defaultValue: 'Show password' })
              }
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn('material-symbols-outlined')}>
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </div>
        <div>
          <label
            htmlFor="confirm"
            className={cm.cn(
              cm.display('block'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 2),
            )}
          >
            {t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
          </label>
          <div className={cm.cn(cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
              )}
              aria-hidden="true"
            >
              lock_reset
            </span>
            <input
              id="confirm"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder={t(
                'reset.confirmPlaceholder',
                {},
                { defaultValue: 'Re-enter your new password' },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.sp('pl', 12),
                cm.sp('pr', 4),
                cm.sp('py', 3.5),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('xl'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('outline'),
                cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).shadow({
                  inset: true,
                  x: 0,
                  y: 0,
                  blur: 0,
                  spread: 2,
                  color: { rgb: [75, 8, 201], alpha: 0.4 },
                }),
                cm.transition('all'),
              )}
            />
          </div>
        </div>
        <button
          type="submit"
          data-mol-id="btn-reset-password"
          disabled={loading || !token}
          className={cm.cn(
            cm.w('full'),
            cm.sp('py', 3.5),
            cm.sp('px', 4),
            cm.bgColor('primary-container'),
            cm.textColor('on-primary'),
            cm.fontWeight('bold'),
            cm.cornerRadius('xl'),
            cm.shadow({ x: 0, y: 8, blur: 24, color: { rgb: [99, 54, 224], alpha: 0.25 } }),
            cm.when({ on: 'hover' }).bgColor('primary'),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            cm.transition('all'),
            cm.when({ on: 'disabled' }).opacity(70),
          )}
        >
          {loading
            ? t('common.updatingEllipsis', {}, { defaultValue: 'Updating…' })
            : t('auth.resetPassword.updatePassword', {}, { defaultValue: 'Update password' })}
        </button>
      </form>
    </AuthShell>
  )
}

export default ResetPassword
