import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthShell } from '../components/AuthShell.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, navigate])
  const { status, error, signup } = useSignup()
  const [role, setRole] = useState<'student' | 'tutor'>('student')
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
  const [showPassword, setShowPassword] = useState(false)

  const isSigningUp = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await signup({ email, password, name: name || undefined })
      clearAuthForm()
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      /* tracked in hook */
    }
  }

  return (
    <AuthShell
      eyebrow={t(
        'signup.eyebrow',
        { appName: APP_NAME },
        { defaultValue: 'Welcome to {{appName}}' },
      )}
      heading={t('signup.heading', {}, { defaultValue: 'Where minds meet — start free.' })}
      subheading={t(
        'signup.subheading',
        {},
        {
          defaultValue:
            'Create an account to book sessions, message tutors, and track your progress.',
        },
      )}
      footerLeft={t('signup.terms', {}, { defaultValue: 'By signing up you agree to our Terms.' })}
      footerRight={
        <Link
          to="/login"
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
            cm.decorationThickness(2),
            cm.underlineOffset(4),
          )}
        >
          {t('signup.backToLogin', {}, { defaultValue: 'Already have an account? Sign in →' })}
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className={cm.stack(5)}>
        <div className={cm.stack(2)}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('signup.role', {}, { defaultValue: 'I’m joining as' })}
          </span>
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container-low'),
              cm.sp('p', 1),
            )}
          >
            {(['student', 'tutor'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={cm.cn(
                  cm.flex1,
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.transition('all'),
                  role === r
                    ? cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.shadow('sm'),
                        cm.textColor('on-surface'),
                      )
                    : cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textColor('on-surface'),
                      ),
                )}
              >
                {t(`signup.role.${r}`, {}, { defaultValue: r === 'student' ? 'Learner' : 'Tutor' })}
              </button>
            ))}
          </div>
        </div>

        <Field label={t('signup.name', {}, { defaultValue: 'Full name' })}>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            className={cm.cn(
              cm.w('full'),
              cm.textSize('sm'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
            )}
            placeholder="Sara Ahmed"
          />
        </Field>

        <Field label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}>
          <span className={cm.cn(cm.position('relative'), cm.display('block'))}>
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
              )}
            >
              mail
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              className={cm.cn(
                cm.w('full'),
                cm.textSize('sm'),
                cm.sp('pl', 11),
                cm.sp('pr', 4),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
              )}
              placeholder={`you@${APP_NAME.toLowerCase()}.app`}
            />
          </span>
        </Field>

        <Field label={t('auth.login.password', {}, { defaultValue: 'Password' })}>
          <span className={cm.cn(cm.position('relative'), cm.display('block'))}>
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
              )}
            >
              lock
            </span>
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              minLength={8}
              className={cm.cn(
                cm.w('full'),
                cm.textSize('sm'),
                cm.sp('pl', 11),
                cm.sp('pr', 12),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
              )}
              placeholder="At least 8 characters"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', 3),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
                cm.sp('p', 1),
              )}
              aria-label={
                showPassword
                  ? t('signup.hidePassword', {}, { defaultValue: 'Hide password' })
                  : t('signup.showPassword', {}, { defaultValue: 'Show password' })
              }
            >
              <span className={cm.cn('material-symbols-outlined')}>
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </span>
        </Field>

        {error && (
          <p
            role="alert"
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('p', 3),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
            )}
          >
            {error.message}
          </p>
        )}

        <button
          type="submit"
          disabled={isSigningUp}
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
            cm.cornerRadius('xl'),
            cm.sp('py', 3.5),
            cm.textColor('on-primary'),
            cm.shadow('lg'),
            cm.transition('transform'),
            cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
          style={{
            background:
              'linear-gradient(135deg, var(--mol-color-primary) 0%, var(--mol-color-primary-dark) 100%)',
          }}
        >
          {isSigningUp
            ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
            : t(
                'signup.signUp',
                { role: role === 'student' ? 'learner' : 'tutor' },
                { defaultValue: 'Create my {{role}} account' },
              )}
          {!isSigningUp && (
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
              arrow_forward
            </span>
          )}
        </button>
      </form>

      <OAuthButtons />
    </AuthShell>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const cm = getClassMap()
  return (
    <label className={cm.stack(2)}>
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </span>
      {children}
    </label>
  )
}
