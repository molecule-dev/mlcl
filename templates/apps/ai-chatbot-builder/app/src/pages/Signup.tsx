import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { OAuthProviderLogo } from '@molecule/app-oauth-logos-react'
import { useAuth, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { register } = useAuth()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/', { replace: true })
  }, [isAuthenticated, navigate])
  // Cross-view auth form persistence (email shared across Login/Signup/
  // Forgot/Reset, cleared on success) via the shared @molecule hook.
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [oauthMessage, setOauthMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await register({ email, password })
      clearAuthForm()
      navigate('/')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('signup.failed', {}, { defaultValue: 'Signup failed' }),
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
            cm.sp('p', 8),
            cm.flex({ direction: 'col', align: 'center' }),
            cm.w('full'),
            cm.maxW({ px: 440 }),
            'glass-card ambient-glow',
            cm.cornerRadius('lg'),
            cm.when({ from: 'md' }).sp('p', 10),
          )}
        >
          {/* Logo Section */}
          <div className={cm.cn(cm.flex({ align: 'center' }), cm.sp('mb', 8), cm.gap(2), 'group')}>
            <div
              className={cm.cn(
                cm.w(10),
                cm.h(10),
                cm.roundedFull,
                cm.flex({ align: 'center', justify: 'center' }),
                cm.gradientDirection('tr'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('white'),
                cm.shadow('lg'),
              )}
            >
              <span
                className={cm.cn(cm.textSize('2xl'), 'material-symbols-outlined')}
                data-icon="auto_awesome"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                auto_awesome
              </span>
            </div>
            <span
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.fontFamily('headline'),
                cm.letterSpacing('tight'),
                cm.textColor('primary'),
              )}
            >
              {t('common.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </span>
          </div>
          {/* Header */}
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 10))}>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.sp('mb', 2),
                cm.fontFamily('headline'),
                cm.fontWeight('extrabold'),
                cm.textColor('on-surface'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('auth.signup.createYourAccount', {}, { defaultValue: 'Create your account' })}
            </h1>
            <p className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-surface-variant'))}>
              {t('signup.subtitle', {}, { defaultValue: 'Start building your chatbot workspace' })}
            </p>
          </div>
          {/* Form */}
          <form className={cm.cn(cm.w('full'), cm.stack(6))} onSubmit={handleSubmit}>
            {/* Email Field */}
            <div className={cm.stack(2)}>
              <label
                htmlFor="signup-email"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.sp('ml', 1),
                  cm.display('block'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('common.emailLabel', {}, { defaultValue: 'Email Address' })}
              </label>
              <div className={cm.cn(cm.position('relative'))}>
                <input
                  id="signup-email"
                  className={cm.cn(
                    cm.input(),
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
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
            {/* Password Field */}
            <div className={cm.stack(2)}>
              <div
                className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('px', 1))}
              >
                <label
                  htmlFor="signup-password"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('auth.login.password', {}, { defaultValue: 'Password' })}
                </label>
              </div>
              <div className={cm.cn(cm.position('relative'))}>
                <input
                  id="signup-password"
                  className={cm.cn(
                    cm.input(),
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
                  placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  className={cm.cn(
                    cm.button(),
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
                      ? t('login.hidePassword', {}, { defaultValue: 'Hide password' })
                      : t('login.showPassword', {}, { defaultValue: 'Show password' })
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
            {/* CTA Button */}
            {error && (
              <p
                role="alert"
                data-mol-id="signup-error"
                className={cm.cn(
                  cm.textCenter,
                  cm.textSize('xs'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.bgColor('error-container'),
                  cm.textColor('on-error-container'),
                )}
              >
                {error}
              </p>
            )}
            <button
              className={cm.cn(
                cm.button(),
                cm.w('full'),
                cm.sp('px', 6),
                cm.sp('py', 4),
                cm.sp('mt', 2),
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.cornerRadius('full'),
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
                ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
                : t('signup.submit', {}, { defaultValue: 'Create Account' })}
            </button>
          </form>
          {/* Divider */}
          <div
            className={cm.cn(cm.flex({ align: 'center' }), cm.sp('my', 8), cm.w('full'), cm.gap(4))}
          >
            <div
              className={cm.cn(cm.flex1, cm.h({ px: 1 }), cm.bgColor('surface-container-highest'))}
            ></div>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('outline'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('signup.orContinueWith', {}, { defaultValue: 'or continue with' })}
            </span>
            <div
              className={cm.cn(cm.flex1, cm.h({ px: 1 }), cm.bgColor('surface-container-highest'))}
            ></div>
          </div>
          {/* Social Logins */}
          <div className={cm.cn(cm.grid({ cols: 2, gap: 'md' }), cm.w('full'))}>
            <button
              type="button"
              aria-label={t(
                'signup.continueWithGoogle',
                {},
                { defaultValue: 'Continue with Google' },
              )}
              className={cm.cn(
                cm.button(),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.gap(2),
                'rounded-DEFAULT',
                cm.bgColor('surface-container-low'),
                cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                cm.transition('colors'),
                'group',
              )}
              onClick={() =>
                setOauthMessage(
                  t(
                    'signup.oauthUnavailable',
                    {},
                    {
                      defaultValue:
                        'Social sign-in is not enabled yet. Please use email and password.',
                    },
                  ),
                )
              }
            >
              <svg
                className={cm.cn(cm.w(5), cm.h(5))}
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                aria-hidden="true"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ group: 'hover' }).textColor('on-surface'),
                )}
              >
                {t('oauth.google', {}, { defaultValue: 'Google' })}
              </span>
            </button>
            <button
              type="button"
              aria-label={t(
                'signup.continueWithGitHub',
                {},
                { defaultValue: 'Continue with GitHub' },
              )}
              className={cm.cn(
                cm.button(),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.gap(2),
                'rounded-DEFAULT',
                cm.bgColor('surface-container-low'),
                cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                cm.transition('colors'),
                'group',
              )}
              onClick={() =>
                setOauthMessage(
                  t(
                    'signup.oauthUnavailable',
                    {},
                    {
                      defaultValue:
                        'Social sign-in is not enabled yet. Please use email and password.',
                    },
                  ),
                )
              }
            >
              <OAuthProviderLogo provider="github" size={20} ariaLabel="" />
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ group: 'hover' }).textColor('on-surface'),
                )}
              >
                {t('oauth.github', {}, { defaultValue: 'GitHub' })}
              </span>
            </button>
          </div>
          {oauthMessage && (
            <p
              className={cm.cn(
                cm.sp('mt', 3),
                cm.textSize('xs'),
                cm.textCenter,
                cm.textColor('on-surface-variant'),
              )}
              data-mol-id="signup-oauth-message"
            >
              {oauthMessage}
            </p>
          )}
          {/* Footer Link */}
          <p
            className={cm.cn(
              cm.sp('mt', 10),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.login.alreadyHaveAccount', {}, { defaultValue: 'Already have an account?' })}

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
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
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
            cm.maxW('7xl'),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.w('full'),
            cm.gap(4),
          )}
        >
          <div
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('cyan-700'),
              cm.when({ dark: true }).textColor('cyan-400'),
              cm.letterSpacing('normal'),
            )}
          >
            {t(
              'signup.copyright',
              { year: 2024, appName: APP_NAME },
              { defaultValue: '© {{year}} {{appName}} AI. Built for the cognitive atmosphere.' },
            )}
          </div>
          <div className={cm.cn(cm.flex(), cm.gap(6))}>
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

export default Signup
export { Signup, Signup as SignupPage }
