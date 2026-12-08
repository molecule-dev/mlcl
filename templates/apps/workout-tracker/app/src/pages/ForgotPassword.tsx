import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLegalModals } from '@molecule/app-legal-pages-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { ForjaAuthShell } from '../components/ForjaAuthShell.js'
import { ForjaTextField } from '../components/ForjaTextField.js'
import { loadContent } from '../config.js'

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
  // In-place Privacy/Terms modals (no navigation) — same bonded legal HTML
  // as the standalone /privacy and /terms routes, pre-loaded via loadContent.
  const { openPrivacy, openTerms, modals } = useLegalModals({
    appName: APP_NAME,
    loadContent,
  })

  const isSubmitting = requestStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await requestReset({ email })
      setSubmitted(true)
    } catch (_error) {
      // Error tracked in hook state — hook surfaces it to the UI
    }
  }

  return (
    <ForjaAuthShell
      heading={t('forja.forgot.heading', {}, { defaultValue: 'Reset your password.' })}
      subheading={t(
        'forja.forgot.subheading',
        {},
        { defaultValue: "Enter your email and we'll send you a reset link." },
      )}
      footer={
        <Link
          to="/login"
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textColor('primary-dark'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wide'),
          )}
        >
          {t('auth.backToSignInArrow', {}, { defaultValue: '← Back to sign in' })}
        </Link>
      }
    >
      {submitted ? (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'md' }),
            cm.sp('p', 5),
            cm.cornerRadius('xl'),
            cm.bgColor('success-container', 40),
            cm.borderWidth(),
            cm.borderColor('success', undefined, 30),
            cm.textColor('on-surface'),
          )}
        >
          <span
            aria-hidden="true"
            className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('success'))}
          >
            mark_email_read
          </span>
          <p className={cm.cn(cm.fontWeight('semibold'))}>
            {t(
              'forja.forgot.success',
              { email },
              { defaultValue: "We've sent a reset link to {{email}} — check your inbox." },
            )}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
          <ForjaTextField
            label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
            type="email"
            autoComplete="email"
            required
            placeholder={t(
              'forja.login.emailPlaceholder',
              {},
              { defaultValue: 'lifter@forja.app' },
            )}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {requestError ? (
            <div
              className={cm.cn(
                cm.sp('p', 3),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.bgColor('error-container'),
                cm.textColor('on-error-container'),
              )}
            >
              {requestError.message}
            </div>
          ) : null}
          <button
            type="submit"
            disabled={isSubmitting}
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.w('full'),
              cm.h({ px: 48 }),
              cm.bgColor('primary'),
              cm.when({ on: 'hover' }).bgColor('primary-light'),
              cm.textColor('on-primary'),
              cm.cornerRadius('lg'),
              cm.shadow('md'),
              cm.shadowColor('primary', 30),
              cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
              cm.transition('all'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringOffset(2),
              cm.when({ on: 'focus' }).ringColor('primary'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.sp('mt', 2),
              cm.when({ on: 'disabled' }).opacity(60),
              cm.when({ on: 'disabled' }).cursor('not-allowed'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wide'),
            )}
          >
            {isSubmitting
              ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
              : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
          </button>
        </form>
      )}

      <p className={cm.cn(cm.textCenter, cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
        {t('auth.legalConsent', {}, { defaultValue: 'By continuing, you agree to our' })}{' '}
        <button
          type="button"
          onClick={openTerms}
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textColor('primary-dark'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('nav.terms', {}, { defaultValue: 'Terms' })}
        </button>{' '}
        {t('common.and', {}, { defaultValue: 'and' })}{' '}
        <button
          type="button"
          onClick={openPrivacy}
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textColor('primary-dark'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
        </button>
      </p>
      {modals}
    </ForjaAuthShell>
  )
}
