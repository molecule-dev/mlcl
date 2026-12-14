import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useAuth, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import LoginBrandingHeader from '../components/LoginBrandingHeader.js'
import LoginGlobalFooter from '../components/LoginGlobalFooter.js'
import SocialLoginButtons from '../components/SocialLoginButtons.js'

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
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent): Promise<void> {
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
          : t('signup.failed', {}, { defaultValue: 'Sign up failed' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.minH('screen'),
        cm.bgColor('surface-container-low'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
      )}
    >
      <main className={cm.cn(cm.w('full'), cm.maxW('md'))}>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'xl' }),
            cm.sp('p', 10),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('xl'),
            'tonal-sculpting',
          )}
        >
          <LoginBrandingHeader />
          <form
            className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(6))}
            onSubmit={handleSubmit}
            data-mol-id="signup-form"
          >
            {error && (
              <div
                role="alert"
                aria-live="assertive"
                data-mol-id="signup-error"
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.textSize('sm'),
                  cm.textCenter,
                  cm.cornerRadius('lg'),
                  cm.bgColor('error-container'),
                  cm.textColor('on-error-container'),
                )}
              >
                {error}
              </div>
            )}
            <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
              <label
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.sp('ml', 1),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
                htmlFor="email"
              >
                {t('signup.emailLabel', {}, { defaultValue: 'Email Address' })}
              </label>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center' }),
                  cm.sp('px', 4),
                  cm.position('relative'),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('lg', 'top'),
                  cm.sp('py', 3.5),
                  'input-focus-border',
                )}
              >
                <span
                  className={cm.cn(
                    cm.sp('mr', 3),
                    cm.textSize('xl'),
                    cm.iconGlyphFont,
                    cm.textColor('outline'),
                  )}
                >
                  mail
                </span>
                <input
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('p', 0),
                    cm.fontWeight('medium'),
                    cm.bgColor('transparent'),
                    cm.borderStyle('none'),
                    cm.when({ on: 'focus' }).ring(0),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('outline', 60),
                  )}
                  id="email"
                  placeholder={t(
                    'signup.emailPlaceholder',
                    {},
                    { defaultValue: 'curator@ledger.com' },
                  )}
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
            <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
              <div
                className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('px', 1))}
              >
                <label
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                  htmlFor="password"
                >
                  {t('auth.login.password', {}, { defaultValue: 'Password' })}
                </label>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center' }),
                  cm.sp('px', 4),
                  cm.position('relative'),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('lg', 'top'),
                  cm.sp('py', 3.5),
                  'input-focus-border',
                )}
              >
                <span
                  className={cm.cn(
                    cm.sp('mr', 3),
                    cm.textSize('xl'),
                    cm.iconGlyphFont,
                    cm.textColor('outline'),
                  )}
                >
                  lock
                </span>
                <input
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('p', 0),
                    cm.fontWeight('medium'),
                    cm.bgColor('transparent'),
                    cm.borderStyle('none'),
                    cm.when({ on: 'focus' }).ring(0),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('outline', 60),
                  )}
                  id="password"
                  placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  aria-label={
                    showPassword
                      ? t('common.hidePassword', {}, { defaultValue: 'Hide password' })
                      : t('common.showPassword', {}, { defaultValue: 'Show password' })
                  }
                  className={cm.cn(
                    cm.sp('ml', 2),
                    cm.textColor('outline'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                >
                  <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>
            <button
              className={cm.cn(
                cm.sp('py', 4),
                cm.roundedFull,
                cm.textSize('lg'),
                cm.sp('mt', 4),
                cm.fontWeight('bold'),
                'primary-gradient',
                cm.textColor('white'),
                cm.fontFamily('headline'),
                cm.when({ on: 'hover' }).shadow('lg'),
                cm.when({ on: 'hover' }).shadowColor('primary', 10),
                cm.when({ on: 'active' }).scale(95),
                cm.transition('all'),
              )}
              type="submit"
              disabled={loading}
              data-mol-id="signup-submit"
            >
              {loading
                ? t('signup.submitting', {}, { defaultValue: 'Creating Account…' })
                : t('signup.createAccount', {}, { defaultValue: 'Create Account' })}
            </button>
          </form>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
              cm.sp('py', 2),
              cm.position('relative'),
            )}
          >
            <div
              className={cm.cn(cm.flex({ align: 'center' }), cm.position('absolute'), cm.inset(0))}
            >
              <div
                className={cm.cn(cm.w('full'), cm.bgColor('surface-container'), cm.h({ px: 1 }))}
              ></div>
            </div>
            <span
              className={cm.cn(
                cm.sp('px', 4),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.position('relative'),
                cm.bgColor('surface-container-lowest'),
                cm.textColor('outline'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('signup.orContinueWith', {}, { defaultValue: 'or continue with' })}
            </span>
          </div>
          <SocialLoginButtons />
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
              className={cm.cn(
                cm.textColor('primary'),
                cm.fontWeight('bold'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.decorationThickness(2),
                cm.underlineOffset(4),
                cm.sp('ml', 1),
              )}
              to="/login"
              data-mol-id="signup-login-link"
            >
              {t('signup.logIn', {}, { defaultValue: 'Log In' })}
            </Link>
          </p>
        </footer>
      </main>
      <LoginGlobalFooter />
    </div>
  )
}

export default Signup
export { Signup, Signup as SignupPage }
