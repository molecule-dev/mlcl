import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { loadContent } from '../config.js'
function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [token] = useConsumedSearchParam('token')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!token) {
      setError(
        t(
          'resetPassword.invalidLinkError',
          {},
          { defaultValue: 'Invalid or expired reset link. Please request a new one.' },
        ),
      )
      return
    }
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
    if (password.length < 8) {
      setError(
        t(
          'resetPassword.passwordTooShortError',
          {},
          { defaultValue: 'Password must be at least 8 characters' },
        ),
      )
      return
    }
    setLoading(true)
    setError(null)
    try {
      await http.post('/api/users/reset-password', { token, password })
      navigate('/login')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('resetPassword.resetFailedError', {}, { defaultValue: 'Reset failed' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.bgColor('surface'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.minH('screen'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      {/* Background Decorative Orbs (The "Neural Nodes") */}
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('top', { percent: -10 }),
          cm.offset('left', { percent: -10 }),
          cm.w({ rem: 40 }),
          cm.h({ rem: 40 }),
          cm.bgColor('primary'),
          'neural-orb',
        )}
      ></div>
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('bottom', { percent: -10 }),
          cm.offset('right', { percent: -10 }),
          cm.w({ rem: 35 }),
          cm.h({ rem: 35 }),
          cm.bgColor('tertiary-container'),
          'neural-orb',
        )}
      ></div>
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('top', '1/2'),
          cm.offset('left', '1/2'),
          cm.translateX('-1/2'),
          cm.translateY('-1/2'),
          cm.w({ rem: 50 }),
          cm.h({ rem: 50 }),
          cm.bgColor('secondary-container'),
          'neural-orb',
        )}
      ></div>
      {/* Main Content */}
      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('p', 6),
          cm.flexGrow(),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div
          className={cm.cn(
            cm.w('full'),
            cm.flex({ direction: 'col', align: 'center' }),
            cm.sp('p', 8),
            cm.maxW({ px: 440 }),
            'glass-card ambient-glow',
            cm.cornerRadius('lg'),
            cm.when({ from: 'md' }).sp('p', 10),
          )}
        >
          {/* Logo Section */}
          <div className={cm.cn(cm.flex({ align: 'center' }), cm.sp('mb', 8), cm.gap(2), 'group')}>
            <BrandWordmark as="span" size="lg" />
          </div>
          {/* Header */}
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 10))}>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.sp('mb', 2),
                cm.fontFamily('headline'),
                cm.fontWeight('extrabold'),
                cm.textColor('on-background'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('resetPassword.title', {}, { defaultValue: 'Reset Password' })}
            </h1>
            <p className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-surface-variant'))}>
              {t('resetPassword.subtitle', {}, { defaultValue: 'Enter your new password below' })}
            </p>
          </div>
          {/* Form */}
          <form className={cm.cn(cm.w('full'), cm.stack(6))} onSubmit={handleSubmit}>
            {/* New Password Field */}
            <div className={cm.stack(2)}>
              <label
                htmlFor="new-password"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.sp('ml', 1),
                  cm.display('block'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'settings.changePasswordModal.newPassword',
                  {},
                  { defaultValue: 'New Password' },
                )}
              </label>
              <div className={cm.cn(cm.position('relative'))}>
                <input
                  id="new-password"
                  autoComplete="new-password"
                  aria-invalid={!!error}
                  aria-describedby="reset-error"
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('px', 4),
                    cm.bgColor('surface-container-high'),
                    cm.borderWidth(0),
                    'rounded-DEFAULT',
                    cm.sp('py', 3.5),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('outline'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary-container'),
                    cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                    cm.transition('all'),
                    cm.duration(300),
                  )}
                  placeholder="••••••••"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('right', 4),
                    cm.offset('top', '1/2'),
                    cm.translateY('-1/2'),
                    cm.textColor('outline-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                  type="button"
                  aria-label={
                    showPassword
                      ? t('resetPassword.hidePassword', {}, { defaultValue: 'Hide password' })
                      : t('resetPassword.showPassword', {}, { defaultValue: 'Show password' })
                  }
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  <span
                    className={cm.cn('material-symbols-outlined')}
                    data-icon={showPassword ? 'visibility_off' : 'visibility'}
                  >
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>
            {/* Confirm Password Field */}
            <div className={cm.stack(2)}>
              <label
                htmlFor="confirm-password"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.sp('ml', 1),
                  cm.display('block'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('resetPassword.confirmPasswordLabel', {}, { defaultValue: 'Confirm Password' })}
              </label>
              <div className={cm.cn(cm.position('relative'))}>
                <input
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('px', 4),
                    cm.bgColor('surface-container-high'),
                    cm.borderWidth(0),
                    'rounded-DEFAULT',
                    cm.sp('py', 3.5),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('outline'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary-container'),
                    cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                    cm.transition('all'),
                    cm.duration(300),
                  )}
                  id="confirm-password"
                  autoComplete="new-password"
                  aria-invalid={!!error}
                  aria-describedby="reset-error"
                  placeholder="••••••••"
                  type={showConfirm ? 'text' : 'password'}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
                <button
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('right', 4),
                    cm.offset('top', '1/2'),
                    cm.translateY('-1/2'),
                    cm.textColor('outline-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                  type="button"
                  aria-label={
                    showConfirm
                      ? t('resetPassword.hidePassword', {}, { defaultValue: 'Hide password' })
                      : t('resetPassword.showPassword', {}, { defaultValue: 'Show password' })
                  }
                  aria-pressed={showConfirm}
                  onClick={() => setShowConfirm((v) => !v)}
                >
                  <span
                    className={cm.cn('material-symbols-outlined')}
                    data-icon={showConfirm ? 'visibility_off' : 'visibility'}
                  >
                    {showConfirm ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>
            {/* CTA Button */}
            {error && (
              <p
                id="reset-error"
                role="alert"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textCenter,
                  cm.textColor('error'),
                  cm.sp('mt', -2),
                )}
              >
                {error}
              </p>
            )}
            <button
              className={cm.cn(
                cm.w('full'),
                cm.roundedFull,
                cm.sp('py', 4),
                cm.sp('px', 6),
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.sp('mt', 2),
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('white'),
                cm.shadow('lg'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                cm.transition('all'),
                cm.duration(200),
              )}
              type="submit"
              disabled={loading}
            >
              {loading
                ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
                : t('resetPassword.submit', {}, { defaultValue: 'Reset Password' })}
            </button>
          </form>
          {/* Back to Sign In */}
          <p
            className={cm.cn(
              cm.sp('mt', 10),
              cm.textSize('sm'),
              cm.textCenter,
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <Link
              className={cm.cn(
                cm.textColor('tertiary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.transition('all'),
              )}
              to="/login"
            >
              {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
            </Link>
          </p>
        </div>
      </main>
      {/* Shared Component Footer */}
      <footer className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'between' }),
            cm.w('full'),
            cm.sp('px', 8),
            cm.mxAuto,
            cm.sp('py', 8),
            cm.maxW('7xl'),
            cm.gap(4),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <div
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.fontFamily('Inter'),
              cm.letterSpacing('normal'),
            )}
          >
            {t(
              'footer.copyright',
              { year: new Date().getFullYear(), appName: APP_NAME },
              {
                defaultValue: '© {{year}} {{appName}} AI. The chatbot builder for AI-native teams.',
              },
            )}
          </div>
          <div className={cm.cn(cm.flex({}), cm.gap(6))}>
            <LegalModalLinks
              linkClassName={cm.cn(
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('indigo-600'),
                cm.when({ dark: true, on: 'hover' }).textColor('indigo-400'),
                cm.transition('colors'),
                cm.fontFamily('Inter'),
                cm.textSize('sm'),
              )}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
              termsLabel={t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
            />
            <Link
              className={cm.cn(
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('indigo-600'),
                cm.when({ dark: true, on: 'hover' }).textColor('indigo-400'),
                cm.transition('colors'),
                cm.fontFamily('Inter'),
                cm.textSize('sm'),
              )}
              to="/help"
            >
              {t('footer.helpCenter', {}, { defaultValue: 'Help Center' })}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default ResetPassword
export { ResetPassword, ResetPassword as ResetPasswordPage }
