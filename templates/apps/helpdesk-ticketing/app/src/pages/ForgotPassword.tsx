// Phase 1 — derived copy from Login (same stitch: design-helpdesk-ticketing-login.html).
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
  const legalLinkClass = cm.cn(
    cm.textSize({ px: 10 }),
    cm.fontWeight('bold'),
    cm.textColor('foreground-tertiary'),
    cm.textTransform('uppercase'),
    cm.letterSpacing('widest'),
    cm.when({ on: 'hover' }).textColor('sky-500'),
    cm.transition('colors'),
  )
  const http = useHttpClient()
  // Cross-view auth form persistence — the email typed here carries to
  // Reset Password (and back to Login/Signup). NOT cleared on submit so it
  // survives the navigation to the reset view.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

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

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.when({ part: 'selection' }).bgColor('primary-fixed'),
        cm.when({ part: 'selection' }).textColor('on-primary-fixed'),
      )}
    >
      <main
        className={cm.cn(
          cm.w('full'),
          cm.stack(10),
          cm.maxW({ px: 440 }),
          cm.enter(),
          cm.duration(700),
        )}
      >
        {/* Logo Area */}
        <div className={cm.cn(cm.flex({ direction: 'col', align: 'center' }))}>
          <div
            className={cm.cn(
              cm.w(12),
              cm.h(12),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.sp('mb', 4),
              cm.cornerRadius('xl'),
              'bg-login-gradient login-card-shadow',
            )}
          >
            <span
              className={cm.cn(cm.textSize('3xl'), cm.iconGlyphFont, cm.textColor('white'))}
              data-icon="cloud_done"
            >
              cloud_done
            </span>
          </div>
          <h1
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('app.name', { appName: APP_NAME }, { defaultValue: '{{appName}} Support' })}
          </h1>
        </div>
        {/* Login Card */}
        <div
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            'login-card-shadow',
            cm.cornerRadius('xl'),
            cm.overflow('hidden'),
          )}
        >
          <div className={cm.cn(cm.sp('p', 8), cm.when({ from: 'md' }).sp('p', 10), cm.stack(10))}>
            <header className={cm.stack(2)}>
              <h2
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ rem: 2.25 }),
                  cm.lineHeight('tight'),
                  cm.letterSpacing({ em: -0.02 }),
                  cm.textColor('on-surface'),
                )}
              >
                {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
              </h2>
              <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
                {t(
                  'forgotPassword.subheading',
                  {},
                  {
                    defaultValue:
                      'Enter your email and we will send you a link to reset your password.',
                  },
                )}
              </p>
            </header>
            <form className={cm.stack(6)} onSubmit={handleSubmit}>
              {/* Email Field */}
              <div className={cm.stack(2)}>
                <label
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.display('block'),
                    cm.textColor('on-surface-variant'),
                    cm.letterSpacing('wide'),
                    cm.textTransform('uppercase'),
                  )}
                  htmlFor="email"
                >
                  {t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
                </label>
                <input
                  data-mol-id="input-email"
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('px', 4),
                    cm.sp('py', 3.5),
                    cm.bgColor('surface-container-low'),
                    cm.borderStyle('none'),
                    cm.cornerRadius('lg'),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('outline'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary-container'),
                    cm.transition('all'),
                  )}
                  id="email"
                  name="email"
                  placeholder={t(
                    'auth.passwordPlaceholderNameCompany',
                    {},
                    { defaultValue: 'name@company.com' },
                  )}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              {/* Success */}
              {sent && (
                <div
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.textCenter,
                    cm.bgColor('primary-container'),
                    cm.textColor('on-primary-container'),
                    cm.cornerRadius('lg'),
                  )}
                  role="status"
                >
                  {t(
                    'forgotPassword.successMessage',
                    {},
                    { defaultValue: 'Check your email for the reset link.' },
                  )}
                </div>
              )}
              {/* Submit Button */}
              {error && (
                <div
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.textCenter,
                    cm.bgColor('error-container'),
                    cm.textColor('on-error-container'),
                    cm.cornerRadius('lg'),
                  )}
                  role="alert"
                >
                  {error}
                </div>
              )}
              <button
                data-mol-id="btn-send-reset"
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 6),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.sp('py', 4),
                  cm.cornerRadius('lg'),
                  'bg-login-gradient',
                  cm.textColor('white'),
                  cm.letterSpacing('wide'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).opacity(95),
                  cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                  'login-card-shadow',
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
                type="submit"
                disabled={loading || sent}
              >
                {loading
                  ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                  : t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
              </button>
            </form>
          </div>
          {/* Card Footer */}
          <div
            className={cm.cn(
              cm.sp('px', 8),
              cm.textCenter,
              cm.bgColor('surface-container-low'),
              cm.sp('py', 5),
            )}
          >
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'forgotPassword.rememberPassword',
                {},
                { defaultValue: 'Remember your password?' },
              )}

              <Link
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textColor('primary-container'),
                  cm.transition('colors'),
                  cm.sp('ml', 1),
                )}
                to="/login"
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            </p>
          </div>
        </div>
        {/* Global Footer (Shared Component Guidance) */}
        <footer
          className={cm.cn(
            cm.sp('mt', 12),
            cm.flex({ direction: 'col', align: 'center' }),
            cm.stack(4),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ wrap: 'wrap', justify: 'center' }),
              cm.columnGap(8),
              cm.rowGap(2),
            )}
          >
            <LegalModalLinks
              linkClassName={legalLinkClass}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
              termsLabel={t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
            />
          </div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.textColor('foreground-secondary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
            )}
          >
            {t(
              'footer.copyright',
              { year: new Date().getFullYear(), appName: APP_NAME },
              { defaultValue: '© {{year}} {{appName}} Support' },
            )}
          </p>
        </footer>
      </main>
      {/* Decoration element */}
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.offset('right', 0),
          cm.zIndex(-10),
          cm.w('1/3'),
          cm.h('1/3'),
          cm.bgColor('primary', 5),
          cm.blur({ px: 120 }),
          cm.translateX('1/2'),
          cm.translateY('-1/2'),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.position('fixed'),
          cm.offset('bottom', 0),
          cm.offset('left', 0),
          cm.zIndex(-10),
          cm.w('1/4'),
          cm.h('1/4'),
          cm.bgColor('secondary', 5),
          cm.blur({ px: 100 }),
          cm.translateX('-1/3'),
          cm.translateY('1/3'),
        )}
      ></div>
    </div>
  )
}

export default ForgotPassword
export { ForgotPassword, ForgotPassword as ForgotPasswordPage }
