import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLegalModals } from '@molecule/app-legal-pages-react'
import { useAuth, useIsAuthenticated, useTranslation } from '@molecule/app-react'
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
    if (isAuthenticated) navigate('/my-learning', { replace: true })
  }, [isAuthenticated, navigate])
  const { register } = useAuth()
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
  const [agree, setAgree] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  // Privacy/Terms open IN-PLACE modals instead of navigating away — the
  // standalone /privacy and /terms routes still exist for deep links.
  const { openPrivacy, openTerms, modals } = useLegalModals({ appName: APP_NAME, loadContent })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!agree) {
      setError(
        t('signup.errorAgreeTerms', {}, { defaultValue: 'Please agree to the terms to continue.' }),
      )
      return
    }
    setLoading(true)
    setError(null)
    try {
      await register({ name, email, password })
      clearAuthForm()
      navigate('/my-learning', { replace: true })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('signup.errorGeneric', {}, { defaultValue: 'Could not create account. Try again.' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      heading={t('signup.heading', {}, { defaultValue: 'Start your journey' })}
      subheading={t(
        'signup.subheading',
        {},
        { defaultValue: 'Create a free account and unlock thousands of courses.' },
      )}
      footer={
        <>
          <span className={cm.cn(cm.textColor('on-surface-variant'))}>
            {t('signup.haveAccount', {}, { defaultValue: 'Already a learner?' })}
          </span>{' '}
          <Link
            to="/login"
            className={cm.cn(
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textColor('primary-container'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.decorationThickness(2),
              cm.underlineOffset(4),
              cm.transition('all'),
            )}
          >
            {t('signup.signIn', {}, { defaultValue: 'Sign in instead' })}
          </Link>
        </>
      }
    >
      <form className={cm.cn(cm.spaceBetween(5, 'vertical'))} onSubmit={handleSubmit}>
        {error && (
          <div
            role="alert"
            data-mol-id="signup-error"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
              cm.textSize('sm'),
            )}
          >
            {error}
          </div>
        )}
        <div>
          <label
            htmlFor="name"
            className={cm.cn(
              cm.display('block'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 2),
            )}
          >
            {t('form.fullName', {}, { defaultValue: 'Full name' })}
          </label>
          <div className={cm.cn(cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
              )}
              aria-hidden="true"
            >
              person
            </span>
            <input
              id="name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('signup.fullNamePlaceholder', {}, { defaultValue: 'Ada Lovelace' })}
              className={cm.cn(
                cm.w('full'),
                cm.sp('pl', 12),
                cm.sp('pr', 4),
                cm.sp('py', 3.5),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('xl'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('outline'),
                cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).shadow({
                  inset: true,
                  x: 0,
                  y: 0,
                  blur: 0,
                  spread: 2,
                  color: { rgb: [75, 8, 201], alpha: 0.4 },
                }),
                cm.transition('all'),
              )}
            />
          </div>
        </div>
        <div>
          <label
            htmlFor="email"
            className={cm.cn(
              cm.display('block'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 2),
            )}
          >
            {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          </label>
          <div className={cm.cn(cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
              )}
              aria-hidden="true"
            >
              mail
            </span>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="scholar@institution.edu"
              className={cm.cn(
                cm.w('full'),
                cm.sp('pl', 12),
                cm.sp('pr', 4),
                cm.sp('py', 3.5),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('xl'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('outline'),
                cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).shadow({
                  inset: true,
                  x: 0,
                  y: 0,
                  blur: 0,
                  spread: 2,
                  color: { rgb: [75, 8, 201], alpha: 0.4 },
                }),
                cm.transition('all'),
              )}
            />
          </div>
        </div>
        <div>
          <label
            htmlFor="password"
            className={cm.cn(
              cm.display('block'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 2),
            )}
          >
            {t('auth.login.password', {}, { defaultValue: 'Password' })}
          </label>
          <div className={cm.cn(cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
              )}
              aria-hidden="true"
            >
              lock
            </span>
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t(
                'common.atLeast8Characters',
                {},
                { defaultValue: 'At least 8 characters' },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.sp('pl', 12),
                cm.sp('pr', 12),
                cm.sp('py', 3.5),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('xl'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('outline'),
                cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).shadow({
                  inset: true,
                  x: 0,
                  y: 0,
                  blur: 0,
                  spread: 2,
                  color: { rgb: [75, 8, 201], alpha: 0.4 },
                }),
                cm.transition('all'),
              )}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              data-mol-id="toggle-password"
              aria-label={
                showPassword
                  ? t('signup.hidePassword', {}, { defaultValue: 'Hide password' })
                  : t('signup.showPassword', {}, { defaultValue: 'Show password' })
              }
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn('material-symbols-outlined')}>
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
          <p
            className={cm.cn(cm.sp('mt', 2), cm.textSize('xs'), cm.textColor('on-surface-variant'))}
          >
            {t(
              'signup.passwordHint',
              {},
              { defaultValue: 'Use 8+ characters with letters, numbers and symbols.' },
            )}
          </p>
        </div>
        <label
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('start'),
            cm.gap(3),
            cm.cursor('pointer'),
            cm.textSize('sm'),
          )}
        >
          <input
            type="checkbox"
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
            className={cm.cn(
              cm.sp('mt', 0.5),
              cm.w(4),
              cm.h(4),
              cm.cornerRadius('default'),
              cm.textColor('primary'),
              cm.when({ on: 'focus' }).ringColor('primary', 40),
              cm.borderColor('outline-variant', undefined, 30),
              cm.bgColor('surface-container-low'),
            )}
          />
          <span
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.fontWeight('medium'),
              cm.lineHeight('snug'),
            )}
          >
            {t('signup.agreePrefix', {}, { defaultValue: 'I agree to the' })}{' '}
            <button
              type="button"
              onClick={openTerms}
              className={cm.cn(
                cm.textColor('primary'),
                cm.fontWeight('bold'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
            </button>{' '}
            {t('signup.and', {}, { defaultValue: 'and' })}{' '}
            <button
              type="button"
              onClick={openPrivacy}
              className={cm.cn(
                cm.textColor('primary'),
                cm.fontWeight('bold'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
            </button>
            .
          </span>
        </label>
        <button
          type="submit"
          data-mol-id="btn-signup"
          disabled={loading}
          className={cm.cn(
            cm.w('full'),
            cm.sp('py', 3.5),
            cm.sp('px', 4),
            cm.bgColor('primary-container'),
            cm.textColor('on-primary'),
            cm.fontWeight('bold'),
            cm.cornerRadius('xl'),
            cm.shadow({ x: 0, y: 8, blur: 24, color: { rgb: [99, 54, 224], alpha: 0.25 } }),
            cm.when({ on: 'hover' }).bgColor('primary'),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            cm.transition('all'),
            cm.when({ on: 'disabled' }).opacity(70),
          )}
        >
          {loading
            ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
            : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
        </button>
      </form>
      <div className={cm.cn(cm.sp('mt', 6))}>
        <OAuthButtons />
      </div>
      {modals}
    </AuthShell>
  )
}

export default Signup
