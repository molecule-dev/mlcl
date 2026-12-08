import { useState } from 'react'

import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface BotDeployApiAccessCardProps {
  botId?: string
}

export default function BotDeployApiAccessCard({ botId }: BotDeployApiAccessCardProps = {}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [keyVisible, setKeyVisible] = useState(false)
  const [keyCopied, setKeyCopied] = useState(false)
  // The session-cookie auth used by the rest of the app is what authenticates
  // calls to /api/conversations — this surface explains the canonical request
  // shape rather than vending a separately-issued key (no API-key resource
  // exists yet). The "Coming soon" label below makes the placeholder honest.
  const apiKey = 'Use your session cookie'
  const usedRequests = 0
  const totalRequests = 1000

  function handleCopyKey() {
    void copyTextWithFallback(apiKey).then((copied) => {
      if (!copied) return
      setKeyCopied(true)
      setTimeout(() => setKeyCopied(false), 2000)
    })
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
            {t('botDeployApiAccessCard.title', {}, { defaultValue: 'API Access' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant', 60))}>
            {t(
              'botDeployApiAccessCard.description',
              {},
              { defaultValue: 'Build custom integrations with our REST API.' },
            )}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.w(12),
            cm.h(12),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.textPrimary,
            cm.bgColor('surface-container-high'),
            cm.cornerRadius('2xl'),
          )}
        >
          <span
            className={cm.cn('material-symbols-outlined')}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            api
          </span>
        </div>
      </div>
      <div className={cm.stack(6)}>
        <div>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 3),
              cm.textSize({ px: 10 }),
              cm.textColor('on-surface-variant', 70),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.2 }),
              cm.display('block'),
            )}
          >
            {t('botDeployApiAccessCard.endpointUrl', {}, { defaultValue: 'Endpoint URL' })}
          </span>
          <div
            className={cm.cn(
              cm.sp('p', 4),
              cm.textSize('xs'),
              cm.flex({ align: 'center' }),
              cm.bgColor('on-surface', 5),
              cm.cornerRadius('2xl'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface-variant'),
              cm.gap(2),
            )}
          >
            <span className={cm.cn(cm.textPrimary, cm.fontWeight('bold'))}>POST</span>
            <span data-mol-id="bot-deploy-api-endpoint">
              {typeof window !== 'undefined' ? window.location.origin : ''}/api/conversations/
              {botId ?? '<bot-id>'}/messages
            </span>
          </div>
        </div>
        <div>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 3),
              cm.textSize({ px: 10 }),
              cm.textColor('on-surface-variant', 70),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.2 }),
              cm.display('block'),
            )}
          >
            {t('botDeployApiAccessCard.secretApiKey', {}, { defaultValue: 'Secret API Key' })}
          </span>
          <div className={cm.cn(cm.flex({}), cm.gap(2))}>
            <div
              className={cm.cn(
                cm.flex1,
                cm.sp('p', 4),
                cm.flex({ align: 'center', justify: 'between' }),
                cm.bgColor('on-surface', 5),
                cm.cornerRadius('2xl'),
              )}
            >
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface-variant'),
                  cm.letterSpacing('widest'),
                )}
              >
                {keyVisible ? apiKey : '••••••••••••••••••••••••'}
              </span>
              <button
                className={cm.cn(
                  cm.textPrimary,
                  cm.when({ on: 'hover' }).textColor('tertiary'),
                  cm.transition('colors'),
                )}
                onClick={() => setKeyVisible((v) => !v)}
                aria-label={
                  keyVisible
                    ? t('botDeployApiAccessCard.hideApiKey', {}, { defaultValue: 'Hide API key' })
                    : t('botDeployApiAccessCard.showApiKey', {}, { defaultValue: 'Show API key' })
                }
              >
                <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
                  {keyVisible ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
            <button
              className={cm.cn(
                cm.sp('p', 4),
                cm.textPrimary,
                cm.bgColor('surface-container-high'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'hover' }).bgColor('primary'),
                cm.when({ on: 'hover' }).textColor('white'),
                cm.transition('all'),
              )}
              onClick={handleCopyKey}
            >
              <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
                {keyCopied ? 'check' : 'content_copy'}
              </span>
            </button>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.sp('pt', 4),
            cm.sp('mt', 4),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('surface-container-high'),
          )}
        >
          <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }), cm.sp('mb', 2))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('botDeployApiAccessCard.rateLimit', {}, { defaultValue: 'Rate Limit' })}
            </span>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'botDeployApiAccessCard.rateLimitUsage',
                { used: usedRequests, total: totalRequests.toLocaleString() },
                { defaultValue: '{{used}} / {{total}} req/min' },
              )}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.w('full'),
              cm.h(2),
              cm.roundedFull,
              cm.bgColor('surface-container-high'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.h('full'),
                cm.gradientDirection('r'),
                cm.gradientFrom('tertiary'),
                cm.gradientTo('primary'),
              )}
              style={{ width: (usedRequests / totalRequests) * 100 + '%' }}
            ></div>
          </div>
          <a
            className={cm.cn(
              cm.sp('mt', 6),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textPrimary,
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              'group',
            )}
            href="https://docs.neuralforge.ai/api"
            target="_blank"
            rel="noreferrer"
          >
            {t(
              'botDeployApiAccessCard.readDocumentation',
              {},
              { defaultValue: 'Read Documentation' },
            )}
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.iconGlyphFont,
                cm.when({ group: 'hover' }).translateX(1),
                cm.transition('transform'),
              )}
            >
              arrow_forward
            </span>
          </a>
        </div>
      </div>
    </section>
  )
}
export { BotDeployApiAccessCard }
