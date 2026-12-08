import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { authClient } from '../bonds/index.js'
import { APP_NAME } from '../branding.js'
import { AuthShell } from '../components/AuthShell.js'
import { loadContent } from '../config.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  // Cross-view auth form persistence — the email typed here carries to the
  // other auth views (Login/Signup/Reset) via the shared @molecule hook.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await authClient.requestPasswordReset({ email })
      setSubmitted(true)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('forgot.errorGeneric', {}, { defaultValue: 'Could not send reset link. Try again.' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      heading={t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
      subheading={
        submitted
          ? t(
              'forgot.subheadingSubmitted',
              {},
              { defaultValue: "We'll email you a link if the account exists." },
            )
          : t(
              'forgot.subheading',
              {},
              { defaultValue: "Enter your email and we'll send you a reset link." },
            )
      }
      footer={
        <>
          <span className={cm.cn(cm.textColor('on-surface-variant'))}>
            {t('auth.login.rememberedIt', {}, { defaultValue: 'Remembered it?' })}
          </span>{' '}
          <Link
            to="/login"
            className={cm.cn(
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textColor('primary-container'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.decorationThickness(2),
              cm.underlineOffset(4),
              cm.transition('all'),
            )}
          >
            {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
          </Link>
          {/* Privacy/Terms open IN-PLACE modals instead of navigating away — the
              standalone /privacy and /terms routes still exist for deep links. */}
          <div
            className={cm.cn(
              cm.sp('mt', 4),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.gap(4),
              cm.textSize('xs'),
            )}
          >
            <LegalModalLinks
              linkClassName={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
            />
          </div>
        </>
      }
    >
      {submitted ? (
        <div
          className={cm.cn(cm.spaceBetween(6, 'vertical'), cm.textAlign('center'))}
          data-mol-id="forgot-success"
        >
          <div
            className={cm.cn(
              cm.sp('mx', 'auto'),
              cm.w(16),
              cm.h(16),
              cm.cornerRadius('full'),
              cm.bgColor('secondary-container'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('3xl'),
                cm.textColor('on-secondary-container'),
              )}
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              mark_email_read
            </span>
          </div>
          <p
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.textSize('sm'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'forgot.successBody',
              { email },
              {
                defaultValue:
                  'If an account exists for {{email}}, a reset link is on its way. Check your inbox and spam folder.',
              },
            )}
          </p>
          <Link
            to="/login"
            className={cm.cn(
              cm.display('inline-block'),
              cm.sp('py', 3),
              cm.sp('px', 6),
              cm.bgColor('primary-container'),
              cm.textColor('on-primary'),
              cm.fontWeight('bold'),
              cm.cornerRadius('xl'),
              cm.when({ on: 'hover' }).bgColor('primary'),
              cm.transition('all'),
            )}
          >
            {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
          </Link>
        </div>
      ) : (
        <form className={cm.cn(cm.spaceBetween(5, 'vertical'))} onSubmit={handleSubmit}>
          {error && (
            <div
              role="alert"
              data-mol-id="forgot-error"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.bgColor('error-container'),
                cm.textColor('on-error-container'),
                cm.textSize('sm'),
              )}
            >
              {error}
            </div>
          )}
          <div>
            <label
              htmlFor="email"
              className={cm.cn(
                cm.display('block'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 2),
              )}
            >
              {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
            </label>
            <div className={cm.cn(cm.position('relative'))}>
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.position('absolute'),
                  cm.offset('left', 4),
                  cm.offset('top', '1/2'),
                  cm.translateY('-1/2'),
                  cm.textColor('on-surface-variant'),
                )}
                aria-hidden="true"
              >
                mail
              </span>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="scholar@institution.edu"
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('pl', 12),
                  cm.sp('pr', 4),
                  cm.sp('py', 3.5),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                  cm.textColor('on-surface'),
                  cm.when({ part: 'placeholder' }).textColor('outline'),
                  cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.when({ on: 'focus' }).shadow({
                    inset: true,
                    x: 0,
                    y: 0,
                    blur: 0,
                    spread: 2,
                    color: { rgb: [75, 8, 201], alpha: 0.4 },
                  }),
                  cm.transition('all'),
                )}
              />
            </div>
          </div>
          <button
            type="submit"
            data-mol-id="btn-send-reset"
            disabled={loading}
            className={cm.cn(
              cm.w('full'),
              cm.sp('py', 3.5),
              cm.sp('px', 4),
              cm.bgColor('primary-container'),
              cm.textColor('on-primary'),
              cm.fontWeight('bold'),
              cm.cornerRadius('xl'),
              cm.shadow({ x: 0, y: 8, blur: 24, color: { rgb: [99, 54, 224], alpha: 0.25 } }),
              cm.when({ on: 'hover' }).bgColor('primary'),
              cm.when({ on: 'hover' }).translateY(-0.5),
              cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
              cm.transition('all'),
              cm.when({ on: 'disabled' }).opacity(70),
            )}
          >
            {loading
              ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
              : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
          </button>
        </form>
      )}
    </AuthShell>
  )
}

export default ForgotPassword
