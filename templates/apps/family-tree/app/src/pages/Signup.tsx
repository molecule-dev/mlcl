import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'
import { AuthAside } from '../components/AuthAside.js'
import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { Footer } from '../components/Footer.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

const submitGradient = `linear-gradient(135deg, ${BRAND_COLOR}, #14b8a6)`

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/tree', { replace: true })
  }, [isAuthenticated, navigate])
  const { status, error, signup } = useSignup()
  // Cross-view auth form persistence via the shared @molecule hook: the
  // non-secret identity fields (email, firstName, lastName) are shared across the auth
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
  const firstName = authFormFields.firstName ?? ''
  const setFirstName = (value: string): void => setAuthFormField('firstName', value)
  const lastName = authFormFields.lastName ?? ''
  const setLastName = (value: string): void => setAuthFormField('lastName', value)
  const [password, setPassword] = useState('')

  const isSigningUp = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const fullName = [firstName, lastName].filter(Boolean).join(' ').trim()
    try {
      await signup({ email, password, name: fullName || undefined })
      clearAuthForm()
      navigate('/tree', { replace: true })
    } catch (_error) {
      // error is captured in hook state — no further handling needed
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('surface-container-low'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.position('relative'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('fixed'),
          cm.inset(0),
          cm.zIndex(-10),
          cm.overflow('hidden'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      >
        <div
          className={cm.cn(
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.cornerRadius('full'),
            cm.position('absolute'),
            cm.offset('top', { percent: -10 }),
            cm.offset('right', { percent: -10 }),
            cm.bgColor('primary', 10),
            cm.blur({ px: 120 }),
          )}
        />
        <div
          className={cm.cn(
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.cornerRadius('full'),
            cm.position('absolute'),
            cm.offset('bottom', { percent: -10 }),
            cm.offset('left', { percent: -10 }),
            cm.bgColor('secondary', 10),
            cm.blur({ px: 120 }),
          )}
        />
      </div>

      <main
        className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.flex1, cm.sp('p', 6))}
      >
        {/* Design layout: marketing aside beside the form card on lg+ */}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w('full'),
            cm.maxW('6xl'),
          )}
        >
          <AuthAside variant="signup" />
          <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'xl' }),
                cm.sp('p', 10),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 10),
                cm.shadow('sm'),
              )}
            >
              <AuthBrandHeader />

              <div>
                <h2
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('bold'),
                    cm.textCenter,
                    cm.sp('mb', 1),
                  )}
                >
                  {t('signup.welcome', {}, { defaultValue: 'Begin Your Archive' })}
                </h2>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textCenter,
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'signup.subtitle',
                    {},
                    {
                      defaultValue: 'Set up your family historian credentials and personal vault.',
                    },
                  )}
                </p>
              </div>

              <form
                className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(5))}
                onSubmit={handleSubmit}
              >
                <div className={cm.cn(cm.grid({ cols: 2, gap: 'md' }))}>
                  <div>
                    <label
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.sp('mb', 2),
                        cm.display('block'),
                        cm.textSize({ rem: 0.6875 }),
                        cm.textColor('on-surface-variant'),
                        cm.letterSpacing({ em: 0.05 }),
                      )}
                      htmlFor="firstName"
                    >
                      {t('signup.firstNameLabel', {}, { defaultValue: 'FIRST NAME' })}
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
                      id="firstName"
                      type="text"
                      autoComplete="given-name"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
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
                      )}
                      htmlFor="lastName"
                    >
                      {t('signup.lastNameLabel', {}, { defaultValue: 'LAST NAME' })}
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
                      id="lastName"
                      type="text"
                      autoComplete="family-name"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                    />
                  </div>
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
                      'auth.passwordPlaceholderEmail',
                      {},
                      { defaultValue: 'you@example.com' },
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
                    )}
                    htmlFor="password"
                  >
                    {t('signup.passwordLabel', {}, { defaultValue: 'PASSWORD' })}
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
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    placeholder={t(
                      'common.atLeast8Characters',
                      {},
                      { defaultValue: 'At least 8 characters' },
                    )}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                {error && (
                  <div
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
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.when({ on: 'active' }).scale(95),
                    cm.transition('all'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                  style={{ background: submitGradient }}
                >
                  {isSigningUp
                    ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
                    : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
                </button>
              </form>

              <OAuthButtons />
            </div>

            <footer
              className={cm.cn(
                cm.sp('mt', 12),
                cm.flex({ direction: 'col', align: 'center' }),
                cm.gap(4),
              )}
            >
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textColor('foreground-tertiary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('signupFooter.trust', {}, { defaultValue: 'Your family history, kept private' })}
              </span>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'auth.login.alreadyHaveAccount',
                  {},
                  { defaultValue: 'Already have an account?' },
                )}{' '}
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
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
              </p>
            </footer>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
