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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await requestReset({ email })
    } catch (_error) {
      // Error tracked in hook state via requestError; no additional handling needed.
    }
  }

  const isSubmitting = requestStatus === 'pending'
  const isSubmitted = requestStatus === 'resolved'

  return (
    <AuthShell
      eyebrow={t('auth.resetPassword.accountRecovery', {}, { defaultValue: 'Account recovery' })}
      heading={t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
      subheading={
        isSubmitted
          ? t(
              'forgotPassword.successSubheading',
              {},
              {
                defaultValue:
                  'Check your inbox — we just sent a reset link. It expires in 30 minutes.',
              },
            )
          : t(
              'forgotPassword.subheading',
              {},
              { defaultValue: 'Enter your work email and we will send a reset link.' },
            )
      }
      meta={
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          <Link
            to="/login"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            ← {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
          </Link>
        </p>
      }
    >
      {isSubmitted ? (
        <div
          className={cm.cn(
            cm.sp('p', 5),
            cm.flex({ align: 'start', gap: 'sm' }),
            cm.cornerRadius('lg'),
            cm.bgColor('success', 10),
            cm.borderWidth(),
            cm.borderColor('success', undefined, 40),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 20 }),
              cm.textColor('success'),
              cm.flexShrink(0),
            )}
            aria-hidden="true"
          >
            mark_email_read
          </span>
          <div className={cm.stack(1)}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'forgotPassword.sentTo',
                { email },
                { defaultValue: 'Reset link sent to {{email}}' },
              )}
            </p>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'forgotPassword.tip',
                {},
                {
                  defaultValue:
                    'Did not arrive? Check spam, or wait 60 seconds and request another.',
                },
              )}
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className={cm.stack(4)}>
          <label className={cm.stack(2)}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('auth.workEmail', {}, { defaultValue: 'Work email' })}
            </span>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 4),
                cm.h(12),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container-lowest'),
                cm.when({ on: 'focus-within' }).borderColor('primary'),
                cm.when({ on: 'focus-within' }).ring(2),
                cm.when({ on: 'focus-within' }).ringColor('primary', 30),
                cm.transition('all'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 20 }),
                  cm.textColor('on-surface-variant'),
                )}
                aria-hidden="true"
              >
                mail
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
                placeholder="you@team.com"
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.bgColor('transparent'),
                  cm.textSize('base'),
                  cm.textColor('on-surface'),
                  cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                  cm.when({ on: 'focus' }).outline('none'),
                )}
              />
            </div>
          </label>

          {requestError ? (
            <p
              className={cm.cn(
                cm.sp('p', 3),
                cm.textSize('sm'),
                cm.cornerRadius('md'),
                cm.bgColor('error', 10),
                cm.borderWidth(),
                cm.borderColor('error', undefined, 40),
                cm.textColor('on-surface'),
              )}
            >
              {requestError.message}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
              cm.h(12),
              cm.cornerRadius('lg'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.when({ on: 'hover' }).bgColor('primary-hover'),
              cm.when({ on: 'disabled' }).opacity(60),
              cm.transition('colors'),
            )}
          >
            {isSubmitting ? (
              <>
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.animation('spin'), cm.textSize({ px: 18 }))}
                  aria-hidden="true"
                >
                  progress_activity
                </span>
                {t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })}
              </>
            ) : (
              t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })
            )}
          </button>
        </form>
      )}
    </AuthShell>
  )
}
