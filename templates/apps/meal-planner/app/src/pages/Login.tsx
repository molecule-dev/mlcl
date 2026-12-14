import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { SimmerAuthShell } from '../components/SimmerAuthShell.js'
import { SimmerTextField } from '../components/SimmerTextField.js'

export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/plan'
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate(from, { replace: true })
  }, [isAuthenticated, navigate, from])
  const { status, error, login } = useLogin()
  // Cross-view auth form persistence (email shared across Login/Signup/
  // Forgot/Reset, cleared on success) via the shared @molecule hook.
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [password, setPassword] = useState('')

  const isSubmitting = status === 'pending'

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    // Read values from the form directly so that programmatic submissions
    // (which may set DOM values without flushing React state) still work.
    const formData = new FormData(e.currentTarget)
    const submittedEmail = (formData.get('email') as string | null) ?? email
    const submittedPassword = (formData.get('password') as string | null) ?? password
    try {
      await login({ email: submittedEmail, password: submittedPassword })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      // Error tracked in hook state via useLogin
    }
  }

  // The Stitch design's brand-panel showcase: this week's status, the featured
  // braise card, and a member quote.
  const aside = (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }), cm.textColor('white'))}>
      <p
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.textColor('white', 90),
        )}
      >
        <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
          calendar_month
        </span>
        {t(
          'simmer.login.aside.weekStatus',
          {},
          { defaultValue: 'This week: 5 dinners planned & ready' },
        )}
      </p>
      <div
        className={cm.cn(
          cm.sp('p', 5),
          cm.flex({ direction: 'col', gap: 'xs' }),
          cm.cornerRadius('2xl'),
          cm.bgColor('white', 10),
          cm.borderWidth(),
          cm.borderColor('white', undefined, 20),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.textColor('white', 80),
          )}
        >
          {t(
            'simmer.login.aside.featuredEyebrow',
            {},
            { defaultValue: 'Thursday dinner · 45 mins' },
          )}
        </p>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(12),
              cm.h(12),
              cm.flexFactor('none'),
              cm.cornerRadius('xl'),
              cm.bgColor('white', 15),
              cm.textSize('2xl'),
            )}
            aria-hidden="true"
          >
            🍗
          </div>
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.textColor('white'),
              cm.lineHeight('snug'),
            )}
          >
            {t(
              'simmer.login.aside.featuredTitle',
              {},
              { defaultValue: 'Rustic Braised Lemon Herb Chicken' },
            )}
          </h2>
        </div>
        <p
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.textColor('white', 80),
          )}
        >
          <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
            checklist
          </span>
          {t(
            'simmer.login.aside.pantryNote',
            {},
            { defaultValue: '7 items already in your pantry' },
          )}
        </p>
      </div>
      <figure className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
        <blockquote
          className={cm.cn(cm.textSize('sm'), cm.textColor('white', 90), cm.lineHeight('relaxed'))}
        >
          “
          {t(
            'simmer.login.aside.quote',
            {},
            {
              defaultValue:
                'Simmer shaved two hours off our weekly grocery run and permanently dissolved that nightly 6 PM panic.',
            },
          )}
          ”
        </blockquote>
        <figcaption className={cm.cn(cm.textSize('xs'), cm.textColor('white', 70))}>
          {t(
            'simmer.login.aside.quoteAuthor',
            {},
            { defaultValue: 'Maya Chen · Portland, Oregon — Simmer member since 2023' },
          )}
        </figcaption>
      </figure>
    </div>
  )

  return (
    <SimmerAuthShell
      aside={aside}
      heading={t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })}
      subheading={t('simmer.login.subheading', {}, { defaultValue: 'Log in to see your week' })}
      footer={
        <>
          {t('simmer.login.signupPrompt', { app: APP_NAME }, { defaultValue: 'New to {{app}}?' })}{' '}
          <Link
            to="/signup"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.sp('ml', 1),
            )}
          >
            {t('auth.signup.createAnAccount', {}, { defaultValue: 'Create an account' })}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
        <SimmerTextField
          label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          type="email"
          name="email"
          autoComplete="email"
          required
          placeholder={t('auth.passwordPlaceholderEmail', {}, { defaultValue: 'you@example.com' })}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <SimmerTextField
          label={t('auth.login.password', {}, { defaultValue: 'Password' })}
          type="password"
          name="password"
          autoComplete="current-password"
          required
          withPasswordToggle
          placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mt', 1))}>
          <label
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.cursor('pointer'),
              'group',
            )}
          >
            <input
              type="checkbox"
              className={cm.cn(
                cm.w(4),
                cm.h(4),
                cm.cornerRadius('sm'),
                cm.borderColor('outline'),
                cm.textColor('primary'),
                cm.when({ on: 'focus' }).ringColor('primary'),
              )}
            />
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ group: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('simmer.login.rememberMe', {}, { defaultValue: 'Keep me signed in' })}
            </span>
          </label>
          <Link
            to="/forgot-password"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
          </Link>
        </div>

        {error ? (
          <div
            className={cm.cn(
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
            )}
          >
            {error.message}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.w('full'),
            cm.h({ px: 48 }),
            cm.bgColor('accent'),
            cm.when({ on: 'hover' }).bgColor('accent', 90),
            cm.textColor('on-accent'),
            cm.cornerRadius('lg'),
            cm.shadow('sm'),
            cm.shadowColor('orange-500', 20),
            cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            cm.transition('all'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringOffset(2),
            cm.when({ on: 'focus' }).ringColor('accent'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.sp('mt', 2),
            cm.when({ on: 'disabled' }).opacity(60),
            cm.when({ on: 'disabled' }).cursor('not-allowed'),
          )}
        >
          {isSubmitting
            ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
            : t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
        </button>

        <OAuthButtons />
      </form>
    </SimmerAuthShell>
  )
}
