import { useState } from 'react'
import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'

function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [token] = useConsumedSearchParam('token')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirm) {
      setError(
        t(
          'auth.signup.passwordsDoNotMatchNoPeriod',
          {},
          { defaultValue: 'Passwords do not match' },
        ),
      )
      return
    }
    setLoading(true)
    setError(null)
    try {
      await http.post('/api/users/reset-password', { token, password })
      setSuccess(true)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(
              'resetPassword.error',
              {},
              { defaultValue: 'Reset failed. The link may have expired.' },
            ),
      )
    } finally {
      setLoading(false)
    }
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
      {/* Shell Suppression: This is a focused reset-password page, so TopNavBar/SideNav are excluded as per Shell Visibility & Relevance */}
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
          {success ? (
            <div className={cm.cn(cm.textCenter, cm.sp('py', 6))}>
              <h2
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.sp('mb', 4),
                  cm.fontFamily('headline'),
                  cm.textSize({ rem: 1.75 }),
                  cm.textColor('on-surface'),
                )}
              >
                {t('resetPassword.successTitle', {}, { defaultValue: 'Password reset!' })}
              </h2>
              <p
                className={cm.cn(
                  cm.sp('mb', 6),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'resetPassword.successMessage',
                  {},
                  { defaultValue: 'Your password has been updated successfully.' },
                )}
              </p>
              <Link
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textPrimary,
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.decorationThickness(2),
                  cm.underlineOffset(4),
                )}
                to="/login"
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            </div>
          ) : (
            <>
              {/* Heading */}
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
                  {t(
                    'auth.resetPassword.setNewPasswordShort',
                    {},
                    { defaultValue: 'Set new password' },
                  )}
                </h2>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'resetPassword.subtitle',
                    {},
                    { defaultValue: 'Enter your new password below.' },
                  )}
                </p>
              </div>
              {error && (
                <div
                  role="alert"
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('xl'),
                    cm.bgColor('error-container'),
                    cm.textColor('on-error-container'),
                    cm.textSize({ rem: 0.8125 }),
                  )}
                >
                  {error}
                </div>
              )}
              {/* Form */}
              <form className={cm.stack(6)} onSubmit={handleSubmit}>
                {/* New Password Field */}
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
                    htmlFor="password"
                  >
                    {t('resetPassword.newPassword', {}, { defaultValue: 'NEW PASSWORD' })}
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
                      autoComplete="new-password"
                      id="password"
                      name="password"
                      placeholder={t(
                        'resetPassword.newPasswordPlaceholder',
                        {},
                        { defaultValue: 'Enter new password' },
                      )}
                      required
                      type="password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value)
                        setError(null)
                      }}
                    />
                  </div>
                </div>
                {/* Confirm Password Field */}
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
                    htmlFor="confirm-password"
                  >
                    {t('resetPassword.confirmPassword', {}, { defaultValue: 'CONFIRM PASSWORD' })}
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
                      autoComplete="new-password"
                      id="confirm-password"
                      name="confirm-password"
                      placeholder={t(
                        'auth.signup.confirmNewPassword',
                        {},
                        { defaultValue: 'Confirm new password' },
                      )}
                      required
                      type="password"
                      value={confirm}
                      onChange={(e) => {
                        setConfirm(e.target.value)
                        setError(null)
                      }}
                    />
                  </div>
                </div>
                {/* CTA Button */}
                <button
                  className={cm.cn(
                    cm.w('full'),
                    cm.fontWeight('semibold'),
                    cm.sp('py', 4),
                    cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                    'scholar-gradient',
                    cm.textColor('on-primary'),
                    cm.cornerRadius('xl'),
                    cm.shadow('lg'),
                    cm.shadowColor('primary', 20),
                    cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                    cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                    cm.transition('all'),
                    'group',
                    cm.when({ on: 'disabled' }).opacity(60),
                    cm.when({ on: 'disabled' }).pointerEvents('none'),
                  )}
                  type="submit"
                  disabled={loading}
                >
                  <span>
                    {loading
                      ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
                      : t('resetPassword.submit', {}, { defaultValue: 'Reset Password' })}
                  </span>
                  {!loading && (
                    <span
                      aria-hidden="true"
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
                    'resetPassword.rememberPassword',
                    {},
                    { defaultValue: 'Remember your password?' },
                  )}
                  <Link
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.sp('ml', 1),
                      cm.textPrimary,
                      cm.when({ on: 'hover' }).textDecoration('underline'),
                      cm.decorationThickness(2),
                      cm.underlineOffset(4),
                    )}
                    to="/login"
                  >
                    {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                  </Link>
                </p>
              </div>
            </>
          )}
        </div>
      </main>
      {/* Footer Component as defined in JSON (Content/Styles merged) */}
      <footer
        className={cm.cn(
          cm.w('full'),
          cm.sp('py', 8),
          cm.sp('px', 8),
          cm.flex({ direction: 'col', align: 'center', justify: 'between', gap: 4 }),
          cm.mxAuto,
          cm.bgColor('surface-secondary'),
          cm.when({ from: 'md' }).flexDirection('row'),
          cm.maxW('screen-2xl'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 6 }))}>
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
        <div className={cm.cn(cm.flex({ align: 'center', gap: 8 }))}>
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

export default ResetPassword
export { ResetPassword, ResetPassword as ResetPasswordPage }
