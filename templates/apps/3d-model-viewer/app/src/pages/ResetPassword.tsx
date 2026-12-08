import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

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
  const navigate = useNavigate()
  const [token] = useConsumedSearchParam('token')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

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
    if (password.length < 8) {
      setError(
        t(
          'resetPassword.tooShort',
          { min: 8 },
          { defaultValue: 'Password must be at least {{min}} characters' },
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
          : t('resetPassword.failed', {}, { defaultValue: 'Reset failed' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.w('full'),
        'bg-mesh-gradient',
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.overflow('hidden'),
      )}
    >
      {/* Top Navigation Suppressed: Transactional Screen (Login) */}
      {/* Main Canvas */}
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
            cm.flex({ direction: 'col', align: 'center' }),
            cm.w('full'),
            cm.sp('p', 10),
            'glass-card',
            cm.maxW({ px: 440 }),
            cm.cornerRadius({ px: 12 }),
          )}
        >
          {/* Header */}
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 8), cm.w('full'))}>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.sp('mb', 2),
                cm.fontFamily('headline'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('resetPassword.title', {}, { defaultValue: 'Set New Password' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontFamily('body'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'resetPassword.subtitle',
                {},
                { defaultValue: 'Choose a strong password for your studio account' },
              )}
            </p>
          </div>
          {/* Form */}
          <form className={cm.cn(cm.w('full'), cm.stack(5))} onSubmit={handleSubmit}>
            {error && (
              <div
                role="alert"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.cornerRadius({ px: 12 }),
                  cm.bgColor('error-container', 20),
                  cm.textColor('error'),
                  cm.ring(1),
                  cm.ringInset,
                  cm.ringColor('error', 20),
                )}
              >
                {error}
              </div>
            )}
            {/* New Password */}
            <div className={cm.stack(1)}>
              <label
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.display('block'),
                  cm.fontFamily('label'),
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.05 }),
                  cm.textColor('on-surface-variant'),
                )}
                htmlFor="password"
              >
                {t(
                  'settings.changePasswordModal.newPassword',
                  {},
                  { defaultValue: 'New Password' },
                )}
              </label>
              <div className={cm.position('relative')}>
                <input
                  autoComplete="new-password"
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('py', 3),
                    cm.sp('px', 4),
                    cm.display('block'),
                    cm.cornerRadius({ px: 12 }),
                    cm.borderWidth(0),
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface'),
                    cm.shadow('sm'),
                    cm.ring(1),
                    cm.ringInset,
                    cm.ringColor('outline-variant', 20),
                    cm.when({ part: 'placeholder' }).textColor('outline'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringInset,
                    cm.when({ on: 'focus' }).ringColor('primary'),
                    cm.when({ from: 'sm' }).textSize('sm'),
                    cm.when({ from: 'sm' }).lineHeight(6),
                    cm.transition('all'),
                    cm.duration(200),
                  )}
                  id="password"
                  name="password"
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
            {/* Confirm Password */}
            <div className={cm.stack(1)}>
              <label
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.display('block'),
                  cm.fontFamily('label'),
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.05 }),
                  cm.textColor('on-surface-variant'),
                )}
                htmlFor="confirm"
              >
                {t('resetPassword.confirmPassword', {}, { defaultValue: 'Confirm Password' })}
              </label>
              <div className={cm.position('relative')}>
                <input
                  autoComplete="new-password"
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('py', 3),
                    cm.sp('px', 4),
                    cm.display('block'),
                    cm.cornerRadius({ px: 12 }),
                    cm.borderWidth(0),
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface'),
                    cm.shadow('sm'),
                    cm.ring(1),
                    cm.ringInset,
                    cm.ringColor('outline-variant', 20),
                    cm.when({ part: 'placeholder' }).textColor('outline'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringInset,
                    cm.when({ on: 'focus' }).ringColor('primary'),
                    cm.when({ from: 'sm' }).textSize('sm'),
                    cm.when({ from: 'sm' }).lineHeight(6),
                    cm.transition('all'),
                    cm.duration(200),
                  )}
                  id="confirm"
                  name="confirm"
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
            {/* Submit Button */}
            <div className={cm.sp('pt', 2)}>
              <button
                className={cm.cn(
                  cm.flex({ justify: 'center' }),
                  cm.w('full'),
                  cm.sp('py', 3),
                  cm.sp('px', 4),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  'btn-gradient',
                  cm.cornerRadius({ px: 12 }),
                  cm.textColor('on-primary'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.when({ on: 'focus-visible' }).outline(),
                  cm.when({ on: 'focus-visible' }).outline(2),
                  cm.when({ on: 'focus-visible' }).outlineOffset(2),
                  cm.when({ on: 'focus-visible' }).outlineColor('primary'),
                  cm.transition('all'),
                  cm.duration(200),
                  cm
                    .when({ on: 'hover' })
                    .shadow({ x: 0, y: 8, blur: 32, color: { rgb: [26, 26, 46], alpha: 0.12 } }),
                  cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                )}
                type="submit"
                disabled={loading}
              >
                {loading
                  ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
                  : t('resetPassword.submit', {}, { defaultValue: 'Reset Password' })}
              </button>
            </div>
          </form>
          {/* Footer Link */}
          <p
            className={cm.cn(
              cm.sp('mt', 8),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <Link
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textColor('primary-container'),
                cm.transition('colors'),
              )}
              to="/login"
            >
              {t('resetPassword.backToSignIn', {}, { defaultValue: 'Back to Sign In' })}
            </Link>
          </p>
        </div>
      </main>
      {/* Footer Component */}
      <footer
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.w('full'),
          cm.sp('px', 8),
          cm.sp('py', 6),
          cm.fontWeight('medium'),
          cm.position('fixed'),
          cm.offset('bottom', 0),
          cm.opacity(60),
          cm.bgColor('transparent'),
          cm.textColor('primary'),
          cm.fontFamily('Inter'),
          cm.textSize({ px: 11 }),
          cm.textTransform('uppercase'),
          cm.letterSpacing({ em: 0.05 }),
          cm.zIndex(10),
          cm.pointerEvents('none'),
        )}
      >
        <div>
          {t(
            'footer.copyright',
            { year: new Date().getFullYear(), appName: APP_NAME },
            { defaultValue: '© {{year}} {{appName}} Visualization. Precision Crafted.' },
          )}
        </div>
        <div className={cm.cn(cm.flex({ gap: 6 }), cm.pointerEvents('auto'))}>
          <LegalModalLinks
            linkClassName={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
            appName={APP_NAME}
            loadContent={loadContent}
            privacyLabel={t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
            termsLabel={t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
          />
        </div>
      </footer>
    </div>
  )
}

export default ResetPassword
export { ResetPassword, ResetPassword as ResetPasswordPage }
