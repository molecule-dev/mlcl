import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'
import { AuthAside } from '../components/AuthAside.js'
import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { Footer } from '../components/Footer.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

const submitGradient = `linear-gradient(135deg, ${BRAND_COLOR}, #14b8a6)`

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/tree'
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate(from, { replace: true })
  }, [isAuthenticated, navigate, from])
  const { status, error, login } = useLogin()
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

  const isLoggingIn = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await login({ email, password })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      // error is captured in hook state (status/error fields) — no further handling needed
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
      {/* §13.4(a) Corner orbs — soft brand wash */}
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
          <AuthAside variant="login" />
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
                  {t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })}
                </h2>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textCenter,
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('login.subtitle', {}, { defaultValue: 'Sign in to grow your family tree.' })}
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
                    )}
                    htmlFor="email"
                  >
                    {t('login.emailLabel', {}, { defaultValue: 'EMAIL' })}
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
                      'login.emailPlaceholder',
                      {},
                      { defaultValue: 'you@example.com' },
                    )}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('mb', 2),
                    )}
                  >
                    <label
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.display('block'),
                        cm.textSize({ rem: 0.6875 }),
                        cm.textColor('on-surface-variant'),
                        cm.letterSpacing({ em: 0.05 }),
                      )}
                      htmlFor="password"
                    >
                      {t('login.passwordLabel', {}, { defaultValue: 'PASSWORD' })}
                    </label>
                    <Link
                      to="/forgot-password"
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.when({ on: 'hover' }).opacity(80),
                        cm.transition('opacity'),
                      )}
                      style={{ color: BRAND_COLOR }}
                    >
                      {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
                    </Link>
                  </div>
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
                        cm.sp('pr', 12),
                      )}
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword
                          ? t('login.hidePassword', {}, { defaultValue: 'Hide password' })
                          : t('login.showPassword', {}, { defaultValue: 'Show password' })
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
                    data-mol-id="login-error"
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
                  disabled={isLoggingIn}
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
                  {isLoggingIn
                    ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
                    : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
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
              <div
                className={cm.cn(
                  cm.flex({ wrap: 'wrap', justify: 'center' }),
                  cm.columnGap(8),
                  cm.rowGap(2),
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
                  {t(
                    'loginFooter.trust',
                    {},
                    { defaultValue: 'Your family history, kept private' },
                  )}
                </span>
              </div>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('auth.login.dontHaveAccount', {}, { defaultValue: "Don't have an account?" })}{' '}
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.decorationThickness(2),
                    cm.underlineOffset(4),
                    cm.sp('ml', 1),
                  )}
                  style={{ color: BRAND_COLOR }}
                >
                  {t('login.signUp', {}, { defaultValue: 'Create one' })}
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
