import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

function ForgotPassword() {
  const { t } = useTranslation()
  const cm = getClassMap()
  const http = useHttpClient()
  // Cross-view auth form persistence — the email typed here carries to
  // Reset Password (and back to Login/Signup). NOT cleared on submit so it
  // survives the navigation to the reset view.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await http.post('/api/users/forgot-password', { email })
      setSent(true)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(
              'forgotPassword.error',
              {},
              { defaultValue: 'Something went wrong. Please try again.' },
            ),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('p', 4),
        cm.minH('screen'),
        cm.surfaceSecondary,
      )}
    >
      {/* Auth Card */}
      <main
        className={cm.cn(
          cm.w('full'),
          cm.maxW('[420px]'),
          cm.bgColor('surface'),
          cm.cornerRadius('lg'),
          'shadow-ambient',
          cm.sp('px', { px: 48 }),
          cm.sp('py', { px: 44 }),
        )}
      >
        {sent ? (
          <div className={cm.cn(cm.stack(6), cm.textCenter)}>
            <svg
              className={cm.mxAuto}
              width="48"
              height="48"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--mol-color-primary)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <h2
              data-mol-id="forgot-password-success-heading"
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize({ px: 22 }),
                cm.textColor({ var: '--mol-color-secondary' }),
              )}
            >
              {t('forgotPassword.checkEmail', {}, { defaultValue: 'Check your email' })}
            </h2>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('status-refunded'))}>
              {t(
                'common.weSentAPasswordResetLink',
                { email },
                { defaultValue: 'We sent a password reset link to {{email}}.' },
              )}
            </p>
            <Link
              data-mol-id="link-back-to-login"
              className={cm.cn(
                cm.textSize({ px: 14 }),
                cm.textColor('in-stock'),
                cm.fontWeight('semibold'),
                cm.when({ on: 'hover' }).textColor('primary-dark'),
                cm.transition('colors'),
              )}
              to="/login"
            >
              {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
            </Link>
          </div>
        ) : (
          <div className={cm.stack(8)}>
            {/* Header */}
            <header className={cm.textCenter}>
              <h1
                className={cm.cn(
                  cm.sp('mb', 1),
                  cm.textSize({ px: 28 }),
                  cm.fontWeight(900),
                  cm.textColor({ var: '--mol-color-secondary' }),
                  cm.lineHeight('tight'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('common.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
              </h1>
              <h2
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.sp('mb', 1),
                  cm.textSize({ px: 22 }),
                  cm.textColor({ var: '--mol-color-secondary' }),
                )}
              >
                {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('status-refunded'))}>
                {t(
                  'forgotPassword.subtitle',
                  {},
                  {
                    defaultValue:
                      "Enter your email and we'll send you a link to reset your password.",
                  },
                )}
              </p>
            </header>
            {error && (
              <div
                data-mol-id="forgot-password-error"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textCenter,
                  cm.bgColor('error-light'),
                  cm.textColor('error'),
                  cm.cornerRadius({ px: 8 }),
                  cm.textSize({ px: 14 }),
                )}
                role="alert"
              >
                {error}
              </div>
            )}
            {/* Form */}
            <form
              data-mol-id="form-forgot-password"
              className={cm.stack(4)}
              onSubmit={handleSubmit}
            >
              {/* Email Input */}
              <div className={cm.flex({ direction: 'col' })}>
                <label
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.textSize({ px: 14 }),
                    cm.textColor({ var: '--color-label-text' }),
                    cm.sp('mb', 1.5),
                  )}
                  htmlFor="email"
                >
                  {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                </label>
                <input
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.h({ px: 44 }),
                    cm.bgColor('surface-secondary'),
                    cm.borderColor({ var: '--color-star-empty' }),
                    cm.borderWidth(),
                    cm.cornerRadius({ px: 8 }),
                    cm.textSize({ px: 14 }),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.transition('all'),
                    cm.when({ part: 'placeholder' }).textColor('price-original'),
                  )}
                  data-mol-id="forgot-password-email-input"
                  id="email"
                  name="email"
                  placeholder={t(
                    'auth.passwordPlaceholderEmail',
                    {},
                    { defaultValue: 'you@example.com' },
                  )}
                  required={true}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              {/* Submit Button */}
              <div className={cm.sp('pt', 2)}>
                <button
                  className={cm.cn(
                    cm.w('full'),
                    cm.fontWeight('semibold'),
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h({ px: 44 }),
                    cm.bgColor('in-stock'),
                    cm.textColor('white'),
                    cm.textSize({ px: 15 }),
                    cm.cornerRadius({ px: 8 }),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                    cm.transition('all'),
                  )}
                  data-mol-id="forgot-password-submit-button"
                  type="submit"
                  disabled={loading}
                >
                  {loading
                    ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                    : t(
                        'auth.forgotPassword.sendResetLink',
                        {},
                        { defaultValue: 'Send reset link' },
                      )}
                </button>
              </div>
            </form>
            {/* Footer Link */}
            <footer className={cm.textCenter}>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('status-refunded'))}>
                <Link
                  className={cm.cn(
                    cm.textColor('in-stock'),
                    cm.fontWeight('semibold'),
                    cm.when({ on: 'hover' }).textColor('primary-dark'),
                    cm.transition('colors'),
                  )}
                  data-mol-id="forgot-password-back-to-login-link"
                  to="/login"
                >
                  {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
                </Link>
              </p>
            </footer>
          </div>
        )}
      </main>
    </div>
  )
}

export default ForgotPassword
export { ForgotPassword, ForgotPassword as ForgotPasswordPage }
