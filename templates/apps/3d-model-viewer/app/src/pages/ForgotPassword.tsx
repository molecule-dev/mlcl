import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { loadContent } from '../config.js'
function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const inputCls = cm.cn(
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
  )
  // Cross-view auth form persistence — the email typed here carries to
  // Reset Password (and back to Login/Signup). NOT cleared on submit so it
  // survives the navigation to the reset view.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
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
          : t('forgotPassword.error', {}, { defaultValue: 'Could not send reset email' }),
      )
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <div
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.w('full'),
          cm.minH('screen'),
          cm.gradientDirection('br'),
          cm.gradientFrom('surface'),
          cm.gradientVia('surface-container-low'),
          cm.gradientTo('primary-container', 20),
          cm.fontFamily('body'),
          cm.textColor('on-surface'),
          cm.antialiased,
          cm.overflow('hidden'),
        )}
      >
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
              cm.sp('p', 10),
              cm.w('full'),
              'glass-card',
              cm.maxW({ px: 440 }),
              cm.cornerRadius({ px: 12 }),
            )}
          >
            <div className={cm.cn(cm.textCenter, cm.sp('mb', 8), cm.w('full'))}>
              <h1
                className={cm.cn(
                  cm.flex({ justify: 'center' }),
                  cm.sp('mb', 2),
                  cm.fontFamily('headline'),
                  cm.fontWeight('black'),
                  cm.textColor('primary'),
                  cm.letterSpacing('tighter'),
                )}
              >
                <BrandWordmark as="span" size="lg" />
              </h1>
            </div>
            <p
              data-mol-id="forgot-sent"
              className={cm.cn(
                cm.textCenter,
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('forgotPassword.sent', {}, { defaultValue: 'Check your email for a reset link.' })}
            </p>
            <Link
              className={cm.cn(
                cm.sp('mt', 6),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textColor('primary-container'),
                cm.transition('colors'),
                cm.textSize('sm'),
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
        cm.flex({ direction: 'col' }),
        cm.w('full'),
        cm.minH('screen'),
        cm.gradientDirection('br'),
        cm.gradientFrom('surface'),
        cm.gradientVia('surface-container-low'),
        cm.gradientTo('primary-container', 20),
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
            cm.sp('p', 10),
            cm.w('full'),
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
              {t('forgotPassword.title', {}, { defaultValue: 'Reset Password' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontFamily('body'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'forgotPassword.subtitle',
                {},
                { defaultValue: 'Enter your email to receive a reset link' },
              )}
            </p>
          </div>
          {/* Form */}
          <form className={cm.cn(cm.w('full'), cm.stack(5))} onSubmit={handleSubmit}>
            {/* Email */}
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
                htmlFor="email"
              >
                {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
              </label>
              <div className={cm.position('relative')}>
                <input
                  autoComplete="email"
                  className={inputCls}
                  id="email"
                  name="email"
                  required={true}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
            {error && (
              <p
                role="alert"
                className={cm.textSize('xs')}
                style={{ color: 'var(--color-error, #ef4444)' }}
              >
                {error}
              </p>
            )}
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
                  ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                  : t('forgotPassword.submit', {}, { defaultValue: 'Send Reset Link' })}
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
              {t('forgotPassword.backToSignIn', {}, { defaultValue: 'Back to Sign In' })}
            </Link>
          </p>
        </div>
      </main>
      {/* Footer Component */}
      <footer
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.sp('px', 8),
          cm.sp('py', 6),
          cm.w('full'),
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
          <span className={cm.cn(cm.textColor('on-surface-variant'), cm.transition('colors'))}>
            {t('footer.systemStatus', {}, { defaultValue: 'System Status' })}
          </span>
        </div>
      </footer>
    </div>
  )
}

export default ForgotPassword
export { ForgotPassword, ForgotPassword as ForgotPasswordPage }
