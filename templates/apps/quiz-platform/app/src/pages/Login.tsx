import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { FloatingInput } from '../components/FloatingInput.js'
import { Footer } from '../components/Footer.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { SparqLogo } from '../components/SparqLogo.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/discover'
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

  const isLoggingIn = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await login({ email, password })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      // Error tracked in hook state (status/error from useAuth); no additional handling needed
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.display('flex'),
        cm.flexDirection('col'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
        )}
      >
        <Link to="/" aria-label={`${APP_NAME} home`}>
          <SparqLogo size="md" />
        </Link>
        <ThemeToggle />
      </header>

      <main
        className={cm.cn(
          cm.flex1,
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('px', 6),
          cm.sp('py', 8),
        )}
      >
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.cornerRadius({ rem: 2 }),
            cm.w('full'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('2xl'),
            cm.shadowColor('primary', 10),
            cm.maxW('md'),
            cm.sp('p', 10),
          )}
        >
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -24),
              cm.offset('right', -24),
              cm.w(56),
              cm.h(56),
              cm.cornerRadius('full'),
              cm.bgColor('primary', 15),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', -20),
              cm.offset('left', -20),
              cm.w(48),
              cm.h(48),
              cm.cornerRadius('full'),
              cm.bgColor('amber-300', 20),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div className={cm.cn(cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.bgColor('warning-light'),
                cm.textColor('warning'),
                cm.borderWidth(),
                cm.borderColor('amber-200'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 5),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
                local_fire_department
              </span>
              {t('login.streakPill', { days: 7 }, { defaultValue: '{{days}}-day streak waiting' })}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
                cm.sp('mb', 2),
              )}
            >
              {t('login.headline', {}, { defaultValue: 'Welcome back, quizmaster.' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 6),
              )}
            >
              {t(
                'login.subhead',
                {},
                {
                  defaultValue:
                    'Sign in to keep your streak alive, host live games, and climb the leaderboard.',
                },
              )}
            </p>

            <form onSubmit={handleSubmit} className={cm.stack(4)}>
              <FloatingInput
                type="email"
                value={email}
                onChange={({ currentTarget }) => {
                  if (currentTarget instanceof HTMLInputElement) setEmail(currentTarget.value)
                }}
                autoComplete="email"
                required
                placeholder={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
              />
              <FloatingInput
                type="password"
                value={password}
                onChange={({ currentTarget }) => {
                  if (currentTarget instanceof HTMLInputElement) setPassword(currentTarget.value)
                }}
                autoComplete="current-password"
                required
                placeholder={t('auth.login.password', {}, { defaultValue: 'Password' })}
              />
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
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
              <button
                type="submit"
                disabled={isLoggingIn}
                className={cm.cn(
                  cm.w('full'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.gap(2),
                  cm.sp('px', 7),
                  cm.sp('py', 3),
                  cm.cornerRadius('2xl'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('tertiary'),
                  cm.textColor('white'),
                  cm.fontWeight('extrabold'),
                  cm.textSize('sm'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.shadow('xl'),
                  cm.shadowColor('primary', 30),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
                  cm.transition('transform'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  aria-hidden="true"
                >
                  bolt
                </span>
                {isLoggingIn
                  ? t('auth.login.loggingIn', {}, { defaultValue: 'Signing you in…' })
                  : t('auth.login.logIn', {}, { defaultValue: 'Ignite the spark' })}
              </button>
              {error ? (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('error'),
                    cm.textAlign('center'),
                  )}
                >
                  {error.message}
                </p>
              ) : null}
            </form>

            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('black'),
                cm.textColor('on-surface-variant'),
                cm.sp('my', 6),
              )}
            >
              <span
                className={cm.cn(cm.flexFactor(1), cm.h('px'), cm.bgColor('outline-variant', 40))}
              />
              {t('auth.login.or', {}, { defaultValue: 'or continue with' })}
              <span
                className={cm.cn(cm.flexFactor(1), cm.h('px'), cm.bgColor('outline-variant', 40))}
              />
            </div>

            <OAuthButtons />

            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textCenter,
                cm.sp('mt', 6),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'auth.login.noAccount',
                { appName: APP_NAME },
                { defaultValue: 'New to {{appName}}?' },
              )}{' '}
              <Link
                to="/signup"
                className={cm.cn(
                  cm.fontWeight('extrabold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('auth.signup.createAnAccount', {}, { defaultValue: 'Create an account' })}
              </Link>
            </p>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}

export default Login
