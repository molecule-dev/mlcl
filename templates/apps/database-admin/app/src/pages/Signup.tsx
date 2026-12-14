import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthShell } from '../components/AuthShell.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { loadContent } from '../config.js'

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/connections', { replace: true })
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
  const [confirm, setConfirm] = useState('')
  const [mismatch, setMismatch] = useState(false)

  const isRegistering = status === 'pending'

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (password !== confirm) {
      setMismatch(true)
      return
    }
    setMismatch(false)
    try {
      await signup({ email, password, name })
      clearAuthForm()
      navigate('/connections', { replace: true })
    } catch (_error) {
      /* error rendered below via the error state */
    }
  }

  return (
    <AuthShell
      heading={t(
        'signup.heading',
        { appName: APP_NAME },
        { defaultValue: 'Create your {{appName}} account' },
      )}
      tagline={t('signup.tagline', {}, { defaultValue: 'Spin up access in under a minute.' })}
      footer={
        <div className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
          <div>
            {t('auth.login.alreadyHaveAccount', {}, { defaultValue: 'Already have an account?' })}{' '}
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
        className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(4))}
        onSubmit={handleSubmit}
      >
        <Field
          id="signup-name"
          icon="badge"
          label={t('form.fullName', {}, { defaultValue: 'Full name' })}
          placeholder="Ada Lovelace"
          type="text"
          autoComplete="name"
          value={name}
          onChange={setName}
        />
        <Field
          id="signup-email"
          icon="mail"
          label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          placeholder="admin@domain.com"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
        />
        <Field
          id="signup-password"
          icon="lock"
          label={t('auth.login.password', {}, { defaultValue: 'Password' })}
          placeholder="••••••••"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
        />
        <Field
          id="signup-confirm"
          icon="check"
          label={t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
          placeholder="••••••••"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={setConfirm}
        />

        {(mismatch || error) && (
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
            {mismatch
              ? t(
                  'auth.signup.passwordsDoNotMatchPeriod',
                  {},
                  { defaultValue: 'Passwords do not match.' },
                )
              : error?.message}
          </div>
        )}

        <button
          type="submit"
          disabled={isRegistering}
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
            {isRegistering
              ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
              : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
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

function Field({
  id,
  icon,
  label,
  placeholder,
  type,
  autoComplete,
  value,
  onChange,
}: {
  id: string
  icon: string
  label: string
  placeholder: string
  type: string
  autoComplete?: string
  value: string
  onChange: (v: string) => void
}) {
  const cm = getClassMap()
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
    </div>
  )
}

export default Signup
