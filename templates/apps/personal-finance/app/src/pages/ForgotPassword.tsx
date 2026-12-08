// Phase 1 — derived copy from Login (same stitch: design-personal-finance-login.html).
// Phase 4 wires it to this screen's own auth flow.
// Do not hand-edit; Phase 2 will extract sections one at a time.
import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'

function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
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
  const securityUnavailableLabel = t(
    'forgotPassword.securityUnavailable',
    {},
    { defaultValue: 'Security center is not available in this build yet.' },
  )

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
          : t(
              'forgotPassword.error',
              {},
              { defaultValue: 'Could not send reset email. Please try again.' },
            ),
      )
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
          cm.sp('p', 6),
          cm.minH('screen'),
          cm.bgColor('surface-container-low'),
          cm.fontFamily('body'),
          cm.textColor('on-surface'),
        )}
      >
        <main className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'xl' }),
              cm.sp('p', 10),
              cm.textCenter,
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('xl'),
              'tonal-sculpting',
            )}
          >
            <div
              className={cm.cn(
                cm.w(12),
                cm.h(12),
                cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
                cm.sp('mb', 2),
                cm.roundedFull,
                'primary-gradient',
              )}
            >
              <span
                className={cm.cn(cm.textSize('3xl'), cm.iconGlyphFont, cm.textColor('white'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                check_circle
              </span>
            </div>
            <div>
              <h2
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('bold'),
                  cm.textPrimary,
                  cm.sp('mb', 2),
                  cm.fontFamily('headline'),
                )}
              >
                {t('common.checkYourEmail', {}, { defaultValue: 'Check your email.' })}
              </h2>
              <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
                {t(
                  'common.weSentAPasswordResetLink',
                  { email },
                  { defaultValue: 'We sent a password reset link to {{email}}.' },
                )}
              </p>
            </div>
            <Link
              data-mol-id="link-back-to-login"
              className={cm.cn(
                cm.textColor('primary'),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
              to="/login"
            >
              {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
            </Link>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.minH('screen'),
        cm.bgColor('surface-container-low'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
      )}
    >
      <main className={cm.cn(cm.w('full'), cm.maxW('md'))}>
        {/* Login Card */}
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'xl' }),
            cm.sp('p', 10),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('xl'),
            'tonal-sculpting',
          )}
        >
          {/* Branding Header */}
          <header className={cm.flex({ direction: 'col', align: 'center', gap: 'sm' })}>
            <div
              className={cm.cn(
                cm.w(12),
                cm.h(12),
                cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
                cm.sp('mb', 2),
                cm.roundedFull,
                'primary-gradient',
              )}
            >
              <span
                className={cm.cn(cm.textSize('3xl'), cm.iconGlyphFont, cm.textColor('white'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                account_balance
              </span>
            </div>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.textPrimary,
                cm.fontFamily('headline'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
              )}
            >
              {t('common.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </h1>
            <p
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('forgotPassword.tagline', {}, { defaultValue: 'The Financial Curator' })}
            </p>
          </header>
          {/* Form */}
          <form className={cm.flex({ direction: 'col', gap: 'lg' })} onSubmit={handleSubmit}>
            {/* Email Field */}
            <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
              <label
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.sp('ml', 1),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
                htmlFor="email"
              >
                {t('forgotPassword.emailLabel', {}, { defaultValue: 'Email Address' })}
              </label>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center' }),
                  cm.sp('px', 4),
                  cm.position('relative'),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('lg', 'top'),
                  cm.sp('py', 3.5),
                  'input-focus-border',
                )}
              >
                <span
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.sp('mr', 3),
                    cm.iconGlyphFont,
                    cm.textColor('outline'),
                  )}
                >
                  mail
                </span>
                <input
                  className={cm.cn(
                    cm.w('full'),
                    cm.fontWeight('medium'),
                    cm.sp('p', 0),
                    cm.bgColor('transparent'),
                    cm.borderStyle('none'),
                    cm.when({ on: 'focus' }).ring(0),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('outline', 60),
                  )}
                  id="email"
                  placeholder={t(
                    'forgotPassword.emailPlaceholder',
                    {},
                    { defaultValue: 'curator@ledger.com' },
                  )}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>
            {error && (
              <div
                role="alert"
                aria-live="assertive"
                data-mol-id="forgot-password-error"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.textCenter,
                  cm.bgColor('error-container'),
                  cm.textColor('on-error-container'),
                  cm.cornerRadius('lg'),
                )}
              >
                {error}
              </div>
            )}
            {/* Primary Action */}
            <button
              className={cm.cn(
                cm.sp('py', 4),
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.sp('mt', 4),
                'primary-gradient',
                cm.cornerRadius('xl'),
                cm.textColor('white'),
                cm.fontFamily('headline'),
                cm.when({ on: 'hover' }).shadow('lg'),
                cm.when({ on: 'hover' }).shadowColor('primary', 10),
                cm.when({ on: 'active' }).scale(95),
                cm.transition('all'),
              )}
              type="submit"
              disabled={loading}
            >
              {loading
                ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                : t('forgotPassword.submit', {}, { defaultValue: 'Send Reset Link' })}
            </button>
          </form>
        </div>
        {/* Footer Link */}
        <footer className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>
          <p
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('forgotPassword.rememberPassword', {}, { defaultValue: 'Remember your password?' })}{' '}
            <Link
              className={cm.cn(
                cm.textColor('primary'),
                cm.fontWeight('bold'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.decorationThickness(2),
                cm.underlineOffset(4),
                cm.sp('ml', 1),
              )}
              to="/login"
            >
              {t('common.signIn', {}, { defaultValue: 'Sign In' })}
            </Link>
          </p>
        </footer>
      </main>
      {/* Global Footer from Shared Components (Condensed for Login View) */}
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'between' }),
          cm.w('full'),
          cm.sp('px', 12),
          cm.sp('py', 8),
          cm.when({ from: 'md' }).flexDirection('row'),
          cm.gap(6),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('black'),
            cm.textColor('primary'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tighter'),
          )}
        >
          {t('common.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
        </span>
        <p
          className={cm.cn(
            cm.fontWeight('semibold'),
            'font-inter',
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.2 }),
            cm.textColor('foreground-secondary'),
          )}
        >
          {t(
            'common.copyright',
            { year: new Date().getFullYear(), appName: APP_NAME },
            { defaultValue: '© {{year}} {{appName}} Financial Services. All rights reserved.' },
          )}
        </p>
        <nav className={cm.flex({ gap: 'lg' })}>
          <LegalModalLinks
            show="both"
            linkClassName={cm.cn(
              'font-inter',
              cm.textSize({ px: 10 }),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.2 }),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('colors'),
            )}
            appName={APP_NAME}
            loadContent={loadContent}
            privacyLabel={t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
            termsLabel={t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
          />
          <button
            type="button"
            disabled
            title={securityUnavailableLabel}
            className={cm.cn(
              cm.fontWeight('semibold'),
              'font-inter',
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.2 }),
              cm.textColor('foreground-tertiary'),
              cm.transition('colors'),
              cm.opacity(60),
              cm.cursor('not-allowed'),
              cm.bgColor('transparent'),
              cm.borderWidth(0),
              cm.sp('p', 0),
            )}
          >
            {t('nav.security', {}, { defaultValue: 'Security' })}
          </button>
        </nav>
      </div>
    </div>
  )
}

export default ForgotPassword
export { ForgotPassword, ForgotPassword as ForgotPasswordPage }
