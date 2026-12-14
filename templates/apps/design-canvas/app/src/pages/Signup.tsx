import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLegalModals } from '@molecule/app-legal-pages-react'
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
    if (isAuthenticated) navigate('/dashboard', { replace: true })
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
  // In-place Privacy/Terms modals (the standalone /privacy and /terms routes
  // still exist for deep links) — shared @molecule legal-modal hook.
  const {
    openPrivacy,
    openTerms,
    modals: legalModals,
  } = useLegalModals({
    appName: APP_NAME,
    loadContent,
  })

  const isPending = status === 'pending'
  const passwordMismatch = confirm.length > 0 && confirm !== password

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (passwordMismatch) return
    try {
      await signup({
        email,
        password,
        name: `${firstName} ${lastName}`.trim(),
        metadata: { firstName, lastName },
      })
      clearAuthForm()
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // error is tracked in hook state (error) and surfaced by the form
    }
  }

  const inputClass = cm.cn(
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
  )
  const labelClass = cm.cn(
    cm.fontWeight('bold'),
    cm.textSize('xs'),
    cm.textTransform('uppercase'),
    cm.letterSpacing('widest'),
    cm.textColor('on-surface-variant'),
  )
  const legalLinkClass = cm.cn(
    cm.fontWeight('bold'),
    cm.textColor('on-surface'),
    cm.when({ on: 'hover' }).textColor('primary'),
    cm.textDecoration('underline'),
    cm.transition('colors'),
  )

  return (
    <AuthShell
      eyebrow={t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })!}
      heading={t('signup.heading', {}, { defaultValue: 'Make your first canvas in 60 seconds' })!}
      subheading={t(
        'signup.subheading',
        {},
        {
          defaultValue:
            'A free workspace ships with three live boards, the full template library, and unlimited viewers.',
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
      legal={
        <>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textAlign('center'),
              cm.lineHeight('relaxed'),
              cm.textColor('on-surface-variant'),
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
        </>
      }
    >
      <form onSubmit={handleSubmit} data-mol-id="signup-form" className={cm.cn(cm.stack(5))}>
        <div className={cm.cn(cm.grid({ cols: 2, gap: 'md' }))}>
          <label className={cm.cn(cm.stack(2))}>
            <span className={labelClass}>
              {t('form.firstName', {}, { defaultValue: 'First name' })}
            </span>
            <input
              id="signup-first-name"
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              autoComplete="given-name"
              required
              placeholder={t('signup.firstNamePlaceholder', {}, { defaultValue: 'Mara' })!}
              className={inputClass}
            />
          </label>
          <label className={cm.cn(cm.stack(2))}>
            <span className={labelClass}>
              {t('form.lastName', {}, { defaultValue: 'Last name' })}
            </span>
            <input
              id="signup-last-name"
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              autoComplete="family-name"
              required
              placeholder={t('signup.lastNamePlaceholder', {}, { defaultValue: 'Vieira' })!}
              className={inputClass}
            />
          </label>
        </div>
        <label className={cm.cn(cm.stack(2))}>
          <span className={labelClass}>
            {t('auth.workEmail', {}, { defaultValue: 'Work email' })}
          </span>
          <input
            id="signup-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            placeholder={t('signup.emailPlaceholder', {}, { defaultValue: 'mara@studio.com' })!}
            className={inputClass}
          />
        </label>
        <label className={cm.cn(cm.stack(2))}>
          <span className={labelClass}>
            {t('auth.login.password', {}, { defaultValue: 'Password' })}
          </span>
          <input
            id="signup-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
            minLength={8}
            placeholder={t('signup.passwordPlaceholder', {}, { defaultValue: 'min 8 characters' })!}
            className={inputClass}
          />
        </label>
        <label className={cm.cn(cm.stack(2))}>
          <span className={labelClass}>
            {t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
          </span>
          <input
            id="signup-confirm"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            required
            className={inputClass}
          />
          {passwordMismatch && (
            <span
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize('xs'),
                cm.textColor('on-error-container'),
              )}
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
          disabled={isPending || passwordMismatch}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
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
          {isPending
            ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
            : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>arrow_forward</span>
        </button>
      </form>
    </AuthShell>
  )
}

export default Signup
