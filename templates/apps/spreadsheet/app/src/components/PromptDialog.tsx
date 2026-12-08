import { useEffect, useRef } from 'react'

import { useForm, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface PromptDialogProps {
  /** Whether the dialog is mounted. */
  open: boolean
  /** Dialog heading — also the accessible name of the dialog. */
  title: string
  /** Accessible label for the input. */
  label: string
  /** Pre-filled value (e.g. "Sheet 2"). */
  initialValue?: string
  /** Confirm button text. Defaults to a localized "Add". */
  confirmLabel?: string
  /** Called with the trimmed value on confirm. */
  onConfirm: (value: string) => void
  /** Called on cancel, Escape, or overlay click. */
  onClose: () => void
}

/**
 * Accessible in-page replacement for `window.prompt`.
 *
 * Native `prompt()` is unusable under automation (the molecule e2e-preview
 * client intercepts dialogs so real Playwright runs never see them) and is
 * hostile on touch screens — an in-page dialog keeps the flow visible,
 * focusable, and 44px-tappable on mobile. Focus moves to the input on open;
 * Enter confirms, Escape cancels.
 */
export function PromptDialog({
  open,
  title,
  label,
  initialValue = '',
  confirmLabel,
  onConfirm,
  onClose,
}: PromptDialogProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [value, setValue, fillValue] = useForm({ defaultValues: { value: initialValue } }).asState(
    'value',
  )
  const inputRef = useRef<HTMLInputElement>(null)

  // Re-seed the draft each time the dialog opens (the component stays mounted
  // while `open` toggles) and move focus into it.
  useEffect(() => {
    if (open) {
      fillValue(initialValue)
      // Wait a frame so the input exists before focus (React commit order).
      const id = window.setTimeout(() => inputRef.current?.focus(), 0)
      return () => window.clearTimeout(id)
    }
  }, [open, initialValue, fillValue])

  if (!open) return null

  const submit = () => {
    const trimmed = value.trim()
    if (!trimmed) return
    onConfirm(trimmed)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-mol-id="prompt-dialog"
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.position('fixed'),
        cm.inset(0),
        cm.zIndex(50),
        cm.bgColor('black', 40),
        cm.sp('p', 4),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'md' }),
          cm.w('full'),
          cm.maxW('sm'),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('lg'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.sp('p', 6),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {title}
        </h2>
        <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {label}
          </span>
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit()
              if (e.key === 'Escape') onClose()
            }}
            data-mol-id="prompt-dialog-input"
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.cornerRadius('lg'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.outline('none'),
              cm.minH({ px: 44 }),
            )}
          />
        </label>
        <div className={cm.cn(cm.flex({ justify: 'end', gap: 'sm' }))}>
          <button
            type="button"
            onClick={onClose}
            data-mol-id="prompt-dialog-cancel"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface-variant'),
              cm.cornerRadius('full'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
              cm.minH({ px: 44 }),
            )}
          >
            {t('common.cancel', {}, { defaultValue: 'Cancel' })}
          </button>
          <button
            type="button"
            onClick={submit}
            data-mol-id="prompt-dialog-confirm"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('on-primary'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.minH({ px: 44 }),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
            disabled={!value.trim()}
          >
            {confirmLabel ?? t('common.add', {}, { defaultValue: 'Add' })}
          </button>
        </div>
      </div>
    </div>
  )
}
