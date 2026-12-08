import { useState } from 'react'
import { Link } from 'react-router'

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

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    try {
      await requestReset({ email })
      setSubmitted(true)
    } catch (_error) {
      /* error rendered below via requestError */
    }
  }

  return (
    <AuthShell
      heading={t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
      tagline={t(
        'forgotPassword.tagline',
        {},
        { defaultValue: 'Enter your email — we’ll send a recovery link.' },
      )}
      footer={
        <Link
          to="/login"
          className={cm.cn(
            cm.fontFamily('headline'),
            cm.fontWeight('medium'),
            'text-text',
            cm.textDecoration('underline'),
            cm.decorationColor('border'),
            cm.underlineOffset(4),
            cm.transition('colors'),
            cm.when({ on: 'hover' }).textColor('primary'),
          )}
        >
          {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
        </Link>
      }
    >
      {submitted ? (
        <div
          role="status"
          data-mol-id="forgot-password-success"
          className={cm.cn(
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.borderColor('primary', undefined, 30),
            cm.bgColor('primary', 10),
            cm.sp('p', 4),
            cm.textAlign('center'),
            cm.fontFamily('mono'),
            cm.textSize('sm'),
            'text-text',
          )}
        >
          {t(
            'forgotPassword.success',
            {},
            { defaultValue: 'If that account exists, a reset link is on its way.' },
          )}
        </div>
      ) : (
        <form
          className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(5))}
          onSubmit={handleSubmit}
        >
          <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
            <label
              htmlFor="forgot-email"
              className={cm.cn(
                cm.display('block'),
                cm.fontFamily('label'),
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                'text-muted',
              )}
            >
              {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
            </label>
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.display('flex'),
                cm.alignItems('center'),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.pointerEvents('none'),
                  cm.position('absolute'),
                  cm.offset('left', 3),
                  cm.textSize('lg'),
                  'text-muted/60',
                )}
              >
                mail
              </span>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                required
                placeholder="admin@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={cm.cn(
                  cm.h(10),
                  cm.w('full'),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  'bg-bg',
                  cm.sp('pl', 10),
                  cm.sp('pr', 3),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  'text-text',
                  'placeholder:text-muted/40',
                  cm.transition('all'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.when({ on: 'focus' }).ring(1),
                  cm.when({ on: 'focus' }).ringColor('primary'),
                )}
              />
            </div>
          </div>

          {requestError && (
            <div
              role="alert"
              data-mol-id="forgot-password-error"
              className={cm.cn(
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('error', undefined, 30),
                cm.bgColor('error', 10),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textColor('error'),
              )}
            >
              {requestError.message}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className={cm.cn(
              'group',
              cm.sp('mt', 2),
              cm.display('flex'),
              cm.h(10),
              cm.w('full'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.gap(2),
              cm.cornerRadius('md'),
              cm.bgColor('primary'),
              cm.fontFamily('headline'),
              cm.fontWeight('bold'),
              cm.textColor('on-primary'),
              cm.transition('all'),
              cm.when({ on: 'hover' }).bgColor('primary', 90),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary'),
              cm.when({ on: 'focus' }).ringOffset(2),
              cm.when({ on: 'focus' }).ringOffsetColor('surface'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            <span>
              {isSubmitting
                ? t('common.sendingLinkEllipsis', {}, { defaultValue: 'Sending link…' })
                : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
            </span>
            <span
              aria-hidden="true"
              className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'), cm.fontWeight('bold'))}
            >
              send
            </span>
          </button>
        </form>
      )}
    </AuthShell>
  )
}

export default ForgotPassword
