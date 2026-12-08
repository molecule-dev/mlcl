/**
 * Auth brand panel — left half of decorated split-card layout. Indigo→cyan
 * gradient mesh, neural-orb decoration, app brand mark, eyebrow tagline,
 * and an embedded sample meeting tile that mirrors the in-app hero card.
 *
 * Translated from §13.3 (Decorated-Card with Brand Panel) and the
 * §13.4 corner-orb / neural-mesh / sample-card overlay recipes used by
 * crm, helpdesk, property-listing, ai-chatbot-builder.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

export function AuthBrandPanel() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <aside
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 12),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientVia('primary-dark'),
        cm.gradientTo('secondary'),
        cm.textColor('on-primary'),
      )}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.stack(6))}>
        <div className={cm.stack(2)}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-primary', 70),
            )}
          >
            {t('auth.eyebrow', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
          </p>
          <BrandWordmark as="span" invert />
        </div>
        <h2
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.lineHeight({ ratio: 1.1 }),
            cm.letterSpacing('tight'),
            cm.maxW('md'),
          )}
        >
          {t('app.tagline', {}, { defaultValue: 'Where teams come alive' })}
        </h2>
        <p
          className={cm.cn(
            cm.textSize('base'),
            cm.textColor('on-primary', 80),
            cm.maxW('md'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'landing.subtitle',
            {},
            {
              defaultValue:
                'Crisp video, pristine audio, and live collaboration surfaces — chat, screen share, and recordings — for every standup, client call, and workshop.',
            },
          )}
        </p>
      </div>
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('p', 5),
          cm.bgColor('surface', 15),
          cm.backdropBlur('md'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('surface', undefined, 20),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 3 })}>
          <div
            className={cm.cn(
              cm.w(2),
              cm.h(2),
              cm.cornerRadius('full'),
              cm.bgColor('success'),
              cm.animation('pulse'),
            )}
          />
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-primary', 80),
            )}
          >
            {t('meeting.inMeeting', {}, { defaultValue: 'In meeting' })}
          </span>
        </div>
        <h3 className={cm.cn(cm.sp('mt', 2), cm.textSize('lg'), cm.fontWeight('semibold'))}>
          {t(
            'landing.sampleTitle',
            { appName: APP_NAME },
            { defaultValue: 'Today at {{appName}}' },
          )}
        </h3>
        <p className={cm.cn(cm.sp('mt', 1), cm.textSize('xs'), cm.textColor('on-primary', 70))}>
          {t('meetingHeroCard.attendees', { count: 8 }, { defaultValue: '{{count}} attendees' })}
        </p>
        <div
          className={cm.cn(cm.sp('mt', 4), cm.display('flex'), cm.spaceBetween(-2, 'horizontal'))}
        >
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className={cm.cn(
                cm.w(8),
                cm.h(8),
                cm.cornerRadius('full'),
                cm.borderWidth(2),
                cm.borderColor('surface', undefined, 30),
                cm.bgColor('surface', 20),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
              )}
            >
              {String.fromCharCode(65 + i)}
            </div>
          ))}
        </div>
      </div>
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -32),
          cm.offset('top', -32),
          cm.w(80),
          cm.h(80),
          cm.cornerRadius('full'),
          cm.bgColor('secondary', 40),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -20),
          cm.offset('bottom', 0),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('bottom', '1/3'),
          cm.w(32),
          cm.h(32),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('2xl'),
          cm.pointerEvents('none'),
        )}
      />
    </aside>
  )
}
