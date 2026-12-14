import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'
import { AuthAsidePanel } from '../components/AuthAsidePanel.js'
import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { Footer } from '../components/Footer.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

const submitGradient = `linear-gradient(135deg, ${BRAND_COLOR}, #3b82f6)`

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, navigate])
  const { status, error, signup } = useSignup()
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
  const [showPassword, setShowPassword] = useState(false)

  const isSigningUp = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await signup({ email, password, name: name || undefined })
      clearAuthForm()
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // Error tracked in hook state — error prop surfaces it to the UI
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.position('relative'),
        cm.bgColor('background'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.offset('right', 0),
          cm.zIndex(-10),
          cm.w('1/3'),
          cm.h('1/3'),
          cm.cornerRadius('full'),
          cm.blur({ px: 120 }),
          cm.translateX('1/3'),
          cm.translateY('-1/3'),
          cm.pointerEvents('none'),
        )}
        style={{ background: `${BRAND_COLOR}1a` }}
      />
      <div
        className={cm.cn(
          cm.position('fixed'),
          cm.offset('bottom', 0),
          cm.offset('left', 0),
          cm.zIndex(-10),
          cm.w('1/4'),
          cm.h('1/4'),
          cm.cornerRadius('full'),
          cm.blur({ px: 100 }),
          cm.translateX('-1/3'),
          cm.translateY('1/3'),
          cm.pointerEvents('none'),
        )}
        style={{ background: `${BRAND_COLOR}1a` }}
      />

      <main
        className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.flex1, cm.sp('p', 6))}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <AuthAsidePanel
            eyebrowKey="auth.aside.eyebrow"
            eyebrowDefault="IRS 170(f)(8) & SOC-2 compliant platform"
            headlineKey="signup.aside.headline"
            headlineDefault="Start cultivating deeper donor relationships today."
          />
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xl' }),
              cm.sp('p', 10),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 10),
            )}
          >
            <AuthBrandHeader />

            <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(1))}>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.fontFamily('display'),
                )}
              >
                {t('signup.formHeading', {}, { defaultValue: 'Create your nonprofit account' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'signup.formSubheading',
                  {},
                  {
                    defaultValue:
                      '14-day free trial — set up your stewardship workspace in under 3 minutes.',
                  },
                )}
              </p>
            </div>

            <form
              className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(5))}
              onSubmit={handleSubmit}
            >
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
                  {t('signup.nameLabel', {}, { defaultValue: 'NAME' })}
                </label>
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
                  type="text"
                  autoComplete="name"
                  placeholder={t('auth.signup.name', {}, { defaultValue: 'Your name' })}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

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
                  type="email"
                  autoComplete="email"
                  required
                  placeholder={t(
                    'signup.emailPlaceholder',
                    {},
                    { defaultValue: 'fundraiser@givingly.org' },
                  )}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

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
                <div className={cm.position('relative')}>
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
                      cm.sp('pr', 12),
                    )}
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    placeholder={t(
                      'common.atLeast8Characters',
                      {},
                      { defaultValue: 'At least 8 characters' },
                    )}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword
                        ? t('signup.hidePassword', {}, { defaultValue: 'Hide password' })
                        : t('signup.showPassword', {}, { defaultValue: 'Show password' })
                    }
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('right', 4),
                      cm.offset('top', '1/2'),
                      cm.translateY('-1/2'),
                      cm.textColor('outline'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    <span className="material-symbols-outlined">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              {error && (
                <div
                  data-mol-id="signup-error"
                  role="alert"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.textCenter,
                    cm.bgColor('error-container'),
                    cm.textColor('on-error-container'),
                    cm.cornerRadius('xl'),
                  )}
                >
                  {error.message}
                </div>
              )}

              <button
                type="submit"
                disabled={isSigningUp}
                className={cm.cn(
                  cm.sp('py', 4),
                  cm.sp('mt', 2),
                  cm.textSize('base'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('xl'),
                  cm.textColor('white'),
                  cm.fontFamily('headline'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
                style={{ background: submitGradient }}
              >
                {isSigningUp
                  ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
                  : t('signup.submit', {}, { defaultValue: 'Create Account' })}
              </button>
            </form>

            <OAuthButtons />
          </div>

          <footer className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('auth.login.alreadyHaveAccount', {}, { defaultValue: 'Already have an account?' })}{' '}
              <Link
                to="/login"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.decorationThickness(2),
                  cm.underlineOffset(4),
                  cm.sp('ml', 1),
                )}
                style={{ color: BRAND_COLOR }}
              >
                {t('signup.signIn', {}, { defaultValue: 'Sign In' })}
              </Link>
            </p>
          </footer>
        </div>
      </main>
      <Footer />
    </div>
  )
}
