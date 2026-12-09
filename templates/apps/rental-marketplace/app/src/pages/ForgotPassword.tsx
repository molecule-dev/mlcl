import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { RoostAuthShell } from '../components/RoostAuthShell.js'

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await requestReset({ email })
      setSubmitted(true)
    } catch (_error) {
      // Error is tracked in hook state (requestError); no additional handling needed.
    }
  }

  const isPending = requestStatus === 'pending'
  const error = requestError

  return (
    <RoostAuthShell
      eyebrow={t('forgotPassword.eyebrow', {}, { defaultValue: 'Reset' })}
      heading={t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
      subheading={t(
        'forgotPassword.subheading',
        { appName: APP_NAME },
        {
          defaultValue:
            "Enter the email on your {{appName}} account and we'll send you a secure link.",
        },
      )}
      footer={
        <Link
          to="/login"
          className={cm.cn(
            cm.textColor('accent-on-surface'),
            cm.fontWeight('bold'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
        </Link>
      }
    >
      {submitted ? (
        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('primary-container', 40),
            cm.borderWidth(),
            cm.borderColor('primary', undefined, 30),
            cm.textColor('on-surface'),
            cm.spaceBetween(3, 'vertical'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('primary-dark'))}
            aria-hidden="true"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            mark_email_read
          </span>
          <p
            className={cm.cn(cm.fontWeight('bold'))}
            style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
          >
            {t('forgotPassword.successHeading', {}, { defaultValue: 'Check your email' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'forgotPassword.successBody',
              { email },
              {
                defaultValue:
                  "We sent a reset link to {{email}}. It expires in 30 minutes. If you don't see it, check spam.",
              },
            )}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
          <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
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
                'auth.passwordPlaceholderEmail',
                {},
                { defaultValue: 'you@example.com' },
              )}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
                cm.transition('colors'),
              )}
            />
          </label>

          {error ? (
            <p
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('error', 10),
                cm.textColor('error'),
                cm.borderWidth(),
                cm.borderColor('error', undefined, 30),
              )}
            >
              {error.message}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isPending}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.flex({ align: 'center', gap: 'sm', justify: 'center' }),
              cm.w('full'),
              cm.cornerRadius('xl'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary-container'),
              cm.transition('colors'),
              cm.shadow('lg'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            {isPending
              ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
              : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              send
            </span>
          </button>
        </form>
      )}
    </RoostAuthShell>
  )
}
