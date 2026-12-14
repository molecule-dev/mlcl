import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { ThemeToggle } from '../components/ThemeToggle.js'
import { loadContent } from '../config.js'

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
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
  const organization = authFormFields.organization ?? ''
  const setOrganization = (value: string): void => setAuthFormField('organization', value)
  const name = authFormFields.name ?? ''
  const setName = (value: string): void => setAuthFormField('name', value)
  const [password, setPassword] = useState('')

  const isSigningUp = status === 'pending'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await signup({ email, password, name: name || undefined })
      clearAuthForm()
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // Error tracked in hook state; UI reads signupError from the hook.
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
              {t('signup.eyebrow', {}, { defaultValue: 'Open the floor · free' })}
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
              {t(
                'signup.heading',
                { app: APP_NAME },
                { defaultValue: 'Create your {{app}} workspace' },
              )}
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
                { defaultValue: 'No credit card. The Free plan is yours forever.' },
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
                id="name"
                type="text"
                icon="person"
                label={t('auth.signup.name', {}, { defaultValue: 'Your name' })}
                placeholder={t('signup.namePlaceholder', {}, { defaultValue: 'Alex Reyes' })}
                value={name}
                onChange={setName}
                autoComplete="name"
              />
              <Field
                id="organization"
                type="text"
                icon="business"
                label={t('form.organization', {}, { defaultValue: 'Organization' })}
                placeholder={t(
                  'signup.orgPlaceholder',
                  {},
                  { defaultValue: 'Hartford City Council' },
                )}
                value={organization}
                onChange={setOrganization}
                autoComplete="organization"
              />
              <Field
                id="email"
                type="email"
                icon="mail"
                label={t('auth.workEmail', {}, { defaultValue: 'Work email' })}
                placeholder={t('signup.emailPlaceholder', {}, { defaultValue: 'you@quorum.gov' })}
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
                placeholder={t(
                  'common.atLeast12Characters',
                  {},
                  { defaultValue: 'At least 12 characters' },
                )}
                value={password}
                onChange={setPassword}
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
                {isSigningUp
                  ? t(
                      'common.creatingWorkspaceEllipsis',
                      {},
                      { defaultValue: 'Creating workspace…' },
                    )
                  : t('signup.cta', {}, { defaultValue: 'Create organization' })}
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
