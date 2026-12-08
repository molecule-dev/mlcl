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

  if (sent)
    return (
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
          data-mol-id="forgot-sent"
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center' }),
            cm.sp('p', 8),
            cm.w('full'),
            cm.maxW({ px: 440 }),
            'glass-card ambient-glow',
            cm.cornerRadius('lg'),
            cm.when({ from: 'md' }).sp('p', 10),
          )}
        >
          <p
            role="status"
            className={cm.cn(cm.textCenter, cm.sp('mb', 6), cm.textColor('on-surface-variant'))}
          >
            {t('forgotPassword.sent', {}, { defaultValue: 'Check your email for a reset link.' })}
          </p>
          <Link
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('tertiary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.transition('all'),
            )}
            to="/login"
          >
            {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
          </Link>
        </div>
      </main>
    )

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
            cm.flex({ direction: 'col', align: 'center' }),
            cm.sp('p', 8),
            cm.w('full'),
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
              {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
            </h1>
            <p className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-surface-variant'))}>
              {t(
                'forgotPassword.subtitle',
                {},
                { defaultValue: "Enter your email and we'll send you a reset link." },
              )}
            </p>
          </div>
          {/* Form */}
          <form className={cm.cn(cm.w('full'), cm.stack(6))} onSubmit={handleSubmit}>
            {/* Email Field */}
            <div className={cm.stack(2)}>
              <label
                htmlFor="forgot-email"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.sp('ml', 1),
                  cm.display('block'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('forgotPassword.emailLabel', {}, { defaultValue: 'Email Address' })}
              </label>
              <div className={cm.cn(cm.position('relative'))}>
                <input
                  id="forgot-email"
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
                  placeholder={t(
                    'auth.passwordPlaceholderNameCompany',
                    {},
                    { defaultValue: 'name@company.com' },
                  )}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  aria-invalid={!!error}
                />
              </div>
            </div>
            {/* CTA Button */}
            {error && (
              <div
                role="alert"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textCenter,
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.roundedFull,
                  cm.bgColor('error-container'),
                  cm.textColor('on-error-container'),
                )}
              >
                {error}
              </div>
            )}
            <button
              className={cm.cn(
                cm.w('full'),
                cm.sp('py', 4),
                cm.sp('px', 6),
                cm.roundedFull,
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
                cm.when({ on: 'disabled' }).opacity(60),
              )}
              type="submit"
              disabled={loading}
            >
              {t('auth.forgotPassword.sendResetLink', {}, { defaultValue: 'Send reset link' })}
            </button>
          </form>
          {/* Footer Link */}
          <p
            className={cm.cn(
              cm.sp('mt', 10),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('forgotPassword.rememberPassword', {}, { defaultValue: 'Remember your password?' })}{' '}
            <Link
              className={cm.cn(
                cm.textColor('primary'),
                cm.fontWeight('bold'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.underlineOffset(4),
                cm.sp('ml', 1),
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
            cm.sp('px', 8),
            cm.sp('py', 8),
            cm.mxAuto,
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.w('full'),
            cm.maxW('7xl'),
            cm.gap(4),
          )}
        >
          <div
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('cyan-700'),
              cm.when({ dark: true }).textColor('cyan-400'),
              cm.fontFamily('Inter'),
              cm.letterSpacing('normal'),
            )}
          >
            {t(
              'forgotPassword.copyright',
              { year: new Date().getFullYear(), appName: APP_NAME },
              { defaultValue: '© {{year}} {{appName}} AI. Built for the cognitive atmosphere.' },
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
              {t('common.helpCenter', {}, { defaultValue: 'Help Center' })}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default ForgotPassword
export { ForgotPassword, ForgotPassword as ForgotPasswordPage }
