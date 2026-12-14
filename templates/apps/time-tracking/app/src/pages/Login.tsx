import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLegalModals } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { loadContent } from '../config.js'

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
  // Privacy/Terms open IN-PLACE modals instead of navigating away — the
  // bonded legal HTML is pre-loaded via loadContent before each modal opens.
  // The standalone /privacy and /terms routes still exist for deep links.
  const { openPrivacy, openTerms, modals } = useLegalModals({ appName: APP_NAME, loadContent })
  const legalLinkClass = cm.cn(
    cm.fontWeight('semibold'),
    cm.textColor('blue-600'),
    cm.when({ on: 'hover' }).textDecoration('underline'),
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await login({ email, password })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      // error state is tracked inside the login hook
    }
  }

  const isLoggingIn = status === 'pending'

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({}),
        cm.bgColor('surface-secondary'),
        cm.antialiased,
      )}
    >
      {/* Brand panel — decorated gradient with sample timer card */}
      <aside
        className={cm.cn(
          cm.flex({ direction: 'col', justify: 'between' }),
          cm.sp('p', 12),
          cm.display('hidden'),
          cm.when({ from: 'lg' }).display('flex'),
          cm.w({ percent: 42 }),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          cm.gradientFrom('blue-700'),
          cm.gradientVia('blue-800'),
          cm.gradientTo('emerald-700'),
          cm.textColor('white'),
        )}
      >
        <Link
          to="/"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <BrandWordmark as="span" size="lg" invert />
        </Link>

        <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.stack(8))}>
          <div className={cm.stack(4)}>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('blue-100', 80),
              )}
            >
              {t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'xl' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
              )}
            >
              {t('login.brand.headline', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('blue-50', 90),
                cm.maxW('md'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'login.brand.subtitle',
                {},
                {
                  defaultValue:
                    'Pick up the timer where you left off — every minute already mapped to a project, a client, an invoice.',
                },
              )}
            </p>
          </div>

          {/* Sample tracked-today card */}
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 10),
              cm.maxW('sm'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('blue-100', 70),
              )}
            >
              {t('login.brand.sampleLabel', {}, { defaultValue: 'Today so far' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.fontFamily('mono'),
                cm.tabularNumbers,
                cm.sp('mt', 1),
              )}
            >
              04:18:32
            </p>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.sp('mt', 3))}>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 2),
                  cm.h(5),
                  cm.cornerRadius('full'),
                  cm.bgColor('emerald-400', 30),
                  cm.textColor('emerald-100'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                <span className={cm.cn(cm.textSize('xs'), 'material-symbols-outlined')}>
                  play_arrow
                </span>
                {t('login.brand.tracking', {}, { defaultValue: 'Tracking' })}
              </span>
              <span className={cm.cn(cm.textSize('xs'), cm.textColor('blue-100', 80))}>
                Acme · Q4 Rebrand
              </span>
            </div>
          </div>
        </div>

        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.position('relative'),
            cm.zIndex(10),
            cm.textColor('blue-100', 60),
          )}
        >
          {t(
            'login.brand.legal',
            { year: new Date().getFullYear(), appName: APP_NAME },
            { defaultValue: '© {{year}} {{appName}}. Every second, accounted for.' },
          )}
        </p>

        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -32),
            cm.offset('bottom', -32),
            cm.w(96),
            cm.h(96),
            cm.cornerRadius('full'),
            cm.bgColor('emerald-400', 20),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -20),
            cm.offset('top', 32),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
        />
      </aside>

      {/* Form pane */}
      <main
        className={cm.cn(cm.flex1, cm.flex({ align: 'center', justify: 'center' }), cm.sp('p', 6))}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'), cm.stack(8))}>
          <Link
            to="/"
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.hiddenFrom('lg'))}
          >
            <BrandWordmark as="span" />
          </Link>

          <div className={cm.stack(2)}>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('foreground'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </h2>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))}>
              {t('login.subheading', {}, { defaultValue: 'Pick up the timer where you left off.' })}
            </p>
          </div>

          <form onSubmit={handleSubmit} className={cm.stack(4)} data-test="login-form">
            <AuthField
              label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
              icon="mail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              data-test="login-email"
            />
            <AuthField
              label={t('auth.login.password', {}, { defaultValue: 'Password' })}
              icon="lock"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              data-test="login-password"
            />
            <div className={cm.cn(cm.flex({ justify: 'end' }))}>
              <Link
                to="/forgot-password"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('blue-600'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
              </Link>
            </div>
            {error && (
              <p
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.textSize('xs'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('rose-50'),
                  cm.textColor('error'),
                  cm.borderWidth(),
                  cm.borderColor('rose-200'),
                )}
              >
                {error.message}
              </p>
            )}
            <button
              type="submit"
              disabled={isLoggingIn}
              data-test="login-submit"
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.cornerRadius('xl'),
                cm.gradientDirection('br'),
                cm.gradientFrom('blue-600'),
                cm.gradientTo('emerald-500'),
                cm.textColor('white'),
                cm.shadow('lg'),
                cm.when({ on: 'hover' }).shadow('xl'),
                cm.when({ on: 'disabled' }).opacity(50),
                cm.transition('all'),
              )}
            >
              {isLoggingIn
                ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
                : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              {!isLoggingIn && (
                <span className={cm.cn(cm.textSize('base'), 'material-symbols-outlined')}>
                  arrow_forward
                </span>
              )}
            </button>
          </form>

          <OAuthButtons />

          <p
            className={cm.cn(
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('foreground-secondary'),
            )}
          >
            {t('auth.login.dontHaveAccount', {}, { defaultValue: "Don't have an account?" })}{' '}
            <Link
              to="/signup"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textColor('blue-600'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
            </Link>
          </p>

          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textAlign('center'),
              cm.lineHeight('relaxed'),
              cm.textColor('foreground-secondary'),
            )}
          >
            {t(
              'auth.legalConsent.prefix',
              { appName: APP_NAME },
              { defaultValue: 'By continuing, you agree to {{appName}}’s' },
            )}{' '}
            <button type="button" onClick={openTerms} className={legalLinkClass}>
              {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
            </button>{' '}
            {t('common.and', {}, { defaultValue: 'and' })}{' '}
            <button type="button" onClick={openPrivacy} className={legalLinkClass}>
              {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
            </button>
            {'.'}
          </p>
          {modals}
        </div>
      </main>
    </div>
  )
}

interface AuthFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string
  icon: string
}

export function AuthField({ label, icon, ...rest }: AuthFieldProps) {
  const cm = getClassMap()
  return (
    <label className={cm.stack(1)}>
      <span
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('foreground-secondary'),
        )}
      >
        {label}
      </span>
      <span className={cm.cn(cm.flex({ align: 'center' }), cm.position('relative'))}>
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.position('absolute'),
            cm.offset('left', 3),
            cm.textColor('foreground-tertiary'),
          )}
        >
          {icon}
        </span>
        <input
          {...rest}
          className={cm.cn(
            cm.w('full'),
            cm.sp('pl', 10),
            cm.sp('pr', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('border'),
            cm.bgColor('surface'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringColor('blue-500', 30),
            cm.when({ on: 'focus' }).borderColor('blue-500'),
            cm.transition('all'),
          )}
        />
      </span>
    </label>
  )
}

export default Login
export { Login as LoginPage }
