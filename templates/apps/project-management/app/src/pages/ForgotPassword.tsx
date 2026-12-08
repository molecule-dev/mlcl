import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  // Cross-view auth form persistence — the email typed here carries to
  // Reset Password (and back to Login/Signup). NOT cleared on submit so it
  // survives the navigation to the reset view.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    setLoading(true)
    setError(null)
    try {
      await http.post('/api/users/forgot-password', { email: email.trim() })
      setSubmitted(true)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('forgotPassword.error', {}, { defaultValue: 'Failed to send reset link.' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-background'),
        cm.when({ part: 'selection' }).bgColor('primary-fixed'),
        cm.when({ part: 'selection' }).textColor('primary'),
      )}
    >
      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.maxW({ px: 1280 }),
          cm.w('full'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center' }),
            cm.sp('p', 16),
            cm.maxW({ px: 540 }),
            cm.bgColor('surface'),
            cm.w('full'),
            cm.cornerRadius('2xl'),
            'custom-shadow',
          )}
        >
          <div className={cm.cn(cm.sp('mb', 12), cm.textCenter)}>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                cm.sp('mb', 4),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(10),
                  cm.h(10),
                  'indigo-gradient',
                  cm.cornerRadius('xl'),
                  cm.textColor('on-primary'),
                )}
              >
                <span
                  className={cm.cn('material-symbols-outlined')}
                  data-icon="auto_awesome"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  auto_awesome
                </span>
              </div>
              <Link
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('black'),
                  cm.letterSpacing('tighter'),
                  cm.textColor('on-background'),
                )}
                to="/"
              >
                {t('common.brand', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
              </Link>
            </div>
            <h1
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.sp('mb', 2),
                cm.letterSpacing('tight'),
                cm.textColor('on-background'),
              )}
            >
              {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'forgotPassword.subtitle',
                {},
                { defaultValue: "Enter your email and we'll send you a reset link." },
              )}
            </p>
          </div>

          {submitted ? (
            <div
              role="status"
              data-testid="forgot-password-sent"
              className={cm.cn(
                cm.w('full'),
                cm.sp('p', 6),
                cm.cornerRadius('xl'),
                cm.bgColor('success-light'),
                cm.textColor('success'),
                cm.textSize('sm'),
                cm.textAlign('center'),
              )}
            >
              {t(
                'forgotPassword.sent',
                { email },
                {
                  defaultValue:
                    'If an account exists for {{email}}, a reset link has been sent. Check your inbox.',
                },
              )}
            </div>
          ) : (
            <form className={cm.cn(cm.stack(6), cm.w('full'))} onSubmit={handleSubmit}>
              {error && (
                <div
                  role="alert"
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('p', 3),
                    cm.textSize('sm'),
                    cm.textCenter,
                    cm.bgColor('error-light'),
                    cm.textColor('error'),
                    cm.cornerRadius('lg'),
                  )}
                >
                  {error}
                </div>
              )}
              <div className={cm.cn(cm.stack(2))}>
                <label
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.sp('ml', 1),
                    cm.display('block'),
                    cm.letterSpacing('wide'),
                    cm.textColor('on-background'),
                  )}
                  htmlFor="email"
                >
                  {t('forgotPassword.emailLabel', {}, { defaultValue: 'Email Address' })}
                </label>
                <input
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 4),
                    cm.w('full'),
                    cm.bgColor('surface-container-low'),
                    cm.when({ on: 'focus' }).bgColor('surface'),
                    cm.borderWidth(0),
                    'ghost-border',
                    cm.cornerRadius('xl'),
                    cm.textColor('on-background'),
                    cm.when({ part: 'placeholder' }).textColor('outline-variant'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 20),
                    cm.transition('all'),
                    cm.duration(300),
                    cm.outline('none'),
                  )}
                  id="email"
                  placeholder={t(
                    'auth.passwordPlaceholderNameCompany',
                    {},
                    { defaultValue: 'name@company.com' },
                  )}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>
              <button
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                  cm.fontWeight('bold'),
                  cm.sp('py', 4),
                  cm.sp('mt', 2),
                  cm.w('full'),
                  'indigo-gradient',
                  cm.textColor('on-primary'),
                  cm.cornerRadius('xl'),
                  cm.shadow('lg'),
                  cm.shadowColor('primary', 20),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                  cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                  cm.transition('all'),
                  cm.duration(200),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
                type="submit"
                disabled={loading || !email.trim()}
              >
                {loading
                  ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                  : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
                <span
                  className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
                  data-icon="arrow_forward"
                >
                  arrow_forward
                </span>
              </button>
            </form>
          )}

          <div className={cm.cn(cm.sp('mt', 10), cm.textCenter)}>
            <Link
              className={cm.cn(
                cm.textColor('primary'),
                cm.fontWeight('bold'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.underlineOffset(4),
                cm.textSize('sm'),
              )}
              to="/login"
            >
              {t('auth.backToSignInArrow', {}, { defaultValue: '← Back to sign in' })}
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}

export default ForgotPassword
export { ForgotPassword, ForgotPassword as ForgotPasswordPage }
