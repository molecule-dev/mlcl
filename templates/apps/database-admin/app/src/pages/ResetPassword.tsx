import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthShell } from '../components/AuthShell.js'

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [mismatch, setMismatch] = useState(false)
  const [token] = useConsumedSearchParam('token')

  const isSubmitting = confirmStatus === 'pending'

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (password !== confirm) {
      setMismatch(true)
      return
    }
    setMismatch(false)
    try {
      await confirmReset({ token, password })
      navigate('/login', { replace: true })
    } catch (_error) {
      /* error rendered below via confirmError */
    }
  }

  return (
    <AuthShell
      heading={t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
      tagline={t(
        'resetPassword.tagline',
        { appName: APP_NAME },
        { defaultValue: 'Pick something strong — {{appName}} will never email it.' },
      )}
      footer={
        <Link
          to="/login"
          className={cm.cn(
            cm.fontFamily('headline'),
            cm.fontWeight('medium'),
            'text-text',
            cm.textDecoration('underline'),
            cm.decorationColor('border'),
            cm.underlineOffset(4),
            cm.transition('colors'),
            cm.when({ on: 'hover' }).textColor('primary'),
          )}
        >
          {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
        </Link>
      }
    >
      <form
        className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(5))}
        onSubmit={handleSubmit}
      >
        <Field
          id="reset-password"
          label={t('resetPassword.newPassword', {}, { defaultValue: 'New password' })}
          icon="lock"
          value={password}
          onChange={setPassword}
        />
        <Field
          id="reset-password-confirm"
          label={t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
          icon="check"
          value={confirm}
          onChange={setConfirm}
        />

        {(mismatch || confirmError) && (
          <div
            role="alert"
            data-mol-id="reset-password-error"
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
              cm.bgColor('error', 10),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textColor('error'),
            )}
          >
            {mismatch
              ? t(
                  'auth.signup.passwordsDoNotMatchPeriod',
                  {},
                  { defaultValue: 'Passwords do not match.' },
                )
              : confirmError?.message}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className={cm.cn(
            'group',
            cm.sp('mt', 2),
            cm.display('flex'),
            cm.h(10),
            cm.w('full'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.gap(2),
            cm.cornerRadius('md'),
            cm.bgColor('primary'),
            cm.fontFamily('headline'),
            cm.fontWeight('bold'),
            cm.textColor('on-primary'),
            cm.transition('all'),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
            cm.when({ on: 'focus' }).outline('none'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringColor('primary'),
            cm.when({ on: 'focus' }).ringOffset(2),
            cm.when({ on: 'focus' }).ringOffsetColor('surface'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          <span>
            {isSubmitting
              ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
              : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
          </span>
          <span
            aria-hidden="true"
            className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'), cm.fontWeight('bold'))}
          >
            keyboard_return
          </span>
        </button>
      </form>
    </AuthShell>
  )
}

function Field({
  id,
  label,
  icon,
  value,
  onChange,
}: {
  id: string
  label: string
  icon: string
  value: string
  onChange: (v: string) => void
}) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.display('block'),
          cm.fontFamily('label'),
          cm.textSize({ px: 11 }),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          'text-muted',
        )}
      >
        {label}
      </label>
      <div className={cm.cn(cm.position('relative'), cm.display('flex'), cm.alignItems('center'))}>
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.iconGlyphFont,
            cm.pointerEvents('none'),
            cm.position('absolute'),
            cm.offset('left', 3),
            cm.textSize('lg'),
            'text-muted/60',
          )}
        >
          {icon}
        </span>
        <input
          id={id}
          type="password"
          autoComplete="new-password"
          required
          placeholder="••••••••"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cm.cn(
            cm.h(10),
            cm.w('full'),
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.borderColor('border'),
            'bg-bg',
            cm.sp('pl', 10),
            cm.sp('pr', 3),
            cm.fontFamily('mono'),
            cm.textSize('sm'),
            'text-text',
            'placeholder:text-muted/40',
            cm.transition('all'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.when({ on: 'focus' }).ring(1),
            cm.when({ on: 'focus' }).ringColor('primary'),
          )}
        />
      </div>
    </div>
  )
}

export default ResetPassword
