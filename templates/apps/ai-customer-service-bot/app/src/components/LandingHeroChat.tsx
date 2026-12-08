/**
 * Landing-page hero chat preview — gradient teal card with three demo
 * bubbles inside a glass panel, mimicking what a logged-in agent sees.
 * Decorative blurred orbs in two corners; rounded-[2rem] frame.
 *
 * Pattern source: personal-finance NetWorthCard hero gradient + a chat
 * bubble stack adapted from team-chat ChatBody, both translated for
 * Rapport's warm-teal palette.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

function LandingHeroChat() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 8),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientVia({ var: '--color-primary-container' }),
        cm.gradientTo({ var: '--color-hero-bot-bg' }),
        cm.textColor('on-primary'),
        'shadow-ambient',
      )}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('top', -20),
          cm.offset('right', -20),
          cm.w(72),
          cm.h(72),
          cm.bgColor('surface', 15),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('bottom', -24),
          cm.offset('left', -16),
          cm.w(80),
          cm.h(80),
          cm.bgColor('secondary-container', 25),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />

      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 6 }),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.flex({ align: 'center', gap: 2 }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
              cm.textSize({ px: 10 }),
              cm.letterSpacing('widest'),
              cm.textTransform('uppercase'),
            )}
          >
            <span className={cm.cn('material-symbols-outlined', cm.textSize('base'))}>
              support_agent
            </span>
            {t('landingHeroChat.eyebrow', {}, { defaultValue: 'Live demo' })}
          </span>
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('white', 70))}>
            {t(
              'landingHeroChat.subhead',
              { appName: APP_NAME },
              { defaultValue: 'A conversation {{appName}} just resolved' },
            )}
          </span>
        </div>

        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 3 }),
            cm.sp('p', 5),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface', 15),
            cm.backdropBlur('md'),
            cm.borderWidth(),
            cm.borderColor('surface', undefined, 20),
          )}
        >
          {/* Customer */}
          <div className={cm.cn(cm.flex({ justify: 'end' }))}>
            <div
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.maxW('[80%]'),
                cm.cornerRadii({
                  'top-left': { px: 16 },
                  'top-right': { px: 4 },
                  'bottom-right': { px: 16 },
                  'bottom-left': { px: 16 },
                }),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
                cm.lineHeight('relaxed'),
                cm.shadow('sm'),
              )}
            >
              {t(
                'landingHeroChat.customerMessage',
                {},
                {
                  defaultValue:
                    'Hi! My delivery shows out for delivery yesterday but never arrived.',
                },
              )}
            </div>
          </div>
          {/* Bot */}
          <div className={cm.cn(cm.flex())}>
            <div
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.maxW('[85%]'),
                cm.cornerRadii({
                  'top-left': { px: 4 },
                  'top-right': { px: 16 },
                  'bottom-right': { px: 16 },
                  'bottom-left': { px: 16 },
                }),
                cm.bgColor({ var: '--color-hero-bot-bg' }, 80),
                cm.backdropBlur('sm'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 15),
                cm.textColor('white'),
                cm.lineHeight('relaxed'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('mb', 1),
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.letterSpacing('widest'),
                  cm.textTransform('uppercase'),
                  cm.textColor('white', 80),
                )}
              >
                <span className={cm.cn('material-symbols-outlined', cm.textSize('sm'))}>
                  smart_toy
                </span>
                {t(
                  'landingHeroChat.botName',
                  { appName: APP_NAME },
                  { defaultValue: '{{appName}} AI' },
                )}
              </div>
              {t(
                'landingHeroChat.botMessage',
                {},
                {
                  defaultValue:
                    "I'm so sorry — I can see order #4187 was marked delivered to your back porch at 4:12 PM. I'll loop in a senior agent to investigate and refund the shipping immediately.",
                },
              )}
            </div>
          </div>
          {/* Agent */}
          <div className={cm.cn(cm.flex())}>
            <div
              className={cm.cn(
                cm.sp('pr', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.maxW('[85%]'),
                cm.cornerRadii({
                  'top-left': { px: 4 },
                  'top-right': { px: 16 },
                  'bottom-right': { px: 16 },
                  'bottom-left': { px: 16 },
                }),
                cm.bgColor('background'),
                cm.textColor('primary-hover'),
                cm.lineHeight('relaxed'),
                cm.accentCard({ tone: 'info' }),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('mb', 1),
                  cm.accentCardLabel({ tone: 'info' }),
                )}
              >
                <span className={cm.cn('material-symbols-outlined', cm.textSize('sm'))}>badge</span>
                {t(
                  'landingHeroChat.agentLabel',
                  { name: 'Sarah J.' },
                  { defaultValue: '{{name}} · Senior Agent' },
                )}
              </div>
              {t(
                'landingHeroChat.agentMessage',
                {},
                {
                  defaultValue:
                    'Got it — I just refunded $14.50 in shipping and dispatched a replacement via priority overnight. You should have a tracking email within 5 minutes.',
                },
              )}
            </div>
          </div>
        </div>

        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.textSize('xs'),
            cm.textColor('white', 85),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
            <span className={cm.cn('material-symbols-outlined', cm.textSize('base'))}>timer</span>
            {t(
              'landingHeroChat.metaResolved',
              { seconds: 47 },
              { defaultValue: 'Resolved in {{seconds}} seconds' },
            )}
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
            <span
              className={cm.cn(
                'material-symbols-outlined',
                cm.textSize('base'),
                cm.textColor({ var: '--color-star-accent' }),
              )}
            >
              star
            </span>
            {t(
              'landingHeroChat.metaCsat',
              { score: '4.9 / 5.0' },
              { defaultValue: 'CSAT {{score}}' },
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default LandingHeroChat
export { LandingHeroChat }
