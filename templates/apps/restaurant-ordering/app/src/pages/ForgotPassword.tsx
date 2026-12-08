import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuthShell } from '../components/AuthShell.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { requestStatus, requestError, requestReset } = usePasswordReset()
  // Cross-view auth form persistence — the email typed here carries to the
  // other auth views (Login/Signup/Reset) via the shared @molecule hook.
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
      // error is tracked in requestError from usePasswordReset hook state
    }
  }

  return (
    <AuthShell
      footer={
        !submitted && (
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
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.decorationThickness(2),
                cm.underlineOffset(4),
                cm.sp('ml', 1),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
          </p>
        )
      }
    >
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
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('tertiary'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-primary'), cm.textSize('3xl'))}
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              mark_email_read
            </span>
          </div>
          <div>
            <h2
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.sp('mb', 2),
                cm.fontFamily('display'),
                cm.textColor('primary'),
              )}
            >
              {t('common.checkYourEmail', {}, { defaultValue: 'Check your email.' })}
            </h2>
            <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
              {t(
                'forgotPassword.sentMessage',
                { email },
                { defaultValue: 'We sent a reset link to {{email}}.' },
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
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
                cm.fontFamily('display'),
                cm.textColor('on-surface'),
              )}
            >
              {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
            </h2>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'forgotPassword.subtitle',
                {},
                { defaultValue: "Enter your email and we'll send a reset link." },
              )}
            </p>
          </div>
          <form className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(6))} onSubmit={handleSubmit}>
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
                  cm.position('relative'),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('lg', 'top'),
                  cm.sp('py', 3.5),
                  cm.borderWidth(2, 'bottom'),
                  cm.borderColor('transparent'),
                  cm.when({ on: 'focus-within' }).borderColor('primary'),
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
                    cm.when({ on: 'focus' }).ring(0),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('outline', 60),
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
                cm.textColor('on-primary'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('tertiary'),
                cm.when({ on: 'hover' }).shadow('lg'),
                cm.when({ on: 'hover' }).shadowColor('primary', 20),
                cm.when({ on: 'active' }).scale(95),
                cm.transition('all'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {isSubmitting
                ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
            </button>
          </form>
        </>
      )}
    </AuthShell>
  )
}
