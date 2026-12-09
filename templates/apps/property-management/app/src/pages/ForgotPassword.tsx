import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { Footer } from '../components/Footer.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { requestStatus, requestError, requestReset } = usePasswordReset()
  // Cross-view auth form persistence — the email typed here carries to
  // Reset Password (and back to Login/Signup). NOT cleared on submit so it
  // survives the navigation to the reset view.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [submitted, setSubmitted] = useState(false)

  const isSubmitting = requestStatus === 'pending'
  const isSent = submitted

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await requestReset({ email })
      setSubmitted(true)
    } catch (_error) {
      // error tracked in hook state via requestError
    }
  }
  const error = requestError

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('surface-container-low'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
      )}
    >
      <main
        className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.flex1, cm.sp('p', 6))}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xl' }),
              cm.sp('p', 10),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('xl'),
              cm.shadowColor('primary', 5),
            )}
          >
            <AuthBrandHeader />

            <header className={cm.textCenter}>
              <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
                {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 2),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'forgotPassword.subheading',
                  {},
                  { defaultValue: 'Enter your email and we\u2019ll send you a reset link.' },
                )}
              </p>
            </header>

            {isSent ? (
              <div
                role="status"
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.textCenter,
                  cm.cornerRadius('xl'),
                  cm.bgColor('success-light'),
                  cm.textColor('success'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.display('block'),
                    cm.sp('mx', 'auto'),
                    cm.sp('mb', 2),
                  )}
                  style={{ fontSize: '32px' }}
                  aria-hidden="true"
                >
                  mark_email_read
                </span>
                <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                  {t(
                    'forgotPassword.sent',
                    { email },
                    { defaultValue: 'Check {{email}} for the reset link.' },
                  )}
                </p>
              </div>
            ) : (
              <form
                className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(6))}
                onSubmit={handleSubmit}
              >
                <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
                  <label
                    htmlFor="email"
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.sp('ml', 1),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('forgotPassword.emailLabel', {}, { defaultValue: 'Email Address' })}
                  </label>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.sp('px', 4),
                      cm.bgColor('surface-container-low'),
                      cm.cornerRadius('xl'),
                      cm.sp('py', 3.5),
                      cm.when({ on: 'focus-within' }).ring(2),
                      cm.when({ on: 'focus-within' }).ringColor('primary', 30),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.sp('mr', 3),
                        cm.textSize('xl'),
                        cm.iconGlyphFont,
                        cm.textColor('on-surface-variant'),
                      )}
                      aria-hidden="true"
                    >
                      mail
                    </span>
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder={t(
                        'auth.passwordPlaceholderNameExample',
                        {},
                        { defaultValue: 'name@example.com' },
                      )}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={cm.cn(
                        cm.w('full'),
                        cm.sp('p', 0),
                        cm.fontWeight('medium'),
                        cm.bgColor('transparent'),
                        cm.borderStyle('none'),
                        cm.when({ on: 'focus' }).outline('none'),
                        cm.textColor('on-surface'),
                        cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                      )}
                    />
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.textCenter,
                      cm.bgColor('error-container'),
                      cm.textColor('on-error-container'),
                      cm.cornerRadius('xl'),
                    )}
                  >
                    {error.message}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={cm.cn(
                    cm.sp('py', 4),
                    cm.roundedFull,
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.when({ on: 'hover' }).shadowColor('primary', 30),
                    cm.when({ on: 'active' }).scale(95),
                    cm.transition('all'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                  style={{
                    background:
                      'linear-gradient(135deg, var(--mol-color-primary), var(--mol-color-primary-light))',
                  }}
                >
                  {isSubmitting
                    ? t('forgotPassword.submitting', {}, { defaultValue: 'Sending\u2026' })
                    : t(
                        'auth.forgotPassword.sendResetLink',
                        {},
                        { defaultValue: 'Send reset link' },
                      )}
                </button>
              </form>
            )}
          </div>

          <footer className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>
            <Link
              to="/login"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('forgotPassword.backToLogin', {}, { defaultValue: '\u2190 Back to sign in' })}
            </Link>
          </footer>
        </div>
      </main>
      <Footer />
    </div>
  )
}
