import type { ReactElement } from 'react'
import { cloneElement, isValidElement, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLegalModals } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { ThemeToggle } from '../components/ThemeToggle.js'
import { loadContent } from '../config.js'

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/feed'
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
  // In-place Privacy/Terms modals (the standalone /privacy and /terms routes
  // still exist for deep links) — shared @molecule legal-modal hook.
  const {
    openPrivacy,
    openTerms,
    modals: legalModals,
  } = useLegalModals({
    appName: APP_NAME,
    loadContent,
  })
  const legalLinkClass = cm.cn(
    cm.fontWeight('bold'),
    cm.textColor('primary'),
    cm.when({ on: 'hover' }).textDecoration('underline'),
    cm.decorationThickness(2),
    cm.underlineOffset(2),
  )

  const isLoggingIn = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await login({ email, password })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      // error is displayed via the error state from useLogin
    }
  }

  return (
    <AuthShell>
      <BrandHeader />
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.textCenter)}>
        <h2
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('login.welcome', {}, { defaultValue: 'Welcome back to the cairn.' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('login.subtitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' })}
        </p>
      </div>

      <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
        <Field
          label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          icon="alternate_email"
        >
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            placeholder={t(
              'auth.passwordPlaceholderEmail',
              {},
              { defaultValue: 'you@example.com' },
            )}
            className={cm.cn(
              cm.sp('py', 3),
              cm.textSize('base'),
              cm.flexFactor(1),
              cm.bgColor('transparent'),
              cm.outline('none'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
            )}
          />
        </Field>
        <Field
          label={t('auth.login.password', {}, { defaultValue: 'Password' })}
          icon="lock"
          trailing={
            <Link
              to="/forgot-password"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('auth.login.forgotShort', {}, { defaultValue: 'Forgot?' })}
            </Link>
          }
        >
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
            placeholder={'\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022'}
            className={cm.cn(
              cm.sp('py', 3),
              cm.textSize('base'),
              cm.flexFactor(1),
              cm.bgColor('transparent'),
              cm.outline('none'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
            )}
          />
        </Field>

        {error && (
          <p
            role="alert"
            className={cm.cn(
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.bgColor('error', 10),
              cm.textColor('error'),
            )}
          >
            {error.message}
          </p>
        )}

        <button
          type="submit"
          disabled={isLoggingIn}
          className={cm.cn(
            cm.sp('py', 3),
            cm.roundedFull,
            cm.textSize('base'),
            cm.fontWeight('bold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary-hover'),
            cm.when({ on: 'disabled' }).opacity(60),
            cm.transition('colors'),
            cm.shadow('md'),
          )}
        >
          {isLoggingIn
            ? t('login.signingIn', {}, { defaultValue: 'Signing in\u2026' })
            : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
        </button>
      </form>

      <Divider label={t('login.orContinue', {}, { defaultValue: 'or continue with' })} />
      <OAuthButtons />

      <footer className={cm.cn(cm.textCenter, cm.textSize('sm'))}>
        <span className={cm.textColor('on-surface-variant')}>
          {t(
            'login.noAccount',
            { appName: APP_NAME },
            { defaultValue: 'New to {{appName}}?' },
          )}{' '}
        </span>
        <Link
          to="/signup"
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
            cm.decorationThickness(2),
            cm.underlineOffset(2),
          )}
        >
          {t('auth.signup.createYourAccount', {}, { defaultValue: 'Create your account' })}
        </Link>
      </footer>

      <p
        className={cm.cn(
          cm.textCenter,
          cm.textSize('xs'),
          cm.lineHeight('relaxed'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t(
          'auth.legalConsent.prefix',
          { appName: APP_NAME },
          { defaultValue: 'By continuing, you agree to {{appName}}’s' },
        )}{' '}
        <button type="button" onClick={openPrivacy} className={legalLinkClass}>
          {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
        </button>{' '}
        {t('common.and', {}, { defaultValue: 'and' })}{' '}
        <button type="button" onClick={openTerms} className={legalLinkClass}>
          {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
        </button>
        {'.'}
      </p>
      {legalModals}
    </AuthShell>
  )
}

export function AuthShell({ children }: { children: React.ReactNode }) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.sp('p', 6),
        cm.gradientDirection('br'),
        cm.gradientFrom('background'),
        cm.gradientVia('primary', 5),
        cm.gradientTo('secondary', 5),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', 0),
          cm.offset('right', 0),
          cm.sp('p', 6),
          cm.zIndex(20),
        )}
      >
        <ThemeToggle />
      </div>
      <div
        className={cm.cn(
          cm.w(80),
          cm.h(80),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('left', -32),
          cm.offset('top', -32),
          cm.bgColor('primary', 15),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        className={cm.cn(
          cm.w(80),
          cm.h(80),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', -32),
          cm.offset('bottom', -32),
          cm.bgColor('secondary', 15),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <main
        className={cm.cn(
          cm.w('full'),
          cm.maxW('md'),
          cm.flex({ direction: 'col', gap: 'lg' }),
          cm.sp('p', 8),
          cm.position('relative'),
          cm.zIndex(10),
          cm.cornerRadius('3xl'),
          cm.bgColor('surface-container-lowest', 95),
          cm.backdropBlur('md'),
          cm.shadow('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        {children}
      </main>
    </div>
  )
}

export function BrandHeader() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 'xs' }), cm.textCenter)}
    >
      <h1>
        <BrandWordmark as="span" size="lg" />
      </h1>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('primary'),
        )}
      >
        {t('brandHeader.tagline', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' })}
      </p>
    </div>
  )
}

export function Field({
  label,
  icon,
  trailing,
  children,
}: {
  label: string
  icon: string
  trailing?: React.ReactNode
  children: React.ReactNode
}) {
  const cm = getClassMap()
  // Forward `label` as `aria-label` to the underlying form control so
  // screen readers (and Playwright's getByLabel) can resolve the field
  // by its visible text rather than the material-icon name.
  const labelled = isValidElement(children)
    ? cloneElement(children as ReactElement<{ 'aria-label'?: string }>, { 'aria-label': label })
    : children
  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
      <div className={cm.cn(cm.flex({ align: 'baseline', justify: 'between' }))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {label}
        </span>
        {trailing}
      </div>
      <label
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('px', 4),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface'),
          cm.when({ on: 'focus-within' }).borderColor('primary'),
          cm.when({ on: 'focus-within' }).ring(2),
          cm.when({ on: 'focus-within' }).ringColor('primary', 20),
          cm.transition('colors'),
        )}
      >
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize('base'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {icon}
        </span>
        {labelled}
      </label>
    </div>
  )
}

export function Divider({ label }: { label: string }) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
      <span className={cm.cn(cm.flexFactor(1), cm.h('px'), cm.bgColor('outline-variant', 40))} />
      <span
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.textSize('xs'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </span>
      <span className={cm.cn(cm.flexFactor(1), cm.h('px'), cm.bgColor('outline-variant', 40))} />
    </div>
  )
}

export default Login
