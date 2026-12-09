import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { FloatingInput } from '../components/FloatingInput.js'
import { Footer } from '../components/Footer.js'
import { LexletLogo } from '../components/LexletLogo.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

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
      // Error tracked in hook state (requestError); no additional handling needed
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.display('flex'),
        cm.flexDirection('col'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
        )}
      >
        <Link to="/" aria-label={`${APP_NAME} home`}>
          <LexletLogo size="md" />
        </Link>
        <ThemeToggle />
      </header>

      <main
        className={cm.cn(
          cm.flex1,
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('px', 6),
          cm.sp('py', 8),
        )}
      >
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.cornerRadius({ rem: 2 }),
            cm.w('full'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('2xl'),
            cm.shadowColor('primary', 10),
            cm.maxW('md'),
            cm.sp('p', 10),
          )}
        >
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -24),
              cm.offset('right', -24),
              cm.w(56),
              cm.h(56),
              cm.cornerRadius('full'),
              cm.bgColor('primary', 15),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', -20),
              cm.offset('left', -20),
              cm.w(48),
              cm.h(48),
              cm.cornerRadius('full'),
              cm.bgColor('amber-300', 20),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div className={cm.cn(cm.position('relative'))}>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
                cm.sp('mb', 2),
              )}
            >
              {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 6),
              )}
            >
              {t(
                'forgotPassword.subhead',
                {},
                { defaultValue: 'Enter your email and we will send you a link to reset.' },
              )}
            </p>

            {submitted ? (
              <div
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('success-light'),
                  cm.borderWidth(),
                  cm.borderColor('emerald-200'),
                  cm.textColor('success'),
                )}
              >
                <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'), cm.sp('mb', 1))}>
                  {t('forgotPassword.success.title', {}, { defaultValue: 'Check your inbox.' })}
                </p>
                <p className={cm.cn(cm.textSize('xs'))}>
                  {t(
                    'forgotPassword.success.body',
                    { email },
                    {
                      defaultValue:
                        'If an account exists for {{email}}, you\u2019ll get a reset link in a few minutes.',
                    },
                  )}
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className={cm.stack(4)}>
                <FloatingInput
                  type="email"
                  value={email}
                  onChange={({ currentTarget }) => {
                    if (currentTarget instanceof HTMLInputElement) setEmail(currentTarget.value)
                  }}
                  autoComplete="email"
                  required
                  placeholder={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                />
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={cm.cn(
                    cm.w('full'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.gap(2),
                    cm.sp('px', 7),
                    cm.sp('py', 3),
                    cm.cornerRadius('2xl'),
                    cm.gradientDirection('r'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('tertiary'),
                    cm.textColor('white'),
                    cm.fontWeight('extrabold'),
                    cm.textSize('sm'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.shadow('xl'),
                    cm.shadowColor('primary', 30),
                    cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
                    cm.transition('transform'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                    aria-hidden="true"
                  >
                    mail
                  </span>
                  {isSubmitting
                    ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                    : t(
                        'auth.forgotPassword.sendResetLink',
                        {},
                        { defaultValue: 'Send reset link' },
                      )}
                </button>
                {requestError ? (
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textColor('error'),
                      cm.textAlign('center'),
                    )}
                  >
                    {requestError.message}
                  </p>
                ) : null}
              </form>
            )}

            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textCenter,
                cm.sp('mt', 6),
                cm.textColor('on-surface-variant'),
              )}
            >
              <Link
                to="/login"
                className={cm.cn(
                  cm.fontWeight('extrabold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
              </Link>
            </p>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}

export default ForgotPassword
