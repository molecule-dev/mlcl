// Phase 1 — derived copy from Login (same stitch: design-ai-agent-playground-login.html).
// Phase 4 wires it to this screen's own auth flow.
// Do not hand-edit; Phase 2 will extract sections one at a time.
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useAuth, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
function Signup() {
  const cm = getClassMap()
  const { register } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await register({ email, password })
      clearAuthForm()
      navigate('/dashboard')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('signup.errorFallback', {}, { defaultValue: 'Signup failed' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.bgColor('surface-container-lowest'),
        cm.textColor('on-surface'),
        cm.fontFamily('body'),
        cm.position('relative'),
        cm.overflow('hidden'),
        'bg-terminal-pattern',
      )}
    >
      {/* Ambient Glow Background */}
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('top', '1/2'),
          cm.offset('left', '1/2'),
          cm.translateX('-1/2'),
          cm.translateY('-1/2'),
          cm.w({ px: 800 }),
          cm.h({ px: 800 }),
          cm.bgColor('primary', 5),
          cm.blur({ px: 120 }),
          cm.pointerEvents('none'),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.w('full'),
          cm.maxW('[420px]'),
          cm.sp('mx', 4),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        {/* Logo Section */}
        <div className={cm.cn(cm.textCenter, cm.sp('mb', 8))}>
          <h1
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('4xl'),
              cm.sp('mb', 2),
              cm.fontFamily('headline'),
              cm.letterSpacing('tighter'),
              cm.textColor('on-surface'),
            )}
          >
            {t('signup.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontFamily('label'),
              cm.textColor('on-surface-variant', 70),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('signup.tagline', {}, { defaultValue: 'Agent development platform' })}
          </p>
        </div>
        {/* Login Card */}
        <div
          className={cm.cn(
            cm.sp('p', 8),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('lg'),
            cm.position('relative'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 15),
          )}
        >
          {/* Glassmorphism subtle overlay */}
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.bgColor('surface-variant', 5),
              cm.backdropBlur({ px: 24 }),
              cm.cornerRadius('lg'),
              cm.zIndex(-10),
              cm.pointerEvents('none'),
            )}
          ></div>
          <form className={cm.stack(5)} onSubmit={handleSubmit}>
            <div className={cm.stack(4)}>
              {/* Email Input */}
              <div>
                <label
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.display('block'),
                    cm.fontFamily('label'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 1.5),
                  )}
                  htmlFor="email"
                >
                  {t('signup.emailLabel', {}, { defaultValue: 'Email / Identifier' })}
                </label>
                <input
                  className={cm.cn(
                    cm.w('full'),
                    cm.textSize('sm'),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface'),
                    cm.fontFamily('label'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                    cm.when({ on: 'focus' }).borderColor('secondary'),
                    cm.when({ on: 'focus' }).ring(1),
                    cm.when({ on: 'focus' }).ringColor('secondary'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.transition('colors'),
                    cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 40),
                  )}
                  data-mol-id="signup-email"
                  id="email"
                  name="email"
                  onChange={(e) => setEmail(e.target.value)}
                  required={true}
                  type="email"
                  value={email}
                  placeholder={t(
                    'auth.passwordPlaceholderEmail',
                    {},
                    { defaultValue: 'you@example.com' },
                  )}
                />
              </div>
              {/* Password Input */}
              <div>
                <div
                  className={cm.cn(
                    cm.flex({ justify: 'between', align: 'center' }),
                    cm.sp('mb', 1.5),
                  )}
                >
                  <label
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.display('block'),
                      cm.fontFamily('label'),
                      cm.textColor('on-surface-variant'),
                    )}
                    htmlFor="password"
                  >
                    {t('auth.login.password', {}, { defaultValue: 'Password' })}
                  </label>
                </div>
                <div className={cm.position('relative')}>
                  <input
                    className={cm.cn(
                      cm.w('full'),
                      cm.textSize('sm'),
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.sp('pr', 10),
                      cm.bgColor('surface-container-lowest'),
                      cm.textColor('on-surface'),
                      cm.fontFamily('label'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 15),
                      cm.when({ on: 'focus' }).borderColor('secondary'),
                      cm.when({ on: 'focus' }).ring(1),
                      cm.when({ on: 'focus' }).ringColor('secondary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.transition('colors'),
                      cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 40),
                    )}
                    data-mol-id="signup-password"
                    id="password"
                    name="password"
                    onChange={(e) => setPassword(e.target.value)}
                    required={true}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                  />
                  <button
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.sp('pl', 3),
                      cm.sp('pr', 3),
                      cm.position('absolute'),
                      cm.inset(0, 'y'),
                      cm.offset('right', 0),
                      cm.textColor('on-surface-variant', 50),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                      cm.transition('colors'),
                    )}
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={t(
                      'signup.togglePassword',
                      {},
                      { defaultValue: 'Toggle password visibility' },
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
            {/* Sign In Button */}
            {error && (
              <p
                role="alert"
                className={cm.cn(cm.textSize('xs'), cm.textCenter, cm.textColor('error'))}
              >
                {error}
              </p>
            )}
            <button
              className={cm.cn(
                cm.w('full'),
                cm.fontWeight('semibold'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                'kinetic-gradient',
                cm.textColor('on-primary-fixed'),
                cm.fontFamily('headline'),
                cm.letterSpacing('tight'),
                cm.cornerRadius('lg'),
                cm.transition('all'),
              )}
              type="submit"
              disabled={loading}
              data-mol-id="signup-submit"
            >
              <span>
                {loading
                  ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
                  : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
              </span>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>person_add</span>
            </button>
            {/*
        OAuth buttons render only when a provider bond is wired into the
        scaffold (see template.json). They auto-hide otherwise so the form
        never shows a button that can't actually authenticate.
      */}
            <OAuthButtons />
          </form>
        </div>
        {/* Footer */}
        <div className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontFamily('body'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('signup.haveAccount', {}, { defaultValue: 'Already have an account?' })}

            <Link
              className={cm.cn(
                cm.fontFamily('label'),
                cm.textColor('secondary'),
                cm.when({ on: 'hover' }).textColor('secondary-fixed'),
                cm.transition('colors'),
                cm.sp('ml', 1),
              )}
              to="/login"
            >
              {t('signup.signIn', {}, { defaultValue: 'Sign in →' })}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

export default Signup
export { Signup, Signup as SignupPage }
