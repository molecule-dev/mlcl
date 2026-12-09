import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { AuthBrandPanel } from '../components/AuthBrandPanel.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { authConfig } from '../config.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [token] = useConsumedSearchParam('token')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError(
        t(
          'resetPassword.tooShort',
          {},
          { defaultValue: 'Password must be at least 8 characters.' },
        ),
      )
      return
    }
    if (password !== confirm) {
      setError(
        t('auth.signup.passwordsDoNotMatchPeriod', {}, { defaultValue: 'Passwords do not match.' }),
      )
      return
    }
    setLoading(true)
    try {
      await http.post(`${authConfig.baseURL}${authConfig.resetPasswordEndpoint}`, {
        token,
        password,
      })
      navigate('/login')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(
              'auth.resetPassword.couldNotReset',
              {},
              { defaultValue: 'Could not reset password.' },
            ),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({}),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.flexDirection('col'),
        cm.when({ from: 'md' }).flexDirection('row'),
      )}
    >
      <AuthBrandPanel />
      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
          cm.w('full'),
          cm.when({ from: 'md' }).w({ percent: 45 }),
          cm.when({ from: 'lg' }).sp('p', 16),
          cm.position('relative'),
        )}
      >
        <div className={cm.cn(cm.hiddenFrom('md'), cm.alignSelf('start'), cm.sp('mb', 12))}>
          <BrandWordmark as="span" size="lg" />
        </div>

        <div className={cm.cn(cm.w('full'), cm.maxW({ px: 440 }))}>
          <header
            className={cm.cn(
              cm.sp('mb', 10),
              cm.textAlign('center'),
              cm.when({ from: 'md' }).textAlign('left'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mb', 3),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.3 }),
                cm.textColor('primary'),
              )}
            >
              {t('auth.resetPassword.accountRecovery', {}, { defaultValue: 'Account recovery' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.sp('mb', 2),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'auth.resetPassword.setNewPasswordShort',
                {},
                { defaultValue: 'Set new password' },
              )}
            </h1>
            <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
              {t(
                'resetPassword.subheading',
                {},
                { defaultValue: 'Choose a strong password — eight characters minimum.' },
              )}
            </p>
          </header>

          {error ? (
            <div
              role="alert"
              aria-live="assertive"
              className={cm.cn(
                cm.sp('p', 3),
                cm.sp('mb', 4),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.bgColor('error', 10),
                cm.textColor('error'),
              )}
            >
              {error}
            </div>
          ) : null}

          <form className={cm.cn(cm.spaceBetween(6, 'vertical'))} onSubmit={handleSubmit}>
            <PasswordField
              id="reset-password"
              label={t('resetPassword.passwordLabel', {}, { defaultValue: 'New password' })}
              value={password}
              onChange={setPassword}
              placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
              show={showPassword}
              onToggleShow={() => setShowPassword((v) => !v)}
              showLabel={t('resetPassword.showPassword', {}, { defaultValue: 'Show password' })}
              hideLabel={t('resetPassword.hidePassword', {}, { defaultValue: 'Hide password' })}
            />
            <PasswordField
              id="reset-confirm"
              label={t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
              value={confirm}
              onChange={setConfirm}
              placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
              show={showPassword}
              onToggleShow={() => setShowPassword((v) => !v)}
              showLabel={t('resetPassword.showPassword', {}, { defaultValue: 'Show password' })}
              hideLabel={t('resetPassword.hidePassword', {}, { defaultValue: 'Hide password' })}
            />

            <button
              type="submit"
              disabled={loading}
              className={cm.cn(
                cm.sp('py', 3),
                cm.sp('px', 4),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.w('full'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'hover' }).bgColor('primary-dark'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringOffset(2),
                cm.when({ on: 'focus' }).ringColor('primary'),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {loading
                ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
                : t('resetPassword.submit', {}, { defaultValue: 'Reset Password' })}
            </button>
          </form>

          <p
            className={cm.cn(
              cm.sp('mt', 10),
              cm.textSize('sm'),
              cm.textCenter,
              cm.textColor('on-surface-variant'),
            )}
          >
            <Link
              to="/login"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).opacity(80),
              )}
              style={{ color: 'var(--color-accent-text, var(--color-accent))' }}
            >
              {t('resetPassword.backToLogin', {}, { defaultValue: '← Back to Sign In' })}
            </Link>
          </p>
        </div>
      </section>
    </div>
  )
}

interface PasswordFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  show: boolean
  onToggleShow: () => void
  showLabel: string
  hideLabel: string
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  show,
  onToggleShow,
  showLabel,
  hideLabel,
}: PasswordFieldProps) {
  const cm = getClassMap()
  return (
    <div>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.sp('mb', 2),
          cm.display('block'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </label>
      <div className={cm.position('relative')}>
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0, 'y'),
            cm.offset('left', 0),
            cm.sp('px', 3),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.textColor('on-surface-variant'),
            cm.pointerEvents('none'),
          )}
          aria-hidden="true"
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>lock</span>
        </span>
        <input
          id={id}
          type={show ? 'text' : 'password'}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="new-password"
          className={cm.cn(
            cm.sp('pl', 10),
            cm.sp('pr', 10),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.w('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.cornerRadius('lg'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringColor('primary'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.transition('colors'),
          )}
        />
        <button
          type="button"
          onClick={onToggleShow}
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0, 'y'),
            cm.offset('right', 0),
            cm.sp('px', 3),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.when({ on: 'focus' }).outline('none'),
          )}
          aria-label={show ? hideLabel : showLabel}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>
            {show ? 'visibility_off' : 'visibility'}
          </span>
        </button>
      </div>
    </div>
  )
}

export default ResetPassword
