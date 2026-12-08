import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function TestChatBotConfigPanel() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [persona, setPersona] = useState('Support Architect v2.4')
  const [temperature, setTemperature] = useState(0.72)
  const [topP, setTopP] = useState(0.9)
  const [editingPrompt, setEditingPrompt] = useState(false)
  const [promptText, setPromptText] = useState(
    'You are a highly efficient customer support architect.\nYour primary goal is to provide clear, actionable, and professional guidance.\n\n- Use structured lists for multi-step tasks.\n- Maintain a technical but accessible tone.\n- If a security risk is detected (password reset, etc.), reference the Security_Reset_Workflow.\n- Log all major intents as technical metadata.',
  )
  return (
    <>
      {/* Bot Config Panel (Right) */}
      <aside
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.sp('p', 6),
          cm.stack(8),
          cm.display('hidden'),
          cm.when({ from: 'xl' }).display('flex'),
          cm.w({ px: 340 }),
          cm.borderWidth(undefined, 'left'),
          cm.borderColor('outline-variant', undefined, 20),
          cm.bgColor('surface-container-low'), // mobile: full-width chat, panel is desktop-only
        )}
      >
        <div>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 4),
              cm.textSize({ px: 10 }),
              cm.textColor('outline'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.15 }),
            )}
          >
            {t('botConfig.heading', {}, { defaultValue: 'Bot Configuration' })}
          </h2>
          <div className={cm.stack(4)}>
            <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
              <label
                htmlFor="persona-select"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.sp('px', 1),
                  cm.textSize({ px: 11 }),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('botConfig.activePersona', {}, { defaultValue: 'Active Persona' })}
              </label>
              <div className={cm.cn(cm.position('relative'))}>
                <select
                  id="persona-select"
                  className={cm.cn(
                    cm.w('full'),
                    cm.textSize('sm'),
                    cm.sp('px', 3),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.cornerRadius('lg'),
                    cm.sp('py', 2.5),
                    cm.appearance,
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 20),
                    cm.outline('none'),
                  )}
                  value={persona}
                  onChange={(e) => setPersona(e.target.value)}
                >
                  <option>
                    {t(
                      'botConfig.persona.supportArchitect',
                      { version: 'v2.4' },
                      { defaultValue: 'Support Architect {{version}}' },
                    )}
                  </option>
                  <option>
                    {t(
                      'botConfig.persona.marketingSpecialist',
                      {},
                      { defaultValue: 'Marketing Specialist' },
                    )}
                  </option>
                  <option>
                    {t('botConfig.persona.debugAssistant', {}, { defaultValue: 'Debug Assistant' })}
                  </option>
                </select>
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.position('absolute'),
                    cm.offset('right', 3),
                    cm.offset('top', '1/2'),
                    cm.translateY('-1/2'),
                    cm.textColor('outline'),
                    cm.pointerEvents('none'),
                  )}
                  data-icon="expand_more"
                >
                  expand_more
                </span>
              </div>
            </div>
            <div
              className={cm.cn(
                cm.sp('p', 3),
                cm.stack(2),
                cm.bgColor('surface-container-lowest', 50),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 10),
              )}
            >
              <div className={cm.flex({ justify: 'between', align: 'center' })}>
                <span
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.textSize({ px: 11 }),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('botConfig.underlyingModel', {}, { defaultValue: 'Underlying Model' })}
                </span>
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.sp('px', 1.5),
                    cm.sp('py', 0.5),
                    cm.bgColor('tertiary-container'),
                    cm.textColor('on-tertiary-container'),
                    cm.textSize({ px: 9 }),
                    cm.cornerRadius('default'),
                  )}
                >
                  {t('botConfig.premiumBadge', {}, { defaultValue: 'PREMIUM' })}
                </span>
              </div>
              <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                {t('botConfig.modelName', {}, { defaultValue: "The AI provider's default model" })}
              </p>
              <div className={cm.cn(cm.flex({ align: 'center' }), cm.sp('mt', 2), cm.gap(2))}>
                <span
                  className={cm.cn(cm.textSize('sm'), cm.iconGlyphFont, cm.textColor('success'))}
                  data-icon="check_circle"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  check_circle
                </span>
                <span className={cm.cn(cm.textSize({ px: 11 }), cm.textColor('outline'))}>
                  {t(
                    'botConfig.latency',
                    { value: '~840ms' },
                    { defaultValue: 'Latency: {{value}}' },
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
        <div>
          <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }), cm.sp('mb', 4))}>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textColor('outline'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.15 }),
              )}
            >
              {t('botConfig.modelParametersHeading', {}, { defaultValue: 'Model Parameters' })}
            </h2>
          </div>
          <div className={cm.stack(6)}>
            <div className={cm.stack(3)}>
              <div className={cm.flex({ justify: 'between', align: 'end' })}>
                <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(2))}>
                  <label
                    htmlFor="temperature-slider"
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 11 }),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('botConfig.temperatureLabel', {}, { defaultValue: 'Temperature' })}
                  </label>
                  <span
                    className={cm.cn(
                      cm.textPrimary,
                      cm.textSize({ px: 10 }),
                      cm.fontFamily('mono'),
                      cm.bgColor('primary', 10),
                      cm.sp('px', 1.5),
                      cm.cornerRadius('default'),
                    )}
                  >
                    {temperature.toFixed(2)}
                  </span>
                </div>
                <span
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.textSize({ px: 9 }),
                    cm.textColor('outline'),
                  )}
                >
                  {t(
                    'botConfig.temperatureDescription',
                    {},
                    { defaultValue: 'Balanced & Accurate' },
                  )}
                </span>
              </div>
              <input
                id="temperature-slider"
                className={cm.cn(
                  cm.w('full'),
                  cm.roundedFull,
                  cm.cursorPointer,
                  cm.h(1.5),
                  cm.bgColor('outline-variant', 30),
                  cm.appearance,
                  cm.accentColor('primary'),
                )}
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={temperature}
                onChange={(e) => setTemperature(parseFloat(e.target.value))}
              />
            </div>
            <div className={cm.stack(3)}>
              <div className={cm.flex({ justify: 'between', align: 'end' })}>
                <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(2))}>
                  <label
                    htmlFor="top-p-slider"
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 11 }),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('botConfig.topPLabel', {}, { defaultValue: 'Top-P' })}
                  </label>
                  <span
                    className={cm.cn(
                      cm.textPrimary,
                      cm.textSize({ px: 10 }),
                      cm.fontFamily('mono'),
                      cm.bgColor('primary', 10),
                      cm.sp('px', 1.5),
                      cm.cornerRadius('default'),
                    )}
                  >
                    {topP.toFixed(2)}
                  </span>
                </div>
                <span
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.textSize({ px: 9 }),
                    cm.textColor('outline'),
                  )}
                >
                  {t('botConfig.topPDescription', {}, { defaultValue: 'Diversity Control' })}
                </span>
              </div>
              <input
                id="top-p-slider"
                className={cm.cn(
                  cm.w('full'),
                  cm.roundedFull,
                  cm.cursorPointer,
                  cm.h(1.5),
                  cm.bgColor('outline-variant', 30),
                  cm.appearance,
                  cm.accentColor('primary'),
                )}
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={topP}
                onChange={(e) => setTopP(parseFloat(e.target.value))}
              />
            </div>
          </div>
        </div>
        <div className={cm.cn(cm.flex1, cm.flex({ direction: 'col' }), cm.minH(0))}>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 4),
              cm.textSize({ px: 10 }),
              cm.textColor('outline'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.15 }),
            )}
          >
            {t('botConfig.systemPromptHeading', {}, { defaultValue: 'System Prompt Preview' })}
          </h2>
          <div
            className={cm.cn(
              cm.flex1,
              cm.sp('p', 4),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.overflow('auto', 'y'),
            )}
          >
            {editingPrompt ? (
              <textarea
                className={cm.cn(
                  cm.w('full'),
                  cm.h('full'),
                  cm.textSize({ px: 11 }),
                  cm.fontFamily('mono'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface-variant'),
                  cm.whiteSpace('pre-wrap'),
                  cm.resize('none'),
                  cm.bgColor('transparent'),
                  cm.outline('none'),
                )}
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
              />
            ) : (
              <pre
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontFamily('mono'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface-variant'),
                  cm.whiteSpace('pre-wrap'),
                )}
              >
                {promptText}
              </pre>
            )}
          </div>
          <button
            className={cm.cn(
              cm.sp('mt', 4),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textPrimary,
              cm.sp('py', 2),
              cm.gap(2),
              cm.when({ on: 'hover' }).bgColor('primary', 5),
              cm.cornerRadius('lg'),
              cm.transition('colors'),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 20),
            )}
            onClick={() => setEditingPrompt((v) => !v)}
          >
            <span
              className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
              data-icon="edit"
            >
              edit
            </span>
            {editingPrompt
              ? t('botConfig.savePrompt', {}, { defaultValue: 'Save Prompt' })
              : t('botConfig.editSystemPrompt', {}, { defaultValue: 'Edit System Prompt' })}
          </button>
        </div>
        <div
          className={cm.cn(
            cm.sp('pt', 4),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 20),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 3),
              cm.flex({ align: 'start' }),
              cm.bgColor('primary-container', 10),
              cm.cornerRadius('lg'),
              cm.gap(3),
            )}
          >
            <span
              className={cm.cn(cm.textPrimary, 'material-symbols-outlined')}
              data-icon="info"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              info
            </span>
            <div>
              <p
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 11 }),
                  cm.textColor('on-primary-fixed-variant'),
                )}
              >
                {t('botConfig.tokenEfficiencyTitle', {}, { defaultValue: 'Token Efficiency' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.textColor('on-primary-fixed-variant', 70),
                  cm.lineHeight('normal'),
                )}
              >
                {t(
                  'botConfig.tokenEfficiencyDescription',
                  {},
                  {
                    defaultValue:
                      'This bot is currently optimized for low-latency responses using our proprietary pruning algorithm.',
                  },
                )}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}

export default TestChatBotConfigPanel
export { TestChatBotConfigPanel }
