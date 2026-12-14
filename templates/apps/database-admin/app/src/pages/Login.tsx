import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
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
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/connections'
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

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    try {
      await login({ email, password })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      /* error rendered below via the error state */
    }
  }

  return (
    <AuthShell
      heading={t(
        'login.heading',
        { appName: APP_NAME },
        { defaultValue: 'Sign in to {{appName}}' },
      )}
      tagline={t('login.tagline', {}, { defaultValue: 'Extract. Query. Command.' })}
      footer={
        <div className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
          <div>
            {t('login.noAccount', {}, { defaultValue: 'Need an account?' })}{' '}
            <Link
              to="/signup"
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.fontWeight('medium'),
                'text-text',
                cm.textDecoration('underline'),
                cm.decorationColor('border'),
                cm.underlineOffset(4),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('login.requestAccess', {}, { defaultValue: 'Request access' })}
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.gap(4),
              cm.textSize('xs'),
            )}
          >
            <LegalModalLinks
              linkClassName={cm.cn(
                cm.fontWeight('medium'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
            />
          </div>
        </div>
      }
    >
      <form
        className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(5))}
        onSubmit={handleSubmit}
      >
        <FieldRow
          id="login-email"
          icon="mail"
          label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          placeholder="admin@domain.com"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
        />
        <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
            <label
              htmlFor="login-password"
              className={cm.cn(
                cm.display('block'),
                cm.fontFamily('label'),
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                'text-muted',
              )}
            >
              {t('auth.login.password', {}, { defaultValue: 'Password' })}
            </label>
            <Link
              to="/forgot-password"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('primary'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary', 80),
              )}
            >
              {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
            </Link>
          </div>
          <FieldInput
            id="login-password"
            icon="lock"
            placeholder="••••••••"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
          />
        </div>

        {error && (
          <div
            role="alert"
            data-mol-id="login-error"
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
              cm.bgColor('error', 10),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textColor('error'),
            )}
          >
            {error.message}
          </div>
        )}

        <button
          type="submit"
          disabled={isLoggingIn}
          className={cm.cn(
            'group',
            cm.sp('mt', 4),
            cm.display('flex'),
            cm.h(10),
            cm.w('full'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.gap(2),
            cm.cornerRadius('md'),
            cm.bgColor('primary'),
            cm.fontFamily('headline'),
            cm.fontWeight('bold'),
            cm.textColor('on-primary'),
            cm.transition('all'),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
            cm.when({ on: 'focus' }).outline('none'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringColor('primary'),
            cm.when({ on: 'focus' }).ringOffset(2),
            cm.when({ on: 'focus' }).ringOffsetColor('surface'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          <span>
            {isLoggingIn
              ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
              : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </span>
          <span
            aria-hidden="true"
            className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'), cm.fontWeight('bold'))}
          >
            keyboard_return
          </span>
        </button>
      </form>

      <OAuthButtons />
    </AuthShell>
  )
}

function FieldRow(props: FieldInputProps & { label: string }) {
  const cm = getClassMap()
  const { label, id, ...rest } = props
  return (
    <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.display('block'),
          cm.fontFamily('label'),
          cm.textSize({ px: 11 }),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          'text-muted',
        )}
      >
        {label}
      </label>
      <FieldInput id={id} {...rest} />
    </div>
  )
}

interface FieldInputProps {
  id: string
  icon: string
  placeholder: string
  type: string
  autoComplete?: string
  value: string
  onChange: (v: string) => void
}

function FieldInput({
  id,
  icon,
  placeholder,
  type,
  autoComplete,
  value,
  onChange,
}: FieldInputProps) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.position('relative'), cm.display('flex'), cm.alignItems('center'))}>
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.iconGlyphFont,
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('left', 3),
          cm.textSize('lg'),
          'text-muted/60',
        )}
      >
        {icon}
      </span>
      <input
        id={id}
        type={type}
        autoComplete={autoComplete}
        required
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cm.cn(
          cm.h(10),
          cm.w('full'),
          cm.cornerRadius('default'),
          cm.borderWidth(),
          cm.borderColor('border'),
          'bg-bg',
          cm.sp('pl', 10),
          cm.sp('pr', 3),
          cm.fontFamily('mono'),
          cm.textSize('sm'),
          'text-text',
          'placeholder:text-muted/40',
          cm.transition('all'),
          cm.when({ on: 'focus' }).borderColor('primary'),
          cm.when({ on: 'focus' }).outline('none'),
          cm.when({ on: 'focus' }).ring(1),
          cm.when({ on: 'focus' }).ringColor('primary'),
        )}
      />
    </div>
  )
}

export default Login
