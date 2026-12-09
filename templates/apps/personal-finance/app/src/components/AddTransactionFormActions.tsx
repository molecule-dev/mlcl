import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface FormActionsProps {
  submitting?: boolean
  onCancel?: () => void
}

function AddTransactionFormActions({ submitting = false, onCancel }: FormActionsProps) {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'end', gap: 'lg' }),
        cm.sp('pt', 6),
        cm.borderWidth(0, 'top'),
      )}
    >
      <button
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('py', 3),
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.textColor('outline'),
          cm.when({ on: 'hover' }).textColor('on-surface'),
          cm.transition('colors'),
        )}
        type="button"
        onClick={onCancel}
      >
        {t('common.cancel', {}, { defaultValue: 'Cancel' })}
      </button>
      <button
        className={cm.cn(
          cm.sp('px', 10),
          cm.sp('py', 4),
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.textColor('white'),
          cm.cornerRadius('xl'),
          cm.shadow('xl'),
          cm.shadowColor('primary', 20),
          cm.when({ on: 'hover' }).scale({ ratio: 0.98 }),
          cm.transition('transform'),
          cm.when({ on: 'disabled' }).opacity(50),
          cm.when({ on: 'disabled' }).cursor('not-allowed'),
        )}
        type="submit"
        disabled={submitting}
      >
        <span className={cm.cn('material-symbols-outlined', cm.textSize('lg'))}>check_circle</span>
        {submitting
          ? t('common.saving', {}, { defaultValue: 'Saving...' })
          : t('common.save', {}, { defaultValue: 'Save Transaction' })}
      </button>
    </div>
  )
}

export default AddTransactionFormActions
export { AddTransactionFormActions }
