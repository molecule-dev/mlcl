import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { PasswordStrengthMeter } from '../components/PasswordStrengthMeter.js'
import { SigilBrandHeader } from '../components/SigilBrandHeader.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const { login } = useLogin()

  const [token] = useConsumedSearchParam('token')
  const [manualToken, setManualToken] = useState('')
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
  const [confirm, setConfirm] = useState('')
  const [mismatchError, setMismatchError] = useState<string | null>(null)

  const isSubmitting = confirmStatus === 'pending'

  const segments: 1 | 2 | 3 | 4 | null = !password
    ? null
    : password.length >= 16
      ? 4
      : password.length >= 12
        ? 3
        : password.length >= 8
          ? 2
          : 1

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) {
      setMismatchError(
        t('auth.signup.passwordsDoNotMatch', {}, { defaultValue: 'Passwords do not match.' }),
      )
      return
    }
    setMismatchError(null)
    try {
      await confirmReset({ token: token || manualToken, password })
      await login({ email, password })
      clearAuthForm()
      navigate('/vault', { replace: true })
    } catch (_error) {
      // error surfaced via confirmError from usePasswordReset hook state
    }
  }

  const inputClass = cm.cn(
    cm.w('full'),
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.textSize('sm'),
    cm.cornerRadius('lg'),
    cm.borderWidth(),
    cm.borderColor('primary-light', undefined, 40),
    cm.bgColor('surface'),
    cm.textColor('on-surface'),
    cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
    cm.when({ on: 'focus' }).outline('none'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary', 30),
    cm.when({ on: 'focus' }).borderColor('primary'),
    cm.transition('all'),
  )

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.minH('screen'),
        cm.bgColor('surface-container-low', 40),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
      )}
    >
      <main className={cm.cn(cm.w('full'), cm.maxW('md'))}>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'lg' }),
            cm.sp('p', 8),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('lg'),
            cm.shadowColor('primary-light', 40),
            cm.borderWidth(),
            cm.borderColor('primary-light', undefined, 30),
          )}
        >
          <SigilBrandHeader
            heading={t('reset.heading', {}, { defaultValue: 'Set new master password' })}
            subhead={t(
              'reset.subhead',
              {},
              {
                defaultValue:
                  'All vault items will be re-encrypted locally — this may take a moment.',
              },
            )}
          />

          <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            {!searchParams.get('email') && (
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                autoComplete="email"
                required
                className={inputClass}
              />
            )}
            {!token && (
              <input
                type="text"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder={t(
                  'auth.resetPassword.resetToken',
                  {},
                  { defaultValue: 'Reset token' },
                )}
                required
                className={cm.cn(inputClass, cm.fontFamily('mono'))}
              />
            )}
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('reset.newPassword', {}, { defaultValue: 'New master password' })}
              autoComplete="new-password"
              required
              className={cm.cn(inputClass, cm.fontFamily('mono'), cm.letterSpacing({ em: 0.08 }))}
            />
            {segments && <PasswordStrengthMeter segments={segments} width="full" />}
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder={t('reset.confirm', {}, { defaultValue: 'Confirm new master password' })}
              autoComplete="new-password"
              required
              className={cm.cn(inputClass, cm.fontFamily('mono'), cm.letterSpacing({ em: 0.08 }))}
            />

            <p
              className={cm.cn(
                cm.flex({ align: 'start', gap: 'xs' }),
                cm.sp('p', 3),
                cm.textSize('xs'),
                cm.cornerRadius('lg'),
                cm.bgColor('warning-light'),
                cm.textColor('warning'),
                cm.borderWidth(),
                cm.borderColor('amber-200', undefined, 80),
                cm.lineHeight('relaxed'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }), cm.sp('mt', 0.5))}
                aria-hidden="true"
              >
                bolt
              </span>
              {t(
                'reset.warning',
                {},
                {
                  defaultValue:
                    'All vault items will be re-encrypted locally — this may take a moment.',
                },
              )}
            </p>

            <button
              type="submit"
              disabled={isSubmitting}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                cm.w('full'),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.bgColor('primary'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.shadowColor('primary', 20),
                cm.transition('all'),
                cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                cm.when({ on: 'disabled' }).opacity(60),
                cm.when({ on: 'disabled' }).cursor('not-allowed'),
                cm.sp('mt', 2),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
                {isSubmitting ? 'progress_activity' : 'autorenew'}
              </span>
              {isSubmitting
                ? t('reset.encrypting', {}, { defaultValue: 'Re-encrypting vault...' })
                : t('reset.submit', {}, { defaultValue: 'Re-encrypt vault' })}
            </button>
            {(mismatchError || confirmError) && (
              <p
                className={cm.cn(cm.textSize('xs'), cm.textColor('error'), cm.textAlign('center'))}
              >
                {mismatchError ?? confirmError?.message}
              </p>
            )}
          </form>
        </div>

        <footer
          className={cm.cn(
            cm.sp('mt', 6),
            cm.textCenter,
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <Link
            to="/login"
            className={cm.cn(
              cm.textColor('primary-dark'),
              cm.fontWeight('bold'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('reset.signInLink', {}, { defaultValue: 'Back to Sign In' })}
          </Link>
        </footer>
      </main>
    </div>
  )
}

export default ResetPassword
