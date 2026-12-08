/**
 * Brand panel for the auth shell — left-side indigo gradient card with
 * decorative blurred orbs, brand wordmark, headline, and stylized shift-card
 * mocks. Used by Login / Signup / ForgotPassword / ResetPassword as the
 * §13.3 Decorated-Card brand panel.
 *
 * Translated from hr-management's LoginBrandPanel.tsx — same anatomy with
 * shift-themed roster mocks instead of people-status cards.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

export interface BrandPanelFeature {
  icon: string
  title: string
  body: string
}

export function LoginBrandPanel({ features }: { features?: BrandPanelFeature[] }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const year = new Date().getFullYear()

  return (
    <aside
      className={cm.cn(
        cm.sp('p', 12),
        cm.display('hidden'),
        cm.when({ from: 'lg' }).display('flex'),
        cm.w({ percent: 42 }),
        cm.flexDirection('col'),
        cm.justifyContent('between'),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.textColor('on-primary'),
      )}
      aria-hidden="true"
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -32),
          cm.offset('left', -20),
          cm.h({ rem: 28 }),
          cm.w({ rem: 28 }),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 5),
          cm.blur('3xl'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('right', -20),
          cm.h({ rem: 28 }),
          cm.w({ rem: 28 }),
          cm.cornerRadius('full'),
          cm.bgColor('secondary-fixed', 15),
          cm.blur('3xl'),
        )}
      />

      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <BrandWordmark as="span" size="lg" invert />
      </div>

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.flex({ direction: 'col', align: 'start', gap: 'lg' }),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.lineHeight({ ratio: 1.05 }),
            cm.letterSpacing('tight'),
          )}
        >
          {t('loginBrandPanel.headline', {}, { defaultValue: 'Every shift,' })}
          <br />
          {t(
            'loginBrandPanel.headlineLine2',
            { tagline: APP_TAGLINE },
            { defaultValue: 'covered on time.' },
          )}
        </h2>

        <p
          className={cm.cn(
            cm.maxW('sm'),
            cm.textSize('lg'),
            cm.fontWeight('medium'),
            cm.lineHeight('relaxed'),
            cm.textColor('on-primary', 80),
          )}
        >
          {t(
            'loginBrandPanel.subtext',
            {},
            {
              defaultValue:
                'Weekly rosters, availability, swap approvals, open shifts, and timesheets — one source of truth. Built for managers of hourly teams who care about fair, predictable schedules.',
            },
          )}
        </p>

        <div
          className={cm.cn(
            cm.sp('mt', 4),
            cm.display('flex'),
            cm.w('full'),
            cm.maxW('sm'),
            cm.flexDirection('col'),
            cm.gap(4),
            cm.opacity(95),
          )}
        >
          {features?.map((f) => (
            <div
              key={f.title}
              className={cm.cn(
                cm.sp('p', 4),
                cm.display('flex'),
                cm.alignItems('start'),
                cm.gap(3),
                cm.cornerRadius('xl'),
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 10),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.h(10),
                  cm.w(10),
                  cm.flexShrink(0),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface', 20),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>{f.icon}</span>
              </span>
              <span className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                <span
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {f.title}
                </span>
                <span
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize({ px: 11 }),
                    cm.lineHeight('relaxed'),
                    cm.textColor('on-primary', 70),
                  )}
                >
                  {f.body}
                </span>
              </span>
            </div>
          ))}
          <ShiftMockCard
            initial="D"
            name="Dana W. · Shift Lead"
            time="Mon 06:00–14:00"
            badge={t('loginBrandPanel.badge.published', {}, { defaultValue: 'Published' })}
            badgeTone="solid"
          />
          <ShiftMockCard
            initial="P"
            name="Priya R. · Barista"
            time="Tue 07:00–15:00"
            badge={t('loginBrandPanel.badge.claimed', {}, { defaultValue: 'Claimed' })}
            badgeTone="muted"
            indent
          />
          <ShiftMockCard
            initial="?"
            name="Open shift · Cook"
            time="Fri 12:00–20:00"
            badge={t('loginBrandPanel.badge.open', {}, { defaultValue: 'Open' })}
            badgeTone="muted"
            indent2
          />
        </div>
      </div>

      <p
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.textColor('on-primary', 60),
        )}
      >
        {t(
          'loginBrandPanel.copyright',
          { year, app: APP_NAME },
          { defaultValue: '© {{year}} {{app}} Scheduling Co. Built for hourly teams.' },
        )}
      </p>
    </aside>
  )
}

function ShiftMockCard({
  initial,
  name,
  time,
  badge,
  badgeTone,
  indent,
  indent2,
}: {
  initial: string
  name: string
  time: string
  badge: string
  badgeTone: 'muted' | 'solid'
  indent?: boolean
  indent2?: boolean
}) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 4),
        cm.display('flex'),
        cm.alignItems('center'),
        cm.gap(4),
        cm.cornerRadius('xl'),
        cm.bgColor('surface', 10),
        cm.backdropBlur('md'),
        cm.borderWidth(),
        cm.borderColor('surface', undefined, 10),
        indent ? cm.sp('ml', 6) : '',
        indent2 ? cm.sp('ml', 12) : '',
      )}
    >
      <div
        className={cm.cn(
          cm.h(10),
          cm.w(10),
          cm.flexShrink(0),
          cm.display('grid'),
          cm.placeItems('center'),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 20),
          cm.textColor('on-primary'),
          cm.fontWeight('bold'),
        )}
      >
        {initial}
      </div>
      <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
        <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {name}
        </p>
        <p className={cm.cn(cm.textSize({ px: 11 }), cm.textColor('on-primary', 70))}>{time}</p>
      </div>
      <span
        className={cm.cn(
          cm.sp('px', 2),
          cm.sp('py', 1),
          cm.cornerRadius('full'),
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          badgeTone === 'solid'
            ? cm.cn(cm.bgColor('secondary'), cm.textColor('on-secondary'))
            : cm.cn(cm.bgColor('surface', 20), cm.textColor('on-primary')),
        )}
      >
        {badge}
      </span>
    </div>
  )
}
