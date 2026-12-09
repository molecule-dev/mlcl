import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function BotAnalyticsChannelChart() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.sp('p', 8),
        'glass-card',
        cm.cornerRadius({ rem: 2 }),
        cm.borderWidth(),
        cm.borderColor('surface'),
        cm.shadow('sm'),
      )}
      data-mol-id="doughnut-chart"
    >
      <h4
        className={cm.cn(
          cm.textSize('lg'),
          cm.fontWeight('bold'),
          cm.sp('mb', 2),
          cm.textColor('on-surface'),
        )}
      >
        {t('botAnalyticsChannelChart.title', {}, { defaultValue: 'Traffic by Channel' })}
      </h4>
      <p className={cm.cn(cm.textSize('sm'), cm.sp('mb', 10), cm.textColor('outline'))}>
        {t(
          'botAnalyticsChannelChart.subtitle',
          {},
          { defaultValue: 'Usage distribution across platforms' },
        )}
      </p>
      <div
        className={cm.cn(
          cm.flex({ justify: 'center', align: 'center' }),
          cm.flex1,
          cm.position('relative'),
        )}
      >
        {/* Doughnut Visual */}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.roundedFull,
            cm.w(48),
            cm.h(48),
            cm.borderWidth({ px: 20 }),
            cm.borderColor('primary-container'),
            cm.position('relative'),
          )}
        >
          <div
            className={cm.cn(
              cm.roundedFull,
              cm.position('absolute'),
              cm.inset({ px: -20 }),
              cm.borderWidth({ px: 20 }),
              cm.borderColor('tertiary-fixed-dim'),
              cm.borderColor('transparent', 'left'),
              cm.borderColor('transparent', 'bottom'),
              cm.rotate(20),
            )}
          ></div>
          <div
            className={cm.cn(
              cm.roundedFull,
              cm.position('absolute'),
              cm.inset({ px: -20 }),
              cm.borderWidth({ px: 20 }),
              cm.borderColor('secondary-container'),
              cm.borderColor('transparent', 'top'),
              cm.borderColor('transparent', 'left'),
              cm.borderColor('transparent', 'right'),
              cm.rotate(-60),
            )}
          ></div>
          <div className={cm.textCenter}>
            <span
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('botAnalyticsChannelChart.totalPercent', {}, { defaultValue: '100%' })}
            </span>
            <p
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.textColor('outline'),
              )}
            >
              {t('botAnalyticsChannelChart.totalLabel', {}, { defaultValue: 'Total Active' })}
            </p>
          </div>
        </div>
      </div>
      <div className={cm.cn(cm.sp('mt', 10), cm.stack(3))}>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.textSize('sm'))}>
          <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(2))}>
            <span
              className={cm.cn(cm.w(3), cm.h(3), cm.roundedFull, cm.bgColor('primary-container'))}
            ></span>
            <span className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-surface'))}>
              {t('botAnalyticsChannelChart.channelWeb', {}, { defaultValue: 'Web' })}
            </span>
          </div>
          <span className={cm.fontWeight('bold')}>
            {t(
              'botAnalyticsChannelChart.webShare',
              { percent: 45 },
              { defaultValue: '{{percent}}%' },
            )}
          </span>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.textSize('sm'))}>
          <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(2))}>
            <span
              className={cm.cn(cm.w(3), cm.h(3), cm.roundedFull, cm.bgColor('tertiary-fixed-dim'))}
            ></span>
            <span className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-surface'))}>
              {t('botAnalyticsChannelChart.channelMobile', {}, { defaultValue: 'Mobile' })}
            </span>
          </div>
          <span className={cm.fontWeight('bold')}>
            {t(
              'botAnalyticsChannelChart.mobileShare',
              { percent: 35 },
              { defaultValue: '{{percent}}%' },
            )}
          </span>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.textSize('sm'))}>
          <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(2))}>
            <span
              className={cm.cn(cm.w(3), cm.h(3), cm.roundedFull, cm.bgColor('secondary-container'))}
            ></span>
            <span className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-surface'))}>
              {t('botAnalyticsChannelChart.channelApi', {}, { defaultValue: 'API' })}
            </span>
          </div>
          <span className={cm.fontWeight('bold')}>
            {t(
              'botAnalyticsChannelChart.apiShare',
              { percent: 20 },
              { defaultValue: '{{percent}}%' },
            )}
          </span>
        </div>
      </div>
    </div>
  )
}
export default BotAnalyticsChannelChart
export { BotAnalyticsChannelChart }
