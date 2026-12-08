import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'
import { AuthAside } from '../components/AuthAside.js'
import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { Footer } from '../components/Footer.js'

const submitGradient = `linear-gradient(135deg, ${BRAND_COLOR}, #14b8a6)`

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await requestReset({ email })
      setSubmitted(true)
    } catch (_error) {
      // error is captured in requestError from the hook — no further handling needed
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('surface-container-low'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.position('relative'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('fixed'),
          cm.inset(0),
          cm.zIndex(-10),
          cm.overflow('hidden'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      >
        <div
          className={cm.cn(
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.cornerRadius('full'),
            cm.position('absolute'),
            cm.offset('top', { percent: -10 }),
            cm.offset('right', { percent: -10 }),
            cm.bgColor('primary', 10),
            cm.blur({ px: 120 }),
          )}
        />
        <div
          className={cm.cn(
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.cornerRadius('full'),
            cm.position('absolute'),
            cm.offset('bottom', { percent: -10 }),
            cm.offset('left', { percent: -10 }),
            cm.bgColor('secondary', 10),
            cm.blur({ px: 120 }),
          )}
        />
      </div>

      <main
        className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.flex1, cm.sp('p', 6))}
      >
        {/* Design layout: marketing aside beside the form card on lg+ */}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w('full'),
            cm.maxW('6xl'),
          )}
        >
          <AuthAside variant="forgot" />
          <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'xl' }),
                cm.sp('p', 10),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 10),
                cm.shadow('sm'),
              )}
            >
              <AuthBrandHeader />

              {submitted ? (
                <div
                  className={cm.cn(
                    cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
                    cm.textCenter,
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(12),
                      cm.h(12),
                      cm.roundedFull,
                      cm.flex({ align: 'center', justify: 'center' }),
                    )}
                    style={{ background: submitGradient }}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('white'))}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      check_circle
                    </span>
                  </div>
                  <h2 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'))}>
                    {t('forgotPassword.checkEmail', {}, { defaultValue: 'Check your email' })}
                  </h2>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'common.weSentAPasswordResetLink',
                      { email },
                      { defaultValue: 'We sent a password reset link to {{email}}.' },
                    )}
                  </p>
                  <Link
                    to="/login"
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                      cm.when({ on: 'hover' }).textDecoration('underline'),
                    )}
                  >
                    {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
                  </Link>
                </div>
              ) : (
                <>
                  <div>
                    <h2
                      className={cm.cn(
                        cm.textSize('2xl'),
                        cm.fontWeight('bold'),
                        cm.textCenter,
                        cm.sp('mb', 1),
                      )}
                    >
                      {t(
                        'forgotPassword.recoverTitle',
                        {},
                        { defaultValue: 'Recover Vault Access' },
                      )}
                    </h2>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textCenter,
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(
                        'forgotPassword.subtitle',
                        {},
                        {
                          defaultValue:
                            'Enter your registered family historian email to receive a secure recovery link.',
                        },
                      )}
                    </p>
                  </div>

                  <form
                    className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(5))}
                    onSubmit={handleSubmit}
                  >
                    <div>
                      <label
                        className={cm.cn(
                          cm.fontWeight('semibold'),
                          cm.sp('mb', 2),
                          cm.display('block'),
                          cm.textSize({ rem: 0.6875 }),
                          cm.textColor('on-surface-variant'),
                          cm.letterSpacing({ em: 0.05 }),
                        )}
                        htmlFor="email"
                      >
                        {t('forgotPassword.emailLabel', {}, { defaultValue: 'EMAIL' })}
                      </label>
                      <input
                        className={cm.cn(
                          cm.w('full'),
                          cm.sp('py', 4),
                          cm.sp('px', 5),
                          cm.textSize('sm'),
                          cm.bgColor('surface-container-low'),
                          cm.borderStyle('none'),
                          cm.cornerRadius('xl'),
                          cm.textColor('on-surface'),
                          cm.when({ part: 'placeholder' }).textColor('outline'),
                          cm.when({ on: 'focus' }).ring(2),
                          cm.when({ on: 'focus' }).ringColor('primary', 20),
                          cm.transition('all'),
                        )}
                        id="email"
                        type="email"
                        autoComplete="email"
                        required
                        placeholder={t(
                          'forgotPassword.emailPlaceholder',
                          {},
                          { defaultValue: 'you@example.com' },
                        )}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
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
                        cm.sp('mt', 2),
                        cm.textSize('base'),
                        cm.fontWeight('bold'),
                        cm.cornerRadius('xl'),
                        cm.textColor('white'),
                        cm.when({ on: 'hover' }).shadow('lg'),
                        cm.when({ on: 'active' }).scale(95),
                        cm.transition('all'),
                        cm.when({ on: 'disabled' }).opacity(60),
                      )}
                      style={{ background: submitGradient }}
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
                </>
              )}
            </div>

            <footer
              className={cm.cn(
                cm.sp('mt', 12),
                cm.flex({ direction: 'col', align: 'center' }),
                cm.gap(4),
              )}
            >
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textColor('foreground-tertiary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t(
                  'forgotPasswordFooter.trust',
                  {},
                  { defaultValue: 'Your family history, kept private' },
                )}
              </span>
              {!submitted && (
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
                      cm.when({ on: 'hover' }).textDecoration('underline'),
                      cm.decorationThickness(2),
                      cm.underlineOffset(4),
                    )}
                    style={{ color: BRAND_COLOR }}
                  >
                    {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
                  </Link>
                </p>
              )}
            </footer>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
