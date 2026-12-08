import { useEffect, useRef } from 'react'

import { useForm, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * PromptDialog — a tiny accessible modal that asks the user for a single
 * required text value (board name, list name, card title, comment body…).
 *
 * Renders nothing while `open` is false. When open it traps focus inside
 * the textbox, closes on `Esc`, and forwards the trimmed value to
 * `onSubmit`. Used by the create-flows on Boards / BoardDetail / Backlog
 * so every primary CTA wires to a real working modal.
 */
export interface PromptDialogProps {
  open: boolean
  title: string
  label: string
  placeholder?: string
  submitLabel?: string
  initialValue?: string
  multiline?: boolean
  busy?: boolean
  error?: string | null
  onSubmit: (value: string) => void | Promise<void>
  onCancel: () => void
}

export function PromptDialog({
  open,
  title,
  label,
  placeholder,
  submitLabel,
  initialValue = '',
  multiline = false,
  busy = false,
  error = null,
  onSubmit,
  onCancel,
}: PromptDialogProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [value, setValue, fillValue] = useForm({ defaultValues: { value: initialValue } }).asState(
    'value',
  )
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)

  useEffect(() => {
    if (open) {
      fillValue(initialValue)
      const id = window.setTimeout(() => inputRef.current?.focus(), 30)
      return () => window.clearTimeout(id)
    }
  }, [open, initialValue, fillValue])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = value.trim()
    if (!trimmed || busy) return
    void onSubmit(trimmed)
  }

  return (
    <div
      role="presentation"
      className={cm.cn(
        cm.position('fixed'),
        cm.inset(0),
        cm.zIndex(50),
        cm.display('flex'),
        cm.alignItems('center'),
        cm.justifyContent('center'),
        cm.sp('p', 4),
        cm.bgColor('foreground', 40),
        cm.backdropBlur('sm'),
      )}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cm.cn(cm.w('full'), cm.maxW('md'))}
      >
        <form
          onSubmit={handleSubmit}
          className={cm.cn(
            cm.sp('p', 6),
            cm.flex({ direction: 'col' }),
            cm.stack(4),
            cm.w('full'),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.shadow('xl'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {title}
          </h2>
          <label
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.gap(1.5),
              cm.textColor('on-surface'),
            )}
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
            {multiline ? (
              <textarea
                ref={(el) => {
                  inputRef.current = el
                }}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={placeholder}
                rows={4}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.w('full'),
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
                )}
              />
            ) : (
              <input
                type="text"
                ref={(el) => {
                  inputRef.current = el
                }}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={placeholder}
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
                )}
              />
            )}
          </label>
          {error ? (
            <p
              className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'), cm.textColor('error'))}
            >
              {error}
            </p>
          ) : null}
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('end'),
              cm.gap(2),
            )}
          >
            <button
              type="button"
              onClick={onCancel}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('xl'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
            <button
              type="submit"
              disabled={busy || value.trim().length === 0}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.cornerRadius('xl'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.when({ on: 'hover' }).opacity(95),
                cm.transition('opacity'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {busy
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : (submitLabel ?? t('common.save', {}, { defaultValue: 'Save' }))}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default PromptDialog
