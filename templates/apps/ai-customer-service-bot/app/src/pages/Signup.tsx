import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useAuth, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { register } = useAuth()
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
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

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
          : t('signup.error', {}, { defaultValue: 'Signup failed' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      data-mol-id="page-signup"
      aria-label={t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('p', 6),
          cm.flexGrow(),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('top', { percent: -10 }),
            cm.offset('left', { percent: -10 }),
            cm.w({ vw: 40 }),
            cm.h({ vw: 40 }),
            cm.bgColor('surface-container'),
            cm.blur('3xl'),
            cm.opacity(50),
            cm.mixBlend('multiply'),
            cm.pointerEvents('none'),
          )}
        ></div>
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('bottom', { percent: -10 }),
            cm.offset('right', { percent: -10 }),
            cm.w({ vw: 50 }),
            cm.h({ vw: 50 }),
            cm.bgColor('surface-variant'),
            cm.blur('3xl'),
            cm.opacity(30),
            cm.mixBlend('multiply'),
            cm.pointerEvents('none'),
          )}
        ></div>
        <div
          className={cm.cn(
            cm.sp('p', 10),
            cm.w('full'),
            cm.maxW('[420px]'),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('xl'),
            cm.position('relative'),
            cm.zIndex(10),
          )}
          style={{ boxShadow: 'var(--shadow-lg)' }}
        >
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 8))}>
            <h1
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('mb', 2),
                cm.textSize({ rem: 2.75 }),
                cm.textColor('primary'),
                cm.letterSpacing('tight'),
                cm.lineHeight('none'),
                cm.fontFamily('headline'),
              )}
            >
              {t('common.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t('signup.subtitle', {}, { defaultValue: 'Create your support console account' })}
            </p>
          </div>
          <form className={cm.stack(6)} onSubmit={handleSubmit}>
            <div className={cm.stack(4)}>
              <div>
                <label
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.sp('ml', 1),
                    cm.display('block'),
                    cm.textSize({ rem: 0.6875 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface'),
                    cm.sp('mb', 1.5),
                  )}
                  htmlFor="email"
                >
                  {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                </label>
                <div className={cm.position('relative')}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.sp('pl', 3),
                      cm.sp('pr', 3),
                      cm.position('absolute'),
                      cm.inset(0, 'y'),
                      cm.offset('left', 0),
                      cm.pointerEvents('none'),
                      cm.textColor('outline'),
                    )}
                  >
                    <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
                      mail
                    </span>
                  </span>
                  <input
                    data-mol-id="signup-email"
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('pl', 10),
                      cm.sp('pr', 4),
                      cm.sp('py', 3),
                      cm.bgColor('surface-container-low'),
                      cm.borderColor('transparent'),
                      cm.cornerRadius('xl'),
                      cm.textColor('on-surface'),
                      cm.textSize({ rem: 0.875 }),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('primary', 30),
                      cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                      cm.when({ on: 'focus' }).borderColor('transparent'),
                      cm.transition('all'),
                      cm.duration(300),
                    )}
                    id="email"
                    name="email"
                    placeholder={t(
                      'signup.emailPlaceholder',
                      {},
                      { defaultValue: 'agent@rapport.io' },
                    )}
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.sp('ml', 1),
                    cm.display('block'),
                    cm.textSize({ rem: 0.6875 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface'),
                    cm.sp('mb', 1.5),
                  )}
                  htmlFor="password"
                >
                  {t('auth.login.password', {}, { defaultValue: 'Password' })}
                </label>
                <div className={cm.position('relative')}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.sp('pl', 3),
                      cm.sp('pr', 3),
                      cm.position('absolute'),
                      cm.inset(0, 'y'),
                      cm.offset('left', 0),
                      cm.pointerEvents('none'),
                      cm.textColor('outline'),
                    )}
                  >
                    <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
                      lock
                    </span>
                  </span>
                  <input
                    data-mol-id="signup-password"
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('pl', 10),
                      cm.sp('pr', 10),
                      cm.sp('py', 3),
                      cm.bgColor('surface-container-low'),
                      cm.borderColor('transparent'),
                      cm.cornerRadius('xl'),
                      cm.textColor('on-surface'),
                      cm.textSize({ rem: 0.875 }),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('primary', 30),
                      cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                      cm.when({ on: 'focus' }).borderColor('transparent'),
                      cm.transition('all'),
                      cm.duration(300),
                    )}
                    id="password"
                    name="password"
                    placeholder="••••••••"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    data-mol-id="signup-toggle-password"
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.sp('pl', 3),
                      cm.sp('pr', 3),
                      cm.position('absolute'),
                      cm.inset(0, 'y'),
                      cm.offset('right', 0),
                      cm.textColor('outline'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                      cm.transition('colors'),
                    )}
                    type="button"
                    aria-label={t(
                      'signup.togglePassword',
                      {},
                      { defaultValue: 'Toggle password visibility' },
                    )}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((p) => !p)}
                  >
                    <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
            {error && (
              <p
                data-mol-id="signup-error"
                role="alert"
                className={cm.cn(cm.textSize('sm'), cm.textCenter, cm.textColor('error'))}
              >
                {error}
              </p>
            )}
            <div>
              <button
                data-mol-id="signup-submit"
                className={cm.cn(
                  cm.w('full'),
                  cm.flex({ justify: 'center' }),
                  cm.sp('px', 4),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.sp('py', 3.5),
                  cm.borderWidth(),
                  cm.borderColor('transparent'),
                  cm.cornerRadius('xl'),
                  cm.textColor('on-primary'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                  cm.transition('transform'),
                  cm.duration(300),
                  cm.ease('out'),
                  cm.shadow({
                    x: 0,
                    y: 8,
                    blur: 16,
                    spread: -4,
                    color: { rgb: [37, 99, 235], alpha: 0.2 },
                  }),
                )}
                type="submit"
                disabled={loading}
              >
                {loading
                  ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
                  : t('signup.submit', {}, { defaultValue: 'Create Account' })}
              </button>
            </div>
          </form>
          <div className={cm.cn(cm.sp('mt', 8), cm.textCenter, cm.textSize('sm'))}>
            <span className={cm.textColor('on-surface-variant')}>
              {t('auth.login.alreadyHaveAccount', {}, { defaultValue: 'Already have an account?' })}
            </span>
            <Link
              data-mol-id="signup-login-link"
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textColor('primary-container'),
                cm.transition('colors'),
                cm.sp('ml', 1),
              )}
              to="/login"
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}

export default Signup
export { Signup, Signup as SignupPage }
