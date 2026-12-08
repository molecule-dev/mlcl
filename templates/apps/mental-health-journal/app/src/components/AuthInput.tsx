import { forwardRef, type InputHTMLAttributes, useId } from 'react'

import { getClassMap } from '@molecule/app-ui'

/**
 * Brand-consistent input field — icon prefix + filled-pill background on
 * the surface-container. Matches the centered-card AuthShell.
 *
 * Uses an explicit `<label htmlFor={id}>` association so the input's
 * accessible name is exactly the label text (not "Passwordlock" with the
 * decorative icon character bleeding in via `<label>` textContent).
 */

interface AuthInputProps extends InputHTMLAttributes<HTMLInputElement> {
  icon?: string
  label?: string
}

export const AuthInput = forwardRef<HTMLInputElement, AuthInputProps>(function AuthInput(
  { icon, label, className, id: idProp, ...props },
  ref,
) {
  const cm = getClassMap()
  const generatedId = useId()
  const id = idProp ?? generatedId
  return (
    <div className={cm.cn(cm.display('block'))}>
      {label ? (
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
      ) : null}
      <div className={cm.cn(cm.position('relative'))}>
        {icon ? (
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 4),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('on-surface-variant'),
              cm.pointerEvents('none'),
              cm.textSize('xl'),
            )}
          >
            {icon}
          </span>
        ) : null}
        <input
          id={id}
          ref={ref}
          className={cm.cn(
            cm.sp('py', 3),
            cm.w('full'),
            cm.textSize('base'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface'),
            cm.bgColor('surface-container'),
            cm.cornerRadius('xl'),
            cm.borderWidth(2),
            cm.borderColor('transparent'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.transition('colors'),
            icon ? cm.cn(cm.sp('pl', 12), cm.sp('pr', 4)) : cm.sp('px', 4),
            className,
          )}
          {...props}
        />
      </div>
    </div>
  )
})
