import type { FormEvent } from 'react'
import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { QuillonAuthBrandPanel } from '../components/QuillonAuthBrandPanel.js'
import { Field } from './Login.js'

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
  const [sent, setSent] = useState(false)
  const loading = requestStatus === 'pending'
  const error =
    requestError instanceof Error
      ? requestError.message
      : requestError
        ? String(requestError)
        : null

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    try {
      await requestReset({ email })
      setSent(true)
    } catch (_error) {
      // hook owns error state — requestError is already surfaced in the UI
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex(),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <QuillonAuthBrandPanel />
      <main
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
          cm.sp('p', 8),
          cm.sp('py', 12),
          cm.w('full'),
          cm.when({ from: 'lg' }).w('1/2'),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW({ px: 440 }))}>
          <header>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('secondary'),
              )}
            >
              {t('auth.resetPassword.accountRecovery', {}, { defaultValue: 'Account recovery' })}
            </p>
            <h1
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
            </h1>
            <p
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'forgotPassword.subtitle',
                {},
                { defaultValue: 'We\u2019ll email you a reset link.' },
              )}
            </p>
          </header>

          {sent ? (
            <div
              className={cm.cn(
                cm.sp('mt', 8),
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.bgColor('success', 10),
                cm.ring(1),
                cm.ringColor('success', 30),
              )}
              role="status"
            >
              <p className={cm.cn(cm.fontWeight('extrabold'), cm.textColor('success'))}>
                {t('forgotPassword.sentHeading', {}, { defaultValue: 'Check your email' })}
              </p>
              <p
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'forgotPassword.sentBody',
                  { email },
                  {
                    defaultValue: 'If an account exists for {{email}}, a reset link is on the way.',
                  },
                )}
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className={cm.cn(cm.sp('mt', 8), cm.spaceBetween(5, 'vertical'))}
            >
              <Field
                id="email"
                type="email"
                label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                placeholder={t(
                  'forgotPassword.emailPlaceholder',
                  {},
                  { defaultValue: 'writer@studio.com' },
                )}
                value={email}
                onChange={setEmail}
                autoComplete="email"
                required
              />

              {error ? (
                <p
                  role="alert"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('error', 10),
                    cm.textColor('error'),
                  )}
                >
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('py', 3),
                  cm.fontWeight('extrabold'),
                  cm.cornerRadius('full'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('secondary'),
                  cm.textColor('white'),
                  cm.shadow('md'),
                  cm.transition('transform'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'disabled' }).opacity(60),
                  cm.when({ on: ['disabled', 'hover'] }).translateY(0),
                )}
              >
                {loading
                  ? t('forgotPassword.submitting', {}, { defaultValue: 'Sending\u2026' })
                  : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
              </button>
            </form>
          )}

          <p className={cm.cn(cm.sp('mt', 8), cm.textAlign('center'), cm.textSize('sm'))}>
            <Link
              to="/login"
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              ← {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}

export default ForgotPassword
