// Phase 1 — derived copy from Login (same stitch: design-lms-login.html).
// Phase 4 wires it to this screen's own auth flow.
// Do not hand-edit; Phase 2 will extract sections one at a time.
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useAuth, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
function Signup() {
  const cm = getClassMap()
  const { register } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, navigate])
  // Cross-view auth form persistence via the shared @molecule hook: the
  // non-secret identity fields (email, name) are shared across the auth
  // views (Login/Signup/Forgot/Reset) and cleared on success. Secrets
  // (password) are deliberately kept in LOCAL state, never shared — see
  // useAuthFormState's docs for the rationale.
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const name = authFormFields.name ?? ''
  const setName = (value: string): void => setAuthFormField('name', value)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await register({ name, email, password })
      clearAuthForm()
      navigate('/dashboard')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('signup.signupFailed', {}, { defaultValue: 'Signup failed' }),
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
      {/* Shell Suppression: This is a focused signup page, so TopNavBar/SideNav are excluded as per Shell Visibility & Relevance */}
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
              id="signup-heading"
            >
              {t('auth.signup.createYourAccount', {}, { defaultValue: 'Create your account' })}
            </h2>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('signup.subtitle', {}, { defaultValue: 'Sign up to start your learning journey' })}
            </p>
          </div>
          {/* Form */}
          {error && (
            <div
              className={cm.cn(
                cm.sp('mb', 4),
                cm.sp('p', 3),
                cm.textCenter,
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('error-container'),
                cm.textColor('on-error-container'),
              )}
              role="alert"
            >
              {error}
            </div>
          )}
          <form className={cm.stack(6)} aria-labelledby="signup-heading" onSubmit={handleSubmit}>
            {/* Name Field */}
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
                htmlFor="name"
              >
                {t('signup.fullNameLabel', {}, { defaultValue: 'FULL NAME' })}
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
                  id="name"
                  name="name"
                  placeholder={t(
                    'signup.fullNamePlaceholder',
                    {},
                    { defaultValue: 'Enter your name' },
                  )}
                  required={true}
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>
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
                {t('signup.emailLabel', {}, { defaultValue: 'EMAIL' })}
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
                    'signup.emailPlaceholder',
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
            {/* Password Field */}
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
                {t('signup.passwordLabel', {}, { defaultValue: 'PASSWORD' })}
              </label>
              <div className={cm.cn(cm.position('relative'))}>
                <input
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('py', 4),
                    cm.sp('px', 5),
                    cm.sp('pr', 12),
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
                  id="password"
                  name="password"
                  placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
                  required={true}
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
                    cm.textColor('outline'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                  type="button"
                  aria-label={
                    showPassword
                      ? t('signup.hidePassword', {}, { defaultValue: 'Hide password' })
                      : t('signup.showPassword', {}, { defaultValue: 'Show password' })
                  }
                  onClick={() => setShowPassword((p) => !p)}
                >
                  <span className={cm.cn('material-symbols-outlined')}>
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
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
              )}
              type="submit"
              disabled={loading}
              aria-busy={loading}
            >
              <span>
                {loading
                  ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
                  : t('signup.submit', {}, { defaultValue: 'Sign Up' })}
              </span>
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
            </button>
          </form>
          {/* Secondary Action */}
          <div className={cm.cn(cm.sp('mt', 10), cm.textCenter)}>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('auth.login.alreadyHaveAccount', {}, { defaultValue: 'Already have an account?' })}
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
        </div>
      </main>
      {/* Footer Component as defined in JSON (Content/Styles merged) */}
      <footer
        className={cm.cn(
          cm.w('full'),
          cm.sp('py', 8),
          cm.sp('px', 8),
          cm.mxAuto,
          cm.flex({ direction: 'col', align: 'center', justify: 'between', gap: 4 }),
          cm.bgColor('surface-secondary'),
          cm.when({ from: 'md' }).flexDirection('row'),
          cm.maxW('screen-2xl'),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 6 })}>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('foreground-secondary'),
              cm.fontFamily('Inter'),
            )}
          >
            {t(
              'signup.copyright',
              { year: new Date().getFullYear(), appName: APP_NAME },
              { defaultValue: '© {{year}} {{appName}} LMS. The Digital Curator.' },
            )}
          </span>
        </div>
        <div className={cm.flex({ align: 'center', gap: 8 })}>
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
            {t('common.contactSupport', {}, { defaultValue: 'Contact Support' })}
          </Link>
        </div>
      </footer>
    </div>
  )
}

export default Signup
export { Signup, Signup as SignupPage }
