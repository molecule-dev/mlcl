import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface BotSettingsAiBehaviorSectionProps {
  model: string
  setModel: (v: string) => void
  temperature: number
  setTemperature: (v: number) => void
  systemPrompt: string
  setSystemPrompt: (v: string) => void
  maxTokens: number
  setMaxTokens: (v: number) => void
}
function BotSettingsAiBehaviorSection({
  model,
  setModel,
  temperature,
  setTemperature,
  systemPrompt,
  setSystemPrompt,
  maxTokens,
  setMaxTokens,
}: BotSettingsAiBehaviorSectionProps) {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <>
      {/* Section 2: AI Behavior */}
      <section className={cm.stack(6)}>
        <h3
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('botSettingsAiBehavior.sectionTitle', {}, { defaultValue: 'AI Behavior' })}
        </h3>
        <div
          className={cm.cn(
            cm.sp('p', 8),
            cm.stack(10),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('3xl'),
            'ambient-shadow',
          )}
        >
          <div className={cm.grid({ cols: 2, gap: 'xl' })}>
            <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
              <label
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('botSettingsAiBehavior.modelSelection', {}, { defaultValue: 'Model Selection' })}
              </label>
              <div className={cm.cn(cm.position('relative'))}>
                <select
                  className={cm.cn(
                    cm.w('full'),
                    cm.fontWeight('medium'),
                    cm.appearance,
                    cm.bgColor('surface-container-high'),
                    cm.borderStyle('none'),
                    cm.cornerRadius('2xl'),
                    cm.sp('px', 5),
                    cm.sp('py', 3.5),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('surface-tint', 15),
                    cm.transition('shadow'),
                  )}
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                >
                  <option value="standard">
                    {t('botSettingsAiBehavior.modelStandard', {}, { defaultValue: 'Standard' })}
                  </option>
                  <option value="advanced">
                    {t('botSettingsAiBehavior.modelAdvanced', {}, { defaultValue: 'Advanced' })}
                  </option>
                  <option value="fast">
                    {t('botSettingsAiBehavior.modelFast', {}, { defaultValue: 'Fast' })}
                  </option>
                </select>
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.position('absolute'),
                    cm.offset('right', 4),
                    cm.offset('top', 3.5),
                    cm.pointerEvents('none'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  expand_more
                </span>
              </div>
            </div>
            <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
              <div
                className={cm.cn(cm.flex({ justify: 'between', align: 'center' }), cm.sp('mb', 1))}
              >
                <label
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('botSettingsAiBehavior.temperature', {}, { defaultValue: 'Temperature' })}
                </label>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('tertiary'),
                  )}
                >
                  {temperature.toFixed(2)}
                </span>
              </div>
              <div className={cm.cn(cm.sp('pt', 4), cm.sp('px', 1))}>
                <div
                  className={cm.cn(
                    cm.h(2),
                    cm.roundedFull,
                    cm.bgColor('surface-container-high'),
                    cm.position('relative'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.roundedFull,
                      cm.position('absolute'),
                      cm.offset('left', 0),
                      cm.offset('top', 0),
                      cm.h('full'),
                      cm.gradientDirection('r'),
                      cm.gradientFrom('primary'),
                      cm.gradientTo('tertiary'),
                    )}
                    style={{ width: `${temperature * 100}%` }}
                  ></div>
                  <div
                    className={cm.cn(
                      cm.w(5),
                      cm.h(5),
                      cm.roundedFull,
                      cm.position('absolute'),
                      cm.offset('top', '1/2'),
                      cm.translateY('-1/2'),
                      cm.bgColor('surface'),
                      cm.borderWidth(2),
                      cm.borderColor('tertiary'),
                      cm.shadow('md'),
                    )}
                    style={{ left: `${temperature * 100}%` }}
                  ></div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={temperature}
                    onChange={(e) => setTemperature(Number(e.target.value))}
                    className={cm.cn(
                      cm.w('full'),
                      cm.h('full'),
                      cm.cursorPointer,
                      cm.position('absolute'),
                      cm.inset(0),
                      cm.opacity(0),
                    )}
                  />
                </div>
                <div className={cm.cn(cm.flex({ justify: 'between' }), cm.sp('mt', 3))}>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textColor('on-surface-variant'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('tighter'),
                    )}
                  >
                    {t(
                      'botSettingsAiBehavior.temperaturePrecision',
                      {},
                      { defaultValue: 'Precision' },
                    )}
                  </span>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textColor('on-surface-variant'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('tighter'),
                    )}
                  >
                    {t(
                      'botSettingsAiBehavior.temperatureCreativity',
                      {},
                      { defaultValue: 'Creativity' },
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div className={cm.grid({ cols: 1, gap: 'xl' })}>
            <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
              <label
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('botSettingsAiBehavior.systemPrompt', {}, { defaultValue: 'System Prompt' })}
              </label>
              <textarea
                className={cm.cn(
                  cm.w('full'),
                  cm.textSize('sm'),
                  cm.bgColor('surface-container-high'),
                  cm.borderStyle('none'),
                  cm.cornerRadius('2xl'),
                  cm.sp('px', 5),
                  cm.sp('py', 4),
                  cm.textColor('on-surface'),
                  cm.fontFamily('mono'),
                  cm.lineHeight('relaxed'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('surface-tint', 15),
                  cm.transition('shadow'),
                )}
                rows={6}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
              />
            </div>
            <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
              <label
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('botSettingsAiBehavior.maxTokens', {}, { defaultValue: 'Max Tokens' })}
              </label>
              <input
                className={cm.cn(
                  cm.w('full'),
                  cm.fontWeight('medium'),
                  cm.bgColor('surface-container-high'),
                  cm.borderStyle('none'),
                  cm.cornerRadius('2xl'),
                  cm.sp('px', 5),
                  cm.sp('py', 3.5),
                  cm.textColor('on-surface'),
                  cm.maxW('xs'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('surface-tint', 15),
                  cm.transition('shadow'),
                )}
                type="number"
                value={maxTokens}
                onChange={(e) => setMaxTokens(Number(e.target.value))}
              />
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export default BotSettingsAiBehaviorSection
export { BotSettingsAiBehaviorSection }
