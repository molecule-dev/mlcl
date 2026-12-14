import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useHttpClient, useIsAuthenticated, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_ACCENT_COLOR, BRAND_COLOR, BRAND_LINK_COLOR } from '../branding.js'
import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { Footer } from '../components/Footer.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

const SUBMIT_GRADIENT = `linear-gradient(135deg, ${BRAND_COLOR}, ${BRAND_ACCENT_COLOR})`

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, navigate])
  const http = useHttpClient()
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
  const handleName = authFormFields.handleName ?? ''
  const setHandleName = (value: string): void => setAuthFormField('handleName', value)
  const firstName = authFormFields.firstName ?? ''
  const setFirstName = (value: string): void => setAuthFormField('firstName', value)
  const lastName = authFormFields.lastName ?? ''
  const setLastName = (value: string): void => setAuthFormField('lastName', value)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [mismatch, setMismatch] = useState(false)

  const isSigningUp = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirmPassword) {
      setMismatch(true)
      return
    }
    setMismatch(false)
    const fullName = [firstName, lastName].filter(Boolean).join(' ').trim()
    try {
      await signup({ email, password, name: fullName || handleName || undefined })
      clearAuthForm()
      const handle = handleName.trim()
      if (handle) {
        try {
          await http.put('/api/preferences', { data: { handle } })
        } catch (_error) {
          // Non-fatal — user can set their handle later in Settings.
        }
      }
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // Error tracked in hook state — the hook surfaces it via its own error field.
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.position('relative'),
        cm.bgColor('surface-container-low'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.offset('right', 0),
          cm.zIndex(-10),
          cm.w('1/3'),
          cm.h('1/3'),
          cm.cornerRadius('full'),
          cm.blur({ px: 120 }),
          cm.translateX('1/3'),
          cm.translateY('-1/3'),
          cm.pointerEvents('none'),
        )}
        style={{ background: `${BRAND_COLOR}33` }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('fixed'),
          cm.offset('bottom', 0),
          cm.offset('left', 0),
          cm.zIndex(-10),
          cm.w('1/4'),
          cm.h('1/4'),
          cm.cornerRadius('full'),
          cm.blur({ px: 100 }),
          cm.translateX('-1/3'),
          cm.translateY('1/3'),
          cm.pointerEvents('none'),
        )}
        style={{ background: `${BRAND_ACCENT_COLOR}26` }}
        aria-hidden="true"
      />

      <main
        className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.flex1, cm.sp('p', 6))}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xl' }),
              cm.sp('p', 10),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('2xl'),
              cm.shadowColor('on-surface', 10),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <AuthBrandHeader />

            <form
              className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(5))}
              onSubmit={handleSubmit}
            >
              <div className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(3))}>
                <FieldInput
                  id="signup-first"
                  type="text"
                  label={t('form.firstName', {}, { defaultValue: 'First name' })}
                  icon="badge"
                  autoComplete="given-name"
                  required
                  value={firstName}
                  onChange={setFirstName}
                />
                <FieldInput
                  id="signup-last"
                  type="text"
                  label={t('form.lastName', {}, { defaultValue: 'Last name' })}
                  icon="badge"
                  autoComplete="family-name"
                  required
                  value={lastName}
                  onChange={setLastName}
                />
              </div>

              <FieldInput
                id="signup-handle"
                type="text"
                label={t('signup.handle', {}, { defaultValue: 'Producer handle' })}
                icon="alternate_email"
                placeholder={t('signup.handlePlaceholder', {}, { defaultValue: 'aria-vega' })}
                value={handleName}
                onChange={setHandleName}
              />

              <FieldInput
                id="signup-email"
                type="email"
                label={t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
                icon="mail"
                placeholder={t(
                  'signup.emailPlaceholder',
                  {},
                  { defaultValue: 'producer@fugue.studio' },
                )}
                autoComplete="email"
                required
                value={email}
                onChange={setEmail}
              />

              <div
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(1),
                  cm.when({ from: 'sm' }).gridColumns(2),
                  cm.gap(3),
                )}
              >
                <FieldInput
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  label={t('auth.login.password', {}, { defaultValue: 'Password' })}
                  icon="lock"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={setPassword}
                  trailing={
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword
                          ? t('signup.hidePassword', {}, { defaultValue: 'Hide password' })
                          : t('signup.showPassword', {}, { defaultValue: 'Show password' })
                      }
                      className={cm.cn(
                        cm.textColor('outline'),
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                      )}
                    >
                      <span className={cm.cn(cm.textSize('xl'), cm.iconGlyphFont)}>
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  }
                />
                <FieldInput
                  id="signup-confirm"
                  type={showPassword ? 'text' : 'password'}
                  label={t('signup.confirmLabel', {}, { defaultValue: 'Confirm' })}
                  icon="lock_reset"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                />
              </div>

              {mismatch && (
                <p
                  role="alert"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('error'),
                  )}
                >
                  {t(
                    'auth.signup.passwordsDontMatchPeriod',
                    {},
                    { defaultValue: "Passwords don't match." },
                  )}
                </p>
              )}

              {error && (
                <div
                  role="alert"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.textCenter,
                    cm.bgColor('error-container'),
                    cm.textColor('on-error-container'),
                    cm.cornerRadius('xl'),
                  )}
                >
                  {error.message}
                </div>
              )}

              <button
                type="submit"
                disabled={isSigningUp}
                className={cm.cn(
                  cm.sp('py', 4),
                  cm.roundedFull,
                  cm.textSize('lg'),
                  cm.sp('mt', 2),
                  cm.fontWeight('bold'),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
                style={{ background: SUBMIT_GRADIENT, boxShadow: `0 12px 32px ${BRAND_COLOR}40` }}
              >
                {isSigningUp
                  ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
                  : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
              </button>
            </form>

            <OAuthButtons />
          </div>

          <footer className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('signup.haveAccount', {}, { defaultValue: 'Already jamming with us?' })}{' '}
              <Link
                to="/login"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.decorationThickness(2),
                  cm.underlineOffset(4),
                  cm.sp('ml', 1),
                )}
                style={{ color: BRAND_LINK_COLOR }}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            </p>
          </footer>
        </div>
      </main>
      <Footer />
    </div>
  )
}

