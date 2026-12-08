import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import IntegrationCard from './IntegrationCard.js'

// Channel connectors (Slack/WhatsApp/Telegram) need OAuth + webhook plumbing
// that is not yet wired up. Each card now ships as a clearly-marked
// "Coming soon" preview instead of firing requests that would 404.
function IntegrationsMessagingSection() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div data-mol-id="messaging-group">
      <div className={cm.cn(cm.flex({ align: 'center' }), cm.sp('mb', 6), cm.gap(4))}>
        <h3
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('integrationsMessaging.sectionTitle', {}, { defaultValue: 'Messaging' })}
        </h3>
        <div className={cm.cn(cm.h('px'), cm.flex1, cm.bgColor('outline-variant', 20))}></div>
      </div>
      <div
        className={cm.cn(
          cm.grid({ cols: 1, gap: 'lg' }),
          cm.when({ from: 'sm' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(4),
        )}
      >
        {/* Slack (Connected) */}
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
            cm.position('relative'),
            cm.borderWidth(2, 'top'),
            cm.borderColor('tertiary-fixed'),
          )}
          data-mol-id="card-slack"
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.roundedFull,
              cm.fontWeight('bold'),
              cm.sp('py', 1),
              cm.position('absolute'),
              cm.offset('top', 4),
              cm.offset('right', 4),
              cm.gap(1.5),
              cm.sp('px', 2.5),
              cm.bgColor('surface-container-high'),
              cm.textColor('on-surface-variant'),
              cm.textSize({ px: 10 }),
              cm.letterSpacing('wider'),
              cm.textTransform('uppercase'),
            )}
          >
            {t('common.comingSoon', {}, { defaultValue: 'Coming soon' })}
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(14),
              cm.h(14),
              cm.sp('mb', 5),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-high'),
              cm.when({ group: 'hover' }).scale(110),
              cm.transition('transform'),
            )}
          >
            <span className={cm.cn(cm.textSize('3xl'), cm.iconGlyphFont, cm.textColor('#E01E5A'))}>
              tag
            </span>
          </div>
          <h4 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 2))}>
            {t('integrationsMessaging.slackTitle', {}, { defaultValue: 'Slack' })}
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
              'integrationsMessaging.slackDescription',
              {},
              {
                defaultValue:
                  'Send real-time bot notifications and manage conversations directly in channels.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'end' }),
              cm.sp('pt', 4),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 10),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'integrationsMessaging.slackComingSoonHint',
                {},
                { defaultValue: 'Backend connector in progress.' },
              )}
            </span>
          </div>
        </article>
        {/* Discord */}
        <IntegrationCard />
        {/* WhatsApp */}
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
          data-mol-id="card-whatsapp"
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(14),
              cm.h(14),
              cm.sp('mb', 5),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-high'),
              cm.when({ group: 'hover' }).scale(110),
              cm.transition('transform'),
            )}
          >
            <span className={cm.cn(cm.textSize('3xl'), cm.iconGlyphFont, cm.textColor('#25D366'))}>
              chat
            </span>
          </div>
          <h4 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 2))}>
            {t('integrationsMessaging.whatsAppTitle', {}, { defaultValue: 'WhatsApp' })}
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
              'integrationsMessaging.whatsAppDescription',
              {},
              {
                defaultValue: "Reach customers globally on the world's most popular messaging app.",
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
        {/* Telegram */}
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
          data-mol-id="card-telegram"
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(14),
              cm.h(14),
              cm.sp('mb', 5),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-high'),
              cm.when({ group: 'hover' }).scale(110),
              cm.transition('transform'),
            )}
          >
            <span className={cm.cn(cm.textSize('3xl'), cm.iconGlyphFont, cm.textColor('#26A5E4'))}>
              send
            </span>
          </div>
          <h4 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 2))}>
            {t('integrationsMessaging.telegramTitle', {}, { defaultValue: 'Telegram' })}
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
              'integrationsMessaging.telegramDescription',
              {},
              {
                defaultValue:
                  'High-speed, encrypted messaging integration for secure bot interactions.',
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
export default IntegrationsMessagingSection
export { IntegrationsMessagingSection }
