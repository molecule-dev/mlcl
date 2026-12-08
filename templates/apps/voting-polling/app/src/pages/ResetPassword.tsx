import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from '../components/BrandWordmark.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await confirmReset({ token, password })
      await login({ email, password })
      clearAuthForm()
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // Error tracked in hook state; UI reads confirmError from the hook.
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -32),
          cm.offset('right', -20),
          cm.h(96),
          cm.w(96),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 10),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('left', -32),
          cm.h(96),
          cm.w(96),
          cm.cornerRadius('full'),
          cm.bgColor('secondary-fixed', 10),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />

      <header
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('between'),
          cm.sp('px', 6),
          cm.sp('py', 4),
        )}
      >
        <BrandWordmark size="md" />
        <ThemeToggle />
      </header>

      <main
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.display('flex'),
          cm.justifyContent('center'),
          cm.sp('px', 6),
          cm.sp('py', 12),
        )}
      >
        <div className={cm.cn(cm.maxW('md'), cm.w('full'))}>
          <div className={cm.sp('mb', 8)}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('auth.resetPassword.accountRecovery', {}, { defaultValue: 'Account recovery' })}
            </p>
            <h1
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
            </h1>
            <p
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'resetPassword.subheading',
                {},
                { defaultValue: 'Enter the token from your email and choose a new password.' },
              )}
            </p>
          </div>

          <div
            className={cm.cn(
              cm.sp('p', 8),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.shadow('md'),
              cm.shadowColor('primary', 5),
            )}
          >
            {confirmError ? (
              <div
                role="alert"
                aria-live="assertive"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.sp('mb', 5),
                  cm.cornerRadius('xl'),
                  cm.bgColor('error', 10),
                  cm.textColor('error'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                )}
              >
                {confirmError.message}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className={cm.stack(4)}>
              <Field
                id="email"
                type="email"
                icon="mail"
                label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                placeholder={t(
                  'resetPassword.emailPlaceholder',
                  {},
                  { defaultValue: 'you@quorum.gov' },
                )}
                value={email}
                onChange={setEmail}
                autoComplete="email"
                required
              />
              <Field
                id="token"
                type="text"
                icon="key"
                label={t('auth.resetPassword.resetToken', {}, { defaultValue: 'Reset token' })}
                placeholder={t(
                  'resetPassword.tokenPlaceholder',
                  {},
                  { defaultValue: 'Paste from email' },
                )}
                value={token}
                onChange={setToken}
                required
              />
              <Field
                id="password"
                type="password"
                icon="lock"
                label={t('resetPassword.passwordLabel', {}, { defaultValue: 'New password' })}
                placeholder={t(
                  'common.atLeast12Characters',
                  {},
                  { defaultValue: 'At least 12 characters' },
                )}
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
                required
              />

              <button
                type="submit"
                disabled={isSubmitting}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.sp('mt', 2),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 20),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.when({ on: 'disabled' }).opacity(50),
                  cm.transition('opacity'),
                )}
              >
                {isSubmitting
                  ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
                  : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
              </button>
            </form>
          </div>

          <p
            className={cm.cn(
              cm.sp('mt', 8),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <Link
              to="/login"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              ← {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}

interface FieldProps {
  id: string
  type: string
  label: string
  placeholder: string
  icon: string
  value: string
  onChange: (v: string) => void
  autoComplete?: string
  required?: boolean
}

function Field({
  id,
  type,
  label,
  placeholder,
  icon,
  value,
  onChange,
  autoComplete,
  required,
}: FieldProps) {
  const cm = getClassMap()
  return (
    <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </label>
      <div
        className={cm.cn(
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-lowest'),
          cm.when({ on: 'focus-within' }).borderColor('primary'),
          cm.when({ on: 'focus-within' }).ring(2),
          cm.when({ on: 'focus-within' }).ringColor('primary', 20),
          cm.transition('all'),
        )}
      >
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize({ px: 20 }),
            cm.textColor('on-surface-variant'),
          )}
        >
          {icon}
        </span>
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          className={cm.cn(
            cm.sp('ml', 3),
            cm.flexFactor(1),
            cm.bgColor('transparent'),
            cm.borderStyle('none'),
            cm.outline('none'),
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
          )}
        />
      </div>
    </div>
  )
}
