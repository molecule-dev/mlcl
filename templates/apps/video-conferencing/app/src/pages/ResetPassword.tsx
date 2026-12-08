import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthBrandPanel } from '../components/AuthBrandPanel.js'
import { FormField } from './Login.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const { login } = useLogin()

  const [token] = useConsumedSearchParam('token')
  const [emailParam] = useState(searchParams.get('email') || '')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')

  const isPending = confirmStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) return
    try {
      await confirmReset({ token, password })
      if (emailParam) {
        await login({ email: emailParam, password })
      }
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // tracked in hook state — confirmError is surfaced via usePasswordReset()
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.grid({ cols: 1 }),
        cm.when({ from: 'lg' }).gridColumns(2),
        cm.bgColor('surface-container-lowest'),
      )}
    >
      <AuthBrandPanel />
      <main
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
          cm.sp('p', 8),
        )}
      >
        <div className={cm.cn(cm.maxW('md'), cm.w('full'), cm.stack(8))}>
          <header className={cm.stack(2)}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('auth.eyebrow', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
            </h1>
            <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
              {t(
                'auth.resetSubtitle',
                {},
                { defaultValue: 'Choose a strong password to secure your workspace.' },
              )}
            </p>
          </header>

          <form onSubmit={handleSubmit} className={cm.stack(4)}>
            <FormField
              label={t('auth.login.password', {}, { defaultValue: 'Password' })}
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <FormField
              label={t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
            <button
              type="submit"
              disabled={isPending || password !== confirm}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.w('full'),
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('on-primary'),
                cm.shadow('md'),
                cm.shadowColor('primary', 25),
                cm.when({ on: 'hover' }).shadow('lg'),
                cm.when({ on: 'hover' }).shadowColor('primary', 40),
                cm.transition('all'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {isPending
                ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
                : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
            </button>
            {confirmError && (
              <div
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('error', 10),
                  cm.textColor('error'),
                  cm.borderWidth(),
                  cm.borderColor('error', undefined, 20),
                )}
              >
                {confirmError.message}
              </div>
            )}
          </form>

          <p
            className={cm.cn(cm.textCenter, cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            <Link
              to="/login"
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textColor('secondary'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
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
