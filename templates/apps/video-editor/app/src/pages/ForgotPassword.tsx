import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { RushesAuthShell } from '../components/RushesAuthShell.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { requestReset, requestStatus, requestError } = usePasswordReset()
  // Cross-view auth form persistence — the email typed here carries to the
  // other auth views (Login/Signup/Reset) via the shared @molecule hook.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [submitted, setSubmitted] = useState(false)

  const isSubmitting = requestStatus === 'pending'
  const error = requestError
    ? requestError instanceof Error
      ? requestError.message
      : String(requestError)
    : null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await requestReset({ email })
      setSubmitted(true)
    } catch (_error) {
      // error is tracked in hook state via requestReset's own error handling
    }
  }

  if (submitted) {
    return (
      <RushesAuthShell
        heading={t('common.checkYourInbox', {}, { defaultValue: 'Check your inbox' })}
        subheading={t(
          'auth.backToSignInArrow',
          { email },
          { defaultValue: `We sent a reset link to ${email}.` },
        )}
        footer={
          <Link
            to="/login"
            className={cm.cn(
              cm.textColor({ var: '--video-link' }),
              cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
              cm.fontWeight('medium'),
              cm.transition('colors'),
            )}
          >
            {t('forgotPassword.backToLogin', {}, { defaultValue: '← Back to sign in' })}
          </Link>
        }
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.sp('p', 8),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor({ var: '--video-cta-from' }, undefined, 40),
            cm.bgColor({ var: '--video-cta-from' }, 10),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 64 }),
              cm.textColor({ var: '--video-link' }),
            )}
          >
            mark_email_read
          </span>
        </div>
      </RushesAuthShell>
    )
  }

  return (
    <RushesAuthShell
      heading={t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
      subheading={t(
        'forgotPassword.subheading',
        {},
        { defaultValue: 'Enter your email and we\u2019ll send a reset link.' },
      )}
      footer={
        <Link
          to="/login"
          className={cm.cn(
            cm.textColor({ var: '--video-link' }),
            cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
            cm.fontWeight('medium'),
            cm.transition('colors'),
          )}
        >
          {t('auth.backToSignInArrow', {}, { defaultValue: '← Back to sign in' })}
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className={cm.stack(5)} data-mol-id="forgot-password-form">
        <div>
          <label
            htmlFor="email"
            className={cm.cn(
              cm.textSize('xs'),
              cm.display('block'),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor({ var: '--video-text-muted-alt' }),
              cm.sp('mb', 1.5),
            )}
          >
            {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            placeholder="editor@rushes.studio"
            className={cm.cn(
              cm.w('full'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.bgColor({ var: '--video-input-bg' }),
              cm.textColor({ var: '--video-text-primary' }),
              cm.borderWidth(),
              cm.borderColor({ var: '--video-border-subtle' }),
              cm.when({ on: 'focus' }).borderColor({ var: '--video-cta-from' }),
              cm.when({ on: 'focus' }).ring(1),
              cm.when({ on: 'focus' }).ringColor({ var: '--video-cta-from' }, 40),
              cm.when({ on: 'focus' }).outline('none'),
              cm.transition('colors'),
              cm.when({ part: 'placeholder' }).textColor({ var: '--video-text-dim' }),
            )}
          />
        </div>

        {error && (
          <p
            role="alert"
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor({ var: '--video-error-text' }),
              cm.fontFamily('mono'),
            )}
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          data-mol-id="forgot-password-submit"
          className={cm.cn(
            cm.w('full'),
            cm.sp('py', 3),
            cm.sp('px', 4),
            cm.fontWeight('semibold'),
            cm.flex({ align: 'center', justify: 'center', gap: 2 }),
            cm.cornerRadius('lg'),
            cm.textColor('white'),
            cm.gradientDirection('r'),
            cm.gradientFrom({ var: '--video-cta-from' }),
            cm.gradientTo({ var: '--video-cta-to' }),
            cm.when({ on: 'hover' }).gradientFrom({ var: '--video-cta-from-hover' }),
            cm.when({ on: 'hover' }).gradientTo({ var: '--video-cta-to-hover' }),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(50),
            cm.when({ on: 'disabled' }).cursor('not-allowed'),
          )}
        >
          <span>
            {isSubmitting
              ? t('common.sendingLinkEllipsis', {}, { defaultValue: 'Sending link…' })
              : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
          </span>
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>send</span>
        </button>
      </form>
    </RushesAuthShell>
  )
}

export default ForgotPassword
