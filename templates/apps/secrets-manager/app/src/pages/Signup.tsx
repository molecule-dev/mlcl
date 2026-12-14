import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuthShell } from '../components/AuthShell.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/vaults', { replace: true })
  }, [isAuthenticated, navigate])
  const { status, error, signup } = useSignup()
  // Cross-view auth form persistence via the shared @molecule hook: the
  // non-secret identity fields (email, name) are shared across the auth
  // views (Login/Signup/Forgot/Reset) and cleared on success. Secrets
  // (password) are deliberately kept in LOCAL state, never shared — see
  // useAuthFormState's docs for the rationale.
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const name = authFormFields.name ?? ''
  const setName = (value: string): void => setAuthFormField('name', value)
  const [password, setPassword] = useState('')

  const isSigningUp = status === 'pending'

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    try {
      await signup({ email, password, name: name || undefined })
      clearAuthForm()
      navigate('/vaults', { replace: true })
    } catch (_error) {
      /* error rendered below via error hook state */
    }
  }

  return (
    <AuthShell
      heading={t('signup.heading', {}, { defaultValue: 'Create your vault' })}
      tagline={t(
        'signup.tagline',
        {},
        { defaultValue: 'Start with a free workspace — no credit card required.' },
      )}
      footer={
        <>
          {t('signup.haveAccount', {}, { defaultValue: 'Already have a vault?' })}{' '}
          <Link
            to="/login"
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
            {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </Link>
        </>
      }
    >
      <form
        className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(5))}
        onSubmit={handleSubmit}
      >
        <Field
          id="signup-name"
          icon="person"
          label={t('form.displayName', {}, { defaultValue: 'Display name' })}
          placeholder="Ada Lovelace"
          type="text"
          autoComplete="name"
          value={name}
          onChange={setName}
          required={false}
        />
        <Field
          id="signup-email"
          icon="mail"
          label={t('auth.workEmail', {}, { defaultValue: 'Work email' })}
          placeholder="you@arcanum.dev"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
        />
        <Field
          id="signup-password"
          icon="lock"
          label={t('signup.password', {}, { defaultValue: 'Master password' })}
          placeholder="•••••••••••• (min 12 characters)"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
        />

        {error && (
          <div
            role="alert"
            data-mol-id="signup-error"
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
          disabled={isSigningUp}
          className={cm.cn(
            'group',
            cm.sp('mt', 2),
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
            {isSigningUp
              ? t('signup.creating', {}, { defaultValue: 'Provisioning vault…' })
              : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
          </span>
          <span
            aria-hidden="true"
            className="material-symbols-outlined"
            style={{ fontSize: '0.875rem' }}
          >
            arrow_forward
          </span>
        </button>
      </form>

      <OAuthButtons />
    </AuthShell>
  )
}

interface FieldProps {
  id: string
  icon: string
  label: string
  placeholder: string
  type: string
  autoComplete?: string
  required?: boolean
  value: string
  onChange: (v: string) => void
}

function Field({
  id,
  icon,
  label,
  placeholder,
  type,
  autoComplete,
  required = true,
  value,
  onChange,
}: FieldProps) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.display('block'),
          cm.fontFamily('mono'),
          cm.textSize({ px: 11 }),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          'text-muted',
        )}
      >
        {label}
      </label>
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
          required={required}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cm.cn(
            cm.h(10),
            cm.w('full'),
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.borderColor('border'),
            cm.bgColor('background'),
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
    </div>
  )
}

export default Signup
