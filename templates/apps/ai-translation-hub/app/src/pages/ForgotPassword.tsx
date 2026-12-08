import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { AuthShell } from '../components/AuthShell.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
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
      // Error tracked in hook state (requestError is surfaced in the UI)
    }
  }

  return (
    <AuthShell>
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'lg' }),
          cm.sp('p', 10),
          cm.cornerRadius({ rem: 1.5 }),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('surface-container', undefined, 50),
          cm.shadow('2xl'),
          cm.shadowColor('primary', 10),
        )}
      >
        <AuthBrandHeader />
        <div className={cm.textCenter}>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('semibold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
          </h2>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'forgot.subtitle',
              {},
              { defaultValue: 'We\u2019ll email you a link so you can choose a new one.' },
            )}
          </p>
        </div>

        {submitted ? (
          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.textCenter,
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.cornerRadius('2xl'),
              cm.bgColor('tertiary-container'),
              cm.textColor('on-tertiary-container'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.sp('mx', 'auto'))}
              aria-hidden="true"
            >
              mail
            </span>
            <p className={cm.cn(cm.fontWeight('semibold'))}>
              {t('common.checkYourInbox', {}, { defaultValue: 'Check your inbox' })}
            </p>
            <p className={cm.cn(cm.textSize('sm'))}>
              {t(
                'forgot.sentBody',
                { email },
                { defaultValue: 'We sent reset instructions to {{email}}.' },
              )}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
            <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
              <label
                htmlFor="email"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t(
                  'forgot.emailPlaceholder',
                  {},
                  { defaultValue: 'you@workspace.com' },
                )}
                className={cm.cn(
                  cm.w('full'),
                  cm.fontWeight('medium'),
                  cm.h(12),
                  cm.bgColor('transparent'),
                  cm.borderWidth(0),
                  cm.borderWidth(2, 'bottom'),
                  cm.borderColor('surface-dim'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).ring(0),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.sp('px', 0),
                  cm.sp('py', 2),
                  cm.textSize('base'),
                  cm.when({ part: 'placeholder' }).textColor('outline-variant'),
                  cm.transition('colors'),
                  cm.duration(300),
                )}
              />
            </div>

            {requestError && (
              <div
                role="alert"
                data-mol-id="forgot-error"
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.textSize('sm'),
                  cm.textCenter,
                  cm.cornerRadius('xl'),
                  cm.bgColor('error-container'),
                  cm.textColor('on-error-container'),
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
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.sp('mt', 2),
                cm.w('full'),
                cm.cornerRadius('xl'),
                cm.textColor('on-primary'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('all'),
                cm.shadow('md'),
                cm.shadowColor('primary', 30),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {isSubmitting
                ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
            </button>
          </form>
        )}

        <p className={cm.cn(cm.textCenter, cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          <Link
            to="/login"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('forgot.backToLogin', {}, { defaultValue: '\u2190 Back to sign in' })}
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}

export default ForgotPassword
export { ForgotPassword as ForgotPasswordPage }
