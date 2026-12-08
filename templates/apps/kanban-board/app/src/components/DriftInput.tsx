import { forwardRef, useId } from 'react'

import { getClassMap } from '@molecule/app-ui'

/**
 * Driftboard auth/form input — visible rounded border, comfortable padding,
 * primary-colored focus ring, and a stable above-input label.
 *
 * Used by Login / Signup / ForgotPassword / ResetPassword instead of
 * FloatingInput (whose floating label collides with the placeholder when
 * the field is empty, giving the auth pages a "silly" look).
 */
export interface DriftInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string
  hint?: string
}

export const DriftInput = forwardRef<HTMLInputElement, DriftInputProps>(function DriftInput(
  { label, hint, id: idProp, className, ...rest },
  ref,
) {
  const cm = getClassMap()
  const generated = useId()
  const id = idProp ?? generated
  return (
    <label
      htmlFor={id}
      className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(1.5), cm.textColor('on-surface'))}
    >
      <span
        className={cm.cn(
          cm.textSize({ px: 11 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </span>
      <input
        id={id}
        ref={ref}
        {...rest}
        className={cm.cn(
          cm.sp('px', 4),
          cm.w('full'),
          cm.h(12),
          cm.cornerRadius('xl'),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.bgColor('surface-container-low', 40),
          cm.borderWidth(),
          cm.borderColor('outline-variant'),
          cm.textColor('on-surface'),
          cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
          cm.transition('colors'),
          cm.when({ on: 'focus' }).outline('none'),
          cm.when({ on: 'focus' }).borderColor('primary'),
          cm.when({ on: 'focus' }).ring(2),
          cm.when({ on: 'focus' }).ringColor('primary', 20),
          cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
          className,
        )}
      />
      {hint ? (
        <span className={cm.cn(cm.textSize({ px: 11 }), cm.textColor('on-surface-variant'))}>
          {hint}
        </span>
      ) : null}
    </label>
  )
})

export default DriftInput
