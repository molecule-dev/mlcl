import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLegalModals } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { LoginBrandPanel } from '../components/LoginBrandPanel.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { loadContent } from '../config.js'

type Role = 'seeker' | 'employer'

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, navigate])
  const { status, error, signup } = useSignup()
  const [role, setRole] = useState<Role>('seeker')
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
  const firstName = authFormFields.firstName ?? ''
  const setFirstName = (value: string): void => setAuthFormField('firstName', value)
  const lastName = authFormFields.lastName ?? ''
  const setLastName = (value: string): void => setAuthFormField('lastName', value)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const isSigningUp = status === 'pending'
  // In-place Privacy/Terms modals (no navigation) — same bonded legal HTML
  // as the standalone /privacy and /terms routes, pre-loaded via loadContent.
  const { openPrivacy, openTerms, modals } = useLegalModals({
    appName: APP_NAME,
    loadContent,
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError(null)
    if (password !== confirmPassword) {
      setLocalError(
        t('signup.passwordMismatch', {}, { defaultValue: 'Passwords don\u2019t match.' }),
      )
      return
    }
    try {
      await signup({
        email,
        password,
        name: [firstName, lastName].filter(Boolean).join(' ') || undefined,
      })
      clearAuthForm()
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      /* error tracked in hook */
    }
  }

  return (
    <>
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.display('flex'),
          cm.bgColor('background'),
          cm.textColor('on-surface'),
          cm.antialiased,
        )}
      >
        <LoginBrandPanel />
        <main
          className={cm.cn(
            cm.flexFactor(1),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.sp('px', 6),
            cm.sp('py', 10),
          )}
        >
          <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
            <header className={cm.sp('mb', 8)}>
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
                  'signup.eyebrow',
                  { app: APP_NAME },
                  { defaultValue: 'Create your {{app}} account' },
                )}
              </p>
              <h1
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('signup.heading', {}, { defaultValue: 'Find roles, post roles, hire faster.' })}
              </h1>
              <p
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'signup.subheading',
                  {},
                  {
                    defaultValue: 'Free to start for seekers and employers — no card required.',
                  },
                )}
              </p>
            </header>

            <RoleToggle role={role} onChange={setRole} />

            {error || localError ? (
              <div
                role="alert"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.sp('mt', 6),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('error', 10),
                  cm.textColor('error'),
                  cm.fontWeight('semibold'),
                )}
              >
                {localError ?? error?.message}
              </div>
            ) : null}

            <form
              onSubmit={handleSubmit}
              className={cm.cn(cm.sp('mt', 6), cm.flex({ direction: 'col', gap: 'md' }))}
            >
              <div
                className={cm.cn(
                  cm.display('grid'),
                  cm.gap(4),
                  cm.when({ from: 'md' }).gridColumns(2),
                )}
              >
                <Field
                  id="firstName"
                  label={t('form.firstName', {}, { defaultValue: 'First name' })}
                  placeholder={t('signup.firstNamePlaceholder', {}, { defaultValue: 'Maya' })}
                  value={firstName}
                  onChange={setFirstName}
                  icon="badge"
                  autoComplete="given-name"
                />
                <Field
                  id="lastName"
                  label={t('form.lastName', {}, { defaultValue: 'Last name' })}
                  placeholder={t('signup.lastNamePlaceholder', {}, { defaultValue: 'Chen' })}
                  value={lastName}
                  onChange={setLastName}
                  icon="badge"
                  autoComplete="family-name"
                />
              </div>
              <Field
                id="email"
                type="email"
                label={t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
                placeholder={t(
                  'settings.emailPlaceholder',
                  {},
                  { defaultValue: 'you@company.com' },
                )}
                icon="mail"
                value={email}
                onChange={setEmail}
                autoComplete="email"
                required
              />
              <Field
                id="password"
                type="password"
                label={t('auth.login.password', {}, { defaultValue: 'Password' })}
                placeholder={t(
                  'signup.passwordPlaceholder',
                  {},
                  { defaultValue: 'At least 8 characters' },
                )}
                icon="lock"
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
                required
              />
              <Field
                id="confirm"
                type="password"
                label={t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
                placeholder={t(
                  'signup.confirmPlaceholder',
                  {},
                  { defaultValue: 'Repeat password' },
                )}
                icon="lock"
                value={confirmPassword}
                onChange={setConfirmPassword}
                autoComplete="new-password"
                required
              />

              <button
                type="submit"
                disabled={isSigningUp}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.sp('mt', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 20),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {isSigningUp
                  ? t('signup.creating', {}, { defaultValue: 'Creating account\u2026' })
                  : role === 'employer'
                    ? t('signup.ctaEmployer', {}, { defaultValue: 'Create employer account' })
                    : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
              </button>
            </form>

            <div className={cm.sp('mt', 8)}>
              <OAuthButtons />
            </div>

            <p
              className={cm.cn(
                cm.sp('mt', 8),
                cm.textCenter,
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('auth.login.alreadyHaveAccount', {}, { defaultValue: 'Already have an account?' })}{' '}
              <Link
                to="/login"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            </p>

            <p
              className={cm.cn(
                cm.sp('mt', 4),
                cm.textCenter,
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'auth.legalConsent',
                {},
                { defaultValue: 'By creating an account, you agree to our' },
              )}{' '}
              <button
                type="button"
                onClick={openTerms}
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('nav.terms', {}, { defaultValue: 'Terms' })}
              </button>{' '}
              {t('common.and', {}, { defaultValue: 'and' })}{' '}
              <button
                type="button"
                onClick={openPrivacy}
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              </button>
            </p>
          </div>
        </main>
      </div>
      {modals}
    </>
  )
}

function RoleToggle({ role, onChange }: { role: Role; onChange: (r: Role) => void }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const options: Array<{ value: Role; label: string; defaultLabel: string; hint: string }> = [
    {
      value: 'seeker',
      label: 'signup.roleSeeker',
      defaultLabel: 'I\u2019m looking for a job',
      hint: 'signup.roleSeekerHint',
    },
    {
      value: 'employer',
      label: 'signup.roleEmployer',
      defaultLabel: 'I\u2019m hiring talent',
      hint: 'signup.roleEmployerHint',
    },
  ]
  return (
    <div className={cm.cn(cm.display('grid'), cm.gap(3), cm.when({ from: 'md' }).gridColumns(2))}>
      {options.map((opt) => {
        const active = role === opt.value
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cm.cn(
              cm.sp('p', 4),
              cm.textAlign('left'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.transition('all'),
              active
                ? cm.cn(cm.borderColor('primary'), cm.bgColor('primary', 5), cm.shadow('sm'))
                : cm.cn(
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.bgColor('surface-container-lowest'),
                    cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                  ),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                active ? cm.textColor('primary') : cm.textColor('on-surface'),
              )}
            >
              {t(opt.label, {}, { defaultValue: opt.defaultLabel })}
            </p>
            <p
              className={cm.cn(
                cm.sp('mt', 1),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                opt.hint,
                {},
                {
                  defaultValue:
                    opt.value === 'seeker'
                      ? 'Search, apply, track. Free forever.'
                      : 'Post jobs, review applicants, run a hiring pipeline.',
                },
              )}
            </p>
          </button>
        )
      })}
    </div>
  )
}

interface FieldProps {
  id: string
  label: string
  placeholder?: string
  icon: string
  value: string
  onChange: (v: string) => void
  autoComplete?: string
  type?: string
  required?: boolean
}

function Field({
  id,
  label,
  placeholder,
  icon,
  value,
  onChange,
  autoComplete,
  type = 'text',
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
          cm.flex({ align: 'center' }),
          cm.sp('px', 4),
          cm.sp('py', 3),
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
            cm.fontWeight('medium'),
            cm.textSize('sm'),
            cm.flexFactor(1),
            cm.bgColor('transparent'),
            cm.borderStyle('none'),
            cm.outline('none'),
            cm.textColor('on-surface'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
          )}
        />
      </div>
    </div>
  )
}
