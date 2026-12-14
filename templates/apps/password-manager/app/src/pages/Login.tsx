import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { SigilBrandHeader } from '../components/SigilBrandHeader.js'
import { loadContent } from '../config.js'

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/vault'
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await login({ email, password })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      // error surfaced via error from useLogin hook state
    }
  }

  const isLoggingIn = status === 'pending'

  const inputClass = cm.cn(
    cm.w('full'),
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.textSize('sm'),
    cm.cornerRadius('lg'),
    cm.borderWidth(),
    cm.borderColor('primary-light', undefined, 40),
    cm.bgColor('surface'),
    cm.textColor('on-surface'),
    cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
    cm.when({ on: 'focus' }).outline('none'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary', 30),
    cm.when({ on: 'focus' }).borderColor('primary'),
    cm.transition('all'),
  )

  const legalLinkClass = cm.cn(
    cm.textSize('xs'),
    cm.fontWeight('semibold'),
    cm.textColor('on-surface-variant'),
    cm.when({ on: 'hover' }).textColor('primary'),
    cm.transition('colors'),
  )

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.minH('screen'),
        cm.bgColor('surface-container-low', 40),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
      )}
    >
      <main className={cm.cn(cm.w('full'), cm.maxW('md'))}>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'lg' }),
            cm.sp('p', 8),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('lg'),
            cm.shadowColor('primary-light', 40),
            cm.borderWidth(),
            cm.borderColor('primary-light', undefined, 30),
          )}
        >
          <SigilBrandHeader
            heading={t(
              'auth.login.signInTitle',
              { appName: APP_NAME },
              { defaultValue: 'Welcome back' },
            )}
            subhead={t('login.subhead', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' })}
          />

          <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
                className={inputClass}
              />
            </label>
            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('login.password', {}, { defaultValue: 'Master password' })}
                <Link
                  to="/forgot-password"
                  className={cm.cn(
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.textTransform('normal'),
                    cm.letterSpacing('normal'),
                    cm.textSize({ px: 11 }),
                  )}
                >
                  {t('auth.login.forgotShort', {}, { defaultValue: 'Forgot?' })}
                </Link>
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoComplete="current-password"
                required
                className={cm.cn(inputClass, cm.fontFamily('mono'), cm.letterSpacing({ em: 0.08 }))}
              />
            </label>

            <button
              type="submit"
              disabled={isLoggingIn}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                cm.w('full'),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.bgColor('primary'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.shadowColor('primary', 20),
                cm.transition('all'),
                cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                cm.when({ on: 'disabled' }).opacity(60),
                cm.when({ on: 'disabled' }).cursor('not-allowed'),
                cm.sp('mt', 2),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
                {isLoggingIn ? 'progress_activity' : 'lock_open'}
              </span>
              {isLoggingIn
                ? t('login.unlocking', {}, { defaultValue: 'Unlocking vault...' })
                : t('login.submit', {}, { defaultValue: 'Unlock vault' })}
            </button>
            {error && (
              <p
                className={cm.cn(cm.textSize('xs'), cm.textColor('error'), cm.textAlign('center'))}
              >
                {error.message}
              </p>
            )}
          </form>

          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.sp('py', 1),
              cm.position('relative'),
            )}
          >
            <div
              className={cm.cn(cm.position('absolute'), cm.inset(0), cm.flex({ align: 'center' }))}
            >
              <span className={cm.cn(cm.w('full'), cm.h('px'), cm.bgColor('primary-light', 50))} />
            </div>
            <span
              className={cm.cn(
                cm.sp('px', 4),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.position('relative'),
                cm.bgColor('surface'),
                cm.textColor('on-surface-variant'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('login.orContinue', {}, { defaultValue: 'or continue with' })}
            </span>
          </div>

          <OAuthButtons />
        </div>

        <footer
          className={cm.cn(
            cm.sp('mt', 6),
            cm.textCenter,
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span>
            {t('auth.login.dontHaveAccount', {}, { defaultValue: "Don't have an account?" })}{' '}
            <Link
              to="/signup"
              className={cm.cn(
                cm.textColor('primary-dark'),
                cm.fontWeight('bold'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('login.signUp', {}, { defaultValue: 'Create your vault' })}
            </Link>
          </span>
          <nav
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'md' }),
              cm.sp('mt', 3),
            )}
          >
            <LegalModalLinks
              linkClassName={legalLinkClass}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
            />
          </nav>
        </footer>
      </main>
    </div>
  )
}

export default Login
