import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuthSplitLayout } from '../components/AuthSplitLayout.js'
import { AuthField } from './Login.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { requestReset, requestStatus, requestError } = usePasswordReset()
  // Cross-view auth form persistence — the email typed here carries to
  // Reset Password (and back to Login/Signup). NOT cleared on submit so it
  // survives the navigation to the reset view.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [submitted, setSubmitted] = useState(false)

  const loading = requestStatus === 'pending'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await requestReset({ email })
      setSubmitted(true)
    } catch (_error) {
      // surfaced via requestError from the usePasswordReset hook
    }
  }

  return (
    <AuthSplitLayout
      heading={t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
      subheading={t(
        'forgotPassword.subheading',
        {},
        { defaultValue: 'Enter the email on your account and we will send a reset link.' },
      )}
      footer={
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          <Link
            to="/login"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textPrimary,
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            ← {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
          </Link>
        </p>
      }
    >
      {submitted ? (
        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('success', 10),
            cm.borderWidth(),
            cm.borderColor('success', undefined, 20),
            cm.textColor('on-surface'),
          )}
          role="status"
        >
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <span className={cm.cn(cm.iconGlyphFont, cm.textColor('success'), cm.textSize('2xl'))}>
              mark_email_read
            </span>
            <p className={cm.cn(cm.fontWeight('bold'))}>
              {t('common.checkYourInbox', {}, { defaultValue: 'Check your inbox' })}
            </p>
          </div>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
          >
            {t(
              'forgotPassword.sentBody',
              { email },
              {
                defaultValue:
                  'If an account exists for {{email}}, a password reset link is on its way.',
              },
            )}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className={cm.stack(5)}>
          {requestError ? (
            <div
              role="alert"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('error', 10),
                cm.textColor('error'),
                cm.borderWidth(),
                cm.borderColor('error', undefined, 20),
              )}
            >
              {requestError instanceof Error
                ? requestError.message
                : t(
                    'auth.forgotPassword.couldNotSendResetLink',
                    {},
                    { defaultValue: 'Could not send reset link.' },
                  )}
            </div>
          ) : null}

          <AuthField
            id="email"
            label={t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
            icon="mail"
          >
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t(
                'auth.passwordPlaceholderEmail',
                {},
                { defaultValue: 'you@example.com' },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.fontWeight('medium'),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(0),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
              )}
            />
          </AuthField>

          <button
            type="submit"
            disabled={loading}
            className={cm.cn(
              cm.w('full'),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.textSize('base'),
              cm.cornerRadius('xl'),
              cm.bgColor('primary'),
              cm.textColor('white'),
              cm.when({ on: 'hover' }).bgColor('primary', 90),
              cm.when({ on: 'disabled' }).opacity(60),
              cm.transition('colors'),
              cm.shadow('sm'),
              cm.when({ on: 'hover' }).shadow('md'),
            )}
          >
            {loading
              ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
              : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
          </button>
        </form>
      )}
    </AuthSplitLayout>
  )
}
