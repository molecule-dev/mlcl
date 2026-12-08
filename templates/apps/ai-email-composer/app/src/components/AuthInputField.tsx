import { forwardRef } from 'react'

import { getClassMap } from '@molecule/app-ui'

interface AuthInputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Material symbol icon name shown to the left of the input. */
  icon: string
  /** Visible label rendered above the input. */
  label: string
  /** Optional trailing slot (e.g. show/hide password toggle). */
  trailing?: React.ReactNode
}

/**
 * Borderless-with-edge-accent input used across Signet auth pages.
 *
 * Material 3 surface-tint background, tonal focus ring, optional leading
 * icon + trailing button slot. Design source: §13.6 form-input variant
 * (icon-prefix), translated to the Signet palette.
 */
export const AuthInputField = forwardRef<HTMLInputElement, AuthInputFieldProps>(
  ({ icon, label, trailing, id, className, ...inputProps }, ref) => {
    const cm = getClassMap()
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
            cm.cornerRadius('xl'),
            cm.sp('py', 3.5),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.when({ on: 'focus-within' }).borderColor('primary'),
            cm.transition('colors'),
          )}
        >
          <span
            className={cm.cn(
              cm.sp('mr', 3),
              cm.textSize('xl'),
              cm.iconGlyphFont,
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            {icon}
          </span>
          <input
            ref={ref}
            id={id}
            {...inputProps}
            className={cm.cn(
              cm.w('full'),
              cm.fontWeight('medium'),
              cm.bgColor('transparent'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(0),
              cm.outline('none'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
              className,
            )}
          />
          {trailing && <div className={cm.sp('ml', 2)}>{trailing}</div>}
        </div>
      </div>
    )
  },
)
AuthInputField.displayName = 'AuthInputField'
