import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface BudgetCategoryCardProps {
  name: string
  icon: string
  description: string
  spent: number
  amount: number
  pct: number
  status: string
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
}

function BudgetCategoryCard({
  name,
  icon,
  description,
  spent,
  amount,
  pct,
}: BudgetCategoryCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        'group',
        cm.when({ on: 'hover' }).shadow('2xl'),
        cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
        cm.transition('all'),
      )}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 6))}>
        <div
          className={cm.cn(
            cm.sp('p', 3),
            cm.bgColor('success-light'),
            cm.textColor('success'),
            cm.cornerRadius('xl'),
          )}
        >
          <span className={cm.cn('material-symbols-outlined')}>{icon}</span>
        </div>
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.fontWeight('bold'),
            cm.roundedFull,
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            spent > amount
              ? cm.cn(cm.textColor('error'), cm.bgColor('error-light'))
              : cm.cn(cm.textColor('success'), cm.bgColor('success-light')),
          )}
        >
          {spent > amount
            ? t('budgetCategoryCard.overBudget', {}, { defaultValue: 'Over Budget' })
            : t('budgetCategoryCard.onTrack', {}, { defaultValue: 'On Track' })}
        </span>
      </div>
      <h3
        className={cm.cn(
          cm.textSize('lg'),
          cm.fontWeight('bold'),
          cm.sp('mb', 1),
          cm.fontFamily('headline'),
          cm.textColor('on-surface-variant'),
          cm.when({ group: 'hover' }).textColor('primary'),
          cm.transition('colors'),
        )}
      >
        {name}
      </h3>
      <p className={cm.cn(cm.textSize('sm'), cm.sp('mb', 6), cm.textColor('foreground-tertiary'))}>
        {description}
      </p>
      <div
        className={cm.cn(
          cm.flex({ justify: 'between' }),
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.sp('mb', 2),
        )}
      >
        <span className={cm.cn(cm.textColor('on-surface'))}>
          {formatCurrency(spent)}
          <span className={cm.cn(cm.fontWeight('normal'), cm.textColor('foreground-tertiary'))}>
            {t(
              'budgetCategoryCard.ofTotal',
              { total: formatCurrency(amount) },
              { defaultValue: '/ {{total}}' },
            )}
          </span>
        </span>
        <span className={pct > 100 ? cm.textColor('error') : cm.textPrimary}>
          {t('budgetCategoryCard.percentage', { pct }, { defaultValue: '{{pct}}%' })}
        </span>
      </div>
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.w('full'),
          cm.h(1.5),
          cm.bgColor('surface-container-highest'),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.roundedFull,
            cm.h('full'),
            pct > 100 ? cm.bgColor('red-500') : cm.bgColor('primary'),
          )}
          style={{ width: `${Math.min(pct, 100)}%` }}
        ></div>
      </div>
    </div>
  )
}

export default BudgetCategoryCard
export { BudgetCategoryCard }
