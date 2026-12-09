// Phase 1 baseline — verbatim JSX of design-ai-chatbot-builder-bot-deploy.html
// Do not hand-edit; Phase 2 will extract sections one at a time.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { copyTextWithFallback } from '@molecule/app-clipboard'
import { unwrapSingle } from '@molecule/app-http'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'
import { AppShell } from '../components/AppShell.js'
import BotDeployAnalyticsTeaser from '../components/BotDeployAnalyticsTeaser.js'
import BotDeployApiAccessCard from '../components/BotDeployApiAccessCard.js'
import BotDeployChannelIntegrationsCard from '../components/BotDeployChannelIntegrationsCard.js'
import BotDeployPageHeader from '../components/BotDeployPageHeader.js'
import BotDeployShareLinkCard from '../components/BotDeployShareLinkCard.js'
import UserMenu from '../components/UserMenu.js'

interface BotResponse {
  id?: string
  name?: string
  status?: string
  welcome_message?: string
}

function BotDeploy() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id: botId } = useParams<{ id: string }>()
  const http = useHttpClient()
  const [position, setPosition] = useState<'bottom-right' | 'bottom-left'>('bottom-right')
  const [initialMessage, setInitialMessage, fillInitialMessage] = useForm({
    defaultValues: {
      value: t(
        'botDeploy.defaultInitialMessage',
        {},
        { defaultValue: 'Hi! How can I help you today?' },
      ),
    },
    resetKey: JSON.stringify([botId]),
  }).asState('value')
  const [themeColor, setThemeColor] = useState(BRAND_COLOR)
  const [codeCopied, setCodeCopied] = useState(false)
  const [copyError, setCopyError] = useState<string | null>(null)

  useEffect(() => {
    if (!botId) return
    let active = true
    http
      .get<BotResponse>(`/api/bots/${botId}`)
      .then((res) => {
        if (!active) return
        const body = unwrapSingle<BotResponse>(res.data) ?? null
        if (body?.welcome_message) fillInitialMessage(body.welcome_message)
      })
      // The bot's stored welcome message is a nicety — on fetch failure the
      // editable default initial message is kept.
      .catch(() => {})
    return () => {
      active = false
    }
  }, [botId, fillInitialMessage, http])

  // Build an embed snippet that actually points at the running bot.
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-deployment.example.com'
  const widgetSnippet =
    `<!-- AI Chatbot Builder embed -->\n` +
    `<script async src="${origin}/embed/chatbot.js"\n` +
    `        data-bot-id="${botId ?? ''}"\n` +
    `        data-position="${position}"\n` +
    `        data-theme-color="${themeColor}"\n` +
    `        data-initial-message="${initialMessage.replace(/"/g, '&quot;')}"></script>`

  function handleCopyCode() {
    void copyTextWithFallback(widgetSnippet).then((copied) => {
      if (copied) {
        setCopyError(null)
        setCodeCopied(true)
        setTimeout(() => setCodeCopied(false), 2000)
      } else {
        setCopyError(
          t(
            'botDeploy.copyFailed',
            {},
            {
              defaultValue:
                'Clipboard access is blocked in this browser. Copy manually from the snippet below.',
            },
          ),
        )
      }
    })
  }

  // The former BotDeployTopBar, folded into the shared shell's top bar:
  // help link + Deploy Bot CTA beside the user menu.
  const shellActions = (
    <>
      <Link
        className={cm.cn(
          cm.textColor('foreground-secondary'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
        )}
        to="/help"
      >
        {t('botDeployTopBar.help', {}, { defaultValue: 'Help' })}
      </Link>
      <Link
        className={cm.cn(
          cm.bgColor('primary'),
          cm.sp('px', 5),
          cm.sp('py', 2),
          cm.cornerRadius('lg'),
          cm.textColor('on-primary'),
          cm.fontWeight('semibold'),
          cm.shadow('sm'),
          cm.when({ on: 'hover' }).opacity(90),
          cm.when({ on: 'active' }).opacity(80),
          cm.transition('all'),
        )}
        to="/bots"
      >
        {t('botDeployTopNavBar.deployBot', {}, { defaultValue: 'Deploy Bot' })}
      </Link>
      <UserMenu />
    </>
  )

  return (
    <AppShell
      className={cm.cn(cm.bgColor('background'), cm.textColor('on-surface'))}
      actions={shellActions}
    >
      {/* Main Content Area */}
      <main
        className={cm.cn(
          cm.sp('p', 4),
          cm.when({ from: 'md' }).sp('p', 10),
          cm.overflow('hidden', 'x'),
        )}
      >
        <div className={cm.cn(cm.maxW('6xl'), cm.mxAuto)}>
          <BotDeployPageHeader />
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'xl' }),
              cm.when({ from: 'lg' }).gridColumns(2),
            )}
          >
            {/* Section 1: Embed Widget */}
            <section
              className={cm.cn(
                cm.sp('p', 8),
                cm.flex({ direction: 'col', gap: 'xl' }),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius({ rem: 2 }),
                'ambient-shadow',
                cm.position('relative'),
                cm.overflow('hidden'),
              )}
            >
              <div className={cm.flex({ justify: 'between', align: 'start' })}>
                <div>
                  <h2
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 2),
                      cm.fontFamily('headline'),
                    )}
                  >
                    {t('botDeploy.embedWidgetTitle', {}, { defaultValue: 'Embed Widget' })}
                  </h2>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant', 60))}>
                    {t(
                      'botDeploy.embedWidgetDescription',
                      {},
                      { defaultValue: 'Add a floating chat bubble to your website.' },
                    )}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.w(12),
                    cm.h(12),
                    cm.center,
                    cm.bgColor('surface-container-high'),
                    cm.cornerRadius('2xl'),
                    cm.textColor('primary'),
                  )}
                >
                  <span
                    className={cm.cn('material-symbols-outlined')}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    code
                  </span>
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.grid({ cols: 1, gap: 'lg' }),
                  cm.when({ from: 'md' }).gridColumns(2),
                )}
              >
                <div className={cm.stack(4)}>
                  <label className={cm.cn(cm.display('block'))}>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.sp('mb', 2),
                        cm.textColor('on-surface-variant', 70),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.display('block'),
                      )}
                    >
                      {t('botDeploy.positionLabel', {}, { defaultValue: 'Position' })}
                    </span>
                    <div
                      className={cm.cn(
                        cm.flex(),
                        cm.sp('p', 1),
                        cm.gap(2),
                        cm.bgColor('surface-container-high'),
                        cm.cornerRadius('xl'),
                      )}
                    >
                      <button
                        className={cm.cn(
                          cm.flexFactor(1),
                          cm.sp('py', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.cornerRadius('lg'),
                          cm.transition('colors'),
                          position === 'bottom-right'
                            ? cm.cn(cm.bgColor('surface'), cm.shadow('sm'), cm.textColor('primary'))
                            : cm.cn(
                                cm.textColor('on-surface-variant', 50),
                                cm.when({ on: 'hover' }).textColor('on-surface'),
                              ),
                        )}
                        onClick={() => setPosition('bottom-right')}
                        aria-pressed={position === 'bottom-right'}
                      >
                        {t('botDeploy.positionBottomRight', {}, { defaultValue: 'Bottom Right' })}
                      </button>
                      <button
                        className={cm.cn(
                          cm.flexFactor(1),
                          cm.sp('py', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.cornerRadius('lg'),
                          cm.transition('colors'),
                          position === 'bottom-left'
                            ? cm.cn(cm.bgColor('surface'), cm.shadow('sm'), cm.textColor('primary'))
                            : cm.cn(
                                cm.textColor('on-surface-variant', 50),
                                cm.when({ on: 'hover' }).textColor('on-surface'),
                              ),
                        )}
                        onClick={() => setPosition('bottom-left')}
                        aria-pressed={position === 'bottom-left'}
                      >
                        {t('botDeploy.positionBottomLeft', {}, { defaultValue: 'Bottom Left' })}
                      </button>
                    </div>
                  </label>
                  <label className={cm.cn(cm.display('block'))}>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.sp('mb', 2),
                        cm.textColor('on-surface-variant', 70),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.display('block'),
                      )}
                    >
                      {t('botDeploy.themeColorLabel', {}, { defaultValue: 'Theme Color' })}
                    </span>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center' }),
                        cm.sp('p', 3),
                        cm.gap(3),
                        cm.bgColor('surface-container-high'),
                        cm.cornerRadius('xl'),
                      )}
                    >
                      <input
                        type="color"
                        value={themeColor}
                        onChange={(e) => setThemeColor(e.target.value)}
                        aria-label={t(
                          'botDeploy.themeColorLabel',
                          {},
                          { defaultValue: 'Theme Color' },
                        )}
                        className={cm.cn(
                          cm.w(6),
                          cm.h(6),
                          cm.roundedFull,
                          cm.appearance,
                          cm.borderWidth(0),
                          cm.cursor('pointer'),
                          cm.ring(4),
                          cm.ringColor('primary', 10),
                          cm.overflow('hidden'),
                        )}
                        style={{ backgroundColor: themeColor, padding: 0 }}
                      />
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('medium'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {themeColor}
                      </span>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.sp('ml', 'auto'),
                          cm.textColor('on-surface-variant', 40),
                        )}
                      >
                        colorize
                      </span>
                    </div>
                  </label>
                  <label className={cm.cn(cm.display('block'))}>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.sp('mb', 2),
                        cm.textColor('on-surface-variant', 70),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.display('block'),
                      )}
                    >
                      {t('botDeploy.initialMessageLabel', {}, { defaultValue: 'Initial Message' })}
                    </span>
                    <input
                      className={cm.cn(
                        cm.w('full'),
                        cm.sp('py', 3),
                        cm.sp('px', 4),
                        cm.textSize('sm'),
                        cm.bgColor('surface-container-high'),
                        cm.borderStyle('none'),
                        cm.cornerRadius('xl'),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('primary', 20),
                      )}
                      type="text"
                      value={initialMessage}
                      onChange={(e) => setInitialMessage(e.target.value)}
                    />
                  </label>
                </div>
                <div className={cm.cn(cm.position('relative'), 'group')}>
                  <img
                    className={cm.cn(
                      cm.w('full'),
                      cm.h('full'),
                      cm.objectFit('cover'),
                      cm.cornerRadius('2xl'),
                      cm.brightness(90),
                      cm.when({ group: 'hover' }).brightness(100),
                      cm.transition('all'),
                      cm.duration(500),
                    )}
                    alt={t(
                      'botDeploy.previewImageAlt',
                      {},
                      {
                        defaultValue:
                          'Close up of lines of computer code on a dark monitor with purple and blue glowing highlights',
                      },
                    )}
                    src="https://picsum.photos/seed/BotDeploy-1/1200/800"
                  />
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'end' }),
                      cm.sp('p', 4),
                      cm.position('absolute'),
                      cm.inset(0),
                      cm.gradientDirection('t'),
                      cm.gradientFrom('on-surface', 80),
                      cm.gradientTo('transparent'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.sp('p', 3),
                        cm.w('full'),
                        cm.bgColor('surface', 10),
                        cm.backdropBlur('md'),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('surface', undefined, 10),
                      )}
                    >
                      <div
                        className={cm.cn(cm.flex({ align: 'center' }), cm.sp('mb', 1), cm.gap(2))}
                      >
                        <div
                          className={cm.cn(
                            cm.w(2),
                            cm.h(2),
                            cm.roundedFull,
                            cm.bgColor('green-400'),
                          )}
                        ></div>
                        <span
                          className={cm.cn(
                            cm.fontWeight('bold'),
                            cm.textSize({ px: 10 }),
                            cm.textColor('white'),
                            cm.textTransform('uppercase'),
                          )}
                        >
                          {t('botDeploy.widgetPreview', {}, { defaultValue: 'Widget Preview' })}
                        </span>
                      </div>
                      <p
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.textColor('white', 70),
                          cm.italic,
                        )}
                      >
                        {t(
                          'botDeploy.previewCaption',
                          {},
                          { defaultValue: 'Showing "Deep Indigo" theme on dark site.' },
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.bgColor('surface-container-highest'),
                  cm.cornerRadius('2xl'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ justify: 'between', align: 'center' }),
                    cm.sp('mb', 4),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textPrimary,
                      cm.letterSpacing('widest'),
                      cm.textTransform('uppercase'),
                    )}
                  >
                    {t('botDeploy.htmlSnippet', {}, { defaultValue: 'HTML Snippet' })}
                  </span>
                  <button
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.roundedFull,
                      cm.gap(2),
                      cm.bgColor('primary'),
                      cm.textColor('white'),
                      cm.when({ on: 'hover' }).scale(105),
                      cm.transition('transform'),
                      cm.when({ on: 'active' }).scale(95),
                    )}
                    onClick={handleCopyCode}
                  >
                    <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
                      {codeCopied ? 'check' : 'content_copy'}
                    </span>
                    {t('botDeploy.copyCode', {}, { defaultValue: 'Copy Code' })}
                  </button>
                </div>
                <pre
                  data-mol-id="bot-deploy-snippet"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('p', 5),
                    cm.bgColor('on-surface'),
                    cm.textColor('cyan-100', 90),
                    cm.fontFamily('mono'),
                    cm.cornerRadius('xl'),
                    cm.lineHeight('relaxed'),
                    cm.borderWidth(4, 'left'),
                    cm.borderColor('tertiary'),
                    cm.whiteSpace('pre-wrap'),
                    cm.wordBreak('all'),
                  )}
                >
                  {widgetSnippet}
                </pre>
                {copyError && (
                  <p
                    className={cm.cn(cm.sp('mt', 3), cm.textSize('xs'), cm.textColor('error'))}
                    data-mol-id="bot-deploy-copy-error"
                  >
                    {copyError}
                  </p>
                )}
              </div>
            </section>
            <BotDeployShareLinkCard botId={botId} />
            {/* Section 3: API Access */}
            <BotDeployApiAccessCard botId={botId} />
            {/* Section 4: Channel Integrations */}
            <BotDeployChannelIntegrationsCard />
          </div>
          {/* Dashboard Analytics Teaser */}
          <BotDeployAnalyticsTeaser />
        </div>
      </main>
    </AppShell>
  )
}

export default BotDeploy
export { BotDeploy, BotDeploy as BotDeployPage }
