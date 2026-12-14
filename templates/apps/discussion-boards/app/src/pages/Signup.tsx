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
    if (isAuthenticated) navigate('/c', { replace: true })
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
  const [mismatchError, setMismatchError] = useState('')

  const isSigningUp = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMismatchError('')
    if (password !== confirm) {
      setMismatchError(
        t('auth.signup.passwordsDoNotMatchPeriod', {}, { defaultValue: 'Passwords do not match.' }),
      )
      return
    }
    try {
      await signup({ email, password, name: name || undefined })
      clearAuthForm()
      navigate('/c', { replace: true })
    } catch (_error) {
      // Error tracked in hook state
    }
  }

  return (
    <AuthShell
      eyebrow={t('signup.eyebrow', { appName: APP_NAME }, { defaultValue: 'Join {{appName}}' })}
      heading={t(
        'signup.heading',
        {},
        { defaultValue: 'Bring an idea. Stay for the conversation.' },
      )}
      subheading={t(
        'signup.subheading',
        {},
        {
          defaultValue: 'Free for the first 50 members of any community. No credit card required.',
        },
      )}
      footer={
        <>
          {t(
            'signup.haveAccount',
            { appName: APP_NAME },
            { defaultValue: 'Already on {{appName}}?' },
          )}{' '}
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
        </>
      }
    >
      <form onSubmit={handleSubmit} className={cm.stack(4)}>
        <div className={cm.stack(2)}>
          <label
            htmlFor="signup-name"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.displayName', {}, { defaultValue: 'Display name' })}
          </label>
          <input
            id="signup-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            placeholder={t(
              'signup.namePlaceholder',
              {},
              { defaultValue: 'How others will see you' },
            )}
            className={cm.cn(
              cm.sp('p', 3),
              cm.w('full'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 40),
              cm.textSize('base'),
            )}
          />
        </div>
        <div className={cm.stack(2)}>
          <label
            htmlFor="signup-email"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          </label>
          <input
            id="signup-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            placeholder={t('signup.emailPlaceholder', {}, { defaultValue: 'you@stoa.community' })}
            className={cm.cn(
              cm.sp('p', 3),
              cm.w('full'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 40),
              cm.textSize('base'),
            )}
          />
        </div>
        <div
          className={cm.cn(cm.grid({ cols: 1, gap: 'md' }), cm.when({ from: 'sm' }).gridColumns(2))}
        >
          <div className={cm.stack(2)}>
            <label
              htmlFor="signup-password"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('auth.login.password', {}, { defaultValue: 'Password' })}
            </label>
            <input
              id="signup-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="••••••••"
              className={cm.cn(
                cm.sp('p', 3),
                cm.w('full'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 40),
                cm.textSize('base'),
              )}
            />
          </div>
          <div className={cm.stack(2)}>
            <label
              htmlFor="signup-confirm"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('signup.confirm', {}, { defaultValue: 'Confirm' })}
            </label>
            <input
              id="signup-confirm"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="••••••••"
              className={cm.cn(
                cm.sp('p', 3),
                cm.w('full'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 40),
                cm.textSize('base'),
              )}
            />
          </div>
        </div>
        {(mismatchError || error) && (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>
            {mismatchError || error?.message}
          </p>
        )}
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {t(
            'signup.terms',
            {},
            {
              defaultValue:
                'By signing up you agree to the community guidelines and privacy policy.',
            },
          )}
        </p>
        <button
          type="submit"
          disabled={isSigningUp}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.roundedFull,
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.gap(2),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary-dark'),
            cm.transition('colors'),
            cm.shadow('sm'),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          {isSigningUp ? (
            <>
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.animation('spin'))}
                aria-hidden
              >
                progress_activity
              </span>
              {t(
                'common.creatingYourAccountEllipsis',
                {},
                { defaultValue: 'Creating your account…' },
              )}
            </>
          ) : (
            <>
              {t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden>
                arrow_forward
              </span>
            </>
          )}
        </button>
      </form>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.textColor('on-surface-variant'),
        )}
      >
        <span className={cm.cn(cm.h('px'), cm.flexFactor(1), cm.bgColor('outline-variant', 40))} />
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          {t('signup.orContinueWith', {}, { defaultValue: 'or continue with' })}
        </span>
        <span className={cm.cn(cm.h('px'), cm.flexFactor(1), cm.bgColor('outline-variant', 40))} />
      </div>
      <OAuthButtons />
    </AuthShell>
  )
}

export default Signup
