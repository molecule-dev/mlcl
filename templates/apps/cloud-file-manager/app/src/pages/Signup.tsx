import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useAuth, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthShell } from '../components/AuthShell.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { loadContent } from '../config.js'

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { register } = useAuth()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/files', { replace: true })
  }, [isAuthenticated, navigate])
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
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await register({ email, password, name })
      clearAuthForm()
      navigate('/files')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('signup.failed', {}, { defaultValue: 'Sign up failed. Please try again.' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      heading={t('signup.heading', {}, { defaultValue: 'Create your archive' })}
      subheading={t(
        'signup.subheading',
        {},
        { defaultValue: 'Start with 15 GB free. Cancel anytime.' },
      )}
    >
      <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
        {error && (
          <div
            role="alert"
            data-mol-id="signup-error"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.textCenter,
              cm.fontWeight('medium'),
              cm.cornerRadius('lg'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
            )}
          >
            {error}
          </div>
        )}

        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <label
            htmlFor="name"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.fullName', {}, { defaultValue: 'Full name' })}
          </label>
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('px', 4),
              cm.bgColor('surface-container-high'),
              cm.cornerRadius('xl'),
              cm.sp('py', 3),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textColor('outline'), cm.sp('mr', 3))}>
              person
            </span>
            <input
              id="name"
              data-mol-id="signup-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t(
                'signup.fullNameHint',
                {},
                { defaultValue: 'How should we address you?' },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.fontWeight('medium'),
                cm.bgColor('transparent'),
                cm.borderWidth(0),
                cm.when({ on: 'focus' }).ring(0),
                cm.when({ on: 'focus' }).outline('none'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('outline'),
              )}
            />
          </div>
        </div>

        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <label
            htmlFor="email"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
          </label>
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('px', 4),
              cm.bgColor('surface-container-high'),
              cm.cornerRadius('xl'),
              cm.sp('py', 3),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textColor('outline'), cm.sp('mr', 3))}>
              mail
            </span>
            <input
              id="email"
              data-mol-id="signup-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t(
                'auth.passwordPlaceholderEmail',
                {},
                { defaultValue: 'you@example.com' },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.fontWeight('medium'),
                cm.bgColor('transparent'),
                cm.borderWidth(0),
                cm.when({ on: 'focus' }).ring(0),
                cm.when({ on: 'focus' }).outline('none'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('outline'),
              )}
            />
          </div>
        </div>

        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <label
            htmlFor="password"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.login.password', {}, { defaultValue: 'Password' })}
          </label>
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('px', 4),
              cm.bgColor('surface-container-high'),
              cm.cornerRadius('xl'),
              cm.sp('py', 3),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textColor('outline'), cm.sp('mr', 3))}>
              lock
            </span>
            <input
              id="password"
              data-mol-id="signup-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t(
                'signup.passwordPlaceholder',
                {},
                { defaultValue: 'Minimum 8 characters' },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.fontWeight('medium'),
                cm.bgColor('transparent'),
                cm.borderWidth(0),
                cm.when({ on: 'focus' }).ring(0),
                cm.when({ on: 'focus' }).outline('none'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('outline'),
              )}
            />
          </div>
        </div>

        <button
          type="submit"
          data-mol-id="signup-submit"
          disabled={loading}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
            cm.sp('py', 3),
            cm.sp('mt', 2),
            cm.fontWeight('semibold'),
            cm.cornerRadius('xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('tertiary-container'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.when({ on: 'active' }).scale(95),
            cm.transition('all'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 20),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          {loading
            ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
            : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
          <span className="material-symbols-outlined">arrow_forward</span>
        </button>
      </form>

      <OAuthButtons />

      <p className={cm.cn(cm.textCenter, cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
        {t('auth.login.alreadyHaveAccount', {}, { defaultValue: 'Already have an account?' })}{' '}
        <Link
          to="/login"
          data-mol-id="signup-login-link"
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
            cm.sp('ml', 1),
          )}
        >
          {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
        </Link>
      </p>

      <div
        className={cm.cn(
          cm.flex({ wrap: 'wrap', align: 'center', justify: 'center', gap: 'md' }),
          cm.sp('mt', 2),
        )}
      >
        <LegalModalLinks
          linkClassName={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
          )}
          appName={APP_NAME}
          loadContent={loadContent}
          privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
          termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
        />
      </div>
    </AuthShell>
  )
}

export default Signup
