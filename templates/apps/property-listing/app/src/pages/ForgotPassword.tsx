// Phase 1 — derived copy from Login (same stitch: design-property-listing-login.html).
// Phase 4 wires it to this screen's own auth flow.
// Do not hand-edit; Phase 2 will extract sections one at a time.
import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

function ForgotPassword() {
  const { t } = useTranslation()
  const cm = getClassMap()
  const http = useHttpClient()
  // Cross-view auth form persistence — the email typed here carries to
  // Reset Password (and back to Login/Signup). NOT cleared on submit so it
  // survives the navigation to the reset view.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await http.post('/api/users/forgot-password', { email })
      setSent(true)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('forgotPassword.errorSendFailed', {}, { defaultValue: 'Could not send reset email' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.when({ part: 'selection' }).bgColor('primary-fixed'),
        cm.when({ part: 'selection' }).textColor('on-primary-fixed'),
      )}
    >
      <main className={cm.cn(cm.w('full'), cm.maxW('lg'))}>
        {/* Auth Card */}
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'xl' }),
            cm.w('full'),
            cm.sp('p', 10),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('xl'),
            'luxury-shadow',
            cm.when({ from: 'md' }).sp('p', 14),
          )}
        >
          {/* Logo */}
          <div className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 'sm' }))}>
            <div
              className={cm.cn(
                cm.w(12),
                cm.h(12),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.sp('mb', 2),
                cm.bgColor('primary'),
                cm.cornerRadius('lg'),
                cm.rotate(3),
              )}
            >
              <span
                className={cm.cn(cm.textSize('2xl'), cm.iconGlyphFont, cm.textColor('on-primary'))}
                data-icon="domain"
              >
                domain
              </span>
            </div>
            <h2
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.fontFamily('headline'),
                cm.letterSpacing('tighter'),
                cm.textColor('primary'),
              )}
            >
              {t('common.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </h2>
          </div>
          {/* Header */}
          <div className={cm.cn(cm.textCenter)}>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.sp('mb', 3),
                cm.fontWeight('bold'),
                cm.fontFamily('headline'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('forgotPassword.title', {}, { defaultValue: 'Forgot Password?' })}
            </h1>
            <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
              {t(
                'forgotPassword.subtitle',
                {},
                {
                  defaultValue:
                    "Enter your email address and we'll send you a link to reset your password.",
                },
              )}
            </p>
          </div>
          {/* Success */}
          {sent && (
            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.textCenter,
                cm.textSize('sm'),
                cm.w('full'),
                cm.bgColor('primary-container'),
                cm.textColor('on-primary-container'),
                cm.cornerRadius('xl'),
              )}
            >
              {t(
                'forgotPassword.successMessage',
                {},
                { defaultValue: 'Check your email for the reset link.' },
              )}
            </div>
          )}
          {/* Error */}
          {error && (
            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.textCenter,
                cm.textSize('sm'),
                cm.w('full'),
                cm.bgColor('error-container'),
                cm.textColor('on-error-container'),
                cm.cornerRadius('xl'),
              )}
            >
              {error}
            </div>
          )}
          {/* Forgot Password Form */}
          <form className={cm.cn(cm.w('full'), cm.stack(6))} onSubmit={handleSubmit}>
            <div className={cm.stack(2)}>
              <label
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('ml', 4),
                  cm.fontWeight('semibold'),
                  cm.display('block'),
                  cm.fontFamily('label'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('common.emailAddress', {}, { defaultValue: 'Email Address' })}
              </label>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.sp('px', 5),
                  cm.sp('py', 4),
                  'ghost-border',
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                  cm.transition('all'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('outline'))}
                  data-icon="alternate_email"
                >
                  alternate_email
                </span>
                <input
                  className={cm.cn(
                    cm.w('full'),
                    cm.bgColor('transparent'),
                    cm.borderStyle('none'),
                    cm.when({ on: 'focus' }).ring(0),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('outline-variant'),
                  )}
                  placeholder={t(
                    'forgotPassword.emailPlaceholder',
                    {},
                    { defaultValue: 'name@luxury.com' },
                  )}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={sent}
                />
              </div>
            </div>

            <button
              className={cm.cn(
                cm.w('full'),
                cm.h(16),
                cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.cornerRadius('xl'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.textColor('on-primary'),
                cm.fontFamily('headline'),
                cm.shadow('lg'),
                cm.shadowColor('primary', 10),
                cm.when({ on: 'hover' }).opacity(90),
                cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                cm.transition('all'),
              )}
              type="submit"
              disabled={loading || sent}
            >
              {loading ? (
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.animation('spin'))}
                  data-icon="progress_activity"
                >
                  progress_activity
                </span>
              ) : (
                <>
                  {t('forgotPassword.sendResetLink', {}, { defaultValue: 'Send Reset Link' })}
                  <span className={cm.cn('material-symbols-outlined')} data-icon="arrow_forward">
                    arrow_forward
                  </span>
                </>
              )}
            </button>
          </form>

          {/* Footer Link */}
          <div className={cm.cn(cm.textCenter)}>
            <p className={cm.cn(cm.textColor('on-surface-variant'))}>
              {t('forgotPassword.noAccountPrompt', {}, { defaultValue: "Don't have an account? " })}

              <Link
                className={cm.cn(
                  cm.textColor('primary'),
                  cm.fontWeight('bold'),
                  cm.sp('ml', 1),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
                to="/signup"
              >
                {t('common.signUp', {}, { defaultValue: 'Sign Up' })}
              </Link>
            </p>
          </div>
        </div>
        {/* Decorative Surface Decoration (Tonal Layering) */}
        <div className={cm.cn(cm.sp('mt', 8), cm.textCenter, cm.sp('px', 10))}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textColor('outline'),
              cm.letterSpacing('widest'),
              cm.textTransform('uppercase'),
              cm.opacity(40),
            )}
          >
            {t(
              'common.copyright',
              { year: 2024, appName: APP_NAME },
              { defaultValue: '{{appName}} © {{year}}' },
            )}
          </p>
        </div>
      </main>
      {/* Background Decoration */}
      <div
        className={cm.cn(
          cm.position('fixed'),
          cm.inset(0),
          cm.zIndex(-10),
          cm.overflow('hidden'),
          cm.pointerEvents('none'),
        )}
      >
        <div
          className={cm.cn(
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('top', { percent: -10 }),
            cm.offset('right', { percent: -10 }),
            cm.bgColor('primary', 5),
            cm.blur({ px: 120 }),
          )}
        ></div>
        <div
          className={cm.cn(
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('bottom', { percent: -10 }),
            cm.offset('left', { percent: -10 }),
            cm.bgColor('secondary', 5),
            cm.blur({ px: 120 }),
          )}
        ></div>
      </div>
      {/* Mandatory Footer component from JSON structure (Suppressing for focused Login flow as per rules) */}
      {/* The "Relevance Check" logic hides the global footer for transactional login screens to prioritize focus. */}
    </div>
  )
}

export default ForgotPassword
export { ForgotPassword, ForgotPassword as ForgotPasswordPage }
