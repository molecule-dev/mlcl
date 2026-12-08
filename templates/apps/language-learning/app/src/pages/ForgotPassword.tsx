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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await requestReset({ email })
      setSubmitted(true)
    } catch (_error) {
      // Error tracked in hook state; no additional logging needed.
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary-container', 60),
        cm.gradientVia('background'),
        cm.gradientTo('surface'),
        cm.textColor('on-surface'),
        cm.fontFamily('body'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -32),
          cm.offset('left', -32),
          cm.w(96),
          cm.h(96),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 20),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('right', -32),
          cm.w(96),
          cm.h(96),
          cm.cornerRadius('full'),
          cm.bgColor('secondary', 20),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />

      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.flex1,
          cm.sp('p', 6),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xl' }),
              cm.sp('p', 10),
              cm.cornerRadius('3xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('2xl'),
              cm.shadowColor('primary', 10),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
            )}
          >
            <AuthBrandHeader />

            <div className={cm.cn(cm.textCenter)}>
              <h2
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 1),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {submitted
                  ? t(
                      'forgotPassword.successBody',
                      {},
                      { defaultValue: 'Check your inbox — we sent a link to reset it.' },
                    )
                  : t(
                      'forgotPassword.subheading',
                      {},
                      { defaultValue: 'Drop your email and we’ll send a reset link.' },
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
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.sp('ml', 1),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                    htmlFor="email"
                  >
                    {t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
                  </label>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.sp('px', 4),
                      cm.bgColor('surface-container-low'),
                      cm.cornerRadius('2xl'),
                      cm.sp('py', 3.5),
                      cm.ring(2),
                      cm.ringColor('transparent'),
                      cm.when({ on: 'focus-within' }).ringColor('primary'),
                      cm.transition('all'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.sp('mr', 3),
                        cm.textSize('xl'),
                        cm.iconGlyphFont,
                        cm.textColor('primary'),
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
                        'auth.passwordPlaceholderNameExample',
                        {},
                        { defaultValue: 'name@example.com' },
                      )}
                      className={cm.cn(
                        cm.w('full'),
                        cm.sp('p', 0),
                        cm.fontWeight('medium'),
                        cm.bgColor('transparent'),
                        cm.borderStyle('none'),
                        cm.when({ on: 'focus' }).ring(0),
                        cm.when({ on: 'focus' }).outline('none'),
                        cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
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
                      cm.cornerRadius('2xl'),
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
                    cm.gradientTo('primary-dark'),
                    cm.textColor('on-primary'),
                    cm.shadow('lg'),
                    cm.shadowColor('primary', 30),
                    cm.when({ on: 'hover' }).shadow('xl'),
                    cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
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
            ) : (
              <div className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 'md' }))}>
                <div
                  className={cm.cn(
                    cm.w(16),
                    cm.h(16),
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.roundedFull,
                    cm.bgColor('success-container'),
                    cm.textColor('success'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
                    aria-hidden="true"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    mark_email_read
                  </span>
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textCenter,
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'forgotPassword.successHint',
                    { email },
                    {
                      defaultValue:
                        'If {{email}} matches an account, the link will arrive within a minute.',
                    },
                  )}
                </p>
              </div>
            )}
          </div>

          <footer className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>
            <Link
              to="/login"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textPrimary,
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.decorationThickness(2),
                cm.underlineOffset(4),
              )}
            >
              {t('auth.backToSignInArrow', {}, { defaultValue: '← Back to sign in' })}
            </Link>
          </footer>
        </div>
      </main>
      <Footer />
    </div>
  )
}
