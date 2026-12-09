import { useRef, useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useAuthClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuthShell } from '../components/AuthShell.js'

function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const client = useAuthClient()
  // Cross-view auth form persistence — the email typed here carries to the
  // other auth views (Login/Signup/Reset) via the shared @molecule hook.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    // Prefer the live DOM value so the form still works when the input
    // was filled programmatically (e.g., automation that bypasses the
    // React-controlled value path).
    const submittedEmail = email.trim() || (inputRef.current?.value ?? '').trim()
    try {
      await client.requestPasswordReset({ email: submittedEmail })
      setSubmitted(true)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(
              'auth.forgotPassword.couldNotSendResetLink',
              {},
              { defaultValue: 'Could not send reset link.' },
            ),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      heading={t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
      subheading={t(
        'forgotPassword.subheading',
        {},
        { defaultValue: "Enter your email and we'll send you a reset link." },
      )}
      footer={
        <p className={cm.cn(cm.textCenter, cm.textSize('sm'), cm.textMuted)}>
          <Link
            to="/login"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textColor('secondary'),
              cm.when({ on: 'hover' }).textColor('secondary-light'),
              cm.transition('colors'),
            )}
          >
            {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
          </Link>
        </p>
      }
    >
      <form className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(4))} onSubmit={handleSubmit}>
        {submitted ? (
          <div
            role="status"
            data-mol-id="forgot-password-success"
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
              cm.sp('px', 4),
              cm.sp('py', 4),
              cm.cornerRadius('xl'),
              cm.bgColor('success', 15),
              cm.textColor('foreground'),
              cm.borderWidth(),
              cm.borderColor('success', undefined, 30),
              cm.textAlign('center'),
            )}
          >
            <span
              className={cm.cn(
                cm.roundedFull,
                cm.flex({ align: 'center', justify: 'center' }),
                cm.h(10),
                cm.w(10),
                cm.bgColor('success', 25),
                cm.textColor('success'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                mark_email_read
              </span>
            </span>
            <p className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>
              {t('forgotPassword.successTitle', {}, { defaultValue: 'Check your inbox.' })}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
              {t(
                'forgotPassword.successBody',
                { email: email || (inputRef.current?.value ?? '') },
                { defaultValue: 'We just sent a reset link to {{email}}.' },
              )}
            </p>
          </div>
        ) : null}
        <label className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(2))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textMuted,
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          </span>
          <input
            ref={inputRef}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t(
              'auth.passwordPlaceholderEmail',
              {},
              { defaultValue: 'you@example.com' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-secondary'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.textColor('foreground'),
              cm.when({ part: 'placeholder' }).textColor('foreground-tertiary'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 40),
              cm.outline('none'),
              cm.transition('all'),
            )}
          />
        </label>
        {error ? (
          <div
            role="alert"
            className={cm.cn(
              cm.roundedFull,
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.textCenter,
              cm.bgColor('error', 15),
              cm.textColor('error'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
            )}
          >
            {error}
          </div>
        ) : null}
        <button
          type="submit"
          disabled={loading}
          className={cm.cn(
            cm.roundedFull,
            cm.fontWeight('bold'),
            cm.sp('py', 3),
            cm.textSize('base'),
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('white'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'hover' }).opacity(90),
            cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            cm.transition('all'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          {loading
            ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
            : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
        </button>
      </form>
    </AuthShell>
  )
}

export default ForgotPassword
export { ForgotPassword, ForgotPassword as ForgotPasswordPage }
