import { useState } from 'react'
import { Link } from 'react-router'

import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { LoginBrandPanel } from '../components/LoginBrandPanel.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const [token] = useConsumedSearchParam('token')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const loading = confirmStatus === 'pending'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirm) {
      setError(
        t('auth.signup.passwordsDoNotMatchPeriod', {}, { defaultValue: 'Passwords do not match.' }),
      )
      return
    }
    setError(null)
    try {
      await confirmReset({ token, password })
      setDone(true)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : ((confirmError instanceof Error ? confirmError.message : null) ??
              t(
                'auth.resetPassword.couldNotReset',
                {},
                { defaultValue: 'Could not reset password.' },
              )),
      )
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.display('flex'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <LoginBrandPanel
        features={[
          {
            icon: 'key',
            title: t(
              'resetPassword.feature.sessionInvalidation',
              {},
              { defaultValue: 'End-to-End Session Invalidation' },
            ),
            body: t(
              'resetPassword.feature.sessionInvalidationBody',
              {},
              {
                defaultValue:
                  'Resetting signs out every device, so a leaked password can never keep a door open.',
              },
            ),
          },
          {
            icon: 'fingerprint',
            title: t('resetPassword.feature.pinSync', {}, { defaultValue: 'PIN & Biometric Sync' }),
            body: t(
              'resetPassword.feature.pinSyncBody',
              {},
              {
                defaultValue:
                  'Your frontline 4-digit mobile timeclock PIN remains unaffected unless updated in mobile settings.',
              },
            ),
          },
          {
            icon: 'event_available',
            title: t(
              'resetPassword.feature.scheduleContinuity',
              {},
              { defaultValue: 'Schedule Continuity Guaranteed' },
            ),
            body: t(
              'resetPassword.feature.scheduleContinuityBody',
              {},
              {
                defaultValue:
                  'Assigned shifts, trade requests, and overtime alerts remain intact and synchronized with management.',
              },
            ),
          },
        ]}
      />
      <main
        className={cm.cn(
          cm.flexFactor(1),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.sp('px', 6),
          cm.sp('py', 10),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <header className={cm.sp('mb', 8)}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary-dark'),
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
                'resetPassword.subheading',
                {},
                {
                  defaultValue:
                    'Choose a strong password — at least 12 characters with mixed case.',
                },
              )}
            </p>
          </header>

          {done ? (
            <div
              role="status"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 5),
                cm.cornerRadius('2xl'),
                cm.bgColor('success', 10),
                cm.textColor('success'),
                cm.borderWidth(),
                cm.borderColor('success', undefined, 20),
              )}
            >
              <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                <span aria-hidden="true" className="material-symbols-outlined">
                  task_alt
                </span>
                <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}>
                  {t(
                    'auth.resetPassword.passwordUpdated',
                    {},
                    { defaultValue: 'Password updated.' },
                  )}
                </p>
              </div>
              <p className={cm.cn(cm.sp('mt', 2), cm.textSize('sm'), cm.textColor('success', 80))}>
                {t(
                  'resetPassword.signInPrompt',
                  {},
                  { defaultValue: 'Use your new password to sign in.' },
                )}
              </p>
              <Link
                to="/login"
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.display('inline-block'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                )}
              >
                {t('resetPassword.signInCta', {}, { defaultValue: 'Sign in →' })}
              </Link>
            </div>
          ) : (
            <>
              {error ? (
                <div
                  role="alert"
                  aria-live="assertive"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.sp('mb', 6),
                    cm.textSize('sm'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('error', 10),
                    cm.textColor('error'),
                    cm.fontWeight('semibold'),
                  )}
                >
                  {error}
                </div>
              ) : null}
              <form
                onSubmit={handleSubmit}
                className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}
              >
                <PasswordField
                  id="password"
                  label={t('resetPassword.passwordLabel', {}, { defaultValue: 'New password' })}
                  value={password}
                  onChange={setPassword}
                />
                <PasswordField
                  id="confirm"
                  label={t(
                    'auth.signup.confirmNewPassword',
                    {},
                    { defaultValue: 'Confirm new password' },
                  )}
                  value={confirm}
                  onChange={setConfirm}
                />
                <button
                  type="submit"
                  disabled={loading}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.sp('mt', 2),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('md'),
                    cm.shadowColor('primary', 20),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                >
                  {loading
                    ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                    : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
                </button>
              </form>
            </>
          )}

          <p
            className={cm.cn(
              cm.sp('mt', 8),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <Link
              to="/login"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textColor('primary-dark'),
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

function PasswordField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
}) {
  const cm = getClassMap()
  return (
    <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </label>
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-lowest'),
          cm.when({ on: 'focus-within' }).borderColor('primary'),
          cm.when({ on: 'focus-within' }).ring(2),
          cm.when({ on: 'focus-within' }).ringColor('primary', 20),
          cm.transition('all'),
        )}
      >
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize({ px: 20 }),
            cm.textColor('on-surface-variant'),
          )}
        >
          lock
        </span>
        <input
          id={id}
          type="password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="••••••••"
          autoComplete="new-password"
          required
          className={cm.cn(
            cm.sp('ml', 3),
            cm.fontWeight('medium'),
            cm.textSize('sm'),
            cm.flexFactor(1),
            cm.bgColor('transparent'),
            cm.borderStyle('none'),
            cm.outline('none'),
            cm.textColor('on-surface'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
          )}
        />
      </div>
    </div>
  )
}

export default ResetPassword
