import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { RushesAuthShell } from '../components/RushesAuthShell.js'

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await login({ email, password })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      // error is tracked in hook state via login's own error handling
    }
  }

  return (
    <RushesAuthShell
      heading={t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })}
      subheading={t('login.subheading', {}, { defaultValue: 'Sign in to keep cutting.' })}
      footer={
        <>
          {t('login.noAccount', { appName: APP_NAME }, { defaultValue: 'New to {{appName}}?' })}{' '}
          <Link
            to="/signup"
            className={cm.cn(
              cm.textColor({ var: '--video-link' }),
              cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
              cm.fontWeight('medium'),
              cm.transition('colors'),
            )}
          >
            {t('auth.signup.createAnAccount', {}, { defaultValue: 'Create an account' })}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className={cm.stack(5)} data-mol-id="login-form">
        <div className={cm.stack(4)}>
          <div>
            <label
              htmlFor="email"
              className={cm.cn(
                cm.textSize('xs'),
                cm.display('block'),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--video-text-muted-alt' }),
                cm.sp('mb', 1.5),
              )}
            >
              {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder={t(
                'login.emailPlaceholder',
                {},
                { defaultValue: 'editor@rushes.studio' },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.bgColor({ var: '--video-input-bg' }),
                cm.textColor({ var: '--video-text-primary' }),
                cm.borderWidth(),
                cm.borderColor({ var: '--video-border-subtle' }),
                cm.when({ on: 'focus' }).borderColor({ var: '--video-cta-from' }),
                cm.when({ on: 'focus' }).ring(1),
                cm.when({ on: 'focus' }).ringColor({ var: '--video-cta-from' }, 40),
                cm.when({ on: 'focus' }).outline('none'),
                cm.transition('colors'),
                cm.when({ part: 'placeholder' }).textColor({ var: '--video-text-dim' }),
              )}
            />
          </div>

          <div>
            <div
              className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 1.5))}
            >
              <label
                htmlFor="password"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--video-text-muted-alt' }),
                )}
              >
                {t('auth.login.password', {}, { defaultValue: 'Password' })}
              </label>
              <Link
                to="/forgot-password"
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--video-link' }),
                  cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.forgotShort', {}, { defaultValue: 'Forgot?' })}
              </Link>
            </div>
            <div className={cm.cn(cm.position('relative'))}>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="••••••••"
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.sp('pr', 10),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.bgColor({ var: '--video-input-bg' }),
                  cm.textColor({ var: '--video-text-primary' }),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--video-border-subtle' }),
                  cm.when({ on: 'focus' }).borderColor({ var: '--video-cta-from' }),
                  cm.when({ on: 'focus' }).ring(1),
                  cm.when({ on: 'focus' }).ringColor({ var: '--video-cta-from' }, 40),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.transition('colors'),
                  cm.when({ part: 'placeholder' }).textColor({ var: '--video-text-dim' }),
                )}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0, 'y'),
                  cm.offset('right', 3),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.textColor({ var: '--video-text-muted-alt' }),
                  cm.when({ on: 'hover' }).textColor({ var: '--video-text-primary' }),
                  cm.transition('colors'),
                )}
                aria-label={t(
                  'login.togglePassword',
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

        {error && (
          <p
            role="alert"
            data-mol-id="login-error"
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor({ var: '--video-error-text' }),
              cm.fontFamily('mono'),
            )}
          >
            {error.message}
          </p>
        )}

        <button
          type="submit"
          disabled={isLoggingIn}
          data-mol-id="login-submit"
          className={cm.cn(
            cm.w('full'),
            cm.sp('py', 3),
            cm.sp('px', 4),
            cm.fontWeight('semibold'),
            cm.flex({ align: 'center', justify: 'center', gap: 2 }),
            cm.cornerRadius('lg'),
            cm.textColor('white'),
            cm.gradientDirection('r'),
            cm.gradientFrom({ var: '--video-cta-from' }),
            cm.gradientTo({ var: '--video-cta-to' }),
            cm.when({ on: 'hover' }).gradientFrom({ var: '--video-cta-from-hover' }),
            cm.when({ on: 'hover' }).gradientTo({ var: '--video-cta-to-hover' }),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(50),
            cm.when({ on: 'disabled' }).cursor('not-allowed'),
          )}
        >
          <span>
            {isLoggingIn
              ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
              : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </span>
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>arrow_forward</span>
        </button>

        <OAuthButtons />
      </form>
    </RushesAuthShell>
  )
}

export default Login
