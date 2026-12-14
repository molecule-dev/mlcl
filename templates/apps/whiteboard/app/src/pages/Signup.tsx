import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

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
    if (isAuthenticated) navigate('/boards', { replace: true })
  }, [isAuthenticated, navigate])
  const { status, error, signup } = useSignup()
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
  const [confirm, setConfirm] = useState('')

  const isSigningUp = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) return
    try {
      await signup({ email, password, name: `${firstName} ${lastName}`.trim() || undefined })
      clearAuthForm()
      navigate('/boards', { replace: true })
    } catch (_error) {
      // tracked in hook state
    }
  }

  return (
    <AuthShell
      eyebrow={t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })!}
      heading={t('signup.heading', {}, { defaultValue: 'Start a board, in 30 seconds' })!}
      subheading={t(
        'signup.subheading',
        {},
        {
          defaultValue:
            'Free for up to 3 collaborators. No credit card needed for the first 14 days.',
        },
      )!}
      showOAuth
      oauth={<OAuthButtons />}
      bottomLink={{
        to: '/login',
        prompt: t(
          'auth.login.alreadyHaveAccount',
          {},
          { defaultValue: 'Already have an account?' },
        )!,
        cta: t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })!,
      }}
    >
      <form onSubmit={handleSubmit} className={cm.cn(cm.stack(5))}>
        <div className={cm.cn(cm.grid({ cols: 2, gap: 'sm' }))}>
          <label className={cm.cn(cm.stack(2))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('form.firstName', {}, { defaultValue: 'First name' })}
            </span>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              autoComplete="given-name"
              required
              placeholder={t('signup.firstNamePlaceholder', {}, { defaultValue: 'Mira' })!}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.cornerRadius('xl'),
                cm.when({ on: 'focus' }).bgColor('surface'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
                cm.transition('all'),
                cm.outline('none'),
              )}
            />
          </label>
          <label className={cm.cn(cm.stack(2))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('form.lastName', {}, { defaultValue: 'Last name' })}
            </span>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              autoComplete="family-name"
              placeholder={t('signup.lastNamePlaceholder', {}, { defaultValue: 'Patel' })!}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.cornerRadius('xl'),
                cm.when({ on: 'focus' }).bgColor('surface'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
                cm.transition('all'),
                cm.outline('none'),
              )}
            />
          </label>
        </div>
        <label className={cm.cn(cm.stack(2))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          </span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            placeholder={t('signup.emailPlaceholder', {}, { defaultValue: 'mira@studio.com' })!}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.fontWeight('medium'),
              cm.textSize('sm'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.cornerRadius('xl'),
              cm.when({ on: 'focus' }).bgColor('surface'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.transition('all'),
              cm.outline('none'),
            )}
          />
        </label>
        <label className={cm.cn(cm.stack(2))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.login.password', {}, { defaultValue: 'Password' })}
          </span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
            placeholder={t('signup.passwordPlaceholder', {}, { defaultValue: '8+ characters' })!}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.fontWeight('medium'),
              cm.textSize('sm'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.cornerRadius('xl'),
              cm.when({ on: 'focus' }).bgColor('surface'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.transition('all'),
              cm.outline('none'),
            )}
          />
        </label>
        <label className={cm.cn(cm.stack(2))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
          </span>
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            required
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.fontWeight('medium'),
              cm.textSize('sm'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.cornerRadius('xl'),
              cm.when({ on: 'focus' }).bgColor('surface'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.transition('all'),
              cm.outline('none'),
            )}
          />
          {confirm && confirm !== password && (
            <span
              className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'), cm.textColor('error'))}
            >
              {t(
                'auth.signup.passwordsDoNotMatchPeriod',
                {},
                { defaultValue: 'Passwords do not match.' },
              )}
            </span>
          )}
        </label>
        {error && (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('p', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container', 40),
              cm.textColor('on-error-container'),
            )}
          >
            {error.message}
          </div>
        )}
        <button
          type="submit"
          disabled={isSigningUp || (confirm !== '' && confirm !== password) || password !== confirm}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-hover'),
            cm.textColor('white'),
            cm.cornerRadius('xl'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
            cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
            cm.transition('transform'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          {isSigningUp
            ? t('common.creatingWorkspaceEllipsis', {}, { defaultValue: 'Creating workspace…' })
            : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>arrow_forward</span>
        </button>
      </form>
    </AuthShell>
  )
}

export default Signup
