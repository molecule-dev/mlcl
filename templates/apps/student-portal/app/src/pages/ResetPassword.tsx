import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { AuthBrandHeader } from '../components/AuthBrandHeader.js'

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

  const isSubmitting = confirmStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await confirmReset({ token, password })
      await login({ email, password })
      clearAuthForm()
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // hook exposes the error via its own state; no action needed here
    }
  }

  return (
    <div
      data-mol-id="page-reset-password"
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('surface-container-low'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
      )}
    >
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
              cm.shadow('xl'),
              cm.shadowColor('primary', 10),
            )}
          >
            <AuthBrandHeader />

            <div>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.textCenter,
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textCenter,
                  cm.sp('mt', 1),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'resetPassword.subheading',
                  {},
                  { defaultValue: 'Pick something memorable but hard to guess.' },
                )}
              </p>
            </div>

            <form
              className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(4))}
              onSubmit={handleSubmit}
            >
              <FieldShell
                cm={cm}
                id="reset-email"
                icon="mail"
                label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
              >
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@school.edu"
                  className={inputClass(cm)}
                />
              </FieldShell>

              <FieldShell
                cm={cm}
                id="reset-token"
                icon="vpn_key"
                label={t('auth.resetPassword.resetToken', {}, { defaultValue: 'Reset token' })}
              >
                <input
                  id="reset-token"
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={t(
                    'resetPassword.tokenPlaceholder',
                    {},
                    { defaultValue: 'Paste the code from your email' },
                  )}
                  className={inputClass(cm)}
                />
              </FieldShell>

              <FieldShell
                cm={cm}
                id="reset-password"
                icon="lock_reset"
                label={t('resetPassword.newPassword', {}, { defaultValue: 'New password' })}
              >
                <input
                  id="reset-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={inputClass(cm)}
                />
              </FieldShell>

              {confirmError && (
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
                  cm.roundedFull,
                  cm.textSize('lg'),
                  cm.sp('mt', 2),
                  cm.fontWeight('bold'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary', 80),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.when({ on: 'hover' }).shadowColor('primary', 30),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                {isSubmitting
                  ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
                  : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
              </button>
            </form>
          </div>

          <footer className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>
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
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.decorationThickness(2),
                  cm.underlineOffset(4),
                )}
              >
                {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
              </Link>
            </p>
          </footer>
        </div>
      </main>
    </div>
  )
}

function inputClass(cm: ReturnType<typeof getClassMap>): string {
  return cm.cn(
    cm.w('full'),
    cm.sp('p', 0),
    cm.fontWeight('medium'),
    cm.bgColor('transparent'),
    cm.borderStyle('none'),
    cm.when({ on: 'focus' }).ring(0),
    cm.textColor('on-surface'),
    cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
    cm.when({ on: 'focus' }).outline('none'),
  )
}

function FieldShell({
  cm,
  id,
  label,
  icon,
  children,
}: {
  cm: ReturnType<typeof getClassMap>
  id: string
  label: string
  icon: string
  children: React.ReactNode
}) {
  return (
    <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.sp('ml', 1),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </label>
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.sp('px', 4),
          cm.position('relative'),
          cm.bgColor('surface-container-low'),
          cm.cornerRadius('lg', 'top'),
          cm.sp('py', 3.5),
          cm.borderWidth(2, 'bottom'),
          cm.borderColor('outline-variant'),
          cm.when({ on: 'focus-within' }).borderColor('primary'),
        )}
      >
        <span
          className={cm.cn(
            cm.sp('mr', 3),
            cm.textSize('xl'),
            cm.iconGlyphFont,
            cm.textColor('primary'),
          )}
        >
          {icon}
        </span>
        {children}
      </div>
    </div>
  )
}
