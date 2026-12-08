import { forwardRef, type InputHTMLAttributes, useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface SimmerTextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  /** When true, render a show/hide toggle on the right (password fields). */
  withPasswordToggle?: boolean
}

/**
 * Brand-consistent labeled input for Simmer's auth flows.
 *
 * Stacks a small uppercase label above a focusable input with the brand
 * focus ring + border. Optional show/hide eye toggle for password fields.
 */
export const SimmerTextField = forwardRef<HTMLInputElement, SimmerTextFieldProps>(
  function SimmerTextField(
    { label, withPasswordToggle, type = 'text', className, id, ...props },
    ref,
  ) {
    const cm = getClassMap()
    const { t } = useTranslation()
    const [revealed, setRevealed] = useState(false)
    const inputType = withPasswordToggle ? (revealed ? 'text' : 'password') : type
    const fieldId = id ?? `simmer-field-${label.replace(/\s+/g, '-').toLowerCase()}`
    return (
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
        <label
          htmlFor={fieldId}
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
          )}
        >
          {label}
        </label>
        <div className={cm.cn(cm.position('relative'))}>
          <input
            ref={ref}
            id={fieldId}
            type={inputType}
            className={cm.cn(
              cm.sp('px', 4),
              cm.w('full'),
              cm.h({ px: 44 }),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.outline('none'),
              cm.transition('all'),
              cm.textColor('on-surface'),
              cm.bgColor('surface'),
              cm.tabularNumbers,
              withPasswordToggle ? cm.sp('pr', 12) : '',
              className,
            )}
            {...props}
          />
          {withPasswordToggle ? (
            <button
              type="button"
              data-mol-id={`${fieldId}-toggle`}
              onClick={() => setRevealed((v) => !v)}
              aria-label={
                revealed
                  ? t('auth.hidePassword', {}, { defaultValue: 'Hide password' })
                  : t('auth.showPassword', {}, { defaultValue: 'Show password' })
              }
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', 3),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.sp('p', 1),
              )}
            >
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>
                {revealed ? 'visibility' : 'visibility_off'}
              </span>
            </button>
          ) : null}
        </div>
      </div>
    )
  },
)
