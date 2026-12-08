import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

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
      // intentional noop: error is tracked in hook state and displayed via requestError
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.bgColor('surface-container-low'),
        cm.textColor('on-surface'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -32),
          cm.offset('top', -32),
          cm.w(96),
          cm.h(96),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 15),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('bottom', -24),
          cm.w(80),
          cm.h(80),
          cm.cornerRadius('full'),
          cm.bgColor('success', 20),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />

      <main className={cm.cn(cm.w('full'), cm.maxW('md'), cm.position('relative'), cm.zIndex(10))}>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'lg' }),
            cm.sp('p', 10),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius({ rem: 2 }),
            cm.shadow('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
          )}
        >
          <header
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
              cm.textCenter,
            )}
          >
            <h1>
              <BrandWordmark as="span" size="lg" />
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {APP_TAGLINE}
            </p>
          </header>

          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.textCenter)}>
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
            </h2>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'forgotPassword.subtitle',
                {},
                { defaultValue: "Tell us your email and we'll send a reset link." },
              )}
            </p>
          </div>

          {!submitted ? (
            <form
              onSubmit={handleSubmit}
              className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}
            >
              {requestError && (
                <div
                  role="alert"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.fontWeight('medium'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('error', 10),
                    cm.textColor('error'),
                    cm.textSize('sm'),
                    cm.textAlign('center'),
                  )}
                >
                  {requestError.message}
                </div>
              )}
              <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('ml', 1),
                  )}
                >
                  {t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
                </span>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.sp('px', 4),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.bgColor('surface-container-low', 50),
                    cm.when({ on: 'focus-within' }).borderColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('base'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mr', 2),
                    )}
                  >
                    mail
                  </span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={cm.cn(
                      cm.flexFactor(1),
                      cm.sp('py', 3),
                      cm.bgColor('transparent'),
                      cm.borderStyle('none'),
                      cm.outline('none'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface'),
                      cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                    )}
                  />
                </div>
              </label>
              <button
                type="submit"
                disabled={isSubmitting}
                className={cm.cn(
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.sp('mt', 2),
                  cm.textSize('base'),
                  cm.textColor('on-primary'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-hover'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.when({ on: 'hover' }).shadowColor('primary', 20),
                  cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                  cm.transition('all'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                {isSubmitting
                  ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                  : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
              </button>
            </form>
          ) : (
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm', align: 'center' }),
                cm.textCenter,
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.bgColor('success-light'),
                cm.textColor('success'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('success'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                mark_email_read
              </span>
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('forgotPassword.success.title', {}, { defaultValue: 'Check your inbox.' })}
              </p>
              <p className={cm.cn(cm.textSize('sm'))}>
                {t(
                  'forgotPassword.success.body',
                  { email },
                  {
                    defaultValue:
                      "If {{email}} is registered, you'll receive a reset link within a few minutes.",
                  },
                )}
              </p>
            </div>
          )}
        </div>
        <footer className={cm.cn(cm.sp('mt', 6), cm.textCenter)}>
          <Link
            to="/login"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.decorationThickness(2),
              cm.underlineOffset(4),
            )}
          >
            ← {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
          </Link>
        </footer>
      </main>
    </div>
  )
}

export default ForgotPassword
