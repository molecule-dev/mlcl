import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ACCENT_COLOR, BRAND_COLOR } from '../branding.js'
import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { Footer } from '../components/Footer.js'

const SUBMIT_GRADIENT = `linear-gradient(135deg, ${BRAND_COLOR}, ${ACCENT_COLOR})`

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
      // Error tracked in hook state — hook surfaces it to the UI
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.position('relative'),
        cm.bgColor('surface-container-low'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.offset('right', 0),
          cm.zIndex(-10),
          cm.w('1/3'),
          cm.h('1/3'),
          cm.cornerRadius('full'),
          cm.blur({ px: 120 }),
          cm.translateX('1/3'),
          cm.translateY('-1/3'),
          cm.pointerEvents('none'),
        )}
        style={{ background: `${BRAND_COLOR}1f` }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('fixed'),
          cm.offset('bottom', 0),
          cm.offset('left', 0),
          cm.zIndex(-10),
          cm.w('1/4'),
          cm.h('1/4'),
          cm.cornerRadius('full'),
          cm.blur({ px: 100 }),
          cm.translateX('-1/3'),
          cm.translateY('1/3'),
          cm.pointerEvents('none'),
        )}
        style={{ background: 'color-mix(in srgb, var(--color-accent) 10%, transparent)' }}
        aria-hidden="true"
      />

      <main
        className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.flex1, cm.sp('p', 6))}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xl' }),
              cm.sp('p', 10),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('xl'),
              cm.shadow('md'),
            )}
          >
            <AuthBrandHeader />

            <div className={cm.cn(cm.textAlign('center'), cm.spaceBetween(2, 'vertical'))}>
              <h2
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'forgotPassword.subheading',
                  {},
                  { defaultValue: 'Enter your email and we\u2019ll send you a reset link.' },
                )}
              </p>
            </div>

            {!submitted ? (
              <form
                className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(6))}
                onSubmit={handleSubmit}
              >
                <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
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
                    {t('forgotPassword.emailLabel', {}, { defaultValue: 'Email Address' })}
                  </label>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.sp('px', 4),
                      cm.bgColor('surface-container-low'),
                      cm.cornerRadius('lg', 'top'),
                      cm.sp('py', 3.5),
                      cm.borderWidth(2, 'bottom'),
                      cm.borderColor('outline'),
                      cm.when({ on: 'focus-within' }).borderColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.sp('mr', 3),
                        cm.textSize('xl'),
                        cm.iconGlyphFont,
                        cm.textColor('outline'),
                      )}
                    >
                      mail
                    </span>
                    <input
                      className={cm.cn(
                        cm.w('full'),
                        cm.sp('p', 0),
                        cm.fontWeight('medium'),
                        cm.bgColor('transparent'),
                        cm.borderStyle('none'),
                        cm.when({ on: 'focus' }).ring(0),
                        cm.outline('none'),
                        cm.textColor('on-surface'),
                        cm.when({ part: 'placeholder' }).textColor('outline', 60),
                      )}
                      id="email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder={t(
                        'forgotPassword.emailPlaceholder',
                        {},
                        { defaultValue: 'listener@reverb.fm' },
                      )}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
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
                    cm.textColor('white'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.when({ on: 'active' }).scale(95),
                    cm.transition('all'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                  style={{ background: SUBMIT_GRADIENT }}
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
              <div className={cm.cn(cm.spaceBetween(4, 'vertical'), cm.textAlign('center'))}>
                <div
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.w(14),
                    cm.h(14),
                    cm.cornerRadius('full'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.bgColor('primary', 15),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('primary'))}
                    aria-hidden="true"
                  >
                    mark_email_read
                  </span>
                </div>
                <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface'))}>
                  {t(
                    'forgotPassword.successHeading',
                    { email },
                    { defaultValue: 'Check your inbox at {{email}}.' },
                  )}
                </p>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'forgotPassword.successBody',
                    {},
                    {
                      defaultValue:
                        'If an account exists for that address, the reset link will arrive within a minute.',
                    },
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/reset-password')}
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.cornerRadius('full'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('white'),
                  )}
                  style={{ background: SUBMIT_GRADIENT }}
                >
                  {t('forgotPassword.continue', {}, { defaultValue: 'I have a token →' })}
                </button>
              </div>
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
              {t('auth.login.rememberedIt', {}, { defaultValue: 'Remembered it?' })}{' '}
              <Link
                to="/login"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.decorationThickness(2),
                  cm.underlineOffset(4),
                  cm.sp('ml', 1),
                )}
                style={{ color: BRAND_COLOR }}
              >
                {t('forgotPassword.backToSignIn', {}, { defaultValue: 'Back to Sign In' })}
              </Link>
            </p>
          </footer>
        </div>
      </main>
      <Footer />
    </div>
  )
}
