interface BotSettingsAppearanceSectionProps {
  welcomeMessage: string
  setWelcomeMessage: (v: string) => void
  position: string
  setPosition: (v: string) => void
  typingIndicator: boolean
  setTypingIndicator: (v: boolean) => void
}
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Switch } from '@molecule/app-ui-react'
function BotSettingsAppearanceSection({
  welcomeMessage,
  setWelcomeMessage,
  position,
  setPosition,
  typingIndicator,
  setTypingIndicator,
}: BotSettingsAppearanceSectionProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section className={cm.stack(6)}>
      <h3
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('bold'),
          cm.fontFamily('headline'),
          cm.letterSpacing('tight'),
        )}
      >
        {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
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
        <div className={cm.cn(cm.flex({ align: 'start' }), cm.gap(12))}>
          <div className={cm.cn(cm.flex1, cm.stack(8))}>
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
                  {t(
                    'botSettingsAppearance.widgetColorLabel',
                    {},
                    { defaultValue: 'Widget Color' },
                  )}
                </label>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.gap(3),
                    cm.bgColor('surface-container-high'),
                    cm.cornerRadius('2xl'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(8),
                      cm.h(8),
                      cm.roundedFull,
                      cm.bgColor('primary'),
                      cm.shadow('inner'),
                      cm.shadowColor('black', 10),
                    )}
                  ></div>
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    #4648D4
                  </span>
                </div>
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
                  {t('botSettingsAppearance.positionLabel', {}, { defaultValue: 'Position' })}
                </label>
                <div className={cm.cn(cm.flex(), cm.gap(2))}>
                  {(
                    [
                      ['nw', 'north_west'],
                      ['ne', 'north_east'],
                      ['sw', 'south_west'],
                      ['se', 'south_east'],
                    ] as const
                  ).map(([pos, icon]) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setPosition(pos)}
                      aria-pressed={position === pos}
                      aria-label={t(
                        `botSettingsAppearance.position_${pos}`,
                        {},
                        { defaultValue: pos },
                      )}
                      className={cm.cn(
                        cm.w(10),
                        cm.h(10),
                        cm.cornerRadius('lg'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.transition('colors'),
                        position === pos
                          ? cm.cn(cm.bgColor('primary'), cm.textColor('white'))
                          : cm.cn(
                              cm.bgColor('surface-container-high'),
                              cm.textColor('on-surface-variant'),
                            ),
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
                      >
                        {icon}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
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
                {t(
                  'botSettingsAppearance.welcomeMessageLabel',
                  {},
                  { defaultValue: 'Welcome Message' },
                )}
              </label>
              <input
                className={cm.cn(
                  cm.input(),
                  cm.w('full'),
                  cm.sp('px', 5),
                  cm.bgColor('surface-container-high'),
                  cm.borderStyle('none'),
                  cm.cornerRadius('2xl'),
                  cm.sp('py', 3.5),
                  cm.textColor('on-surface'),
                  cm.fontWeight('medium'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('surface-tint', 15),
                  cm.transition('shadow'),
                )}
                type="text"
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
              />
            </div>
            <div
              className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('py', 2))}
            >
              <div>
                <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                  {t(
                    'botSettingsAppearance.typingIndicatorLabel',
                    {},
                    { defaultValue: 'Typing Indicator' },
                  )}
                </p>
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'botSettingsAppearance.typingIndicatorDescription',
                    {},
                    { defaultValue: "Show 'Bot is typing...' animation" },
                  )}
                </p>
              </div>
              <Switch
                checked={typingIndicator}
                onChange={(e) => setTypingIndicator((e.target as HTMLInputElement).checked)}
                size="md"
                aria-label={t(
                  'botSettingsAppearance.typingIndicatorLabel',
                  {},
                  { defaultValue: 'Typing Indicator' },
                )}
              />
            </div>
          </div>
          {/* Preview Frame */}
          <div
            className={cm.cn(
              cm.w(72),
              cm.sp('p', 4),
              cm.bgColor('surface'),
              cm.aspectRatio([3, 4]),
              cm.cornerRadius('3xl'),
              cm.shadow('2xl'),
              cm.position('relative'),
              cm.borderWidth(8),
              cm.borderColor('surface-container-highest'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.h(8),
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('px', 4),
                cm.bgColor('primary'),
                cm.cornerRadius('xl', 'top'),
                cm.sp('mx', -4),
                cm.sp('mt', -4),
              )}
            >
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textColor('white'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('botSettingsAppearance.previewLabel', {}, { defaultValue: 'Preview' })}
              </span>
              <span
                aria-hidden="true"
                className={cm.cn(cm.textSize('xs'), cm.iconGlyphFont, cm.textColor('white'))}
              >
                close
              </span>
            </div>
            <div className={cm.cn(cm.sp('mt', 4), cm.stack(3))}>
              <div
                className={cm.cn(
                  cm.w('3/4'),
                  cm.sp('p', 2.5),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-high'),
                  cm.textSize({ px: 11 }),
                  cm.textColor('on-surface'),
                  cm.lineHeight('snug'),
                )}
              >
                {welcomeMessage ||
                  t(
                    'botSettingsAppearance.previewBotGreeting',
                    {},
                    { defaultValue: 'Hello! How can I help you?' },
                  )}
              </div>
              <div className={cm.flex({ justify: 'end' })}>
                <div
                  className={cm.cn(
                    cm.w('1/2'),
                    cm.sp('p', 2.5),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('primary'),
                    cm.textColor('white'),
                    cm.textSize({ px: 11 }),
                    cm.lineHeight('snug'),
                  )}
                >
                  {t(
                    'botSettingsAppearance.previewUserMessage',
                    {},
                    { defaultValue: 'I need help with billing' },
                  )}
                </div>
              </div>
              {typingIndicator && (
                <div
                  className={cm.cn(
                    cm.w('2/3'),
                    cm.flex({ align: 'center' }),
                    cm.sp('p', 2.5),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-high'),
                    cm.gap(1),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(1),
                      cm.h(1),
                      cm.roundedFull,
                      cm.bgColor('on-surface-variant'),
                      cm.opacity(40),
                    )}
                  ></div>
                  <div
                    className={cm.cn(
                      cm.w(1),
                      cm.h(1),
                      cm.roundedFull,
                      cm.bgColor('on-surface-variant'),
                      cm.opacity(60),
                    )}
                  ></div>
                  <div
                    className={cm.cn(
                      cm.w(1),
                      cm.h(1),
                      cm.roundedFull,
                      cm.bgColor('on-surface-variant'),
                      cm.opacity(80),
                    )}
                  ></div>
                </div>
              )}
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.position('absolute'),
                cm.offset('bottom', 4),
                cm.offset('left', 4),
                cm.offset('right', 4),
                cm.gap(2),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex1,
                  cm.h(8),
                  cm.bgColor('surface-container-highest'),
                  cm.cornerRadius('full'),
                )}
              ></div>
              <div
                className={cm.cn(
                  cm.w(8),
                  cm.h(8),
                  cm.roundedFull,
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.bgColor('primary'),
                  cm.textColor('white'),
                )}
              >
                <span
                  className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  send
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default BotSettingsAppearanceSection
export { BotSettingsAppearanceSection }
