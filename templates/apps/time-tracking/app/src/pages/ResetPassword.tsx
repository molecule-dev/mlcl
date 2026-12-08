import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from '../components/BrandWordmark.js'
import { AuthField } from './Login.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const { login } = useLogin()

  const [token] = useConsumedSearchParam('token')
  const [email] = useState(searchParams.get('email') || '')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const isPending = confirmStatus === 'pending'
  const passwordMismatch = confirm.length > 0 && password !== confirm

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (passwordMismatch) return
    try {
      await confirmReset({ token, password })
      if (email) await login({ email, password })
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // error state is tracked inside the confirmReset / login hooks
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.gradientDirection('br'),
        cm.gradientFrom('blue-50'),
        cm.gradientVia('slate-50'),
        cm.gradientTo('emerald-50'),
        cm.antialiased,
      )}
    >
      <main className={cm.cn(cm.w('full'), cm.maxW('md'), cm.stack(8))}>
        <Link to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'sm', justify: 'center' }))}>
          <BrandWordmark as="span" size="lg" />
        </Link>

        <div
          className={cm.cn(
            cm.sp('p', 8),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('xl'),
            cm.shadowColor('blue-500', 5),
          )}
        >
          <div className={cm.stack(2)}>
            <h2
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('foreground'),
              )}
            >
              {t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
            </h2>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))}>
              {t(
                'resetPassword.subheading',
                {},
                {
                  defaultValue:
                    'Make it long and unique. We\u2019ll sign you back in automatically.',
                },
              )}
            </p>
          </div>
          <form onSubmit={handleSubmit} className={cm.cn(cm.stack(4), cm.sp('mt', 6))}>
            <AuthField
              label={t('resetPassword.password', {}, { defaultValue: 'New password' })}
              icon="lock"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
            <AuthField
              label={t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
              icon="lock"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              required
            />
            {passwordMismatch && (
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}>
                {t(
                  'auth.signup.passwordsDontMatchPeriod',
                  {},
                  { defaultValue: "Passwords don't match." },
                )}
              </p>
            )}
            {confirmError && (
              <p
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.textSize('xs'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('rose-50'),
                  cm.textColor('error'),
                  cm.borderWidth(),
                  cm.borderColor('rose-200'),
                )}
              >
                {confirmError.message}
              </p>
            )}
            <button
              type="submit"
              disabled={isPending || passwordMismatch}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.cornerRadius('xl'),
                cm.gradientDirection('br'),
                cm.gradientFrom('blue-600'),
                cm.gradientTo('emerald-500'),
                cm.textColor('white'),
                cm.shadow('lg'),
                cm.when({ on: 'hover' }).shadow('xl'),
                cm.when({ on: 'disabled' }).opacity(50),
                cm.transition('all'),
              )}
            >
              {isPending
                ? t('common.updatingEllipsis', {}, { defaultValue: 'Updating…' })
                : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
            </button>
          </form>
          <p
            className={cm.cn(
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('foreground-secondary'),
              cm.sp('mt', 6),
            )}
          >
            <Link
              to="/login"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textColor('blue-600'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}

export default ResetPassword
export { ResetPassword as ResetPasswordPage }
