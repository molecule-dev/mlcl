import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useAuth, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuthBrandPanel } from '../components/AuthBrandPanel.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { register } = useAuth()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, navigate])
  // Cross-view auth form persistence via the shared @molecule hook: the
  // non-secret identity fields (email, firstName, lastName) are shared across the auth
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
  const companyName = authFormFields.companyName ?? ''
  const setCompanyName = (value: string): void => setAuthFormField('companyName', value)
  const firstName = authFormFields.firstName ?? ''
  const setFirstName = (value: string): void => setAuthFormField('firstName', value)
  const lastName = authFormFields.lastName ?? ''
  const setLastName = (value: string): void => setAuthFormField('lastName', value)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (password !== confirm) {
      setError(
        t('auth.signup.passwordsDoNotMatchPeriod', {}, { defaultValue: 'Passwords do not match.' }),
      )
      return
    }
    setLoading(true)
    // Yield a frame so the spinner DOM update flushes before the network
    // request fires.
    await new Promise((resolve) => setTimeout(resolve, 80))
    try {
      await register({
        email,
        password,
        firstName,
        lastName,
        companyName,
      } as Parameters<typeof register>[0])
      clearAuthForm()
      navigate('/dashboard')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('signup.failed', {}, { defaultValue: 'Could not create account.' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({}),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.flexDirection('col'),
        cm.when({ from: 'md' }).flexDirection('row'),
      )}
    >
      <AuthBrandPanel />
      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
          cm.w('full'),
          cm.when({ from: 'md' }).w({ percent: 45 }),
          cm.when({ from: 'lg' }).sp('p', 12),
          cm.position('relative'),
        )}
      >
        <div className={cm.cn(cm.hiddenFrom('md'), cm.alignSelf('start'), cm.sp('mb', 10))}>
          <BrandWordmark as="span" size="lg" />
        </div>

        <div className={cm.cn(cm.w('full'), cm.maxW({ px: 480 }))}>
          <header
            className={cm.cn(
              cm.sp('mb', 8),
              cm.textAlign('center'),
              cm.when({ from: 'md' }).textAlign('left'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mb', 3),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.3 }),
                cm.textColor('primary'),
              )}
            >
              {t('signup.eyebrow', {}, { defaultValue: 'Free 30-day trial' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.sp('mb', 2),
                cm.letterSpacing('tight'),
              )}
            >
              {t('auth.signup.createYourAccount', {}, { defaultValue: 'Create your account' })}
            </h1>
            <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
              {t('signup.subheading', {}, { defaultValue: 'Set up your books in under a minute.' })}
            </p>
          </header>

          {error ? (
            <div
              role="alert"
              aria-live="assertive"
              className={cm.cn(
                cm.sp('p', 3),
                cm.sp('mb', 4),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.bgColor('error', 10),
                cm.textColor('error'),
              )}
            >
              {error}
            </div>
          ) : null}

          <form className={cm.cn(cm.spaceBetween(5, 'vertical'))} onSubmit={handleSubmit}>
            <div className={cm.grid({ cols: 2, gap: 'md' })}>
              <Field
                id="signup-first-name"
                label={t('form.firstName', {}, { defaultValue: 'First name' })}
                value={firstName}
                onChange={setFirstName}
                placeholder={t('signup.firstNamePlaceholder', {}, { defaultValue: 'Sarah' })}
                autoComplete="given-name"
              />
              <Field
                id="signup-last-name"
                label={t('form.lastName', {}, { defaultValue: 'Last name' })}
                value={lastName}
                onChange={setLastName}
                placeholder={t('signup.lastNamePlaceholder', {}, { defaultValue: 'Jenkins' })}
                autoComplete="family-name"
              />
            </div>
            <Field
              id="signup-company"
              label={t('signup.companyLabel', {}, { defaultValue: 'Company name' })}
              value={companyName}
              onChange={setCompanyName}
              placeholder={t('signup.companyPlaceholder', {}, { defaultValue: 'Horizon Tech' })}
              icon="business"
              autoComplete="organization"
            />
            <Field
              id="signup-email"
              type="email"
              label={t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
              value={email}
              onChange={setEmail}
              placeholder={t(
                'auth.passwordPlaceholderCompanyEmail',
                {},
                { defaultValue: 'you@company.com' },
              )}
              icon="mail"
              required
              autoComplete="email"
            />
            <Field
              id="signup-password"
              type="password"
              label={t('auth.login.password', {}, { defaultValue: 'Password' })}
              value={password}
              onChange={setPassword}
              placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
              icon="lock"
              required
              autoComplete="new-password"
            />
            <Field
              id="signup-confirm"
              type="password"
              label={t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
              value={confirm}
              onChange={setConfirm}
              placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
              icon="lock"
              required
              autoComplete="new-password"
            />

            <button
              type="submit"
              disabled={loading}
              className={cm.cn(
                cm.sp('py', 3),
                cm.sp('px', 4),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.w('full'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'hover' }).bgColor('primary-dark'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringOffset(2),
                cm.when({ on: 'focus' }).ringColor('primary'),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {loading
                ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
                : t('signup.submit', {}, { defaultValue: 'Create Account' })}
            </button>
          </form>

          <div className={cm.cn(cm.sp('mt', 6))}>
            <OAuthButtons />
          </div>

          <p
            className={cm.cn(
              cm.sp('mt', 8),
              cm.textSize('sm'),
              cm.textCenter,
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.login.alreadyHaveAccount', {}, { defaultValue: 'Already have an account?' })}{' '}
            <Link
              to="/login"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).opacity(80),
              )}
              style={{ color: 'var(--color-accent-text, var(--color-accent))' }}
            >
              {t('signup.signInCta', {}, { defaultValue: 'Sign In' })}
            </Link>
          </p>
        </div>
      </section>
    </div>
  )
}

interface FieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  icon?: string
  required?: boolean
  autoComplete?: string
}

function Field({
  id,
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  icon,
  required,
  autoComplete,
}: FieldProps) {
  const cm = getClassMap()
  return (
    <div>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.sp('mb', 2),
          cm.display('block'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </label>
      <div className={cm.position('relative')}>
        {icon ? (
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0, 'y'),
              cm.offset('left', 0),
              cm.sp('px', 3),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.textColor('on-surface-variant'),
              cm.pointerEvents('none'),
            )}
            aria-hidden="true"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>{icon}</span>
          </span>
        ) : null}
        <input
          id={id}
          type={type}
          required={required}
          value={value}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={cm.cn(
            icon ? cm.sp('pl', 10) : cm.sp('pl', 3),
            cm.sp('pr', 3),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.w('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.cornerRadius('lg'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringColor('primary'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.transition('colors'),
          )}
        />
      </div>
    </div>
  )
}

export default Signup
