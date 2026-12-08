import { useState } from 'react'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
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
      // tracked in hook state
    }
  }

  if (submitted) {
    return (
      <AuthShell
        eyebrow={t('common.checkYourInbox', {}, { defaultValue: 'Check your inbox' })}
        heading={t('forgotPassword.successHeading', {}, { defaultValue: 'Reset link sent' })}
        subtext={t(
          'forgotPassword.successSubtext',
          {},
          {
            defaultValue:
              'If an account exists for that email, we’ll send a link to reset your password. Check your inbox in the next minute or two.',
          },
        )}
        bottomLinkText={t('forgotPassword.tryAnother', {}, { defaultValue: 'Wrong email?' })}
        bottomLinkLabel={t('forgotPassword.tryAgain', {}, { defaultValue: 'Try again' })}
        bottomLinkTo="/forgot-password"
      >
        <div
          className={cm.cn(
            cm.sp('p', 5),
            cm.cornerRadius('xl'),
            cm.bgColor('success-container', 40),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.textAlign('center'),
            'stack-y',
            cm.spaceBetween(2, 'vertical'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
            style={{ color: 'var(--color-success)' }}
            aria-hidden="true"
          >
            mark_email_read
          </span>
          <p
            className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
          >
            {t(
              'forgotPassword.sentTo',
              { email },
              { defaultValue: 'Reset email sent to {{email}}' },
            )}
          </p>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      eyebrow={t('forgotPassword.eyebrow', {}, { defaultValue: 'Account help' })}
      heading={t('forgotPassword.heading', {}, { defaultValue: 'Recover your serene workspace.' })}
      subtext={t(
        'forgotPassword.subtext',
        { appName: APP_NAME },
        {
          defaultValue:
            'Enter the email associated with your {{appName}} account. We’ll send a secure link to set a new password.',
        },
      )}
      bottomLinkText={t('auth.login.rememberedIt', {}, { defaultValue: 'Remembered it?' })}
      bottomLinkLabel={t('forgotPassword.signIn', {}, { defaultValue: 'Back to Sign in' })}
      bottomLinkTo="/login"
    >
      <form onSubmit={handleSubmit} className={cm.stack(4)}>
        <label className={cm.stack(2)}>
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
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('lg'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
              aria-hidden="true"
            >
              mail
            </span>
            <input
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
                cm.w(0),
                cm.minW(0),
                cm.flexFactor(1),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              )}
            />
          </div>
        </label>

        {requestError ? (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.textAlign('center'),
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
            cm.sp('py', 3),
            cm.cornerRadius('full'),
            cm.textSize('base'),
            cm.fontWeight('extrabold'),
            cm.textColor('white'),
            cm.shadow('md'),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.when({ on: 'active' }).scale(95),
            cm.transition('all'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
          style={{
            background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
          }}
        >
          {isSubmitting
            ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
            : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
        </button>
      </form>
    </AuthShell>
  )
}

export default ForgotPassword
