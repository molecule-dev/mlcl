import { useEffect } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  size?: 'sm' | 'md' | 'lg'
  children: React.ReactNode
}

const SIZE_CLASS: Record<NonNullable<ModalProps['size']>, string> = {
  get sm() {
    return getClassMap().maxW('md')
  },
  get md() {
    return getClassMap().maxW('lg')
  },
  get lg() {
    return getClassMap().maxW('2xl')
  },
}

/**
 * Generic modal dialog. Closes on Escape and on backdrop click.
 *
 * Use for forms (Add SKU, Add Warehouse, Adjust Stock, Create Transfer).
 * Centralised so all modals respect the same backdrop / dismissal /
 * sizing behaviour, and share an a11y baseline.
 */
export function Modal({ open, onClose, title, description, size = 'md', children }: ModalProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  useEffect(() => {
    if (!open) return undefined
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    const original = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = original
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="modal"
      className={cm.cn(
        cm.position('fixed'),
        cm.inset(0),
        cm.zIndex(50),
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('p', 4),
      )}
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.bgColor('foreground', 50),
          cm.backdropBlur('sm'),
        )}
      />
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.w('full'),
          SIZE_CLASS[size],
          cm.stack(4),
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 60),
          cm.bgColor('surface'),
          cm.textColor('on-surface'),
          cm.shadow('2xl'),
        )}
      >
        <header className={cm.cn(cm.flex({ align: 'start', justify: 'between', gap: 'md' }))}>
          <div className={cm.stack(1)}>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {title}
            </h2>
            {description && (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close', {}, { defaultValue: 'Close' })}
            className={cm.cn(
              cm.h(8),
              cm.w(8),
              cm.cornerRadius('full'),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('background-secondary'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} data-icon="close">
              close
            </span>
          </button>
        </header>
        {children}
      </div>
    </div>
  )
}
