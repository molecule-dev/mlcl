import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuthShell } from '../components/AuthShell.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { login, isAuthenticated } = useAuth()
  const navigate = useNavigate()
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
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, navigate])

  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login({ email, password })
      clearAuthForm()
      navigate('/dashboard')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('login.failed', {}, { defaultValue: 'Sign in failed. Check your credentials.' }),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      heading={t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })}
      subheading={t('login.subheading', {}, { defaultValue: 'Sign in to the moderation console' })}
      footer={
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('login.noAccount', {}, { defaultValue: 'Need access?' })}{' '}
          <Link
            className={cm.cn(
              cm.textColor('primary'),
              cm.fontWeight('semibold'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
            to="/signup"
          >
            {t('auth.signup.createAnAccount', {}, { defaultValue: 'Create an account' })}
          </Link>
        </p>
      }
    >
      <OAuthButtons />
      <form
        onSubmit={handleSubmit}
        data-mol-id="login-form"
        className={cm.cn(cm.stack(5))}
        noValidate
      >
        <AuthField
          id="login-email"
          label={t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
          type="email"
          autoComplete="email"
          placeholder={t('login.emailHint', {}, { defaultValue: 'you@yourdomain.com' })}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <div>
          <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }), cm.sp('mb', 2))}>
            <FieldLabel htmlFor="login-password">
              {t('auth.login.password', {}, { defaultValue: 'Password' })}
            </FieldLabel>
            <Link
              to="/forgot-password"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
            </Link>
          </div>
          <AuthInput
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>
        {error && <FormErrorMessage>{error}</FormErrorMessage>}
        <SubmitButton submitting={submitting}>
          {submitting
            ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
            : t('login.submit', {}, { defaultValue: 'Sign In' })}
        </SubmitButton>
      </form>
    </AuthShell>
  )
}

interface AuthFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string
  id: string
}

function AuthField({ label, id, ...inputProps }: AuthFieldProps) {
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <AuthInput id={id} {...inputProps} />
    </div>
  )
}

function FieldLabel({ children, htmlFor }: { children: React.ReactNode; htmlFor: string }) {
  const cm = getClassMap()
  return (
    <label
      htmlFor={htmlFor}
      className={cm.cn(
        cm.display('block'),
        cm.textSize({ px: 11 }),
        cm.fontWeight('bold'),
        cm.textColor('on-surface-variant'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        cm.sp('mb', 2),
      )}
    >
      {children}
    </label>
  )
}

function AuthInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const cm = getClassMap()
  return (
    <input
      {...props}
      className={cm.cn(
        cm.w('full'),
        cm.bgColor('surface-container-low'),
        cm.borderWidth(0),
        cm.borderWidth(2, 'bottom'),
        cm.borderColor('transparent'),
        cm.when({ on: 'focus' }).borderColor('primary'),
        cm.when({ on: 'focus' }).outline('none'),
        cm.textColor('on-surface'),
        cm.textSize('base'),
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.cornerRadius('lg'),
        cm.transition('colors'),
        'auth-input-hint',
      )}
    />
  )
}

function FormErrorMessage({ children }: { children: React.ReactNode }) {
  const cm = getClassMap()
  return (
    <div
      role="alert"
      className={cm.cn(
        cm.cornerRadius('lg'),
        cm.bgColor('error-container', 40),
        cm.borderWidth(),
        cm.borderColor('error', undefined, 40),
        cm.textColor('on-error-container'),
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.textSize('sm'),
      )}
    >
      {children}
    </div>
  )
}

function SubmitButton({
  submitting,
  children,
}: {
  submitting: boolean
  children: React.ReactNode
}) {
  const cm = getClassMap()
  return (
    <button
      type="submit"
      disabled={submitting}
      className={cm.cn(
        cm.w('full'),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.textColor('white'),
        cm.fontWeight('bold'),
        cm.textSize('sm'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('wide'),
        cm.sp('px', 6),
        cm.sp('py', 4),
        cm.cornerRadius('lg'),
        cm
          .when({ on: 'hover' })
          .shadow({ x: 0, y: 8, blur: 16, color: { rgb: [249, 115, 22], alpha: 0.2 } }),
        cm.transition('all'),
        cm.sp('mt', 2),
        cm.when({ on: 'disabled' }).opacity(60),
        cm.when({ on: 'disabled' }).cursor('not-allowed'),
      )}
    >
      {children}
    </button>
  )
}

export { AuthField, AuthInput, FieldLabel, FormErrorMessage, SubmitButton }
export default Login
