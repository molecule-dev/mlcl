import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLegalModals } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { MorselAuthShell } from '../components/MorselAuthShell.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { loadContent } from '../config.js'

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { openPrivacy, openTerms, modals } = useLegalModals({ appName: APP_NAME, loadContent })
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/discover', { replace: true })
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
  const username = authFormFields.username ?? ''
  const setUsername = (value: string): void => setAuthFormField('username', value)
  const firstName = authFormFields.firstName ?? ''
  const setFirstName = (value: string): void => setAuthFormField('firstName', value)
  const lastName = authFormFields.lastName ?? ''
  const setLastName = (value: string): void => setAuthFormField('lastName', value)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [mismatch, setMismatch] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) {
      setMismatch(t('signup.mismatch', {}, { defaultValue: 'Passwords don’t match.' }))
      return
    }
    setMismatch(null)
    try {
      await signup({
        name: `${firstName} ${lastName}`.trim(),
        username: username || undefined,
        email,
        password,
      } as Parameters<typeof signup>[0])
      clearAuthForm()
      navigate('/discover', { replace: true })
    } catch (_error) {
      // Error is tracked in hook state (error from useSignup); no additional handling needed
    }
  }

  const isSigningUp = status === 'pending'

  return (
    <MorselAuthShell
      eyebrow={t('signup.eyebrow', {}, { defaultValue: 'Join the tastemakers' })}
      heading={t(
        'signup.heading',
        { appName: APP_NAME },
        { defaultValue: 'Create your {{appName}} account' },
      )}
      subheading={t(
        'signup.subheading',
        {},
        {
          defaultValue:
            'Bookmark the spots that earned a return visit, write tasting notes that actually help your friends, and build your own curated lists.',
        },
      )}
      footer={
        <>
          <span className={cm.textColor('on-surface-variant')}>
            {t(
              'auth.login.alreadyHaveAccount',
              {},
              { defaultValue: 'Already have an account?' },
            )}{' '}
          </span>
          <Link
            to="/login"
            className={cm.cn(
              cm.textColor('accent-on-surface'),
              cm.fontWeight('bold'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
        <div className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(3))}>
          <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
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
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
                cm.transition('colors'),
              )}
            />
          </label>
          <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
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
              required
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
                cm.transition('colors'),
              )}
            />
          </label>
        </div>
        <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('signup.usernameLabel', {}, { defaultValue: 'Display name (visible on reviews)' })}
          </span>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            placeholder={t('signup.usernamePlaceholder', {}, { defaultValue: 'foodie_jane' })}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.outline('none'),
              cm.transition('colors'),
            )}
          />
        </label>
        <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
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
            placeholder={t(
              'auth.passwordPlaceholderEmail',
              {},
              { defaultValue: 'you@example.com' },
            )}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.outline('none'),
              cm.transition('colors'),
            )}
          />
        </label>
        <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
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
            minLength={8}
            required
            placeholder={t(
              'common.atLeast8Characters',
              {},
              { defaultValue: 'At least 8 characters' },
            )}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.outline('none'),
              cm.transition('colors'),
            )}
          />
        </label>
        <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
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
            minLength={8}
            required
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.outline('none'),
              cm.transition('colors'),
            )}
          />
        </label>

        {mismatch || error ? (
          <p
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error', 10),
              cm.textColor('error'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
            )}
          >
            {mismatch ?? error?.message}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isSigningUp}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center', gap: 'sm', justify: 'center' }),
            cm.w('full'),
            cm.cornerRadius('xl'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary-container'),
            cm.transition('colors'),
            cm.shadow('lg'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          {isSigningUp
            ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
            : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_forward
          </span>
        </button>
      </form>

      <OAuthButtons />

      <p
        className={cm.cn(
          cm.sp('mt', 6),
          cm.textSize('xs'),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('signup.legalIntro', {}, { defaultValue: 'By creating an account you agree to our' })}{' '}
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
        {' · '}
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
        </button>
      </p>
      {modals}
    </MorselAuthShell>
  )
}
