import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface AmountSectionProps {
  type: string
  onTypeChange: (type: string) => void
  amount: number
  onAmountChange: (amount: number) => void
}

function AddTransactionAmountSection({
  type,
  onTypeChange,
  amount,
  onAmountChange,
}: AmountSectionProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 'xl' }))}>
      <div
        className={cm.cn(
          cm.flex(),
          cm.sp('p', 1),
          cm.roundedFull,
          cm.bgColor('surface-container-low'),
          cm.w('fit'),
        )}
      >
        <button
          className={cm.cn(
            cm.sp('px', 10),
            cm.sp('py', 3),
            cm.roundedFull,
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.letterSpacing('wide'),
            cm.transition('all'),
            cm.duration(300),
            type === 'income'
              ? cm.cn(
                  cm.bgColor('primary'),
                  cm.textColor('white'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 20),
                )
              : cm.cn(
                  cm.textColor('foreground-secondary'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                ),
          )}
          type="button"
          onClick={() => onTypeChange('income')}
          aria-pressed={type === 'income'}
        >
          {t('addTransactionAmountSection.income', {}, { defaultValue: 'Income' })}
        </button>
        <button
          className={cm.cn(
            cm.sp('px', 10),
            cm.sp('py', 3),
            cm.roundedFull,
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.letterSpacing('wide'),
            cm.transition('all'),
            cm.duration(300),
            type === 'expense'
              ? cm.cn(
                  cm.bgColor('primary'),
                  cm.textColor('white'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 20),
                )
              : cm.cn(
                  cm.textColor('foreground-secondary'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                ),
          )}
          type="button"
          onClick={() => onTypeChange('expense')}
          aria-pressed={type === 'expense'}
        >
          {t('addTransactionAmountSection.expense', {}, { defaultValue: 'Expense' })}
        </button>
      </div>
      <div
        className={cm.cn(cm.flex({ direction: 'col', align: 'center' }), cm.position('relative'))}
      >
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('mb', 2),
            cm.letterSpacing('widest'),
            cm.textTransform('uppercase'),
            cm.textColor('outline'),
          )}
        >
          {t('addTransactionAmountSection.label', {}, { defaultValue: 'Transaction Amount' })}
        </span>
        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'sm' }), 'group')}>
          <span
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('bold'),
              cm.fontFamily('headline'),
              cm.textColor('outline'),
              cm.when({ group: 'focus-within' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('addTransactionAmountSection.currency', {}, { defaultValue: '$' })}
          </span>
          <input
            data-mol-id="add-transaction-amount"
            className={cm.cn(
              cm.sp('p', 0),
              cm.textCenter,
              cm.textSize('7xl'),
              cm.fontFamily('headline'),
              cm.fontWeight('extrabold'),
              cm.textColor('on-surface'),
              cm.bgColor('transparent'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(0),
              cm.w({ px: 400 }),
              cm.when({ part: 'placeholder' }).textColor('surface-container-highest'),
            )}
            placeholder={t('addTransactionAmountSection.placeholder', {}, { defaultValue: '0.00' })}
            step={0.01}
            type="number"
            value={amount || ''}
            onChange={(e) => onAmountChange(Number(e.target.value))}
            required
            min={0.01}
          />
        </div>
      </div>
    </div>
  )
}

export default AddTransactionAmountSection
export { AddTransactionAmountSection }
