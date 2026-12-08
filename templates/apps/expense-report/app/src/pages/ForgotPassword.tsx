import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { Footer } from '../components/Footer.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { requestStatus, requestError, requestReset } = usePasswordReset()
  // Cross-view auth form persistence — the email typed here carries to
  // Reset Password (and back to Login/Signup). NOT cleared on submit so it
  // survives the navigation to the reset view.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [submitted, setSubmitted] = useState(false)

  const isSubmitting = requestStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await requestReset({ email })
      setSubmitted(true)
    } catch (_error) {
      // surfaced via requestError — hook state tracks this, ignoring here is correct
    }
  }

  return (
    <div
      data-mol-id="page-forgot-password"
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('surface-container-low'),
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
              cm.bgColor('surface'),
              cm.cornerRadius('3xl'),
              cm.shadow('xl'),
              cm.shadowColor('primary', 5),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <AuthBrandHeader />

            <div className={cm.textCenter}>
              <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
                {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 1),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('sm'),
                  cm.sp('mx', 'auto'),
                )}
              >
                {submitted
                  ? t(
                      'forgotPassword.successBody',
                      { email },
                      {
                        defaultValue:
                          "If an account exists for {{email}} you'll receive a reset link in the next few minutes.",
                      },
                    )
                  : t(
                      'forgotPassword.subheading',
                      {},
                      {
                        defaultValue:
                          "Enter your work email and we'll send a link to set a new password.",
                      },
                    )}
              </p>
            </div>

            {!submitted ? (
              <form
                className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}
                onSubmit={handleSubmit}
              >
                <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                  <label
                    htmlFor="email"
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('auth.workEmail', {}, { defaultValue: 'Work email' })}
                  </label>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.sp('px', 4),
                      cm.bgColor('surface-container-low'),
                      cm.cornerRadius('xl'),
                      cm.sp('py', 3),
                      cm.when({ on: 'focus-within' }).ring(2),
                      cm.when({ on: 'focus-within' }).ringColor('primary', 30),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('xl'),
                        cm.textColor('on-surface-variant'),
                        cm.sp('mr', 2),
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
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t(
                        'auth.passwordPlaceholderNameCompany',
                        {},
                        { defaultValue: 'name@company.com' },
                      )}
                      className={cm.cn(
                        cm.w('full'),
                        cm.fontWeight('medium'),
                        cm.bgColor('transparent'),
                        cm.borderStyle('none'),
                        cm.outline('none'),
                        cm.textColor('on-surface'),
                        cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                      )}
                    />
                  </div>
                </div>

                {requestError ? (
                  <div
                    role="alert"
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.textCenter,
                      cm.cornerRadius('xl'),
                      cm.bgColor('error-container'),
                      cm.textColor('on-error-container'),
                    )}
                  >
                    {requestError.message}
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={cm.cn(
                    cm.sp('py', 4),
                    cm.sp('mt', 2),
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('full'),
                    cm.textColor('white'),
                    cm.shadow('lg'),
                    cm.shadowColor('primary', 20),
                    cm.transition('all'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                  style={{
                    background:
                      'linear-gradient(135deg, var(--color-primary-hover), var(--color-gradient-end))',
                  }}
                >
                  {isSubmitting
                    ? t('common.sendingLinkEllipsis', {}, { defaultValue: 'Sending link…' })
                    : t(
                        'auth.forgotPassword.sendResetLink',
                        {},
                        { defaultValue: 'Send reset link' },
                      )}
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/reset-password')}
                className={cm.cn(
                  cm.sp('py', 4),
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.textColor('white'),
                  cm.shadow('lg'),
                  cm.shadowColor('primary', 20),
                  cm.transition('all'),
                )}
                style={{
                  background:
                    'linear-gradient(135deg, var(--color-primary-hover), var(--color-gradient-end))',
                }}
              >
                {t('forgotPassword.continue', {}, { defaultValue: 'I have a code · Continue' })}
              </button>
            )}
          </div>

          <footer className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>
            <Link
              to="/login"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_back
              </span>
              {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
            </Link>
          </footer>
        </div>
      </main>
      <Footer />
    </div>
  )
}
