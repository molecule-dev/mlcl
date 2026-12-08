import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { CalciteAuthHeader } from '../components/CalciteAuthHeader.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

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
      // error is tracked in requestError state by usePasswordReset; nothing to do here
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.bgColor('surface-container-low'),
        cm.textColor('on-surface'),
        cm.position('relative'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.opacity(30),
          cm.pointerEvents('none'),
        )}
        style={{
          backgroundImage:
            'linear-gradient(rgba(37,99,235,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(37,99,235,0.06) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', 6),
          cm.offset('right', 6),
          cm.zIndex(10),
        )}
      >
        <ThemeToggle />
      </div>
      <main className={cm.cn(cm.w('full'), cm.maxW('md'), cm.position('relative'), cm.zIndex(10))}>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'xl' }),
            cm.sp('p', 10),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('xl'),
            cm.shadowColor('primary', 5),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <CalciteAuthHeader
            tagline={t(
              'forgotPassword.tagline',
              {},
              { defaultValue: 'Recover access to your workbooks in two steps.' },
            )}
            title={t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
            subtitle={t(
              'forgotPassword.subtitle',
              {},
              { defaultValue: 'Enter your work email and we\u2019ll send a recovery link.' },
            )}
          />
          {!submitted ? (
            <form className={cm.cn(cm.w('full'), cm.stack(5))} onSubmit={handleSubmit}>
              {requestError && (
                <div
                  role="alert"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.textColor('error'),
                    cm.bgColor('error-container', 40),
                    cm.cornerRadius('xl'),
                  )}
                >
                  {requestError.message}
                </div>
              )}
              <div className={cm.stack(2)}>
                <label
                  htmlFor="forgot-email"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('auth.workEmail', {}, { defaultValue: 'Work email' })}
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                  placeholder={t(
                    'auth.passwordPlaceholderNameCompany',
                    {},
                    { defaultValue: 'name@company.com' },
                  )}
                  disabled={isSubmitting}
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(0),
                    cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 30),
                    cm.outline('none'),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                    cm.transition('all'),
                  )}
                />
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className={cm.cn(
                  cm.w('full'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.gap(2),
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('xl'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-dark'),
                  cm.shadow('lg'),
                  cm.shadowColor('primary', 25),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
                  cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
                  cm.transition('transform'),
                  cm.when({ on: 'disabled' }).opacity(60),
                  cm.when({ on: 'disabled' }).cursor('not-allowed'),
                )}
              >
                {isSubmitting
                  ? t('forgotPassword.submitting', {}, { defaultValue: 'Sending recovery link…' })
                  : t('forgotPassword.cta', {}, { defaultValue: 'Send recovery link' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  mail
                </span>
              </button>
            </form>
          ) : (
            <div className={cm.stack(5)}>
              <div
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.cornerRadius('xl'),
                  cm.bgColor('secondary', 10),
                  cm.borderWidth(),
                  cm.borderColor('secondary', undefined, 20),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }))}>
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('secondary'), cm.sp('mt', 0.5))}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                    aria-hidden="true"
                  >
                    mark_email_read
                  </span>
                  <div className={cm.stack(1)}>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t('common.checkYourInbox', {}, { defaultValue: 'Check your inbox' })}
                    </p>
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'forgotPassword.success',
                        { email },
                        {
                          defaultValue:
                            'We sent a recovery link to {{email}}. The token expires in 30 minutes.',
                        },
                      )}
                    </p>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/reset-password')}
                className={cm.cn(
                  cm.w('full'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.gap(2),
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('xl'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-dark'),
                  cm.shadow('lg'),
                  cm.shadowColor('primary', 25),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
                  cm.transition('transform'),
                )}
              >
                {t('forgotPassword.continue', {}, { defaultValue: 'I have my recovery code' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          )}
        </div>
        <p
          className={cm.cn(
            cm.sp('mt', 8),
            cm.textCenter,
            cm.textSize('sm'),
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
              cm.textColor('primary'),
              cm.fontWeight('bold'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.decorationThickness(2),
              cm.underlineOffset(4),
            )}
          >
            {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </Link>
        </p>
      </main>
    </div>
  )
}

export default ForgotPassword
