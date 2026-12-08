import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { ClarionAuthShell } from '../components/ClarionAuthShell.js'

function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [token] = useConsumedSearchParam('token')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirm) {
      setError(
        t(
          'auth.signup.passwordsDoNotMatchNoPeriod',
          {},
          { defaultValue: 'Passwords do not match' },
        ),
      )
      return
    }
    if (password.length < 8) {
      setError(
        t(
          'resetPassword.passwordTooShort',
          { min: 8 },
          { defaultValue: 'Password must be at least {{min}} characters' },
        ),
      )
      return
    }
    setLoading(true)
    setError(null)
    try {
      await http.post('/api/users/reset-password', { token, password })
      navigate('/login')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('resetPassword.resetFailed', {}, { defaultValue: 'Reset failed' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <ClarionAuthShell
      heading={t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
      subheading={t(
        'resetPassword.subheading',
        {},
        {
          defaultValue:
            'Pick a strong one — at least 8 characters with a mix of letters and numbers.',
        },
      )}
      footer={
        <Link
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textColor('primary-container'),
            cm.transition('colors'),
          )}
          to="/login"
        >
          {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
        </Link>
      }
    >
      <form className={cm.stack(5)} onSubmit={handleSubmit}>
        <div>
          <label className={cm.srOnly} htmlFor="password">
            {t('resetPassword.newPasswordLabel', {}, { defaultValue: 'New password' })}
          </label>
          <div className={cm.position('relative')}>
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0, 'y'),
                cm.offset('left', 0),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.sp('pl', 3),
                cm.pointerEvents('none'),
                cm.iconGlyphFont,
                cm.textColor('on-surface-variant', 60),
                cm.textSize('sm'),
              )}
              aria-hidden="true"
            >
              lock
            </span>
            <input
              autoComplete="new-password"
              className={cm.cn(
                cm.w('full'),
                cm.sp('pl', 10),
                cm.sp('pr', 3),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.display('block'),
                cm.bgColor('surface-container-high'),
                cm.borderWidth(0),
                cm.cornerRadius('xl'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.transition('all'),
              )}
              id="password"
              name="password"
              placeholder={t(
                'resetPassword.newPasswordPlaceholder',
                {},
                { defaultValue: 'New password' },
              )}
              required
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className={cm.srOnly} htmlFor="confirm">
            {t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
          </label>
          <div className={cm.position('relative')}>
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0, 'y'),
                cm.offset('left', 0),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.sp('pl', 3),
                cm.pointerEvents('none'),
                cm.iconGlyphFont,
                cm.textColor('on-surface-variant', 60),
                cm.textSize('sm'),
              )}
              aria-hidden="true"
            >
              lock
            </span>
            <input
              autoComplete="new-password"
              className={cm.cn(
                cm.w('full'),
                cm.sp('pl', 10),
                cm.sp('pr', 10),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.display('block'),
                cm.bgColor('surface-container-high'),
                cm.borderWidth(0),
                cm.cornerRadius('xl'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.transition('all'),
              )}
              id="confirm"
              name="confirm"
              placeholder={t(
                'auth.signup.confirmPassword',
                {},
                { defaultValue: 'Confirm password' },
              )}
              required
              type={showPassword ? 'text' : 'password'}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
            <button
              type="button"
              aria-label={
                showPassword
                  ? t('resetPassword.hidePassword', {}, { defaultValue: 'Hide password' })
                  : t('resetPassword.showPassword', {}, { defaultValue: 'Show password' })
              }
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0, 'y'),
                cm.offset('right', 0),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.sp('px', 3),
                cm.textColor('on-surface-variant', 60),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              onClick={() => setShowPassword((v) => !v)}
            >
              <span
                className={cm.cn('material-symbols-outlined', cm.textSize('sm'))}
                aria-hidden="true"
              >
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </div>

        {error ? (
          <p role="alert" className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}>
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={loading}
          className={cm.cn(
            cm.w('full'),
            cm.flex({ align: 'center', justify: 'center', gap: 2 }),
            cm.sp('py', 3),
            cm.sp('px', 4),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.cornerRadius('xl'),
            cm.textColor('on-primary'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.when({ on: 'disabled' }).opacity(50),
            cm.transition('opacity'),
            cm.shadow('sm'),
          )}
        >
          {loading ? (
            <>
              <span
                className={cm.cn(cm.iconGlyphFont, cm.animation('spin'), cm.textSize('base'))}
                aria-hidden="true"
              >
                progress_activity
              </span>
              {t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })}
            </>
          ) : (
            <>
              <span
                className={cm.cn('material-symbols-outlined', cm.textSize('base'))}
                aria-hidden="true"
              >
                lock_reset
              </span>
              {t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
            </>
          )}
        </button>
      </form>
    </ClarionAuthShell>
  )
}

export default ResetPassword
export { ResetPassword, ResetPassword as ResetPasswordPage }
