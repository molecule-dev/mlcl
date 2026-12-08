import { useState } from 'react'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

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

  return (
    <AuthShell
      eyebrow={t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })!}
      heading={t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })!}
      subheading={t(
        'forgot.subheading',
        {},
        { defaultValue: 'Enter the email tied to your workspace and we’ll send a reset link.' },
      )!}
      bottomLink={{
        to: '/login',
        prompt: t('auth.login.rememberedIt', {}, { defaultValue: 'Remembered it?' })!,
        cta: t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })!,
      }}
    >
      {submitted ? (
        <div className={cm.cn(cm.stack(4), cm.textCenter, cm.sp('py', 4))}>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(14),
              cm.h(14),
              cm.roundedFull,
              cm.sp('mx', 'auto'),
              cm.bgColor('secondary', 20),
              cm.textColor('secondary-dark'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 28 }))}>
              mark_email_read
            </span>
          </span>
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('common.checkYourInbox', {}, { defaultValue: 'Check your inbox' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'forgot.success.body',
              { email },
              {
                defaultValue:
                  'If an account exists for {{email}}, a reset link is on its way. The link expires in 30 minutes.',
              },
            )}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className={cm.cn(cm.stack(5))}>
          <label className={cm.cn(cm.stack(2))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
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
              placeholder={t('forgot.emailPlaceholder', {}, { defaultValue: 'mira@studio.com' })!}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.cornerRadius('xl'),
                cm.when({ on: 'focus' }).bgColor('surface'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
                cm.transition('all'),
                cm.outline('none'),
              )}
            />
          </label>
          {requestError && (
            <div
              role="alert"
              className={cm.cn(
                cm.sp('p', 3),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('error-container', 40),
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
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-hover'),
              cm.textColor('white'),
              cm.cornerRadius('xl'),
              cm.shadow('lg'),
              cm.shadowColor('primary', 30),
              cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
              cm.transition('transform'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            {isSubmitting
              ? t('common.sendingLinkEllipsis', {}, { defaultValue: 'Sending link…' })
              : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>send</span>
          </button>
        </form>
      )}
    </AuthShell>
  )
}

export default ForgotPassword
