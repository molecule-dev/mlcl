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
  const [token] = useConsumedSearchParam('token')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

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
          <div className={cm.cn(cm.sp('p', 8), cm.when({ from: 'md' }).sp('p', 10))}>
            {success ? (
              <div className={cm.cn(cm.textCenter, cm.stack(6))}>
                <div className={cm.stack(2)}>
                  <h2
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize({ rem: 2.25 }),
                      cm.lineHeight('tight'),
                      cm.letterSpacing({ em: -0.02 }),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('resetPassword.successTitle', {}, { defaultValue: 'Password reset!' })}
                  </h2>
                  <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'resetPassword.successSubtitle',
                      {},
                      { defaultValue: 'Your password has been successfully reset.' },
                    )}
                  </p>
                </div>
                <Link
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('py', 4),
                    cm.sp('px', 6),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.textCenter,
                    cm.display('block'),
                    cm.cornerRadius('lg'),
                    'bg-login-gradient',
                    cm.textColor('white'),
                    cm.letterSpacing('wide'),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).opacity(95),
                    cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                    'login-card-shadow',
                  )}
                  to="/login"
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
              </div>
            ) : (
              <div className={cm.stack(10)}>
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
                      'resetPassword.subheading',
                      {},
                      { defaultValue: 'Enter your new password below' },
                    )}
                  </p>
                </header>
                {error && (
                  <div
                    data-mol-id="reset-password-error"
                    className={cm.cn(
                      cm.sp('p', 3),
                      cm.sp('px', 4),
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
                <form className={cm.stack(6)} onSubmit={handleSubmit}>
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
                      htmlFor="new-password"
                    >
                      {t('resetPassword.newPassword', {}, { defaultValue: 'New password' })}
                    </label>
                    <div className={cm.cn(cm.position('relative'))}>
                      <input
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
                        data-mol-id="input-new-password"
                        id="new-password"
                        name="new-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
                        autoComplete="new-password"
                        required
                      />
                      <button
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('right', 4),
                          cm.offset('top', '1/2'),
                          cm.translateY('-1/2'),
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                          cm.transition('colors'),
                        )}
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={
                          showPassword
                            ? t('common.hidePassword', {}, { defaultValue: 'Hide password' })
                            : t('common.showPassword', {}, { defaultValue: 'Show password' })
                        }
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                          data-icon="visibility"
                        >
                          {showPassword ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </div>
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
                      htmlFor="confirm-password"
                    >
                      {t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
                    </label>
                    <div className={cm.cn(cm.position('relative'))}>
                      <input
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
                        data-mol-id="input-confirm-password"
                        id="confirm-password"
                        name="confirm-password"
                        type={showConfirm ? 'text' : 'password'}
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                        placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
                        autoComplete="new-password"
                        required
                      />
                      <button
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('right', 4),
                          cm.offset('top', '1/2'),
                          cm.translateY('-1/2'),
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                          cm.transition('colors'),
                        )}
                        type="button"
                        onClick={() => setShowConfirm((s) => !s)}
                        aria-label={
                          showConfirm
                            ? t('common.hidePassword', {}, { defaultValue: 'Hide password' })
                            : t('common.showPassword', {}, { defaultValue: 'Show password' })
                        }
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                          data-icon="visibility"
                        >
                          {showConfirm ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </div>
                  <button
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('py', 4),
                      cm.sp('px', 6),
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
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
                    disabled={loading}
                  >
                    {loading
                      ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
                      : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
                  </button>
                </form>
              </div>
            )}
          </div>
          {/* Card Footer */}
          <div
            className={cm.cn(
              cm.sp('px', 8),
              cm.sp('py', 5),
              cm.textCenter,
              cm.bgColor('surface-container-low'),
            )}
          >
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              <Link
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textColor('primary-container'),
                  cm.transition('colors'),
                )}
                to="/login"
              >
                {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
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
              cm.flex({ justify: 'center', wrap: 'wrap' }),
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
            <Link
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textColor('foreground-tertiary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.when({ on: 'hover' }).textColor('sky-500'),
                cm.transition('colors'),
              )}
              to="/settings"
            >
              {t('nav.security', {}, { defaultValue: 'Security' })}
            </Link>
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
              'common.copyright',
              { year: new Date().getFullYear(), appName: APP_NAME },
              { defaultValue: '© {{year}} {{appName}} Support' },
            )}
          </p>
        </footer>
      </main>
      {/* Decoration element */}
      <div
        className={cm.cn(
          cm.w('1/3'),
          cm.h('1/3'),
          cm.roundedFull,
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.offset('right', 0),
          cm.zIndex(-10),
          cm.bgColor('primary', 5),
          cm.blur({ px: 120 }),
          cm.translateX('1/2'),
          cm.translateY('-1/2'),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.w('1/4'),
          cm.h('1/4'),
          cm.roundedFull,
          cm.position('fixed'),
          cm.offset('bottom', 0),
          cm.offset('left', 0),
          cm.zIndex(-10),
          cm.bgColor('secondary', 5),
          cm.blur({ px: 100 }),
          cm.translateX('-1/3'),
          cm.translateY('1/3'),
        )}
      ></div>
    </div>
  )
}

export default ResetPassword
export { ResetPassword, ResetPassword as ResetPasswordPage }
