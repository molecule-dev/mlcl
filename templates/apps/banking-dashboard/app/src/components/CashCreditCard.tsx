import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface CashCreditCardProps {
  cashCents: number
  creditUsedCents: number
  creditLimitCents: number
}

function fmt(cents: number) {
  return `$${(Math.abs(cents) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/**
 * Companion card to BalanceHeroCard — cash on hand + credit utilization
 * meter. Surface-container-lowest with rounded-2xl, hover shadow.
 */
export function CashCreditCard({
  cashCents,
  creditUsedCents,
  creditLimitCents,
}: CashCreditCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const utilization = creditLimitCents > 0 ? Math.min(1, creditUsedCents / creditLimitCents) : 0
  const utilizationPct = Math.round(utilization * 100)
  const utilizationTone =
    utilization >= 0.7
      ? cm.bgColor('error')
      : utilization >= 0.3
        ? cm.bgColor('warning')
        : cm.bgColor('success')

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 6),
        cm.when({ from: 'lg' }).columnSpan(4),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.when({ on: 'hover' }).shadow('2xl'),
        cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
        cm.transition('all'),
      )}
    >
      <div>
        <h3 className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.sp('mb', 6))}>
          {t('cashCreditCard.title', {}, { defaultValue: 'Cash & Credit' })}
        </h3>
        <div className={cm.stack(5)}>
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('cashCreditCard.cashLabel', {}, { defaultValue: 'Cash on hand' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('2xl'),
                cm.sp('mt', 1),
                cm.fontWeight('extrabold'),
                cm.textColor('primary'),
                cm.tabularNumbers,
              )}
            >
              {fmt(cashCents)}
            </p>
          </div>
          <div>
            <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('cashCreditCard.creditLabel', {}, { defaultValue: 'Credit used' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.tabularNumbers,
                )}
              >
                {t(
                  'cashCreditCard.utilizationPct',
                  { pct: utilizationPct },
                  { defaultValue: '{{pct}}% utilized' },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.sp('mt', 2),
                cm.h(2),
                cm.w('full'),
                cm.bgColor('surface-container'),
                cm.cornerRadius('full'),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(
                  cm.h('full'),
                  cm.cornerRadius('full'),
                  cm.transition('all'),
                  utilizationTone,
                )}
                style={{ width: `${utilizationPct}%` }}
                aria-hidden="true"
              />
            </div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 2),
                cm.fontWeight('semibold'),
                cm.tabularNumbers,
              )}
            >
              {t(
                'cashCreditCard.usedOfLimit',
                { used: fmt(creditUsedCents), limit: fmt(creditLimitCents) },
                { defaultValue: '{{used}} of {{limit}}' },
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
