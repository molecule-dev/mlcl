import React from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function AgentDashboardPerformanceChart() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'lg' }),
        cm.sp('p', 8),
        cm.columnSpan(12),
        cm.when({ from: 'lg' }).columnSpan(8),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('border'),
      )}
      data-mol-id="performance_chart_card"
    >
      <div className={cm.flex({ align: 'center', justify: 'between' })}>
        <div>
          <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.textColor('success'))}>
            {t(
              'agentDashboardPerformanceChart.title',
              {},
              { defaultValue: 'Performance Overview' },
            )}
          </h3>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))}>
            {t(
              'agentDashboardPerformanceChart.subtitle',
              { months: 6 },
              { defaultValue: 'Listings vs Closings - Last {{months}} Months' },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <span
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.gap(1.5),
              cm.textColor('success'),
            )}
          >
            <span
              className={cm.cn(cm.roundedFull, cm.w(2.5), cm.h(2.5), cm.bgColor('emerald-600'))}
            ></span>
            {t('agentDashboardPerformanceChart.listings', {}, { defaultValue: 'Listings' })}
          </span>
          <span
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.gap(1.5),
              cm.textColor('secondary'),
            )}
          >
            <span
              className={cm.cn(cm.roundedFull, cm.w(2.5), cm.h(2.5), cm.bgColor('secondary'))}
            ></span>
            {t('agentDashboardPerformanceChart.closings', {}, { defaultValue: 'Closings' })}
          </span>
        </div>
      </div>
      {/* Visual Chart Mockup */}
      <div
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between' }),
          cm.sp('px', 4),
          cm.sp('pt', 4),
          cm.w('full'),
          cm.h(64),
          cm.position('relative'),
        )}
        data-mol-id="chart_visual"
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'between' }),
            cm.sp('py', 1),
            cm.sp('px', 4),
            cm.position('absolute'),
            cm.inset(0),
            cm.pointerEvents('none'),
          )}
        >
          <div
            className={cm.cn(
              cm.w('full'),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('border'),
              cm.h('px'),
            )}
          ></div>
          <div
            className={cm.cn(
              cm.w('full'),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('border'),
              cm.h('px'),
            )}
          ></div>
          <div
            className={cm.cn(
              cm.w('full'),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('border'),
              cm.h('px'),
            )}
          ></div>
          <div
            className={cm.cn(
              cm.w('full'),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('border'),
              cm.h('px'),
            )}
          ></div>
        </div>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
            cm.w(12),
            'group',
            cm.zIndex(10),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ justify: 'center', align: 'end', gap: 'xs' }),
              cm.w('full'),
              cm.h(40),
            )}
          >
            <div
              className={cm.cn(
                cm.w(3),
                cm.h(32),
                cm.bgColor('emerald-600', 20),
                cm.cornerRadius('sm', 'top'),
                cm.when({ group: 'hover' }).bgColor('emerald-600'),
                cm.transition('colors'),
              )}
            ></div>
            <div
              className={cm.cn(
                cm.w(3),
                cm.h(20),
                cm.bgColor('secondary', 20),
                cm.cornerRadius('sm', 'top'),
                cm.when({ group: 'hover' }).bgColor('secondary'),
                cm.transition('colors'),
              )}
            ></div>
          </div>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textColor('foreground-tertiary'),
            )}
          >
            {t('common.months.january', {}, { defaultValue: 'JAN' })}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
            cm.w(12),
            'group',
            cm.zIndex(10),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ justify: 'center', align: 'end', gap: 'xs' }),
              cm.w('full'),
              cm.h(40),
            )}
          >
            <div
              className={cm.cn(
                cm.w(3),
                cm.h(36),
                cm.bgColor('emerald-600', 20),
                cm.cornerRadius('sm', 'top'),
                cm.when({ group: 'hover' }).bgColor('emerald-600'),
                cm.transition('colors'),
              )}
            ></div>
            <div
              className={cm.cn(
                cm.w(3),
                cm.h(28),
                cm.bgColor('secondary', 20),
                cm.cornerRadius('sm', 'top'),
                cm.when({ group: 'hover' }).bgColor('secondary'),
                cm.transition('colors'),
              )}
            ></div>
          </div>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textColor('foreground-tertiary'),
            )}
          >
            {t('common.months.february', {}, { defaultValue: 'FEB' })}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
            cm.w(12),
            'group',
            cm.zIndex(10),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ justify: 'center', align: 'end', gap: 'xs' }),
              cm.w('full'),
              cm.h(40),
            )}
          >
            <div
              className={cm.cn(
                cm.w(3),
                cm.h(48),
                cm.bgColor('emerald-600', 20),
                cm.cornerRadius('sm', 'top'),
                cm.when({ group: 'hover' }).bgColor('emerald-600'),
                cm.transition('colors'),
              )}
            ></div>
            <div
              className={cm.cn(
                cm.w(3),
                cm.h(32),
                cm.bgColor('secondary', 20),
                cm.cornerRadius('sm', 'top'),
                cm.when({ group: 'hover' }).bgColor('secondary'),
                cm.transition('colors'),
              )}
            ></div>
          </div>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textColor('foreground-tertiary'),
            )}
          >
            {t('common.months.march', {}, { defaultValue: 'MAR' })}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
            cm.w(12),
            'group',
            cm.zIndex(10),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ justify: 'center', align: 'end', gap: 'xs' }),
              cm.w('full'),
              cm.h(40),
            )}
          >
            <div
              className={cm.cn(
                cm.w(3),
                cm.h(44),
                cm.bgColor('emerald-600', 20),
                cm.cornerRadius('sm', 'top'),
                cm.when({ group: 'hover' }).bgColor('emerald-600'),
                cm.transition('colors'),
              )}
            ></div>
            <div
              className={cm.cn(
                cm.w(3),
                cm.h(40),
                cm.bgColor('secondary', 20),
                cm.cornerRadius('sm', 'top'),
                cm.when({ group: 'hover' }).bgColor('secondary'),
                cm.transition('colors'),
              )}
            ></div>
          </div>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textColor('foreground-tertiary'),
            )}
          >
            {t('common.months.april', {}, { defaultValue: 'APR' })}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
            cm.w(12),
            'group',
            cm.zIndex(10),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ justify: 'center', align: 'end', gap: 'xs' }),
              cm.w('full'),
              cm.h(40),
            )}
          >
            <div
              className={cm.cn(
                cm.w(3),
                cm.h(52),
                cm.bgColor('emerald-600', 20),
                cm.cornerRadius('sm', 'top'),
                cm.when({ group: 'hover' }).bgColor('emerald-600'),
                cm.transition('colors'),
              )}
            ></div>
            <div
              className={cm.cn(
                cm.w(3),
                cm.h(36),
                cm.bgColor('secondary', 20),
                cm.cornerRadius('sm', 'top'),
                cm.when({ group: 'hover' }).bgColor('secondary'),
                cm.transition('colors'),
              )}
            ></div>
          </div>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textColor('foreground-tertiary'),
            )}
          >
            {t('common.months.may', {}, { defaultValue: 'MAY' })}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
            cm.w(12),
            'group',
            cm.zIndex(10),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ justify: 'center', align: 'end', gap: 'xs' }),
              cm.w('full'),
              cm.h(40),
            )}
          >
            <div
              className={cm.cn(
                cm.w(3),
                cm.h(56),
                cm.bgColor('emerald-600'),
                cm.cornerRadius('sm', 'top'),
              )}
            ></div>
            <div
              className={cm.cn(
                cm.w(3),
                cm.h(44),
                cm.bgColor('secondary'),
                cm.cornerRadius('sm', 'top'),
              )}
            ></div>
          </div>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textColor('foreground'),
            )}
          >
            {t('common.months.june', {}, { defaultValue: 'JUN' })}
          </span>
        </div>
      </div>
    </section>
  )
}

export default AgentDashboardPerformanceChart
export { AgentDashboardPerformanceChart }
