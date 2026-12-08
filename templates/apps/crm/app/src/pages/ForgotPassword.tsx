import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLegalModals } from '@molecule/app-legal-pages-react'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'

function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { openPrivacy, openTerms, modals } = useLegalModals({
    appName: APP_NAME,
    loadContent,
  })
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
          : t('forgotPassword.sendError', {}, { defaultValue: 'Could not send reset email' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      {/* Hero Background Texture (Subtle Architectural Detail) */}
      <div className={cm.fv315d7cc2}>
        <div
          className={cm.cn(
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('top', { percent: -10 }),
            cm.offset('left', { percent: -10 }),
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.bgColor('primary-fixed', 20),
            cm.blur({ px: 120 }),
          )}
        ></div>
        <div
          className={cm.cn(
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('bottom', { percent: -10 }),
            cm.offset('right', { percent: -10 }),
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.bgColor('secondary-container', 30),
            cm.blur({ px: 120 }),
          )}
        ></div>
      </div>
      <main
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 10),
          cm.w('full'),
          cm.maxW('md'),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        {/* Main Login Card */}
        <div
          className={cm.cn(
            cm.sp('p', 8),
            cm.bgColor('surface-container-lowest', 80),
            cm.backdropBlur('xl'),
            cm.cornerRadius('xl'),
            cm.when({ from: 'md' }).sp('p', 12),
            cm.shadow({ x: 0, y: 20, blur: 40, color: { rgb: [26, 27, 32], alpha: 0.06 } }),
          )}
        >
          {/* Brand Identity */}
          <div className={cm.cn(cm.flex({ direction: 'col', align: 'center' }), cm.sp('mb', 10))}>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(12),
                cm.h(12),
                cm.sp('mb', 6),
                'architect-gradient',
                cm.cornerRadius('xl'),
                cm.shadow('lg'),
                cm.shadowColor('primary', 20),
              )}
            >
              <span
                className={cm.cn(cm.textSize('3xl'), cm.iconGlyphFont, cm.textColor('white'))}
                data-icon="architecture"
              >
                architecture
              </span>
            </div>
            <h1
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.fontFamily('headline'),
                cm.textTransform('uppercase'),
              )}
            >
              {t('common.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 2),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.letterSpacing('wide'),
              )}
            >
              {t('app.tagline', {}, { defaultValue: 'PRECISION ARCHITECTED DATA' })}
            </p>
          </div>
          {sent ? (
            <div data-mol-id="forgot-sent" className={cm.textCenter}>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mb', 6),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'common.weSentAPasswordResetLink',
                  { email },
                  { defaultValue: 'We sent a password reset link to {{email}}.' },
                )}
              </p>
              <Link className={cm.fva7be000c} to="/login">
                {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
              </Link>
            </div>
          ) : (
            <>
              {error && (
                <div
                  data-mol-id="forgot-password-error"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('xs'),
                    cm.textCenter,
                    cm.sp('mb', 4),
                    cm.bgColor('error-container'),
                    cm.textColor('on-error-container'),
                    cm.cornerRadius('xl'),
                  )}
                >
                  {error}
                </div>
              )}
              <form className={cm.stack(8)} onSubmit={handleSubmit}>
                <div className={cm.stack(6)}>
                  {/* Email Field */}
                  <div className={cm.fvdef3facc}>
                    <label
                      className={cm.cn(
                        cm.sp('mb', 2),
                        cm.sp('px', 1),
                        cm.fontWeight('bold'),
                        cm.display('block'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing({ em: 0.05 }),
                        cm.textColor('on-surface-variant'),
                      )}
                      htmlFor="email"
                    >
                      {t('forgotPassword.email', {}, { defaultValue: 'Email Address' })}
                    </label>
                    <div className={cm.fvd683bc2b}>
                      <input
                        className={cm.cn(
                          cm.w('full'),
                          cm.sp('px', 4),
                          cm.sp('py', 4),
                          cm.textSize('sm'),
                          cm.bgColor('surface-container-lowest'),
                          'ghost-border',
                          cm.cornerRadius('xl'),
                          cm.textColor('on-surface'),
                          cm.when({ part: 'placeholder' }).textColor('outline', 50),
                          cm.transition('all'),
                          cm.duration(300),
                          cm.when({ on: 'focus' }).ring(0),
                          cm.when({ on: 'focus' }).borderColor('primary'),
                          cm.borderColor('transparent'),
                          cm.outline('none'),
                          cm.ring(0),
                          cm.appearance,
                        )}
                        id="email"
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
                      <div className={cm.fv0a84f876}></div>
                    </div>
                  </div>
                </div>
                {/* Action Button */}
                <button
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('py', 4),
                    cm.fontWeight('bold'),
                    'architect-gradient',
                    cm.textColor('white'),
                    cm.cornerRadius('xl'),
                    cm.shadow('lg'),
                    cm.shadowColor('primary', 10),
                    cm.when({ on: 'hover' }).shadowColor('primary', 20),
                    cm.transition('all'),
                    cm.duration(300),
                    cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                    cm.letterSpacing('tight'),
                  )}
                  type="submit"
                  disabled={loading}
                >
                  {loading
                    ? t('forgotPassword.sending', {}, { defaultValue: 'Sending...' })
                    : t('forgotPassword.submit', {}, { defaultValue: 'Send Reset Link' })}
                </button>
              </form>
            </>
          )}
          {/* Bottom Redirect */}
          <div className={cm.cn(cm.sp('mt', 10), cm.textCenter)}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'forgotPassword.rememberPassword',
                {},
                { defaultValue: 'Remember your password?' },
              )}{' '}
              <Link className={cm.fv5e9a3b86} to="/login">
                {t('common.signIn', {}, { defaultValue: 'Sign In' })}
              </Link>
            </p>
          </div>
        </div>
        {/* Secondary Meta Links */}
        <div className={cm.cn(cm.sp('mt', 6), cm.flex({ justify: 'center' }), cm.gap(6))}>
          {/* Decorative brand label (matches Login/Signup) — not a link; it
              previously opened the Terms modal, which was misleading */}
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('outline'),
            )}
          >
            {t('nav.security', {}, { defaultValue: 'Security' })}
          </span>
          <button type="button" className={cm.fv8b754ad1} onClick={openPrivacy}>
            {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
          </button>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('outline'),
            )}
            title={t('forgotPassword.versionHint', {}, { defaultValue: 'App version' })}
          >
            v2.4.0
          </span>
        </div>
      </main>
      {/* Shared Component: Footer */}
      <footer className={cm.cn(cm.w('full'), cm.sp('py', 6), cm.sp('mt', 'auto'))}>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'between' }),
            cm.sp('px', 8),
            cm.w('full'),
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.sp('mb', 4),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('foreground-tertiary'),
              cm.fontFamily('Inter'),
              cm.when({ from: 'md' }).sp('mb', 0),
            )}
          >
            {t(
              'footer.copyright',
              { year: new Date().getFullYear(), appName: APP_NAME },
              { defaultValue: '© {{year}} {{appName}}. Precision Architected.' },
            )}
          </span>
          <div className={cm.cn(cm.flex({}), cm.gap(8))}>
            <button type="button" className={cm.fv64c8657e} onClick={openPrivacy}>
              {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
            </button>
            <button type="button" className={cm.fv64c8657e} onClick={openTerms}>
              {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
            </button>
            {/* Decorative brand label (matches Signup's footer) — not a link */}
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('foreground-tertiary'),
                cm.fontFamily('Inter'),
              )}
            >
              {t('nav.security', {}, { defaultValue: 'Security' })}
            </span>
          </div>
        </div>
      </footer>
      {modals}
    </div>
  )
}

export default ForgotPassword
export { ForgotPassword, ForgotPassword as ForgotPasswordPage }
