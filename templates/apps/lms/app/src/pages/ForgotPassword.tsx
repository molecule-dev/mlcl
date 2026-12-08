// Phase 1 — derived copy from Login (same stitch: design-lms-login.html).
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      // The molecule core user resource exposes the password-reset endpoint
      // at `/api/users/forgot-password`, not `/api/auth/forgot-password`. The
      // wrong path silently 404'd and the user never got a reset email.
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
          cm.surface,
          cm.fontFamily('body'),
          cm.textColor('on-surface'),
          cm.antialiased,
        )}
      >
        <main
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.sp('p', 6),
            cm.minH('screen'),
            cm.bgColor('surface'),
          )}
        >
          <div
            className={cm.cn(
              cm.w('full'),
              cm.maxW('md'),
              cm.sp('p', 12),
              cm.bgColor('surface-container-lowest'),
              'scholar-shadow',
              cm.cornerRadius('xl'),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
          >
            <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.sp('mb', 10))}>
              <div
                className={cm.cn(
                  cm.w(10),
                  cm.h(10),
                  cm.flex({ align: 'center', justify: 'center' }),
                  'scholar-gradient',
                  cm.cornerRadius('lg'),
                  cm.shadow('md'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('white'))}
                  aria-hidden="true"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  school
                </span>
              </div>
              <h1
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.fontFamily('headline'),
                  cm.textSize({ rem: 1.75 }),
                  cm.textColor('on-surface'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('common.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
              </h1>
            </div>
            <div className={cm.cn(cm.flex({ justify: 'center' }), cm.sp('mb', 6))}>
              <div
                className={cm.cn(
                  cm.w(12),
                  cm.h(12),
                  cm.roundedFull,
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.bgColor('secondary-container'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('on-secondary-container'))}
                  aria-hidden="true"
                >
                  check_circle
                </span>
              </div>
            </div>
            <h2
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.sp('mb', 2),
                cm.textCenter,
                cm.fontFamily('headline'),
                cm.textSize({ rem: 1.75 }),
                cm.textColor('on-surface'),
              )}
            >
              {t('forgotPassword.checkEmail', {}, { defaultValue: 'Check your email' })}
            </h2>
            <p
              className={cm.cn(
                cm.textCenter,
                cm.sp('mb', 8),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'common.weSentAPasswordResetLink',
                { email },
                { defaultValue: 'We sent a password reset link to {{email}}.' },
              )}
            </p>
            <Link
              className={cm.cn(
                cm.textCenter,
                cm.textSize('sm'),
                cm.textColor('primary'),
                cm.fontWeight('semibold'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.decorationThickness(2),
                cm.underlineOffset(4),
                cm.display('block'),
              )}
              to="/login"
              data-mol-id="link-back-to-login"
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
        cm.surface,
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      {/* Shell Suppression: This is a focused login page, so TopNavBar/SideNav are excluded as per Shell Visibility & Relevance */}
      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('p', 6),
          cm.minH('screen'),
          cm.bgColor('surface'),
        )}
      >
        <div
          className={cm.cn(
            cm.w('full'),
            cm.maxW('md'),
            cm.sp('p', 12),
            cm.bgColor('surface-container-lowest'),
            'scholar-shadow',
            cm.cornerRadius('xl'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          {/* Branding Section */}
          <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.sp('mb', 10))}>
            <div
              className={cm.cn(
                cm.w(10),
                cm.h(10),
                cm.flex({ align: 'center', justify: 'center' }),
                'scholar-gradient',
                cm.cornerRadius('lg'),
                cm.shadow('md'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('white'))}
                aria-hidden="true"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                school
              </span>
            </div>
            <h1
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.fontFamily('headline'),
                cm.textSize({ rem: 1.75 }),
                cm.textColor('on-surface'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('common.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </h1>
          </div>
          {/* Welcome Text */}
          <div className={cm.sp('mb', 10)}>
            <h2
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.sp('mb', 2),
                cm.fontFamily('headline'),
                cm.textSize({ rem: 1.75 }),
                cm.textColor('on-surface'),
              )}
            >
              {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
            </h2>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'forgotPassword.subtitle',
                {},
                {
                  defaultValue:
                    "Enter your email and we'll send you a link to reset your password.",
                },
              )}
            </p>
          </div>
          {/* Form */}
          {error && (
            <div
              data-mol-id="forgot-password-error"
              className={cm.cn(
                cm.sp('mb', 4),
                cm.sp('p', 3),
                cm.textSize('sm'),
                cm.bgColor('error-container'),
                cm.textColor('on-error-container'),
                cm.cornerRadius('xl'),
              )}
              role="alert"
            >
              {error}
            </div>
          )}
          <form className={cm.stack(6)} onSubmit={handleSubmit}>
            {/* Email Field */}
            <div>
              <label
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.sp('mb', 2),
                  cm.display('block'),
                  cm.textSize({ rem: 0.6875 }),
                  cm.textColor('on-surface-variant'),
                  cm.letterSpacing({ em: 0.05 }),
                  cm.fontFamily('label'),
                )}
                htmlFor="email"
              >
                {t('forgotPassword.emailLabel', {}, { defaultValue: 'EMAIL' })}
              </label>
              <div className={cm.cn(cm.position('relative'))}>
                <input
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('py', 4),
                    cm.sp('px', 5),
                    cm.textSize('sm'),
                    cm.bgColor('surface-container-low'),
                    cm.borderStyle('none'),
                    cm.cornerRadius('xl'),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('outline'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 20),
                    cm.transition('all'),
                  )}
                  id="email"
                  name="email"
                  placeholder={t(
                    'forgotPassword.emailPlaceholder',
                    {},
                    { defaultValue: 'Enter your email' },
                  )}
                  required={true}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
            {/* CTA Button */}
            <button
              className={cm.cn(
                cm.w('full'),
                cm.fontWeight('semibold'),
                cm.sp('py', 4),
                cm.flex({ align: 'center', justify: 'center' }),
                'scholar-gradient',
                cm.textColor('on-primary'),
                cm.cornerRadius('xl'),
                cm.shadow('lg'),
                cm.shadowColor('primary', 20),
                cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                cm.transition('all'),
                cm.gap(2),
                'group',
              )}
              type="submit"
              disabled={loading}
            >
              <span>
                {loading
                  ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                  : t('forgotPassword.submit', {}, { defaultValue: 'Send Reset Link' })}
              </span>
              {!loading && (
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ rem: 1.2 }),
                    cm.when({ group: 'hover' }).translateX(1),
                    cm.transition('transform'),
                  )}
                >
                  arrow_forward
                </span>
              )}
            </button>
          </form>
          {/* Secondary Action */}
          <div className={cm.cn(cm.sp('mt', 10), cm.textCenter)}>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'forgotPassword.rememberPassword',
                {},
                { defaultValue: 'Remember your password?' },
              )}

              <Link
                className={cm.cn(
                  cm.sp('ml', 1),
                  cm.textColor('primary'),
                  cm.fontWeight('semibold'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.decorationThickness(2),
                  cm.underlineOffset(4),
                )}
                to="/login"
              >
                {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
              </Link>
            </p>
          </div>
        </div>
      </main>
      {/* Footer Component as defined in JSON (Content/Styles merged) */}
      <footer
        className={cm.cn(
          cm.w('full'),
          cm.sp('py', 8),
          cm.sp('px', 8),
          cm.flex({ direction: 'col', align: 'center', justify: 'between' }),
          cm.mxAuto,
          cm.bgColor('surface-secondary'),
          cm.when({ from: 'md' }).flexDirection('row'),
          cm.maxW('screen-2xl'),
          cm.gap(4),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(6))}>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('foreground-secondary'),
              cm.fontFamily('Inter'),
            )}
          >
            {t(
              'footer.copyright',
              { year: new Date().getFullYear(), appName: APP_NAME },
              { defaultValue: '© {{year}} {{appName}} LMS. The Digital Curator.' },
            )}
          </span>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(8))}>
          <LegalModalLinks
            linkClassName={cm.cn(
              cm.textSize('sm'),
              cm.textColor('foreground-secondary'),
              cm.fontFamily('Inter'),
              cm.when({ on: 'hover' }).textColor('foreground'),
              cm.when({ dark: true, on: 'hover' }).textColor('white'),
              cm.transition('all'),
            )}
            appName={APP_NAME}
            loadContent={loadContent}
            privacyLabel={t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
            termsLabel={t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
          />
          <Link
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('foreground-secondary'),
              cm.fontFamily('Inter'),
              cm.when({ on: 'hover' }).textColor('foreground'),
              cm.when({ dark: true, on: 'hover' }).textColor('white'),
              cm.transition('all'),
            )}
            to="/help"
          >
            {t('footer.contactSupport', {}, { defaultValue: 'Contact Support' })}
          </Link>
        </div>
      </footer>
    </div>
  )
}

export default ForgotPassword
export { ForgotPassword, ForgotPassword as ForgotPasswordPage }
