import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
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

  const isLoggingIn = status === 'pending'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await login({ email, password })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      // Error tracked in hook state; UI reads loginError from the hook.
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -32),
          cm.offset('right', -20),
          cm.h(96),
          cm.w(96),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 10),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('left', -32),
          cm.h(96),
          cm.w(96),
          cm.cornerRadius('full'),
          cm.bgColor('secondary-fixed', 10),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />

      <header
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('between'),
          cm.sp('px', 6),
          cm.sp('py', 4),
        )}
      >
        <BrandWordmark size="md" />
        <ThemeToggle />
      </header>

      <main
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.display('flex'),
          cm.justifyContent('center'),
          cm.sp('px', 6),
          cm.sp('py', 12),
        )}
      >
        <div className={cm.cn(cm.maxW('md'), cm.w('full'))}>
          <div className={cm.sp('mb', 8)}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t(
                'login.eyebrow',
                { tagline: APP_TAGLINE },
                { defaultValue: '{{tagline}} · sign in' },
              )}
            </p>
            <h1
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('login.heading', { app: APP_NAME }, { defaultValue: 'Sign in to {{app}}' })}
            </h1>
            <p
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'login.subheading',
                {},
                { defaultValue: 'Open the floor, run the room, and certify the result.' },
              )}
            </p>
          </div>

          <div
            className={cm.cn(
              cm.sp('p', 8),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.shadow('md'),
              cm.shadowColor('primary', 5),
            )}
          >
            {error ? (
              <div
                role="alert"
                aria-live="assertive"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.sp('mb', 5),
                  cm.cornerRadius('xl'),
                  cm.bgColor('error', 10),
                  cm.textColor('error'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                )}
              >
                {error.message}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className={cm.stack(4)}>
              <Field
                id="email"
                type="email"
                icon="mail"
                label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                placeholder={t('login.emailPlaceholder', {}, { defaultValue: 'you@quorum.gov' })}
                value={email}
                onChange={setEmail}
                autoComplete="email"
                required
              />
              <Field
                id="password"
                type="password"
                icon="lock"
                label={t('auth.login.password', {}, { defaultValue: 'Password' })}
                placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
                value={password}
                onChange={setPassword}
                autoComplete="current-password"
                required
              />

              <div className={cm.flex({ align: 'center', justify: 'between' })}>
                <label
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <input
                    type="checkbox"
                    className={cm.cn(
                      cm.cornerRadius('default'),
                      cm.accentColor('primary'),
                      cm.h(4),
                      cm.w(4),
                    )}
                  />
                  {t('login.remember', {}, { defaultValue: 'Remember me for 30 days' })}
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

              <button
                type="submit"
                disabled={isLoggingIn}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.sp('mt', 2),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 20),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.when({ on: 'disabled' }).opacity(50),
                  cm.transition('opacity'),
                )}
              >
                {isLoggingIn
                  ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
                  : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </button>
            </form>

            <div className={cm.sp('mt', 8)}>
              <OAuthButtons />
            </div>

            <div
              className={cm.cn(
                cm.flex({ wrap: 'wrap', align: 'center', justify: 'center', gap: 'md' }),
                cm.sp('mt', 6),
              )}
            >
              <LegalModalLinks
                linkClassName={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
                appName={APP_NAME}
                loadContent={loadContent}
                privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
                termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
              />
            </div>
          </div>

          <p
            className={cm.cn(
              cm.sp('mt', 8),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('login.noAccount', { app: APP_NAME }, { defaultValue: 'New to {{app}}?' })}{' '}
            <Link
              to="/signup"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('login.createAccount', {}, { defaultValue: 'Start a free poll' })}
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}

interface FieldProps {
  id: string
  type: string
  label: string
  placeholder: string
  icon: string
  value: string
  onChange: (v: string) => void
  autoComplete?: string
  required?: boolean
}

function Field({
  id,
  type,
  label,
  placeholder,
  icon,
  value,
  onChange,
  autoComplete,
  required,
}: FieldProps) {
  const cm = getClassMap()
  return (
    <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </label>
      <div
        className={cm.cn(
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-lowest'),
          cm.when({ on: 'focus-within' }).borderColor('primary'),
          cm.when({ on: 'focus-within' }).ring(2),
          cm.when({ on: 'focus-within' }).ringColor('primary', 20),
          cm.transition('all'),
        )}
      >
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize({ px: 20 }),
            cm.textColor('on-surface-variant'),
          )}
        >
          {icon}
        </span>
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          className={cm.cn(
            cm.sp('ml', 3),
            cm.flexFactor(1),
            cm.bgColor('transparent'),
            cm.borderStyle('none'),
            cm.outline('none'),
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
          )}
        />
      </div>
    </div>
  )
}
