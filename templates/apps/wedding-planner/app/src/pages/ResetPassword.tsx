import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { AuthShell } from '../components/AuthShell.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const { login } = useLogin()

  const [token, setToken] = useConsumedSearchParam('token')
  const urlEmail = searchParams.get('email') ?? undefined
  // Cross-view auth form persistence — the reset link's ?email= seeds it and
  // wins; the email also carries from the Forgot/Login views. Cleared on success.
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState(urlEmail ? { initialFields: { email: urlEmail } } : undefined)
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const isSubmitting = confirmStatus === 'pending'
  const mismatch = confirm.length > 0 && confirm !== password

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (mismatch) return
    try {
      await confirmReset({ token, password })
      // Auto-login is a best-effort convenience — only attempt it when the
      // user supplied an email. If it fails (or no email), drop them at
      // /login so they can sign in manually.
      if (email) {
        try {
          await login({ email, password })
          clearAuthForm()
          navigate('/dashboard', { replace: true })
          return
        } catch (_error) {
          // fall through to login redirect below
        }
      }
      navigate('/login', { replace: true })
    } catch (_error) {
      // tracked in hook state
    }
  }

  return (
    <AuthShell
      eyebrow={t('resetPassword.eyebrow', {}, { defaultValue: 'Almost there' })}
      heading={t('resetPassword.heading', {}, { defaultValue: 'Set a fresh, secure password.' })}
      subtext={t(
        'resetPassword.subtext',
        {},
        {
          defaultValue:
            'Choose a strong password — at least 8 characters. We’ll log you in automatically once it’s saved.',
        },
      )}
      bottomLinkText={t('resetPassword.changedMind', {}, { defaultValue: 'Don’t need a reset?' })}
      bottomLinkLabel={t('resetPassword.signIn', {}, { defaultValue: 'Back to Sign in' })}
      bottomLinkTo="/login"
    >
      <form onSubmit={handleSubmit} className={cm.stack(4)}>
        <label className={cm.stack(2)}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('resetPassword.emailLabel', {}, { defaultValue: 'Email (optional)' })}
          </span>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('lg'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
              aria-hidden="true"
            >
              mail
            </span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t(
                'resetPassword.emailPlaceholder',
                {},
                { defaultValue: 'you@example.com (auto-sign-in after reset)' },
              )}
              className={cm.cn(
                cm.w(0),
                cm.minW(0),
                cm.flexFactor(1),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              )}
            />
          </div>
        </label>

        <label className={cm.stack(2)}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.resetPassword.resetCode', {}, { defaultValue: 'Reset code' })}
          </span>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('lg'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
              aria-hidden="true"
            >
              vpn_key
            </span>
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder={t(
                'resetPassword.tokenPlaceholder',
                {},
                { defaultValue: 'Paste your code' },
              )}
              className={cm.cn(
                cm.w(0),
                cm.minW(0),
                cm.flexFactor(1),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.textSize('sm'),
                cm.fontFamily('mono'),
                cm.tabularNumbers,
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              )}
            />
          </div>
        </label>

        <label className={cm.stack(2)}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('resetPassword.passwordLabel', {}, { defaultValue: 'New password' })}
          </span>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('lg'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
              aria-hidden="true"
            >
              lock
            </span>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t(
                'common.atLeast8Characters',
                {},
                { defaultValue: 'At least 8 characters' },
              )}
              className={cm.cn(
                cm.w(0),
                cm.minW(0),
                cm.flexFactor(1),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              )}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={
                showPassword
                  ? t('resetPassword.hidePassword', {}, { defaultValue: 'Hide password' })
                  : t('resetPassword.showPassword', {}, { defaultValue: 'Show password' })
              }
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </label>

        <label className={cm.stack(2)}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
          </span>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('lg'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              mismatch
                ? cm.borderColor('error')
                : cm.cn(
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'focus-within' }).borderColor('primary'),
                  ),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
              aria-hidden="true"
            >
              lock_reset
            </span>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder={t(
                'resetPassword.confirmPlaceholder',
                {},
                { defaultValue: 'Re-enter password' },
              )}
              className={cm.cn(
                cm.w(0),
                cm.minW(0),
                cm.flexFactor(1),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              )}
            />
          </div>
          {mismatch ? (
            <span
              className={cm.cn(cm.textSize('xs'), cm.textColor('error'), cm.fontWeight('semibold'))}
            >
              {t('resetPassword.mismatch', {}, { defaultValue: 'Passwords don’t match.' })}
            </span>
          ) : null}
        </label>

        {confirmError ? (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.textAlign('center'),
              cm.cornerRadius('lg'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
            )}
          >
            {confirmError.message}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting || mismatch}
          className={cm.cn(
            cm.sp('py', 3),
            cm.cornerRadius('full'),
            cm.textSize('base'),
            cm.fontWeight('extrabold'),
            cm.textColor('white'),
            cm.shadow('md'),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.when({ on: 'active' }).scale(95),
            cm.transition('all'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
          style={{
            background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
          }}
        >
          {isSubmitting
            ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
            : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
        </button>

        {/* Trust chips (per the design): partner sync + reset hygiene */}
        <ul
          className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }), cm.sp('pt', 1))}
        >
          <li
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1.5),
              cm.sp('px', 3),
              cm.sp('py', 1.5),
              cm.cornerRadius('full'),
              cm.bgColor('secondary-container', 40),
              cm.borderWidth(),
              cm.borderColor('secondary', undefined, 20),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'), cm.textColor('secondary'))}
              aria-hidden="true"
            >
              sync_lock
            </span>
            <span
              className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), cm.textColor('secondary'))}
            >
              {t('resetPassword.chipPartnerSync', {}, { defaultValue: 'Partner Sync' })}
            </span>
          </li>
          <li
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1.5),
              cm.sp('px', 3),
              cm.sp('py', 1.5),
              cm.cornerRadius('full'),
              cm.bgColor('secondary-container', 40),
              cm.borderWidth(),
              cm.borderColor('secondary', undefined, 20),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'), cm.textColor('secondary'))}
              aria-hidden="true"
            >
              timer
            </span>
            <span
              className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), cm.textColor('secondary'))}
            >
              {t('resetPassword.chipSingleUse', {}, { defaultValue: 'Single-use reset code' })}
            </span>
          </li>
        </ul>
      </form>
    </AuthShell>
  )
}

export default ResetPassword
