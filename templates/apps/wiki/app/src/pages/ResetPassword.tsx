import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { AuthShell } from '../components/AuthShell.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const { login } = useLogin()

  const [email] = useState(searchParams.get('email') || '')
  const [token] = useConsumedSearchParam('token')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const isResetting = confirmStatus === 'pending'
  const passwordsMatch = password === confirmPassword || !confirmPassword

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!passwordsMatch) return
    try {
      await confirmReset({ token, password })
      if (email) {
        try {
          await login({ email, password })
        } catch (_error) {
          // Auto-login after reset is best-effort; navigate to home regardless.
        }
      }
      navigate('/home', { replace: true })
    } catch (_error) {
      // Error tracked in hook state via confirmReset error; no additional handling needed.
    }
  }

  return (
    <AuthShell
      eyebrow={t(
        'auth.resetPassword.chooseNewPassword',
        {},
        { defaultValue: 'Choose a new password' },
      )}
      heading={t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
      subheading={t(
        'resetPassword.subheading',
        {},
        {
          defaultValue:
            'Pick something at least 12 characters long. We will sign you in once you save.',
        },
      )}
      meta={
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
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
      }
    >
      <form onSubmit={handleSubmit} className={cm.stack(4)}>
        <label className={cm.stack(2)}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('resetPassword.newPassword', {}, { defaultValue: 'New password' })}
          </span>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.h(12),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface-container-lowest'),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
              cm.when({ on: 'focus-within' }).ring(2),
              cm.when({ on: 'focus-within' }).ringColor('primary', 30),
              cm.transition('all'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 20 }),
                cm.textColor('on-surface-variant'),
              )}
              aria-hidden="true"
            >
              lock
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              minLength={12}
              placeholder="At least 12 characters"
              className={cm.cn(
                cm.flexFactor(1),
                cm.bgColor('transparent'),
                cm.textSize('base'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                cm.when({ on: 'focus' }).outline('none'),
              )}
            />
          </div>
        </label>

        <label className={cm.stack(2)}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
          </span>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.h(12),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.bgColor('surface-container-lowest'),
              cm.transition('all'),
              passwordsMatch
                ? cm.cn(
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'focus-within' }).borderColor('primary'),
                    cm.when({ on: 'focus-within' }).ring(2),
                    cm.when({ on: 'focus-within' }).ringColor('primary', 30),
                  )
                : cm.cn(
                    cm.borderColor('error'),
                    cm.when({ on: 'focus-within' }).borderColor('error'),
                    cm.when({ on: 'focus-within' }).ring(2),
                    cm.when({ on: 'focus-within' }).ringColor('error', 30),
                  ),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 20 }),
                cm.textColor('on-surface-variant'),
              )}
              aria-hidden="true"
            >
              lock
            </span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
              placeholder="Re-enter your new password"
              className={cm.cn(
                cm.flexFactor(1),
                cm.bgColor('transparent'),
                cm.textSize('base'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                cm.when({ on: 'focus' }).outline('none'),
              )}
            />
          </div>
          {!passwordsMatch ? (
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}>
              {t(
                'auth.signup.passwordsDontMatchPeriod',
                {},
                { defaultValue: "Passwords don't match." },
              )}
            </span>
          ) : null}
        </label>

        {confirmError ? (
          <p
            className={cm.cn(
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.cornerRadius('md'),
              cm.bgColor('error', 10),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 40),
              cm.textColor('on-surface'),
            )}
          >
            {confirmError.message}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isResetting || !passwordsMatch}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
            cm.h(12),
            cm.cornerRadius('lg'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.textSize('base'),
            cm.fontWeight('semibold'),
            cm.when({ on: 'hover' }).bgColor('primary-hover'),
            cm.when({ on: 'disabled' }).opacity(60),
            cm.transition('colors'),
          )}
        >
          {isResetting ? (
            <>
              <span
                className={cm.cn(cm.iconGlyphFont, cm.animation('spin'), cm.textSize({ px: 18 }))}
                aria-hidden="true"
              >
                progress_activity
              </span>
              {t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })}
            </>
          ) : (
            t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })
          )}
        </button>
      </form>
    </AuthShell>
  )
}
