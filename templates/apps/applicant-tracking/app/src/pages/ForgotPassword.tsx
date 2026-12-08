import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { LoginBrandPanel } from '../components/LoginBrandPanel.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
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

  useEffect(() => {
    const onPop = () => {
      setSent(false)
      setError(null)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) {
      setError(
        t(
          'forgotPassword.missingEmail',
          {},
          { defaultValue: 'Enter the email address tied to your account.' },
        ),
      )
      return
    }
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
              'auth.forgotPassword.couldNotSendResetLink',
              {},
              { defaultValue: 'Could not send reset link.' },
            ),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      data-mol-id="page-forgot-password"
      className={cm.cn(
        cm.minH('screen'),
        cm.display('flex'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <LoginBrandPanel />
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
                cm.textColor('primary'),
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
              {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
            </h1>
            <p
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'forgotPassword.subheading',
                {},
                { defaultValue: 'Enter your email and we will send you a one-time reset link.' },
              )}
            </p>
          </header>

          {sent ? (
            <div
              role="status"
              data-mol-id="forgot-sent"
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
                  mark_email_read
                </span>
                <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}>
                  {t('forgotPassword.sent', {}, { defaultValue: 'Reset link sent.' })}
                </p>
              </div>
              <p className={cm.cn(cm.sp('mt', 2), cm.textSize('sm'), cm.textColor('success', 80))}>
                {t(
                  'forgotPassword.checkEmail',
                  { email },
                  { defaultValue: 'Check {{email}} for instructions to set a new password.' },
                )}
              </p>
            </div>
          ) : (
            <>
              {error ? (
                <div
                  role="alert"
                  aria-live="assertive"
                  data-mol-id="forgot-error"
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
                <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
                  <label
                    htmlFor="email"
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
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
                      mail
                    </span>
                    <input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t(
                        'auth.passwordPlaceholderCompanyEmail',
                        {},
                        { defaultValue: 'you@company.com' },
                      )}
                      autoComplete="email"
                      required
                      data-mol-id="forgot-email"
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
                <button
                  type="submit"
                  disabled={loading}
                  data-mol-id="forgot-submit"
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
                    ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                    : t(
                        'auth.forgotPassword.sendResetLink',
                        {},
                        { defaultValue: 'Send reset link' },
                      )}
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
              data-mol-id="forgot-back-link"
              className={cm.cn(
                cm.fontWeight('bold'),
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

export default ForgotPassword
