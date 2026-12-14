import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLegalModals } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthShell } from '../components/AuthShell.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { loadContent } from '../config.js'

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/library'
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
  // In-place Privacy/Terms modals (the standalone /privacy and /terms routes
  // still exist for deep links) — shared @molecule legal-modal hook.
  const {
    openPrivacy,
    openTerms,
    modals: legalModals,
  } = useLegalModals({ appName: APP_NAME, loadContent })
  const legalLinkClass = cm.cn(
    cm.fontWeight('bold'),
    cm.textColor({ var: '--photo-panel-text-highlight' }),
    cm.when({ on: 'hover' }).textColor({ var: '--photo-danger' }),
    cm.transition('colors'),
  )

  const isLoggingIn = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await login({ email, password })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      // Error tracked in hook state — the hook surfaces it via its own error field
    }
  }

  return (
    <AuthShell
      eyebrow={t('login.eyebrow', {}, { defaultValue: '// sign in' })}
      heading={t('login.heading', {}, { defaultValue: 'Step into the darkroom' })}
      subheading={t(
        'login.subheading',
        {},
        {
          defaultValue:
            'Pick up where you left off — your library, presets, and history are waiting.',
        },
      )}
      bottomLink={{
        to: '/signup',
        prompt: t('auth.login.dontHaveAccount', {}, { defaultValue: "Don't have an account?" }),
        cta: t('login.signUp', {}, { defaultValue: 'Create one' }),
      }}
      showOAuth
      oauth={<OAuthButtons />}
    >
      <form className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(5))} onSubmit={handleSubmit}>
        <FormField
          id="email"
          type="email"
          label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          placeholder={t(
            'login.emailPlaceholder',
            {},
            { defaultValue: 'photographer@lustra.studio' },
          )}
          icon="mail"
          value={email}
          autoComplete="email"
          required
          onChange={setEmail}
        />
        <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
            <label
              htmlFor="password"
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--photo-panel-text-muted' }),
              )}
            >
              {t('auth.login.password', {}, { defaultValue: 'Password' })}
            </label>
            <Link
              to="/forgot-password"
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--photo-panel-text-highlight' }),
                cm.when({ on: 'hover' }).textColor({ var: '--photo-danger' }),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.forgotShort', {}, { defaultValue: 'Forgot?' })}
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.sp('px', 4),
              cm.sp('py', 3.5),
              cm.bgColor({ var: '--photo-input-bg' }),
              cm.borderWidth(),
              cm.borderColor({ var: '--photo-input-border' }),
              cm.cornerRadius('lg'),
              cm.when({ on: 'focus-within' }).borderColor({ var: '--photo-input-border-focus' }),
              cm.transition('colors'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textColor({ var: '--photo-panel-text-muted' }),
                cm.textSize('xl'),
                cm.sp('mr', 3),
              )}
              aria-hidden="true"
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
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.outline('none'),
                cm.textColor({ var: '--photo-input-text' }),
                cm.when({ part: 'placeholder' }).textColor({ var: '--photo-input-placeholder' }),
                cm.fontWeight('medium'),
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
                cm.textColor({ var: '--photo-panel-text-muted' }),
                cm.when({ on: 'hover' }).textColor({ var: '--photo-panel-text-highlight' }),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.textAlign('center'),
              cm.cornerRadius('xl'),
            )}
            style={{
              color: 'var(--mol-color-error)',
              backgroundColor: 'color-mix(in srgb, var(--mol-color-error) 15%, transparent)',
              border: '1px solid color-mix(in srgb, var(--mol-color-error) 40%, transparent)',
            }}
          >
            {error.message}
          </div>
        )}

        <button
          type="submit"
          disabled={isLoggingIn}
          data-mol-id="login-submit"
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.w('full'),
            cm.sp('py', 3.5),
            cm.sp('mt', 2),
            cm.cornerRadius('lg'),
            cm.textColor('white'),
            cm.textSize('base'),
            cm.gradientDirection('r'),
            cm.gradientFrom({ var: '--photo-accent' }),
            cm.gradientTo({ var: '--photo-danger' }),
            cm.when({ on: 'hover' }).opacity(90),
            cm.when({ on: 'active' }).scale(95),
            cm.transition('all'),
            cm.when({ on: 'disabled' }).opacity(60),
            cm.shadow('lg'),
          )}
        >
          {isLoggingIn
            ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
            : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
        </button>
      </form>

      <p
        className={cm.cn(
          cm.textAlign('center'),
          cm.textSize({ px: 10 }),
          cm.fontFamily('mono'),
          cm.lineHeight('relaxed'),
          cm.textColor({ var: '--photo-text-muted' }),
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

interface FormFieldProps {
  id: string
  type: string
  label: string
  placeholder: string
  icon: string
  value: string
  autoComplete?: string
  required?: boolean
  onChange: (value: string) => void
}

function FormField({
  id,
  type,
  label,
  placeholder,
  icon,
  value,
  autoComplete,
  required,
  onChange,
}: FormFieldProps) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(2))}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontFamily('mono'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor({ var: '--photo-panel-text-muted' }),
        )}
      >
        {label}
      </label>
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('center'),
          cm.sp('px', 4),
          cm.sp('py', 3.5),
          cm.bgColor({ var: '--photo-input-bg' }),
          cm.borderWidth(),
          cm.borderColor({ var: '--photo-input-border' }),
          cm.cornerRadius('lg'),
          cm.when({ on: 'focus-within' }).borderColor({ var: '--photo-input-border-focus' }),
          cm.transition('colors'),
        )}
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textColor({ var: '--photo-panel-text-muted' }),
            cm.textSize('xl'),
            cm.sp('mr', 3),
          )}
          aria-hidden="true"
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
            cm.bgColor('transparent'),
            cm.borderStyle('none'),
            cm.outline('none'),
            cm.textColor({ var: '--photo-input-text' }),
            cm.when({ part: 'placeholder' }).textColor({ var: '--photo-input-placeholder' }),
            cm.fontWeight('medium'),
          )}
        />
      </div>
    </div>
  )
}

export default Login
