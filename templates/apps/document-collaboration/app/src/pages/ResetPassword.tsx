import type { FormEvent } from 'react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { QuillonAuthBrandPanel } from '../components/QuillonAuthBrandPanel.js'
import { Field } from './Login.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const navigate = useNavigate()
  const [token] = useConsumedSearchParam('token')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [mismatch, setMismatch] = useState<string | null>(null)
  const loading = confirmStatus === 'pending'
  const hookErr =
    confirmError instanceof Error
      ? confirmError.message
      : confirmError
        ? String(confirmError)
        : null
  const error = mismatch ?? hookErr

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setMismatch(null)
    if (password !== confirm) {
      setMismatch(
        t('auth.signup.passwordsDoNotMatchPeriod', {}, { defaultValue: 'Passwords do not match.' }),
      )
      return
    }
    try {
      await confirmReset({ token, password })
      navigate('/login', { replace: true })
    } catch (_error) {
      // hook owns error state — confirmError is already surfaced in the UI
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex(),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <QuillonAuthBrandPanel />
      <main
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
          cm.sp('p', 8),
          cm.sp('py', 12),
          cm.w('full'),
          cm.when({ from: 'lg' }).w('1/2'),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW({ px: 440 }))}>
          <header>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('secondary'),
              )}
            >
              {t('auth.resetPassword.accountRecovery', {}, { defaultValue: 'Account recovery' })}
            </p>
            <h1
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
            </h1>
            <p
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'resetPassword.subtitle',
                {},
                { defaultValue: 'Choose a strong password — at least 12 characters.' },
              )}
            </p>
          </header>

          <form
            onSubmit={handleSubmit}
            className={cm.cn(cm.sp('mt', 8), cm.spaceBetween(5, 'vertical'))}
          >
            <Field
              id="password"
              type="password"
              label={t('resetPassword.passwordLabel', {}, { defaultValue: 'New password' })}
              placeholder={t(
                'resetPassword.passwordPlaceholder',
                {},
                { defaultValue: 'Enter a new password' },
              )}
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              required
            />
            <Field
              id="confirm"
              type="password"
              label={t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
              placeholder={t(
                'resetPassword.confirmPlaceholder',
                {},
                { defaultValue: 'Repeat the new password' },
              )}
              value={confirm}
              onChange={setConfirm}
              autoComplete="new-password"
              required
            />

            {error ? (
              <p
                role="alert"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('error', 10),
                  cm.textColor('error'),
                )}
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className={cm.cn(
                cm.w('full'),
                cm.sp('py', 3),
                cm.fontWeight('extrabold'),
                cm.cornerRadius('full'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.transition('transform'),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.when({ on: 'disabled' }).opacity(60),
                cm.when({ on: ['disabled', 'hover'] }).translateY(0),
              )}
            >
              {loading
                ? t('resetPassword.submitting', {}, { defaultValue: 'Resetting\u2026' })
                : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
            </button>
          </form>

          <p className={cm.cn(cm.sp('mt', 8), cm.textAlign('center'), cm.textSize('sm'))}>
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
          </p>
        </div>
      </main>
    </div>
  )
}

export default ResetPassword
