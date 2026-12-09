import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AulaAuthShell } from '../components/AulaAuthShell.js'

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
      // error is tracked in requestError from the hook — no local handling needed
    }
  }

  return (
    <AulaAuthShell
      eyebrow={t('forgotPassword.eyebrow', {}, { defaultValue: 'Recover access' })}
      title={t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
      subtitle={t(
        'forgotPassword.subtitle',
        {},
        {
          defaultValue: 'Enter the email tied to your school account and we’ll send a reset link.',
        },
      )}
      footer={
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.textAlign('center'),
          )}
        >
          <Link
            to="/login"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('auth.backToSignInArrow', {}, { defaultValue: '← Back to sign in' })}
          </Link>
        </p>
      }
    >
      {submitted ? (
        <div className={cm.stack(4)}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 3 }),
              cm.sp('p', 4),
              cm.cornerRadius('xl'),
              cm.bgColor('success', 15),
              cm.textColor('success'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}>
              mark_email_read
            </span>
            <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
              {t(
                'forgotPassword.success',
                {},
                {
                  defaultValue: 'If an account exists for that email, a reset link is on its way.',
                },
              )}
            </p>
          </div>
          <Link
            to="/login"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 2 }),
              cm.fontWeight('bold'),
              cm.sp('py', 3),
              cm.w('full'),
              cm.cornerRadius('xl'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary-dark'),
              cm.transition('colors'),
            )}
          >
            {t('forgotPassword.toLogin', {}, { defaultValue: 'Return to sign in' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>arrow_forward</span>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className={cm.stack(5)}>
          {requestError && (
            <div
              role="alert"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('error-container'),
                cm.textColor('on-error-container'),
              )}
            >
              {requestError.message}
            </div>
          )}
          <label className={cm.stack(2)}>
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              placeholder={t(
                'forgotPassword.emailPlaceholder',
                {},
                { defaultValue: 'you@school.edu' },
              )}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(0),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 70),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
                cm.outline('none'),
                cm.transition('all'),
              )}
            />
          </label>
          <button
            type="submit"
            disabled={isSubmitting}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 2 }),
              cm.fontWeight('bold'),
              cm.sp('py', 3),
              cm.sp('px', 5),
              cm.w('full'),
              cm.cornerRadius('xl'),
              cm.gradientDirection('r'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-dark'),
              cm.textColor('on-primary'),
              cm.shadow('lg'),
              cm.shadowColor('primary', 30),
              cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
              cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
              cm.transition('transform'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            {isSubmitting
              ? t('common.sendingLinkEllipsis', {}, { defaultValue: 'Sending link…' })
              : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
            {!isSubmitting && (
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                arrow_forward
              </span>
            )}
          </button>
        </form>
      )}
    </AulaAuthShell>
  )
}

export default ForgotPassword
