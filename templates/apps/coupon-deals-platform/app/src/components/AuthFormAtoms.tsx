/**
 * Shared form atoms for the Snagr auth pages — icon-prefix labelled
 * inputs (catalog §13.6 icon-prefix variant), gradient submit button
 * with arrow_forward affordance, and the alert/info/success bands.
 *
 * Used by Login / Signup / ForgotPassword / ResetPassword. Keeps the
 * brand consistent across all 4 surfaces — change one atom, all four
 * auth pages update in lockstep.
 */
import type { ReactNode } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface AuthTextFieldProps {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  /** Material Symbols Outlined glyph name. */
  icon: string
  type?: 'text' | 'email' | 'password'
  placeholder?: string
  autoComplete?: string
  required?: boolean
  /** Optional right-side adornment (e.g. password visibility toggle). */
  rightSlot?: ReactNode
}

export function AuthTextField({
  id,
  label,
  value,
  onChange,
  icon,
  type = 'text',
  placeholder,
  autoComplete,
  required = true,
  rightSlot,
}: AuthTextFieldProps) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.sp('ml', 1),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </label>
      <div className={cm.cn(cm.flex({ align: 'center' }), cm.position('relative'))}>
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.position('absolute'),
            cm.offset('left', 4),
            cm.textColor('on-surface-variant', 70),
            cm.pointerEvents('none'),
          )}
          aria-hidden="true"
        >
          {icon}
        </span>
        <input
          id={id}
          name={id}
          type={type}
          required={required}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={cm.cn(
            cm.w('full'),
            cm.sp('pl', 12),
            rightSlot ? cm.sp('pr', 12) : cm.sp('pr', 4),
            cm.sp('py', 4),
            cm.textSize('base'),
            cm.cornerRadius('xl'),
            cm.borderWidth(2),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface-container-low'),
            cm.textColor('on-surface'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.transition('colors'),
          )}
        />
        {rightSlot && (
          <div className={cm.cn(cm.position('absolute'), cm.offset('right', 4))}>{rightSlot}</div>
        )}
      </div>
    </div>
  )
}

export interface AuthPasswordFieldProps {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  show: boolean
  onToggleShow: () => void
  placeholder?: string
  autoComplete?: string
}

export function AuthPasswordField({
  id,
  label,
  value,
  onChange,
  show,
  onToggleShow,
  placeholder = '••••••••',
  autoComplete = 'current-password',
}: AuthPasswordFieldProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <AuthTextField
      id={id}
      label={label}
      value={value}
      onChange={onChange}
      icon="lock"
      type={show ? 'text' : 'password'}
      placeholder={placeholder}
      autoComplete={autoComplete}
      rightSlot={
        <button
          type="button"
          onClick={onToggleShow}
          aria-pressed={show}
          aria-label={
            show
              ? t('authForm.hidePassword', {}, { defaultValue: 'Hide password' })
              : t('authForm.showPassword', {}, { defaultValue: 'Show password' })
          }
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.h(11),
            cm.w(11),
            cm.sp('mr', -2),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
            cm.cursor('pointer'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.when({ on: 'focus' }).textColor('primary'),
          )}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            {show ? 'visibility_off' : 'visibility'}
          </span>
        </button>
      }
    />
  )
}

export function AuthAlert({
  tone,
  children,
}: {
  tone: 'error' | 'info' | 'success'
  children: ReactNode
}) {
  const cm = getClassMap()
  const tones: Record<typeof tone, string> = {
    error: cm.cn(cm.bgColor('error', 10), cm.textColor('error')),
    info: cm.cn(cm.bgColor('tertiary', 10), cm.textColor('tertiary')),
    success: cm.cn(cm.bgColor('secondary', 15), cm.textColor('secondary')),
  }
  return (
    <div
      role="alert"
      data-mol-id={`auth-${tone}`}
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.textSize('sm'),
        cm.textCenter,
        cm.fontWeight('medium'),
        cm.cornerRadius('xl'),
        tones[tone],
      )}
    >
      {children}
    </div>
  )
}

export function AuthSubmitButton({
  loading,
  loadingLabel,
  label,
}: {
  loading: boolean
  loadingLabel: string
  label: string
}) {
  const cm = getClassMap()
  return (
    <button
      type="submit"
      disabled={loading}
      data-mol-id="auth-submit"
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
        cm.sp('py', 4),
        cm.fontWeight('bold'),
        cm.textSize('base'),
        cm.w('full'),
        cm.cornerRadius('xl'),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.textColor('on-primary'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('wider'),
        cm.when({ on: 'hover' }).opacity(95),
        cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
        cm.transition('all'),
        cm.shadow('lg'),
        cm.shadowColor('primary', 20),
        cm.when({ on: 'disabled' }).opacity(60),
        cm.when({ on: 'disabled' }).cursor('wait'),
      )}
    >
      <span>{loading ? loadingLabel : label}</span>
      {!loading && (
        <span className="material-symbols-outlined" aria-hidden="true">
          arrow_forward
        </span>
      )}
    </button>
  )
}
