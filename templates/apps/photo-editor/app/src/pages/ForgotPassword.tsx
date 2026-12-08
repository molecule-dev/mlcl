import { useState } from 'react'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLegalModals } from '@molecule/app-legal-pages-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthShell } from '../components/AuthShell.js'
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
  // In-place Privacy/Terms modals (the standalone /privacy and /terms routes
  // still exist for deep links) — shared @molecule legal-modal hook.
  const {
    openPrivacy,
    openTerms,
    modals: legalModals,
  } = useLegalModals({ appName: APP_NAME, loadContent })

  const isSubmitting = requestStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await requestReset({ email })
      setSubmitted(true)
    } catch (_error) {
      // Error tracked in hook state — the hook surfaces it via its own error field
    }
  }

  return (
    <AuthShell
      eyebrow={t('forgotPassword.eyebrow', {}, { defaultValue: '// reset password' })}
      heading={t(
        submitted ? 'forgotPassword.successHeading' : 'forgotPassword.heading',
        {},
        { defaultValue: submitted ? 'Check your inbox' : 'Forgot the keystroke?' },
      )}
      subheading={t(
        submitted ? 'forgotPassword.successSubheading' : 'forgotPassword.subheading',
        {},
        {
          defaultValue: submitted
            ? 'A reset link is on its way. It expires in 30 minutes.'
            : 'Enter your account email and we\u2019ll send a one-time link to set a new password.',
        },
      )}
      bottomLink={{
        to: '/login',
        prompt: t('forgotPassword.remembered', {}, { defaultValue: 'Remembered it?' }),
        cta: t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' }),
      }}
    >
      {!submitted ? (
        <form className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(5))} onSubmit={handleSubmit}>
          <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(2))}>
            <label
              htmlFor="email"
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--photo-panel-text-muted' }),
              )}
            >
              {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
            </label>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.sp('px', 4),
                cm.sp('py', 3.5),
                cm.bgColor({ var: '--photo-input-bg' }),
                cm.borderWidth(),
                cm.borderColor({ var: '--photo-input-border' }),
                cm.cornerRadius('lg'),
                cm.when({ on: 'focus-within' }).borderColor({ var: '--photo-input-border-focus' }),
                cm.transition('colors'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textColor({ var: '--photo-panel-text-muted' }),
                  cm.textSize('xl'),
                  cm.sp('mr', 3),
                )}
                aria-hidden="true"
              >
                mail
              </span>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                placeholder={t(
                  'forgotPassword.emailPlaceholder',
                  {},
                  { defaultValue: 'photographer@lustra.studio' },
                )}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={cm.cn(
                  cm.w('full'),
                  cm.bgColor('transparent'),
                  cm.borderStyle('none'),
                  cm.outline('none'),
                  cm.textColor({ var: '--photo-input-text' }),
                  cm.when({ part: 'placeholder' }).textColor({ var: '--photo-input-placeholder' }),
                  cm.fontWeight('medium'),
                )}
              />
            </div>
          </div>

          {requestError && (
            <div
              role="alert"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.textAlign('center'),
                cm.cornerRadius('xl'),
              )}
              style={{
                color: 'var(--mol-color-error)',
                backgroundColor: 'color-mix(in srgb, var(--mol-color-error) 15%, transparent)',
                border: '1px solid color-mix(in srgb, var(--mol-color-error) 40%, transparent)',
              }}
            >
              {requestError.message}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            data-mol-id="forgot-submit"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.w('full'),
              cm.sp('py', 3.5),
              cm.sp('mt', 2),
              cm.cornerRadius('lg'),
              cm.textColor('white'),
              cm.textSize('base'),
              cm.gradientDirection('r'),
              cm.gradientFrom({ var: '--photo-accent' }),
              cm.gradientTo({ var: '--photo-danger' }),
              cm.when({ on: 'hover' }).opacity(90),
              cm.when({ on: 'active' }).scale(95),
              cm.transition('all'),
              cm.when({ on: 'disabled' }).opacity(60),
              cm.shadow('lg'),
            )}
          >
            {isSubmitting
              ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
              : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
          </button>
        </form>
      ) : (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
            cm.sp('py', 4),
          )}
        >
          <div
            className={cm.cn(
              cm.w(16),
              cm.h(16),
              cm.cornerRadius('full'),
              cm.gradientDirection('br'),
              cm.gradientFrom({ var: '--photo-accent' }),
              cm.gradientTo({ var: '--photo-danger' }),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.shadow('xl'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('white'), cm.textSize({ px: 32 }))}
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              mark_email_read
            </span>
          </div>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor({ var: '--photo-text-muted' }),
              cm.textAlign('center'),
              cm.maxW('xs'),
            )}
          >
            {t(
              'forgotPassword.successBody',
              { email },
              { defaultValue: 'If an account matches {{email}}, the link is on its way.' },
            )}
          </p>
        </div>
      )}

      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
          cm.fontFamily('mono'),
          cm.textSize({ px: 10 }),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor({ var: '--photo-text-muted' }),
        )}
      >
        <button
          type="button"
          onClick={openPrivacy}
          className={cm.cn(
            cm.when({ on: 'hover' }).textColor({ var: '--photo-danger' }),
            cm.transition('colors'),
          )}
        >
          {t('footer.privacy', {}, { defaultValue: 'Privacy' })}
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={openTerms}
          className={cm.cn(
            cm.when({ on: 'hover' }).textColor({ var: '--photo-danger' }),
            cm.transition('colors'),
          )}
        >
          {t('footer.terms', {}, { defaultValue: 'Terms' })}
        </button>
      </div>
      {legalModals}
    </AuthShell>
  )
}

export default ForgotPassword
