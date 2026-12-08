import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'
import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { Footer } from '../components/Footer.js'

const submitGradient = `linear-gradient(135deg, ${BRAND_COLOR}, var(--color-gradient-end))`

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
      // Error tracked in hook state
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
          cm.offset('top', { percent: -10 }),
          cm.offset('left', { percent: -10 }),
          cm.zIndex(-10),
          cm.w({ rem: 40 }),
          cm.h({ rem: 40 }),
          cm.cornerRadius('full'),
          cm.pointerEvents('none'),
        )}
        style={{ background: BRAND_COLOR, filter: 'blur(80px)', opacity: 0.18 }}
      />
      <div
        className={cm.cn(
          cm.position('fixed'),
          cm.offset('bottom', { percent: -10 }),
          cm.offset('right', { percent: -10 }),
          cm.zIndex(-10),
          cm.w({ rem: 35 }),
          cm.h({ rem: 35 }),
          cm.cornerRadius('full'),
          cm.pointerEvents('none'),
        )}
        style={{ background: 'var(--color-gradient-end)', filter: 'blur(80px)', opacity: 0.16 }}
      />

      <main
        className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.flex1, cm.sp('p', 6))}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xl' }),
              cm.sp('p', 10),
              cm.cornerRadius('3xl'),
              cm.backdropBlur('xl'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 40),
            )}
            style={{
              background: 'color-mix(in srgb, var(--color-surface) 82%, transparent)',
              boxShadow: '0 20px 40px color-mix(in srgb, var(--color-primary) 15%, transparent)',
            }}
          >
            <AuthBrandHeader />

            <div className={cm.textAlign('center')}>
              <h2
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('black'),
                  cm.letterSpacing('tight'),
                )}
                style={{ fontFamily: 'DM Sans, sans-serif' }}
              >
                {submitted
                  ? t('common.checkYourInbox', {}, { defaultValue: 'Check your inbox' })
                  : t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 2),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {submitted
                  ? t(
                      'forgotPassword.successBody',
                      {},
                      { defaultValue: 'If that email is registered, a reset link is on its way.' },
                    )
                  : t(
                      'forgotPassword.body',
                      {},
                      { defaultValue: "We'll email you a secure link to set a new password." },
                    )}
              </p>
            </div>

            {!submitted ? (
              <form
                className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(5))}
                onSubmit={handleSubmit}
              >
                <Field
                  id="email"
                  icon="mail"
                  type="email"
                  value={email}
                  onChange={setEmail}
                  label={t('forgotPassword.emailLabel', {}, { defaultValue: 'Email Address' })}
                  placeholder={t(
                    'forgotPassword.emailPlaceholder',
                    {},
                    { defaultValue: 'shopper@bushel.fresh' },
                  )}
                  autoComplete="email"
                  required
                />

                {requestError && (
                  <div
                    data-mol-id="forgotpassword-error"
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
            ) : (
              <button
                type="button"
                onClick={() => navigate('/reset-password')}
                className={cm.cn(
                  cm.sp('py', 4),
                  cm.roundedFull,
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
                style={{ background: submitGradient }}
              >
                {t('forgotPassword.continue', {}, { defaultValue: 'Enter reset code' })}
              </button>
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
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.decorationThickness(2),
                  cm.underlineOffset(4),
                )}
                style={{ color: 'var(--mol-color-primary-dark)' }}
              >
                {t('auth.backToSignInArrow', {}, { defaultValue: '← Back to sign in' })}
              </Link>
            </p>
          </footer>
        </div>
      </main>
      <Footer />
    </div>
  )
}

interface FieldProps {
  id: string
  icon: string
  type: string
  value: string
  onChange: (v: string) => void
  label: string
  placeholder: string
  autoComplete?: string
  required?: boolean
}

function Field({
  id,
  icon,
  type,
  value,
  onChange,
  label,
  placeholder,
  autoComplete,
  required,
}: FieldProps) {
  const cm = getClassMap()
  return (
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
        htmlFor={id}
      >
        {label}
      </label>
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.sp('px', 4),
          cm.position('relative'),
          cm.bgColor('surface', 60),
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
          {icon}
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
          id={id}
          type={type}
          autoComplete={autoComplete}
          required={required}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </div>
  )
}
