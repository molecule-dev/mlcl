import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useLogin, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { OAuthButtons } from '../components/OAuthButtons.js'
import { SimmerAuthShell } from '../components/SimmerAuthShell.js'
import { SimmerTextField } from '../components/SimmerTextField.js'

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/onboarding', { replace: true })
  }, [isAuthenticated, navigate])
  const { status, error, signup } = useSignup()
  const { login } = useLogin()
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
  const [confirmPassword, setConfirmPassword] = useState('')
  const [mismatchError, setMismatchError] = useState<string | null>(null)

  const isSubmitting = status === 'pending'

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    // Read values from the form directly so that programmatic submissions
    // (which may set DOM values without flushing React state) still work.
    const formData = new FormData(e.currentTarget)
    const submittedEmail = (formData.get('email') as string | null) ?? email
    const submittedPassword = (formData.get('password') as string | null) ?? password
    const submittedConfirm = (formData.get('confirmPassword') as string | null) ?? confirmPassword
    const submittedName = (formData.get('name') as string | null) ?? name
    if (submittedPassword !== submittedConfirm) {
      setMismatchError(
        t('auth.signup.passwordsDoNotMatchPeriod', {}, { defaultValue: 'Passwords do not match.' }),
      )
      return
    }
    setMismatchError(null)
    try {
      await signup({
        email: submittedEmail,
        password: submittedPassword,
        name: submittedName,
      } as Parameters<typeof signup>[0])
      clearAuthForm()
      navigate('/onboarding', { replace: true })
      return
    } catch (err) {
      // If signup fails because the email is already taken, try login instead.
      const message = err instanceof Error ? err.message.toLowerCase() : ''
      const isDuplicate =
        message.includes('already') ||
        message.includes('registered') ||
        message.includes('taken') ||
        message.includes('exists')
      if (isDuplicate) {
        try {
          await login({ email: submittedEmail, password: submittedPassword })
          navigate('/plan', { replace: true })
          return
        } catch (_error) {
          // Fall through; the original signup error message will surface.
        }
      }
      // Error tracked in hook state
    }
  }

  // The Stitch design's brand-panel showcase: trial promise + what-you-get.
  const aside = (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }), cm.textColor('white'))}>
      <h2
        className={cm.cn(
          cm.fontWeight('semibold'),
          cm.fontFamily('headline'),
          cm.textSize('3xl'),
          cm.textColor('white'),
          cm.lineHeight('tight'),
          cm.letterSpacing('tight'),
        )}
      >
        {t('simmer.signup.aside.title', {}, { defaultValue: 'Start cooking with a calm mind.' })}
      </h2>
      <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 90))}>
        {t(
          'simmer.signup.aside.body',
          {},
          {
            defaultValue:
              'Create your free Simmer account. Plan your first week in five minutes and retire the 6 PM panic forever.',
          },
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
            cm.textColor('white', 90),
          )}
        >
          {t('simmer.signup.aside.perksTitle', {}, { defaultValue: 'What you get right away' })}
        </p>
        <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.listStyle('none'))}>
          {(
            [
              {
                key: 'noCard',
                body: 'Zero credit card required to explore the full weekly planner.',
              },
              {
                key: 'import',
                body: 'Import recipes from any food blog, URL, or a photo of a handwritten note.',
              },
              {
                key: 'list',
                body: 'An instant grocery list, consolidated by supermarket aisle.',
              },
              {
                key: 'share',
                body: 'Share a real-time dinner board with your partner or roommates.',
              },
            ] as const
          ).map((row) => (
            <li
              key={row.key}
              className={cm.cn(
                cm.flex({ align: 'start', gap: 'xs' }),
                cm.textSize('sm'),
                cm.textColor('white', 90),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('base'),
                  cm.textColor('white'),
                  cm.sp('mt', 0.5),
                )}
              >
                check
              </span>
              {t(`simmer.signup.aside.perks.${row.key}`, {}, { defaultValue: row.body })}
            </li>
          ))}
        </ul>
        <p
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.textColor('white', 80),
            cm.sp('mt', 1),
          )}
        >
          <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
            verified_user
          </span>
          {t(
            'simmer.signup.aside.privacy',
            {},
            { defaultValue: 'Your data stays private. No spam, ever. Export your meals anytime.' },
          )}
        </p>
      </div>
    </div>
  )

  return (
    <SimmerAuthShell
      aside={aside}
      heading={t('auth.signup.createYourAccount', {}, { defaultValue: 'Create your account' })}
      subheading={t(
        'simmer.signup.subheading',
        {},
        { defaultValue: 'Friendly tracking, zero guilt.' },
      )}
      footer={
        <>
          {t('auth.login.alreadyHaveAccount', {}, { defaultValue: 'Already have an account?' })}{' '}
          <Link
            to="/login"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.sp('ml', 1),
            )}
          >
            {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
        <SimmerTextField
          label={t('form.fullName', {}, { defaultValue: 'Full name' })}
          type="text"
          name="name"
          autoComplete="name"
          required
          placeholder={t('simmer.signup.namePlaceholder', {}, { defaultValue: 'Your full name' })}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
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
          autoComplete="new-password"
          required
          placeholder={t(
            'common.atLeast8Characters',
            {},
            { defaultValue: 'At least 8 characters' },
          )}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <SimmerTextField
          label={t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          required
          placeholder={t(
            'simmer.signup.confirmPlaceholder',
            {},
            { defaultValue: 'Re-enter your password' },
          )}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />

        {mismatchError ? (
          <div
            className={cm.cn(
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.bgColor('warning-container'),
              cm.textColor('on-warning-container'),
            )}
          >
            {mismatchError}
          </div>
        ) : null}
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
            ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
            : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
        </button>

        <OAuthButtons />
      </form>
    </SimmerAuthShell>
  )
}
