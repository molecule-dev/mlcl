import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLegalModals } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { ForjaAuthShell } from '../components/ForjaAuthShell.js'
import { ForjaTextField } from '../components/ForjaTextField.js'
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
  const [confirmPassword, setConfirmPassword] = useState('')
  const [mismatch, setMismatch] = useState(false)
  // In-place Privacy/Terms modals (no navigation) — same bonded legal HTML
  // as the standalone /privacy and /terms routes, pre-loaded via loadContent.
  const { openPrivacy, openTerms, modals } = useLegalModals({
    appName: APP_NAME,
    loadContent,
  })

  const isSubmitting = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirmPassword) {
      setMismatch(true)
      return
    }
    setMismatch(false)
    try {
      await signup({ name: `${firstName} ${lastName}`.trim(), email, password })
      clearAuthForm()
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // Error tracked in hook state — hook surfaces it to the UI
    }
  }

  return (
    <ForjaAuthShell
      heading={t('forja.signup.heading', {}, { defaultValue: 'Forge your account.' })}
      subheading={t(
        'forja.signup.subheading',
        {},
        { defaultValue: 'Start logging sets today — free forever for 5 templates.' },
      )}
      footer={
        <>
          {t('forja.signup.signinPrompt', {}, { defaultValue: 'Already lifting with us?' })}{' '}
          <Link
            to="/login"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('primary-dark'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.sp('ml', 1),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wide'),
            )}
          >
            {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.gap(4),
          )}
        >
          <ForjaTextField
            label={t('form.firstName', {}, { defaultValue: 'First name' })}
            autoComplete="given-name"
            required
            placeholder={t('forja.signup.firstNamePlaceholder', {}, { defaultValue: 'Alex' })}
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
          <ForjaTextField
            label={t('form.lastName', {}, { defaultValue: 'Last name' })}
            autoComplete="family-name"
            required
            placeholder={t('forja.signup.lastNamePlaceholder', {}, { defaultValue: 'Iron' })}
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
        </div>
        <ForjaTextField
          label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          type="email"
          autoComplete="email"
          required
          placeholder={t('forja.login.emailPlaceholder', {}, { defaultValue: 'lifter@forja.app' })}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <ForjaTextField
          label={t('auth.login.password', {}, { defaultValue: 'Password' })}
          type="password"
          autoComplete="new-password"
          required
          withPasswordToggle
          placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <ForjaTextField
          label={t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
          type="password"
          autoComplete="new-password"
          required
          withPasswordToggle
          placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />

        {error || mismatch ? (
          <div
            className={cm.cn(
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
            )}
          >
            {mismatch
              ? t(
                  'auth.signup.passwordsDontMatchPeriod',
                  {},
                  { defaultValue: "Passwords don't match." },
                )
              : error?.message}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.w('full'),
            cm.h({ px: 48 }),
            cm.bgColor('primary'),
            cm.when({ on: 'hover' }).bgColor('primary-light'),
            cm.textColor('on-primary'),
            cm.cornerRadius('lg'),
            cm.shadow('md'),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            cm.transition('all'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringOffset(2),
            cm.when({ on: 'focus' }).ringColor('primary'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.sp('mt', 2),
            cm.when({ on: 'disabled' }).opacity(60),
            cm.when({ on: 'disabled' }).cursor('not-allowed'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wide'),
          )}
        >
          {isSubmitting
            ? t('forja.signup.creating', {}, { defaultValue: 'Forging…' })
            : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
        </button>

        <OAuthButtons />
      </form>

      <p className={cm.cn(cm.textCenter, cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
        {t('auth.legalConsent', {}, { defaultValue: 'By continuing, you agree to our' })}{' '}
        <button
          type="button"
          onClick={openTerms}
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textColor('primary-dark'),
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
            cm.textColor('primary-dark'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
        </button>
      </p>
      {modals}
    </ForjaAuthShell>
  )
}
