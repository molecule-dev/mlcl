import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Switch } from '@molecule/app-ui-react'
function BotDeployChannelIntegrationsCard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [channels, setChannels] = useState({
    slack: true,
    discord: false,
    whatsapp: false,
    telegram: false,
  })
  function toggle(ch: keyof typeof channels) {
    setChannels((prev) => ({ ...prev, [ch]: !prev[ch] }))
  }
  return (
    <section
      className={cm.cn(
        cm.sp('p', 8),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius({ rem: 2 }),
        'ambient-shadow',
        cm.when({ from: 'lg' }).columnSpan(1),
      )}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 8))}>
        <div>
          <h2
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.fontFamily('headline'),
            )}
          >
            {t(
              'botDeployChannelIntegrationsCard.title',
              {},
              { defaultValue: 'Channel Integrations' },
            )}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant', 60))}>
            {t(
              'botDeployChannelIntegrationsCard.subtitle',
              {},
              { defaultValue: 'Connect to external messaging platforms.' },
            )}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(12),
            cm.h(12),
            cm.textPrimary,
            cm.bgColor('surface-container-high'),
            cm.cornerRadius('2xl'),
          )}
        >
          <span
            className={cm.cn('material-symbols-outlined')}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            cable
          </span>
        </div>
      </div>
      <div className={cm.stack(4)}>
        {/* Slack Connected */}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('p', 4),
            'group',
            cm.bgColor('tertiary', 5),
            cm.cornerRadius('2xl'),
            cm.accentCard({ tone: 'custom' }),
          )}
          style={{ ['--mol-accent' as string]: 'var(--color-tertiary)' }}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(10),
                cm.h(10),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.shadow('sm'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textColor('#4A154B'))}>forum</span>
            </div>
            <div>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('botDeployChannelIntegrationsCard.slack', {}, { defaultValue: 'Slack' })}
              </p>
              <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(1.5))}>
                <div
                  className={cm.cn(cm.roundedFull, cm.w(1.5), cm.h(1.5), cm.bgColor('tertiary'))}
                ></div>
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 10 }),
                    cm.textColor('tertiary'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('tighter'),
                  )}
                >
                  {t('status.connected', {}, { defaultValue: 'Connected' })}
                </span>
              </div>
            </div>
          </div>
          <Switch
            checked={channels.slack}
            onChange={() => toggle('slack')}
            size="md"
            aria-label={t('botDeployChannelIntegrationsCard.slack', {}, { defaultValue: 'Slack' })}
          />
        </div>
        {/* Discord Not Connected */}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('p', 4),
            'group',
            cm.bgColor('surface-container-high'),
            cm.cornerRadius('2xl'),
            cm.transition('all'),
            cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(10),
                cm.h(10),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.shadow('sm'),
                cm.opacity(60),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary-container'))}>
                forum
              </span>
            </div>
            <div>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface', 60),
                )}
              >
                {t('botDeployChannelIntegrationsCard.discord', {}, { defaultValue: 'Discord' })}
              </p>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textColor('on-surface-variant', 40),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('tighter'),
                )}
              >
                {t('common.inactive', {}, { defaultValue: 'Inactive' })}
              </span>
            </div>
          </div>
          <Switch
            checked={channels.discord}
            onChange={() => toggle('discord')}
            size="md"
            aria-label={t(
              'botDeployChannelIntegrationsCard.discord',
              {},
              { defaultValue: 'Discord' },
            )}
          />
        </div>
        {/* WhatsApp Not Connected */}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('p', 4),
            'group',
            cm.bgColor('surface-container-high'),
            cm.cornerRadius('2xl'),
            cm.transition('all'),
            cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(10),
                cm.h(10),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.shadow('sm'),
                cm.opacity(60),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textColor('#25D366'))}>chat</span>
            </div>
            <div>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface', 60),
                )}
              >
                {t('botDeployChannelIntegrationsCard.whatsapp', {}, { defaultValue: 'WhatsApp' })}
              </p>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textColor('on-surface-variant', 40),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('tighter'),
                )}
              >
                {t('common.inactive', {}, { defaultValue: 'Inactive' })}
              </span>
            </div>
          </div>
          <Switch
            checked={channels.whatsapp}
            onChange={() => toggle('whatsapp')}
            size="md"
            aria-label={t(
              'botDeployChannelIntegrationsCard.whatsapp',
              {},
              { defaultValue: 'WhatsApp' },
            )}
          />
        </div>
        {/* Telegram Not Connected */}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('p', 4),
            'group',
            cm.bgColor('surface-container-high'),
            cm.cornerRadius('2xl'),
            cm.transition('all'),
            cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(10),
                cm.h(10),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.shadow('sm'),
                cm.opacity(60),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textColor('#0088cc'))}>send</span>
            </div>
            <div>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface', 60),
                )}
              >
                {t('botDeployChannelIntegrationsCard.telegram', {}, { defaultValue: 'Telegram' })}
              </p>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textColor('on-surface-variant', 40),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('tighter'),
                )}
              >
                {t('common.inactive', {}, { defaultValue: 'Inactive' })}
              </span>
            </div>
          </div>
          <Switch
            checked={channels.telegram}
            onChange={() => toggle('telegram')}
            size="md"
            aria-label={t(
              'botDeployChannelIntegrationsCard.telegram',
              {},
              { defaultValue: 'Telegram' },
            )}
          />
        </div>
      </div>
    </section>
  )
}

export default BotDeployChannelIntegrationsCard
export { BotDeployChannelIntegrationsCard }
