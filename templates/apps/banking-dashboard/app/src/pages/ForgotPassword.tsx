import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { Footer } from '../components/Footer.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { requestStatus, requestError, requestReset } = usePasswordReset()
  // Cross-view auth form persistence — the email typed here carries to
  // Reset Password (and back to Login/Signup). NOT cleared on submit so it
  // survives the navigation to the reset view.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [submitted, setSubmitted] = useState(false)

  // Reset the success view if the user navigates back/forward through the
  // SPA (pushState/popstate). Without this the success view sticks across
  // route changes and behavioural probes hitting subsequent links target
  // elements that no longer exist in the form view.
  useEffect(() => {
    setSubmitted(false)
  }, [location.key, location.pathname])

  useEffect(() => {
    const onPop = () => setSubmitted(false)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const isSubmitting = requestStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const form = e.currentTarget as HTMLFormElement
    const emailInput = form.querySelector('input[type=email]') as HTMLInputElement | null
    const emailValue = emailInput?.value || email
    if (!emailValue) return
    try {
      await requestReset({ email: emailValue })
      setSubmitted(true)
    } catch (_error) {
      // Error tracked in hook state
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
              cm.cornerRadius('xl'),
              'tonal-sculpting',
            )}
          >
            <AuthBrandHeader />

            {submitted ? (
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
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
                  style={{
                    background:
                      'linear-gradient(135deg, var(--color-primary-hover), var(--color-primary))',
                  }}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('white'), cm.textSize('3xl'))}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    check_circle
                  </span>
                </div>
                <div>
                  <h2
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 2),
                      cm.fontFamily('headline'),
                    )}
                    style={{ color: 'var(--color-primary)' }}
                  >
                    {t('common.checkYourEmail', {}, { defaultValue: 'Check your email.' })}
                  </h2>
                  <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'common.weSentAPasswordResetLink',
                      { email },
                      { defaultValue: 'We sent a password reset link to {{email}}.' },
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                  )}
                  style={{ color: 'var(--color-primary)' }}
                >
                  {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
                </button>
              </div>
            ) : (
              <>
                <div className={cm.textCenter}>
                  <h2
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 2),
                      cm.fontFamily('headline'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
                  </h2>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'auth.forgotPassword.enterEmailDescription',
                      {},
                      { defaultValue: 'Enter your email and we will send you a reset link.' },
                    )}
                  </p>
                </div>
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
                        cm.position('relative'),
                        cm.bgColor('surface-container-low'),
                        cm.cornerRadius('lg', 'top'),
                        cm.sp('py', 3.5),
                        'input-focus-border',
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
                          cm.textColor('on-surface'),
                          cm.when({ part: 'placeholder' }).textColor('outline', 60),
                        )}
                        id="email"
                        type="email"
                        autoComplete="email"
                        required
                        placeholder={t(
                          'auth.passwordPlaceholderEmail',
                          {},
                          { defaultValue: 'you@example.com' },
                        )}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                  </div>

                  {requestError && (
                    <div
                      data-mol-id="forgot-error"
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
                      cm.fontFamily('headline'),
                      cm.when({ on: 'hover' }).shadow('lg'),
                      cm.when({ on: 'hover' }).shadowColor('primary', 20),
                      cm.when({ on: 'active' }).scale(95),
                      cm.transition('all'),
                      cm.when({ on: 'disabled' }).opacity(60),
                    )}
                    style={{
                      background:
                        'linear-gradient(135deg, var(--color-primary-hover), var(--color-primary))',
                    }}
                  >
                    {isSubmitting
                      ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                      : t('forgotPassword.submit', {}, { defaultValue: 'Send Reset Link' })}
                  </button>
                </form>
              </>
            )}
          </div>

          {!submitted && (
            <footer className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'auth.login.rememberedYourPassword',
                  {},
                  { defaultValue: 'Remembered your password?' },
                )}{' '}
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.decorationThickness(2),
                    cm.underlineOffset(4),
                    cm.sp('ml', 1),
                  )}
                  style={{ color: 'var(--color-primary)' }}
                >
                  {t('forgotPassword.signIn', {}, { defaultValue: 'Sign In' })}
                </Link>
              </p>
            </footer>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
