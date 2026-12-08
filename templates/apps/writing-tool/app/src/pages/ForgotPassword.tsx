import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { VersalAuthShell } from '../components/VersalAuthShell.js'
import { VersalInput } from '../components/VersalInput.js'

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
      // Error tracked in hook state — usePasswordReset surfaces it via requestError
    }
  }

  return (
    <VersalAuthShell
      eyebrow={t('forgot.eyebrow', {}, { defaultValue: 'Lost the way back in?' })}
      headline={t('forgot.headline', {}, { defaultValue: 'Reset your password.' })}
      subline={t(
        'forgot.subline',
        {},
        {
          defaultValue:
            "Enter the email on file and we'll send a one-time link so you can pick a new one.",
        },
      )}
      formTitle={t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
      formSubtitle={t('forgot.formSubtitle', {}, { defaultValue: 'Tell us the email on file.' })}
      footer={
        <p className={cm.cn(cm.textAlign('center'), cm.textColor('on-surface-variant'))}>
          {t('auth.login.rememberedIt', {}, { defaultValue: 'Remembered it?' })}{' '}
          <Link
            to="/login"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).opacity(80),
              cm.transition('opacity'),
            )}
          >
            {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
          </Link>
        </p>
      }
    >
      {!submitted ? (
        <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(5))}>
          <VersalInput
            label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            placeholder="you@example.com"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className={cm.cn(
              cm.sp('py', 3),
              cm.cornerRadius('xl'),
              cm.fontWeight('bold'),
              cm.textColor('white'),
              cm.shadow('md'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.when({ on: 'hover' }).opacity(95),
              cm.transition('opacity'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            {isSubmitting
              ? t('common.sendingLinkEllipsis', {}, { defaultValue: 'Sending link…' })
              : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
          </button>
          {requestError ? (
            <p
              className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.fontWeight('semibold'))}
            >
              {requestError.message}
            </p>
          ) : null}
        </form>
      ) : (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
            cm.sp('p', 6),
            cm.stack(3),
            cm.cornerRadius('2xl'),
            cm.bgColor('primary', 10),
            cm.textAlign('center'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('4xl'), cm.textColor('primary'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            mark_email_read
          </span>
          <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
            {t('common.checkYourInbox', {}, { defaultValue: 'Check your inbox' })}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'forgot.successDetail',
              {},
              { defaultValue: 'We sent a reset link to your email. It expires in 30 minutes.' },
            )}
          </p>
        </div>
      )}
    </VersalAuthShell>
  )
}

export default ForgotPassword
