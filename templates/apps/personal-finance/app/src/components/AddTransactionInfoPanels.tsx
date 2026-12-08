import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function AddTransactionInfoPanels() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section className={cm.cn(cm.grid({ cols: 3, gap: 'xl' }), cm.sp('px', 12), cm.sp('pb', 20))}>
      <div
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 4))}>
          <span
            className={cm.cn(
              cm.textPrimary,
              cm.sp('p', 2),
              cm.iconGlyphFont,
              cm.bgColor('primary', 5),
              cm.cornerRadius('lg'),
            )}
          >
            history
          </span>
          <h4
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.letterSpacing('widest'),
              cm.textTransform('uppercase'),
              cm.textColor('outline'),
            )}
          >
            {t(
              'addTransactionInfoPanels.recentActivityTitle',
              {},
              { defaultValue: 'Recent Activity' },
            )}
          </h4>
        </div>
        <div className={cm.stack(4)}>
          <div className={cm.flex({ justify: 'between', align: 'center' })}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'addTransactionInfoPanels.examplePurchase',
                {},
                { defaultValue: 'Starbucks Reserve' },
              )}
            </p>
            <p
              className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textColor('tertiary'))}
            >
              {t(
                'addTransactionInfoPanels.transactionAmount',
                { amount: '14.50' },
                { defaultValue: '-${{amount}}' },
              )}
            </p>
          </div>
          <div className={cm.flex({ justify: 'between', align: 'center' })}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'addTransactionInfoPanels.exampleSubscription',
                {},
                { defaultValue: 'Apple Subscription' },
              )}
            </p>
            <p
              className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textColor('tertiary'))}
            >
              {t(
                'addTransactionInfoPanels.transactionAmount',
                { amount: '9.99' },
                { defaultValue: '-${{amount}}' },
              )}
            </p>
          </div>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 4))}>
          <span
            className={cm.cn(
              cm.sp('p', 2),
              cm.iconGlyphFont,
              cm.textColor('secondary'),
              cm.bgColor('secondary', 5),
              cm.cornerRadius('lg'),
            )}
          >
            pie_chart
          </span>
          <h4
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.letterSpacing('widest'),
              cm.textTransform('uppercase'),
              cm.textColor('outline'),
            )}
          >
            {t(
              'addTransactionInfoPanels.categoryLimitTitle',
              {},
              { defaultValue: 'Category Limit' },
            )}
          </h4>
        </div>
        <div className={cm.stack(3)}>
          <div
            className={cm.cn(
              cm.flex({ justify: 'between' }),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('mb', 1),
            )}
          >
            <span className={cm.cn(cm.textColor('on-surface'))}>
              {t(
                'addTransactionInfoPanels.spendingCategoryLabel',
                {},
                { defaultValue: 'Food & Dining' },
              )}
            </span>
            <span className={cm.cn(cm.textColor('outline'))}>
              {t(
                'addTransactionInfoPanels.categoryUsagePercent',
                { percent: 75 },
                { defaultValue: '{{percent}}%' },
              )}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.h(1.5),
              cm.w('full'),
              cm.roundedFull,
              cm.bgColor('surface-container-highest'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(cm.h('full'), cm.bgColor('primary'))}
              style={{ width: '75%' }}
            ></div>
          </div>
          <p className={cm.cn(cm.textSize({ px: 10 }), cm.textColor('outline'), cm.italic)}>
            {t(
              'addTransactionInfoPanels.monthlyLimitRemaining',
              { amount: 250 },
              { defaultValue: 'You are ${{amount}} away from your monthly limit' },
            )}
          </p>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 4))}>
          <span
            className={cm.cn(
              cm.sp('p', 2),
              cm.iconGlyphFont,
              cm.textColor('tertiary'),
              cm.bgColor('tertiary', 5),
              cm.cornerRadius('lg'),
            )}
          >
            lightbulb
          </span>
          <h4
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.letterSpacing('widest'),
              cm.textTransform('uppercase'),
              cm.textColor('outline'),
            )}
          >
            {t(
              'addTransactionInfoPanels.curatorInsightTitle',
              {},
              { defaultValue: 'Curator Insight' },
            )}
          </h4>
        </div>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.lineHeight('relaxed'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'addTransactionInfoPanels.curatorInsightBody',
            {},
            {
              defaultValue:
                'Adding a recurring tag to this rent payment will help improve your net growth projections for Q4.',
            },
          )}
        </p>
      </div>
    </section>
  )
}

export default AddTransactionInfoPanels
export { AddTransactionInfoPanels }
