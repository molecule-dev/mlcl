import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from '../components/BrandWordmark.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [tokenFromUrl] = useConsumedSearchParam('token')
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const { login } = useLogin()

  const [token] = useState(tokenFromUrl || 'demo-token')
  const [emailParam] = useState(searchParams.get('email') || '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const isSubmitting = confirmStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirmPassword) return
    try {
      await confirmReset({ token, password })
      if (emailParam) await login({ email: emailParam, password })
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // tracked in hook state — usePasswordReset exposes confirmError
    }
  }

  const fieldClass = cm.cn(
    cm.w('full'),
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.fontWeight('medium'),
    cm.cornerRadius('xl'),
    cm.bgColor('bg-secondary'),
    cm.borderWidth(),
    cm.borderColor('border'),
    cm.when({ on: 'focus' }).outline('none'),
    cm.when({ on: 'focus' }).borderColor('primary'),
    cm.textColor('on-surface'),
    cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
  )
  const labelClass = cm.cn(
    cm.textSize('xs'),
    cm.fontWeight('bold'),
    cm.sp('mb', 2),
    cm.display('block'),
    cm.textTransform('uppercase'),
    cm.letterSpacing('widest'),
    cm.textColor('on-surface-variant'),
  )

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.bgColor('bg'),
      )}
    >
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0), cm.zIndex(-10))}
        style={{
          background:
            'radial-gradient(circle at 80% 0%, var(--color-primary-light) 0%, transparent 45%), radial-gradient(circle at 0% 100%, var(--color-accent-light) 0%, transparent 50%), var(--color-bg)',
        }}
        aria-hidden="true"
      />
      <main
        className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.flex1, cm.sp('p', 6))}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <header className={cm.cn(cm.textCenter, cm.sp('mb', 8))}>
            {/* BrandWordmark renders its own link to "/" — wrapping it in
                another <Link> nests an <a> inside an <a>, which the console
                (and the e2e console-error gate) rejects. */}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                cm.sp('mb', 4),
              )}
            >
              <BrandWordmark />
            </div>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 2),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'resetPassword.subtitle',
                {},
                {
                  defaultValue:
                    'Choose something at least 8 characters long. We\u2019ll sign you back in.',
                },
              )}
            </p>
          </header>

          <div
            className={cm.cn(
              cm.sp('p', 8),
              cm.cornerRadius('3xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.shadow('xl'),
              cm.shadowColor('primary', 5),
            )}
          >
            <form className={cm.stack(5)} onSubmit={handleSubmit}>
              <div>
                <label className={labelClass} htmlFor="reset-password">
                  {t('resetPassword.password', {}, { defaultValue: 'New password' })}
                </label>
                <input
                  id="reset-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={fieldClass}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="reset-confirm">
                  {t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
                </label>
                <input
                  id="reset-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={fieldClass}
                />
                {confirmPassword && confirmPassword !== password && (
                  <p className={cm.cn(cm.textSize('xs'), cm.sp('mt', 1), cm.textColor('error'))}>
                    {t(
                      'resetPassword.mismatch',
                      {},
                      { defaultValue: 'Passwords don\u2019t match' },
                    )}
                  </p>
                )}
              </div>

              {confirmError && (
                <div
                  role="alert"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('error-light'),
                    cm.textColor('error'),
                  )}
                >
                  {confirmError.message}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || password !== confirmPassword}
                className={cm.cn(
                  cm.sp('py', 4),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('xl'),
                  cm.textColor('white'),
                  cm.shadow('lg'),
                  cm.shadowColor('primary', 30),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'active' }).translateY(0),
                  cm.when({ on: 'disabled' }).opacity(60),
                  cm.transition('all'),
                )}
                style={{
                  background: 'linear-gradient(135deg, var(--color-primary), var(--color-accent))',
                }}
              >
                {isSubmitting
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
              </button>
            </form>
          </div>

          <p
            className={cm.cn(
              cm.textCenter,
              cm.textSize('sm'),
              cm.sp('mt', 8),
              cm.textColor('on-surface-variant'),
            )}
          >
            <Link
              to="/login"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textColor('primary-dark'),
                cm.when({ on: 'hover' }).textColor('primary-hover'),
              )}
            >
              {t('auth.backToSignInArrow', {}, { defaultValue: '← Back to sign in' })}
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}

export default ResetPassword
