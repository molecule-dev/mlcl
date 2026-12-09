import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { loadContent } from '../config.js'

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
  const legalLinkClass = cm.cn(
    cm.textSize('xs'),
    cm.fontWeight('semibold'),
    cm.textColor('on-surface-variant'),
    cm.when({ on: 'hover' }).textColor('primary'),
    cm.transition('colors'),
  )

  const isSubmitting = requestStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await requestReset({ email })
      setSubmitted(true)
    } catch (_error) {
      // hook exposes the error via its own state; no action needed here
    }
  }

  return (
    <div
      data-mol-id="page-forgot-password"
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
              cm.shadowColor('primary', 10),
            )}
          >
            <AuthBrandHeader />

            <div>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.textCenter,
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textCenter,
                  cm.sp('mt', 1),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'forgotPassword.subheading',
                  {},
                  { defaultValue: 'Enter your school email and we’ll send a reset link.' },
                )}
              </p>
            </div>

            {submitted ? (
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('success-light'),
                  cm.textColor('success'),
                  cm.textAlign('center'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('4xl'), cm.textColor('success'))}
                  aria-hidden="true"
                >
                  mark_email_read
                </span>
                <p className={cm.cn(cm.fontWeight('bold'))}>
                  {t('common.checkYourInbox', {}, { defaultValue: 'Check your inbox' })}
                </p>
                <p className={cm.cn(cm.textSize('sm'), cm.maxW('sm'))}>
                  {t(
                    'forgotPassword.successBody',
                    { email, appName: APP_NAME },
                    {
                      defaultValue:
                        'If {{email}} matches a {{appName}} account, a password reset link is on its way. Links expire in 30 minutes.',
                    },
                  )}
                </p>
              </div>
            ) : (
              <form
                className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(4))}
                onSubmit={handleSubmit}
              >
                <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
                  <label
                    htmlFor="forgot-email"
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.sp('ml', 1),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                  </label>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.sp('px', 4),
                      cm.position('relative'),
                      cm.bgColor('surface-container-low'),
                      cm.cornerRadius('lg', 'top'),
                      cm.sp('py', 3.5),
                      cm.borderWidth(2, 'bottom'),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus-within' }).borderColor('primary'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.sp('mr', 3),
                        cm.textSize('xl'),
                        cm.iconGlyphFont,
                        cm.textColor('primary'),
                      )}
                    >
                      mail
                    </span>
                    <input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@school.edu"
                      className={cm.cn(
                        cm.w('full'),
                        cm.sp('p', 0),
                        cm.fontWeight('medium'),
                        cm.bgColor('transparent'),
                        cm.borderStyle('none'),
                        cm.when({ on: 'focus' }).ring(0),
                        cm.textColor('on-surface'),
                        cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                        cm.when({ on: 'focus' }).outline('none'),
                      )}
                    />
                  </div>
                </div>

                {requestError && (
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
                    {requestError.message}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={cm.cn(
                    cm.sp('py', 4),
                    cm.roundedFull,
                    cm.textSize('lg'),
                    cm.sp('mt', 2),
                    cm.fontWeight('bold'),
                    cm.gradientDirection('r'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary', 80),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.when({ on: 'hover' }).shadowColor('primary', 30),
                    cm.when({ on: 'active' }).scale(95),
                    cm.transition('all'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                >
                  {isSubmitting
                    ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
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
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <Link
                to="/login"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.decorationThickness(2),
                  cm.underlineOffset(4),
                )}
              >
                {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
              </Link>
            </p>
            {/* Privacy/Terms open IN-PLACE modals instead of navigating away — the
                standalone /privacy and /terms routes still exist for deep links. */}
            <nav
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'md' }),
                cm.sp('mt', 3),
              )}
            >
              <LegalModalLinks
                linkClassName={legalLinkClass}
                appName={APP_NAME}
                loadContent={loadContent}
                privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
                termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
              />
            </nav>
          </footer>
        </div>
      </main>
    </div>
  )
}
