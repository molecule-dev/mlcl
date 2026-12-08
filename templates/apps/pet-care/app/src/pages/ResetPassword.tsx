import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { Footer } from '../components/Footer.js'

const submitGradient =
  'linear-gradient(135deg, var(--mol-color-primary), var(--mol-color-secondary))'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const { login } = useLogin()

  const [token, setToken] = useConsumedSearchParam('token')
  // Cross-view auth form persistence (email shared across Login/Signup/
  // Forgot/Reset, cleared on success). The reset link's ?email= seeds it
  // and wins over any stored value; otherwise the email typed on Forgot
  // carries over.
  const urlEmail = searchParams.get('email') ?? undefined
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState(urlEmail ? { initialFields: { email: urlEmail } } : undefined)
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [mismatch, setMismatch] = useState(false)

  const isSubmitting = confirmStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirmPassword) {
      setMismatch(true)
      return
    }
    setMismatch(false)
    try {
      await confirmReset({ token, password })
      await login({ email, password })
      clearAuthForm()
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // Error tracked in hook state; no action needed here
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('surface-container-low'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.position('relative'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('fixed'),
          cm.inset(0),
          cm.zIndex(-10),
          cm.overflow('hidden'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      >
        <div
          className={cm.cn(
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.cornerRadius('full'),
            cm.position('absolute'),
            cm.offset('top', { percent: -10 }),
            cm.offset('right', { percent: -10 }),
            cm.bgColor('primary', 10),
            cm.blur({ px: 120 }),
          )}
        />
        <div
          className={cm.cn(
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.cornerRadius('full'),
            cm.position('absolute'),
            cm.offset('bottom', { percent: -10 }),
            cm.offset('left', { percent: -10 }),
            cm.bgColor('secondary', 15),
            cm.blur({ px: 120 }),
          )}
        />
      </div>

      <main
        className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.flex1, cm.sp('p', 6))}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xl' }),
              cm.sp('p', 10),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 10),
              cm.shadow('sm'),
            )}
          >
            <AuthBrandHeader />

            <div>
              <h2
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('bold'),
                  cm.textCenter,
                  cm.sp('mb', 1),
                )}
              >
                {t(
                  'auth.resetPassword.setNewPasswordShort',
                  {},
                  { defaultValue: 'Set new password' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textCenter,
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'resetPassword.subtitle',
                  {},
                  { defaultValue: 'Enter the token from your email and choose a new password.' },
                )}
              </p>
            </div>

            <form
              className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(5))}
              onSubmit={handleSubmit}
            >
              <div>
                <label
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.sp('mb', 2),
                    cm.display('block'),
                    cm.textSize({ rem: 0.6875 }),
                    cm.textColor('on-surface-variant'),
                    cm.letterSpacing({ em: 0.05 }),
                  )}
                  htmlFor="email"
                >
                  {t('resetPassword.emailLabel', {}, { defaultValue: 'EMAIL' })}
                </label>
                <input
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('py', 4),
                    cm.sp('px', 5),
                    cm.textSize('sm'),
                    cm.bgColor('surface-container-low'),
                    cm.borderStyle('none'),
                    cm.cornerRadius('xl'),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('outline'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 20),
                    cm.transition('all'),
                  )}
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <label
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.sp('mb', 2),
                    cm.display('block'),
                    cm.textSize({ rem: 0.6875 }),
                    cm.textColor('on-surface-variant'),
                    cm.letterSpacing({ em: 0.05 }),
                  )}
                  htmlFor="token"
                >
                  {t('resetPassword.tokenLabel', {}, { defaultValue: 'RESET TOKEN' })}
                </label>
                <input
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('py', 4),
                    cm.sp('px', 5),
                    cm.textSize('sm'),
                    cm.bgColor('surface-container-low'),
                    cm.borderStyle('none'),
                    cm.cornerRadius('xl'),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('outline'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 20),
                    cm.transition('all'),
                  )}
                  id="token"
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={t(
                    'resetPassword.tokenPlaceholder',
                    {},
                    { defaultValue: 'Paste from email' },
                  )}
                />
              </div>

              <div>
                <label
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.sp('mb', 2),
                    cm.display('block'),
                    cm.textSize({ rem: 0.6875 }),
                    cm.textColor('on-surface-variant'),
                    cm.letterSpacing({ em: 0.05 }),
                  )}
                  htmlFor="password"
                >
                  {t('resetPassword.passwordLabel', {}, { defaultValue: 'NEW PASSWORD' })}
                </label>
                <div className={cm.cn(cm.position('relative'))}>
                  <input
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('py', 4),
                      cm.sp('px', 5),
                      cm.textSize('sm'),
                      cm.bgColor('surface-container-low'),
                      cm.borderStyle('none'),
                      cm.cornerRadius('xl'),
                      cm.textColor('on-surface'),
                      cm.when({ part: 'placeholder' }).textColor('outline'),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('primary', 20),
                      cm.transition('all'),
                      cm.sp('pr', 12),
                    )}
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword
                        ? t('resetPassword.hidePassword', {}, { defaultValue: 'Hide' })
                        : t('resetPassword.showPassword', {}, { defaultValue: 'Show' })
                    }
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('right', 4),
                      cm.offset('top', '1/2'),
                      cm.translateY('-1/2'),
                      cm.textColor('outline'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    <span className={cm.cn('material-symbols-outlined')}>
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <label
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.sp('mb', 2),
                    cm.display('block'),
                    cm.textSize({ rem: 0.6875 }),
                    cm.textColor('on-surface-variant'),
                    cm.letterSpacing({ em: 0.05 }),
                  )}
                  htmlFor="confirmPassword"
                >
                  {t(
                    'resetPassword.confirmPasswordLabel',
                    {},
                    { defaultValue: 'CONFIRM PASSWORD' },
                  )}
                </label>
                <input
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('py', 4),
                    cm.sp('px', 5),
                    cm.textSize('sm'),
                    cm.bgColor('surface-container-low'),
                    cm.borderStyle('none'),
                    cm.cornerRadius('xl'),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('outline'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 20),
                    cm.transition('all'),
                  )}
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>

              {mismatch && (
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
                  {t(
                    'resetPassword.mismatch',
                    {},
                    { defaultValue: 'Passwords don\u2019t match. Try again.' },
                  )}
                </div>
              )}

              {confirmError && !mismatch && (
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
                  {confirmError.message}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className={cm.cn(
                  cm.sp('py', 4),
                  cm.sp('mt', 2),
                  cm.textSize('base'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('xl'),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
                style={{ background: submitGradient }}
              >
                {isSubmitting
                  ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
                  : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
              </button>
            </form>
          </div>

          <footer
            className={cm.cn(
              cm.sp('mt', 12),
              cm.flex({ direction: 'col', align: 'center' }),
              cm.gap(4),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <Link
                to="/login"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.display('inline-flex'),
                  cm.fontWeight('bold'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.decorationThickness(2),
                  cm.underlineOffset(4),
                  cm.textColor('primary-dark'),
                  cm.when({ dark: true }).textColor('primary'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>arrow_back</span>
                {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
              </Link>
            </p>
          </footer>
        </div>
      </main>
      <Footer />
    </div>
  )
}
