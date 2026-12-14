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
  const legalLinkClass = cm.cn(
    cm.textSize({ px: 10 }),
    cm.fontWeight('bold'),
    cm.textColor('foreground-tertiary'),
    cm.textTransform('uppercase'),
    cm.letterSpacing('widest'),
    cm.when({ on: 'hover' }).textColor('sky-500'),
    cm.transition('colors'),
  )
  const { register } = useAuth()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/explore', { replace: true })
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
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [oauthHint, setOauthHint] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await register({ email, password })
      clearAuthForm()
      // Land in the app, not back on the public landing — a resident who
      // just signed up wants the community map, not the marketing page
      // (fleet convention: every app's signup routes to its main screen).
      navigate('/explore')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('signup.error', {}, { defaultValue: 'Signup failed' }),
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
          cm.maxW('[440px]'),
          cm.stack(10),
          cm.enter(),
          cm.duration(700),
        )}
      >
        {/* Logo Area */}
        <div className={cm.cn(cm.flex({ direction: 'col', align: 'center' }))}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(12),
              cm.h(12),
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
            {t('app.name', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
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
                {t('auth.signup.createYourAccount', {}, { defaultValue: 'Create your account' })}
              </h2>
              <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
                {t('signup.subheading', {}, { defaultValue: 'Join your Riverton neighbors' })}
              </p>
            </header>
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
                data-mol-id="signup-error"
              >
                {error}
              </div>
            )}
            {oauthHint && (
              <div
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.textCenter,
                  cm.bgColor('surface-container-high'),
                  cm.textColor('on-surface-variant'),
                  cm.cornerRadius('lg'),
                )}
                role="status"
              >
                {oauthHint}
              </div>
            )}
            <form onSubmit={handleSubmit} className={cm.stack(6)}>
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
              {/* Password Field */}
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
                  htmlFor="password"
                >
                  {t('auth.login.password', {}, { defaultValue: 'Password' })}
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
                    id="password"
                    name="password"
                    placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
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
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword
                        ? t('signup.hidePassword', {}, { defaultValue: 'Hide password' })
                        : t('signup.showPassword', {}, { defaultValue: 'Show password' })
                    }
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                      data-icon={showPassword ? 'visibility_off' : 'visibility'}
                    >
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>
              {/* Sign In Button */}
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
                  ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
                  : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
              </button>
            </form>
            {/* Divider */}
            <div className={cm.cn(cm.position('relative'))}>
              <div
                aria-hidden="true"
                className={cm.cn(
                  cm.flex({ align: 'center' }),
                  cm.position('absolute'),
                  cm.inset(0),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w('full'),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('surface-container-high'),
                  )}
                ></div>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ justify: 'center' }),
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.position('relative'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('outline'),
                  )}
                >
                  {t('signup.orContinueWith', {}, { defaultValue: 'or continue with' })}
                </span>
              </div>
            </div>
            {/* Social Logins */}
            <div className={cm.grid({ cols: 3, gap: 'md' })}>
              <button
                type="button"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.sp('py', 3),
                  cm.sp('px', 4),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-high'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-variant'),
                  cm.transition('colors'),
                  'group',
                )}
                aria-label={t(
                  'signup.continueWithGoogle',
                  {},
                  { defaultValue: 'Continue with Google' },
                )}
                onClick={() =>
                  setOauthHint(
                    t(
                      'demo.actionNotWired',
                      {},
                      { defaultValue: 'Not available in this demo preview.' },
                    ),
                  )
                }
              >
                <span
                  className={cm.cn(
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                  )}
                >
                  <OAuthProviderLogo provider="google" size={22} ariaLabel="" />
                </span>
              </button>
              <button
                type="button"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.sp('py', 3),
                  cm.sp('px', 4),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-high'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-variant'),
                  cm.transition('colors'),
                  'group',
                )}
                aria-label={t(
                  'signup.continueWithGitHub',
                  {},
                  { defaultValue: 'Continue with GitHub' },
                )}
                onClick={() =>
                  setOauthHint(
                    t(
                      'demo.actionNotWired',
                      {},
                      { defaultValue: 'Not available in this demo preview.' },
                    ),
                  )
                }
              >
                <span
                  className={cm.cn(
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                  )}
                >
                  <OAuthProviderLogo provider="github" size={22} ariaLabel="" />
                </span>
              </button>
              <button
                type="button"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.sp('py', 3),
                  cm.sp('px', 4),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-high'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-variant'),
                  cm.transition('colors'),
                  'group',
                )}
                aria-label={t('signup.continueWithSSO', {}, { defaultValue: 'Continue with SSO' })}
                onClick={() =>
                  setOauthHint(
                    t(
                      'demo.actionNotWired',
                      {},
                      { defaultValue: 'Not available in this demo preview.' },
                    ),
                  )
                }
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 22 }),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                  )}
                  data-icon="hub"
                >
                  hub
                </span>
              </button>
            </div>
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
              {t('auth.login.alreadyHaveAccount', {}, { defaultValue: 'Already have an account?' })}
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
              'signup.copyright',
              { year: new Date().getFullYear(), appName: APP_NAME },
              { defaultValue: '© {{year}} {{appName}}' },
            )}
          </p>
        </footer>
      </main>
      {/* Decoration element */}
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.w('1/3'),
          cm.h('1/3'),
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
          cm.roundedFull,
          cm.w('1/4'),
          cm.h('1/4'),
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

export default Signup
export { Signup, Signup as SignupPage }