function FieldInput({
  id,
  type,
  label,
  icon,
  placeholder,
  autoComplete,
  required,
  value,
  onChange,
  trailing,
}: {
  id: string
  type: string
  label: string
  icon: string
  placeholder?: string
  autoComplete?: string
  required?: boolean
  value: string
  onChange: (v: string) => void
  trailing?: React.ReactNode
}) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
      <label
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.sp('ml', 1),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
        htmlFor={id}
      >
        {label}
      </label>
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.sp('px', 4),
          cm.bgColor('surface-container-low'),
          cm.cornerRadius('lg', 'top'),
          cm.sp('py', 3.5),
          cm.borderWidth(2, 'bottom'),
          cm.borderColor('outline'),
          cm.when({ on: 'focus-within' }).borderColor('primary'),
          cm.transition('colors'),
        )}
      >
        <span
          className={cm.cn(
            cm.sp('mr', 3),
            cm.textSize('xl'),
            cm.iconGlyphFont,
            cm.textColor('outline'),
          )}
        >
          {icon}
        </span>
        <input
          className={cm.cn(
            cm.w('full'),
            cm.sp('p', 0),
            cm.fontWeight('medium'),
            cm.bgColor('transparent'),
            cm.borderStyle('none'),
            cm.when({ on: 'focus' }).ring(0),
            cm.outline('none'),
            cm.textColor('on-surface'),
            cm.when({ part: 'placeholder' }).textColor('outline', 60),
          )}
          id={id}
          type={type}
          autoComplete={autoComplete}
          required={required}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {trailing}
      </div>
    </div>
  )
}
