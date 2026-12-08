import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { MeridianBrandHeader } from '../components/MeridianBrandHeader.js'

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
  const isSubmitting = requestStatus === 'pending'
  const isDone = requestStatus === 'resolved'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await requestReset({ email })
    } catch (_error) {
      // tracked in hook state
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary', 5),
        cm.gradientVia('surface'),
        cm.gradientTo('secondary', 5),
        cm.textColor('on-surface'),
      )}
    >
      <main
        className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.flex1, cm.sp('p', 6))}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'lg' }),
              cm.sp('p', 10),
              cm.cornerRadius('3xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('2xl'),
              cm.shadowColor('primary', 10),
            )}
          >
            <MeridianBrandHeader />

            <div className={cm.cn(cm.textCenter, cm.flex({ direction: 'col', gap: 'xs' }))}>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'meridian.forgot.subtitle',
                  {},
                  {
                    defaultValue:
                      'Enter the email associated with your inbox and we\u2019ll send a reset link.',
                  },
                )}
              </p>
            </div>

            {isDone ? (
              <div
                role="status"
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
                  cm.sp('p', 6),
                  cm.textCenter,
                  cm.cornerRadius('2xl'),
                  cm.bgColor('success-light'),
                  cm.textColor('success'),
                  cm.borderWidth(),
                  cm.borderColor('success', undefined, 30),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  check_circle
                </span>
                <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                  {t(
                    'meridian.forgot.success',
                    {},
                    {
                      defaultValue:
                        'If an account with that email exists, a reset link is on its way.',
                    },
                  )}
                </p>
              </div>
            ) : (
              <form
                className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}
                onSubmit={handleSubmit}
              >
                <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                  <label
                    htmlFor="email"
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.sp('ml', 1),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
                  </label>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.sp('px', 4),
                      cm.h(12),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('transparent'),
                      cm.when({ on: 'focus-within' }).borderColor('primary'),
                      cm.when({ on: 'focus-within' }).bgColor('surface'),
                      cm.when({ on: 'focus-within' }).ring(2),
                      cm.when({ on: 'focus-within' }).ringColor('primary', 20),
                      cm.transition('all'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.sp('mr', 2),
                        cm.iconGlyphFont,
                        cm.textColor('on-surface-variant'),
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
                        cm.flex1,
                        cm.sp('p', 0),
                        cm.fontWeight('medium'),
                        cm.bgColor('transparent'),
                        cm.borderStyle('none'),
                        cm.outline('none'),
                        cm.when({ on: 'focus' }).ring(0),
                        cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                        cm.textColor('on-surface'),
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
                      cm.cornerRadius('xl'),
                      cm.bgColor('error-light'),
                      cm.textColor('error'),
                    )}
                  >
                    {requestError.message}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={cm.cn(
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.textSize('base'),
                    cm.sp('mt', 2),
                    cm.cornerRadius('full'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('secondary'),
                    cm.textColor('white'),
                    cm.shadow('lg'),
                    cm.shadowColor('primary', 20),
                    cm.when({ on: 'hover' }).shadow('xl'),
                    cm.when({ on: 'hover' }).shadowColor('primary', 30),
                    cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
                    cm.transition('all'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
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
            )}
          </div>

          <footer className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>
            <Link
              to="/login"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.decorationThickness(2),
                cm.underlineOffset(4),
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
    </div>
  )
}

export default ForgotPassword
