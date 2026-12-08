import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface BudgetSummaryCardProps {
  totalBudgeted: number
  totalSpent: number
  totalRemaining: number
  utilizationPct: number
  loading?: boolean
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
}

function BudgetSummaryCard({
  totalBudgeted,
  totalSpent,
  totalRemaining,
  utilizationPct,
  loading,
}: BudgetSummaryCardProps) {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <section
      className={cm.cn(
        cm.sp('mb', 12),
        cm.grid({ cols: 1, gap: 'xl' }),
        cm.when({ from: 'lg' }).gridColumns(12),
        cm.alignItems('end'),
      )}
      data-mol-id="budget-summary-card"
    >
      <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(8))}>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.2 }),
            cm.textColor('foreground-tertiary'),
            cm.display('block'),
          )}
        >
          {t('budgetSummaryCard.allocationLabel', {}, { defaultValue: 'Monthly Allocation' })}
        </span>
        <h2
          className={cm.cn(
            cm.textSize('4xl'),
            cm.sp('mb', 6),
            cm.fontWeight('extrabold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tighter'),
            cm.textColor('success'),
          )}
        >
          {t('budgetSummaryCard.heading', {}, { defaultValue: 'Total Budget' })}
        </h2>
        <div
          className={cm.cn(
            cm.sp('p', 10),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius({ rem: 2 }),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', justify: 'between', gap: 'xl' }),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.when({ from: 'md' }).alignItems('end'),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            <div>
              <span
                className={cm.cn(
                  cm.textPrimary,
                  cm.textSize('6xl'),
                  cm.fontWeight('extrabold'),
                  cm.fontFamily('headline'),
                  cm.letterSpacing('tight'),
                )}
              >
                {loading
                  ? t('common.loading', {}, { defaultValue: '…' })
                  : formatCurrency(totalBudgeted)}
              </span>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('mt', 4))}>
                <div className={cm.flex({ direction: 'col' })}>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.textColor('foreground-tertiary'),
                      cm.letterSpacing('wider'),
                    )}
                  >
                    {t('budgetSummaryCard.spentLabel', {}, { defaultValue: 'Spent So Far' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {loading
                      ? t('common.loading', {}, { defaultValue: '…' })
                      : formatCurrency(totalSpent)}
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.w('px'),
                    cm.h(8),
                    cm.sp('mx', 2),
                    cm.bgColor('surface-secondary'),
                  )}
                ></div>
                <div className={cm.flex({ direction: 'col' })}>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.textColor('foreground-tertiary'),
                      cm.letterSpacing('wider'),
                    )}
                  >
                    {t('budgetSummaryCard.remainingLabel', {}, { defaultValue: 'Remaining' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('success'),
                    )}
                  >
                    {loading
                      ? t('common.loading', {}, { defaultValue: '…' })
                      : formatCurrency(totalRemaining)}
                  </span>
                </div>
              </div>
            </div>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'end', gap: 'sm' }),
                cm.minW({ px: 200 }),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ justify: 'between' }),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.sp('px', 1),
                  cm.w('full'),
                  cm.textColor('foreground-secondary'),
                )}
              >
                <span>
                  {t('budgetSummaryCard.utilizationLabel', {}, { defaultValue: 'Utilization' })}
                </span>
                <span className={cm.textPrimary}>
                  {t(
                    'budgetSummaryCard.utilizationPercentage',
                    { pct: utilizationPct },
                    { defaultValue: '{{pct}}%' },
                  )}
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.roundedFull,
                  cm.w('full'),
                  cm.h(3),
                  cm.bgColor('surface-container-highest'),
                  cm.overflow('hidden'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.roundedFull,
                    cm.h('full'),
                    cm.bgColor('primary'),
                    cm.transition('all'),
                    cm.duration(1000),
                  )}
                  style={{ width: `${utilizationPct}%` }}
                ></div>
              </div>
            </div>
          </div>
          {/* Decorative background flourish */}
          <div
            className={cm.cn(
              cm.roundedFull,
              cm.w(64),
              cm.h(64),
              cm.position('absolute'),
              cm.offset('right', -12),
              cm.offset('bottom', -12),
              cm.bgColor('success-light'),
              cm.blur('3xl'),
              cm.opacity(50),
              cm.pointerEvents('none'),
            )}
          ></div>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'md' }),
          cm.when({ from: 'lg' }).columnSpan(4),
        )}
      >
        <button
          className={cm.cn(
            cm.button(),
            cm.fontWeight('bold'),
            cm.textSize('lg'),
            cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
            cm.w('full'),
            cm.h(16),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('white'),
            cm.cornerRadius('xl'),
            cm.shadow('lg'),
            cm.shadowColor('emerald-900', 10),
            cm.when({ on: 'hover' }).shadowColor('emerald-900', 20),
            cm.transition('all'),
            '',
            cm.when({ on: 'active' }).scale(95),
          )}
          onClick={() => navigate('/budgets/new')}
        >
          <span className={cm.cn('material-symbols-outlined')}>add_circle</span>
          {t('budgetSummaryCard.addBudget', {}, { defaultValue: 'Add Budget' })}
        </button>
        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.flex({ align: 'center', gap: 'md' }),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.when({ on: 'hover' }).shadow('2xl'),
            cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
            cm.transition('all'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.textPrimary,
              cm.w(12),
              cm.h(12),
              cm.bgColor('surface'),
              cm.cornerRadius('xl'),
            )}
          >
            <span className={cm.cn('material-symbols-outlined')}>insights</span>
          </div>
          <div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('success'),
              )}
            >
              {t('budgetSummaryCard.insightTitle', {}, { defaultValue: 'Spending Insight' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('foreground-secondary'),
                cm.lineHeight('tight'),
              )}
            >
              {t(
                'budgetSummaryCard.insightText',
                { pct: 12, month: t('common.months.february', {}, { defaultValue: 'February' }) },
                { defaultValue: "You're spending {{pct}}% less on dining compared to {{month}}." },
              )}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default BudgetSummaryCard
export { BudgetSummaryCard }
