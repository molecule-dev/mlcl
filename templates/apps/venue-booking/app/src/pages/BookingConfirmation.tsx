import { Link, useParams } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

const NEXT_STEPS = [
  {
    icon: 'forum',
    key: 'message',
    defaultText: 'Send your host a quick note about loading dock access or special equipment.',
  },
  {
    icon: 'calendar_today',
    key: 'calendar',
    defaultText:
      'Add the booking to your calendar — {{appName}} sends a 24h reminder automatically.',
  },
  {
    icon: 'group',
    key: 'invite',
    defaultText: 'Share the venue address with your team or vendors when you are ready.',
  },
] as const

export function BookingConfirmation() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const code =
    (id ?? 'preview')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(-8) || 'ALCV9F4K'

  return (
    <div className={cm.cn(cm.maxW('4xl'), cm.sp('px', 6), cm.sp('py', 12), cm.mxAuto)}>
      <section
        className={cm.cn(
          cm.sp('p', 10),
          cm.textCenter,
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('on-primary'),
        )}
      >
        <div
          className={cm.cn(
            cm.w(80),
            cm.h(80),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('top', -24),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.w(64),
            cm.h(64),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('left', -20),
            cm.offset('bottom', -20),
            cm.bgColor('accent', 30),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.w(20),
              cm.h(20),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.ring(2),
              cm.ringColor('white', 30),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.textColor('accent-bright'))}
              aria-hidden="true"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              celebration
            </span>
          </span>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('mt', 6),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.25 }),
              cm.textColor('accent-bright'),
            )}
          >
            {t('bookingConfirmation.eyebrow', {}, { defaultValue: 'Booking confirmed' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.sp('mt', 4),
              cm.lineHeight({ ratio: 0.95 }),
            )}
            style={{ fontFamily: '"DM Sans", system-ui, sans-serif', letterSpacing: '-0.02em' }}
          >
            {t('bookingConfirmation.heading', {}, { defaultValue: 'Your space is reserved.' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.sp('mt', 4),
              cm.maxW('xl'),
              cm.mxAuto,
              cm.textColor('on-primary', 85),
            )}
          >
            {t(
              'bookingConfirmation.subheading',
              {},
              {
                defaultValue:
                  'A confirmation is on its way to your inbox. Your host will reach out with arrival details a day before the event.',
              },
            )}
          </p>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mt', 6),
              cm.letterSpacing('widest'),
              cm.textColor('on-primary', 80),
            )}
          >
            {t('bookingConfirmation.code', { code }, { defaultValue: 'CONFIRMATION #{{code}}' })}
          </p>
        </div>
      </section>

      <section className={cm.sp('mt', 10)}>
        <h2
          className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.sp('mb', 4))}
          style={{ fontFamily: '"DM Sans", system-ui, sans-serif', letterSpacing: '-0.02em' }}
        >
          {t('bookingConfirmation.nextSteps', {}, { defaultValue: 'A few next steps' })}
        </h2>
        <ol className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
          {NEXT_STEPS.map((step, i) => (
            <li
              key={step.key}
              className={cm.cn(
                cm.sp('p', 5),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.flex({ align: 'center', gap: 'md' }),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(12),
                  cm.h(12),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary', 15),
                  cm.textColor('primary'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                )}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  {step.icon}
                </span>
              </span>
              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    `bookingConfirmation.step.${i + 1}.label`,
                    {},
                    { defaultValue: `Step ${i + 1}` },
                  )}
                </p>
                <p className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'))}>
                  {t(
                    `bookingConfirmation.step.${step.key}`,
                    { appName: APP_NAME },
                    { defaultValue: step.defaultText },
                  )}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div
        className={cm.cn(
          cm.sp('mt', 10),
          cm.flex({ align: 'center', gap: 'sm', justify: 'center', wrap: 'wrap' }),
        )}
      >
        <Link
          to="/reservations"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary-container'),
            cm.transition('colors'),
          )}
        >
          {t('bookingConfirmation.viewBooking', {}, { defaultValue: 'View my reservations' })}
        </Link>
        <Link
          to="/search"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).borderColor('primary'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          {t('bookingConfirmation.browseMore', {}, { defaultValue: 'Browse more spaces' })}
        </Link>
      </div>
    </div>
  )
}
