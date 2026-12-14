import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { Footer } from '../components/Footer.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/dashboard'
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
      // error is tracked in hook state via login hook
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
      )}
    >
      <main
        className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.flex1, cm.sp('p', 6))}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xl' }),
              cm.sp('p', 10),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('lg'),
              cm.shadowColor('primary', 10),
            )}
          >
            <AuthBrandHeader />

            <form
              className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(6))}
              onSubmit={handleSubmit}
            >
              <FormField
                id="email"
                label={t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
                icon="mail"
                type="email"
                value={email}
                onChange={setEmail}
                placeholder={t(
                  'auth.passwordPlaceholderNameExample',
                  {},
                  { defaultValue: 'name@example.com' },
                )}
                autoComplete="email"
                required
              />

              <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('px', 1),
                  )}
                >
                  <label
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                    htmlFor="password"
                  >
                    {t('auth.login.password', {}, { defaultValue: 'Password' })}
                  </label>
                  <Link
                    to="/forgot-password"
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                      cm.when({ on: 'hover' }).textDecoration('underline'),
                    )}
                  >
                    {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
                  </Link>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.sp('px', 4),
                    cm.position('relative'),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('lg', 'top'),
                    cm.sp('py', 3.5),
                    cm.ring(1),
                    cm.ringColor('transparent'),
                    cm.when({ on: 'focus-within' }).ringColor('primary'),
                    cm.transition('shadow'),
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
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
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
                      cm.sp('ml', 2),
                      cm.textColor('outline'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              {error ? (
                <div
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.textCenter,
                    cm.bgColor('error-container'),
                    cm.textColor('on-error-container'),
                    cm.cornerRadius('xl'),
                  )}
                  role="alert"
                >
                  {error.message}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={isLoggingIn}
                className={cm.cn(
                  cm.sp('py', 4),
                  cm.roundedFull,
                  cm.textSize('lg'),
                  cm.sp('mt', 2),
                  cm.fontWeight('bold'),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.when({ on: 'hover' }).shadowColor('primary', 30),
                  cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                  cm.transition('all'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
                style={{
                  background:
                    'linear-gradient(135deg, var(--color-primary), var(--color-primary-dark))',
                }}
              >
                {isLoggingIn
                  ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
                  : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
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
              {t('login.noAccount', { appName: APP_NAME }, { defaultValue: 'New to {{appName}}?' })}{' '}
              <Link
                to="/signup"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.decorationThickness(2),
                  cm.underlineOffset(4),
                  cm.sp('ml', 1),
                )}
              >
                {t('login.signUp', {}, { defaultValue: 'Join the league' })}
              </Link>
            </p>
          </footer>
        </div>
      </main>
      <Footer />
    </div>
  )
}

interface FormFieldProps {
  id: string
  label: string
  icon: string
  type: string
  value: string
  onChange: (v: string) => void
  placeholder: string
  autoComplete?: string
  required?: boolean
}

function FormField(props: FormFieldProps) {
  const cm = getClassMap()
  const { id, label, icon, type, value, onChange, placeholder, autoComplete, required } = props
  return (
    <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
      <label
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
          cm.sp('px', 1),
        )}
        htmlFor={id}
      >
        {label}
      </label>
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.sp('px', 4),
          cm.position('relative'),
          cm.bgColor('surface-container-low'),
          cm.cornerRadius('lg', 'top'),
          cm.sp('py', 3.5),
          cm.ring(1),
          cm.ringColor('transparent'),
          cm.when({ on: 'focus-within' }).ringColor('primary'),
          cm.transition('shadow'),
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
          {icon}
        </span>
        <input
          id={id}
          type={type}
          autoComplete={autoComplete}
          required={required}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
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
        />
      </div>
    </div>
  )
}
