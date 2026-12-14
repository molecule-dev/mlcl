// Phase 1 — derived copy from Login (same stitch: design-3d-model-viewer-login.html).
// Phase 4 wires it to this screen's own auth flow.
// Do not hand-edit; Phase 2 will extract sections one at a time.
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useAuth, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { register } = useAuth()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, navigate])
  const inputCls = cm.cn(
    cm.w('full'),
    cm.sp('py', 3),
    cm.sp('px', 4),
    cm.display('block'),
    cm.cornerRadius({ px: 12 }),
    cm.borderWidth(0),
    cm.bgColor('surface-container-low'),
    cm.textColor('on-surface'),
    cm.shadow('sm'),
    cm.ring(1),
    cm.ringInset,
    cm.ringColor('outline-variant', 20),
    cm.when({ part: 'placeholder' }).textColor('outline'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringInset,
    cm.when({ on: 'focus' }).ringColor('primary'),
    cm.when({ from: 'sm' }).textSize('sm'),
    cm.when({ from: 'sm' }).lineHeight(6),
    cm.transition('all'),
    cm.duration(200),
  )
  const passwordInputCls = cm.cn(
    cm.w('full'),
    cm.sp('py', 3),
    cm.sp('px', 4),
    cm.sp('pr', 10),
    cm.display('block'),
    cm.cornerRadius({ px: 12 }),
    cm.borderWidth(0),
    cm.bgColor('surface-container-low'),
    cm.textColor('on-surface'),
    cm.shadow('sm'),
    cm.ring(1),
    cm.ringInset,
    cm.ringColor('outline-variant', 20),
    cm.when({ part: 'placeholder' }).textColor('outline'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringInset,
    cm.when({ on: 'focus' }).ringColor('primary'),
    cm.when({ from: 'sm' }).textSize('sm'),
    cm.when({ from: 'sm' }).lineHeight(6),
    cm.transition('all'),
    cm.duration(200),
  )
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
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirmPassword) {
      setError(
        t(
          'auth.signup.passwordsDoNotMatchNoPeriod',
          {},
          { defaultValue: 'Passwords do not match' },
        ),
      )
      return
    }
    setLoading(true)
    setError(null)
    try {
      const name = [firstName, lastName].filter(Boolean).join(' ')
      await register({ email, password, ...(name ? { name } : {}) })
      clearAuthForm()
      navigate('/dashboard')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('signup.error', {}, { defaultValue: 'Signup failed' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.w('full'),
        cm.minH('screen'),
        'bg-mesh-gradient',
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.overflow('hidden'),
      )}
    >
      {/* Top Navigation Suppressed: Transactional Screen (Signup) */}
      {/* Main Canvas */}
      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('p', 6),
          cm.flexGrow(),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center' }),
            cm.w('full'),
            cm.sp('p', 10),
            'glass-card',
            cm.maxW({ px: 440 }),
            cm.cornerRadius({ px: 12 }),
          )}
        >
          {/* Header */}
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 8), cm.w('full'))}>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.textPrimary,
                cm.sp('mb', 2),
                cm.fontFamily('headline'),
                cm.fontWeight('black'),
                cm.letterSpacing('tighter'),
              )}
            >
              {t('signup.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontFamily('body'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('signup.tagline', {}, { defaultValue: 'Create your studio account' })}
            </p>
          </div>
          {/* Form */}
          <form className={cm.cn(cm.w('full'), cm.stack(5))} onSubmit={handleSubmit}>
            {/* Name Row */}
            <div className={cm.cn(cm.grid({ cols: 2, gap: 4 }))}>
              <div className={cm.stack(1)}>
                <label
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.display('block'),
                    cm.fontFamily('label'),
                    cm.textSize({ px: 11 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.05 }),
                    cm.textColor('on-surface-variant'),
                  )}
                  htmlFor="firstName"
                >
                  {t('signup.firstName', {}, { defaultValue: 'First Name' })}
                </label>
                <input
                  autoComplete="given-name"
                  className={inputCls}
                  id="firstName"
                  name="firstName"
                  required={true}
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              </div>
              <div className={cm.stack(1)}>
                <label
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.display('block'),
                    cm.fontFamily('label'),
                    cm.textSize({ px: 11 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.05 }),
                    cm.textColor('on-surface-variant'),
                  )}
                  htmlFor="lastName"
                >
                  {t('signup.lastName', {}, { defaultValue: 'Last Name' })}
                </label>
                <input
                  autoComplete="family-name"
                  className={inputCls}
                  id="lastName"
                  name="lastName"
                  required={true}
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>
            </div>
            {/* Email */}
            <div className={cm.stack(1)}>
              <label
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.display('block'),
                  cm.fontFamily('label'),
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.05 }),
                  cm.textColor('on-surface-variant'),
                )}
                htmlFor="email"
              >
                {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
              </label>
              <div className={cm.position('relative')}>
                <input
                  autoComplete="email"
                  className={inputCls}
                  id="email"
                  name="email"
                  required={true}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
            {/* Password */}
            <div className={cm.stack(1)}>
              <div className={cm.flex({ align: 'center', justify: 'between' })}>
                <label
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.display('block'),
                    cm.fontFamily('label'),
                    cm.textSize({ px: 11 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.05 }),
                    cm.textColor('on-surface-variant'),
                  )}
                  htmlFor="password"
                >
                  {t('auth.login.password', {}, { defaultValue: 'Password' })}
                </label>
              </div>
              <div className={cm.position('relative')}>
                <input
                  autoComplete="new-password"
                  className={passwordInputCls}
                  id="password"
                  name="password"
                  required={true}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.sp('pl', 3),
                    cm.sp('pr', 3),
                    cm.position('absolute'),
                    cm.inset(0, 'y'),
                    cm.offset('right', 0),
                    cm.textColor('outline'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.transition('colors'),
                  )}
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword
                      ? t('signup.hidePassword', {}, { defaultValue: 'Hide password' })
                      : t('signup.showPassword', {}, { defaultValue: 'Show password' })
                  }
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>
            {/* Confirm Password */}
            <div className={cm.stack(1)}>
              <label
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.display('block'),
                  cm.fontFamily('label'),
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.05 }),
                  cm.textColor('on-surface-variant'),
                )}
                htmlFor="confirmPassword"
              >
                {t('signup.confirmPassword', {}, { defaultValue: 'Confirm Password' })}
              </label>
              <div className={cm.position('relative')}>
                <input
                  autoComplete="new-password"
                  className={inputCls}
                  id="confirmPassword"
                  name="confirmPassword"
                  required={true}
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </div>
            {/* Submit Button */}
            {error && (
              <p
                role="alert"
                className={cm.cn(
                  cm.textCenter,
                  cm.textSize('xs'),
                  cm.sp('mb', 2),
                  cm.textColor('error'),
                )}
              >
                {error}
              </p>
            )}
            <div className={cm.sp('pt', 2)}>
              <button
                className={cm.cn(
                  cm.w('full'),
                  cm.flex({ justify: 'center' }),
                  cm.sp('py', 3),
                  cm.sp('px', 4),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  'btn-gradient',
                  cm.cornerRadius({ px: 12 }),
                  cm.textColor('on-primary'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.when({ on: 'focus-visible' }).outline(),
                  cm.when({ on: 'focus-visible' }).outline(2),
                  cm.when({ on: 'focus-visible' }).outlineOffset(2),
                  cm.when({ on: 'focus-visible' }).outlineColor('primary'),
                  cm.transition('all'),
                  cm.duration(200),
                  cm
                    .when({ on: 'hover' })
                    .shadow({ x: 0, y: 8, blur: 32, color: { rgb: [26, 26, 46], alpha: 0.12 } }),
                  cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                )}
                type="submit"
                disabled={loading}
              >
                {loading
                  ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
                  : t('signup.createAccount', {}, { defaultValue: 'Create Account' })}
              </button>
            </div>
          </form>
          {/* Footer Link */}
          <p
            className={cm.cn(
              cm.sp('mt', 8),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.login.alreadyHaveAccount', {}, { defaultValue: 'Already have an account?' })}{' '}
            <Link
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textColor('primary-container'),
                cm.transition('colors'),
              )}
              to="/login"
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
          </p>
        </div>
      </main>
      {/* Footer Component */}
      <footer
        className={cm.cn(
          cm.w('full'),
          cm.flex({ justify: 'between', align: 'center' }),
          cm.sp('px', 8),
          cm.sp('py', 6),
          cm.fontWeight('medium'),
          cm.position('fixed'),
          cm.offset('bottom', 0),
          cm.opacity(60),
          cm.bgColor('transparent'),
          cm.textColor('primary'),
          cm.fontFamily('Inter'),
          cm.textSize({ px: 11 }),
          cm.textTransform('uppercase'),
          cm.letterSpacing({ em: 0.05 }),
          cm.zIndex(10),
          cm.pointerEvents('none'),
        )}
      >
        <div>
          {t(
            'signup.copyright',
            { year: new Date().getFullYear(), appName: APP_NAME },
            { defaultValue: '© {{year}} {{appName}} Visualization. Precision Crafted.' },
          )}
        </div>
        <div className={cm.cn(cm.flex({ gap: 6 }), cm.pointerEvents('auto'))}>
          <LegalModalLinks
            linkClassName={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
            appName={APP_NAME}
            loadContent={loadContent}
            privacyLabel={t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
            termsLabel={t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
          />
        </div>
      </footer>
    </div>
  )
}

export default Signup
export { Signup, Signup as SignupPage }
