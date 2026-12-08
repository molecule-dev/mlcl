import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

// Custom webhook + API connectors are not implemented yet. Buttons are
// disabled so users see the catalogue without firing fake requests.
function IntegrationsCustomSection() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div data-mol-id="custom-group">
      <div className={cm.cn(cm.flex({ align: 'center' }), cm.sp('mb', 6), cm.gap(4))}>
        <h3
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('integrationsCustom.sectionTitle', {}, { defaultValue: 'Custom & Webhooks' })}
        </h3>
        <div className={cm.cn(cm.flex1, cm.h('px'), cm.bgColor('outline-variant', 20))}></div>
      </div>
      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'sm' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(4),
        )}
      >
        {/* Webhook */}
        <article
          className={cm.cn(
            cm.sp('p', 6),
            'group',
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius({ rem: 1.5 }),
            cm.transition('all'),
            cm.duration(300),
            cm.when({ on: 'hover' }).shadow('2xl'),
            cm.when({ on: 'hover' }).shadowColor('primary', 5),
          )}
          data-mol-id="card-webhook"
        >
          <div
            className={cm.cn(
              cm.w(14),
              cm.h(14),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.sp('mb', 5),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-high'),
              cm.when({ group: 'hover' }).scale(110),
              cm.transition('transform'),
            )}
          >
            <span
              className={cm.cn(cm.textSize('3xl'), cm.textPrimary, 'material-symbols-outlined')}
            >
              webhook
            </span>
          </div>
          <h4 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 2))}>
            {t('integrationsCustom.webhookTitle', {}, { defaultValue: 'Webhooks' })}
          </h4>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mb', 6),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'integrationsCustom.webhookDescription',
              {},
              {
                defaultValue:
                  'Trigger custom HTTP requests to any external service on specific chat events.',
              },
            )}
          </p>
          <button
            type="button"
            disabled
            title={t(
              'common.comingSoonHint',
              {},
              { defaultValue: 'This integration is not available yet.' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-high'),
              cm.textColor('on-surface-variant'),
              cm.cursor('not-allowed'),
            )}
          >
            {t('common.comingSoon', {}, { defaultValue: 'Coming soon' })}
          </button>
        </article>
        {/* API */}
        <article
          className={cm.cn(
            cm.sp('p', 6),
            'group',
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius({ rem: 1.5 }),
            cm.transition('all'),
            cm.duration(300),
            cm.when({ on: 'hover' }).shadow('2xl'),
            cm.when({ on: 'hover' }).shadowColor('primary', 5),
          )}
          data-mol-id="card-api"
        >
          <div
            className={cm.cn(
              cm.w(14),
              cm.h(14),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.sp('mb', 5),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-high'),
              cm.when({ group: 'hover' }).scale(110),
              cm.transition('transform'),
            )}
          >
            <span
              className={cm.cn(cm.textSize('3xl'), cm.textPrimary, 'material-symbols-outlined')}
            >
              api
            </span>
          </div>
          <h4 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 2))}>
            {t('integrationsCustom.apiTitle', {}, { defaultValue: 'Custom API' })}
          </h4>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mb', 6),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'integrationsCustom.apiDescription',
              {},
              {
                defaultValue:
                  'Full access to our REST API for bespoke enterprise integrations and data flow.',
              },
            )}
          </p>
          <button
            type="button"
            disabled
            title={t(
              'common.comingSoonHint',
              {},
              { defaultValue: 'This integration is not available yet.' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-high'),
              cm.textColor('on-surface-variant'),
              cm.cursor('not-allowed'),
            )}
          >
            {t('common.comingSoon', {}, { defaultValue: 'Coming soon' })}
          </button>
        </article>
      </div>
    </div>
  )
}

export default IntegrationsCustomSection
export { IntegrationsCustomSection }
