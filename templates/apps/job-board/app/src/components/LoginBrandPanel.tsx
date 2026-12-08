/**
 * Brand panel for the Placement auth shell — left-side cyan→navy gradient
 * panel with decorative blurred orbs, brand wordmark, headline, stylized
 * mock job-listing rows, and a copyright line. Used by Login / Signup /
 * ForgotPassword / ResetPassword as the §13.3 Decorated-Card brand panel.
 *
 * Translated from applicant-tracking's LoginBrandPanel — same gradient +
 * mock-stage cards anatomy, with Placement's seeker/employer mock listings
 * instead of pipeline stages.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

export function LoginBrandPanel() {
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
        cm.gradientTo('secondary'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.textColor('white'),
      )}
      aria-hidden="true"
    >
      <div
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
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('right', -20),
          cm.h({ rem: 28 }),
          cm.w({ rem: 28 }),
          cm.cornerRadius('full'),
          cm.bgColor('success', 20),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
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
          {t('loginBrandPanel.headline', {}, { defaultValue: 'Where talent meets' })}
          <br />
          {t(
            'loginBrandPanel.headlineLine2',
            { tagline: APP_TAGLINE },
            { defaultValue: 'momentum.' },
          )}
        </h2>

        <p
          className={cm.cn(
            cm.maxW('sm'),
            cm.textSize('lg'),
            cm.fontWeight('medium'),
            cm.lineHeight('relaxed'),
            cm.textColor('white', 80),
          )}
        >
          {t(
            'loginBrandPanel.subtext',
            {},
            {
              defaultValue:
                'Search every open role across every team. Track applications from submitted to offer. Post once, reach the right candidates fast.',
            },
          )}
        </p>

        {/* Stylized mock job-listing rows */}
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
          <MockListingRow
            tone="muted"
            initial="A"
            title={t(
              'loginBrandPanel.listing.engineer',
              {},
              { defaultValue: 'Senior Backend Engineer' },
            )}
            meta="Acuity · Remote · $160k–200k"
          />
          <MockListingRow
            tone="muted"
            initial="N"
            indent
            title={t('loginBrandPanel.listing.designer', {}, { defaultValue: 'Product Designer' })}
            meta="Northwind · NY · $130k–170k"
          />
          <MockListingRow
            tone="solid"
            initial="P"
            indent2
            title={t('loginBrandPanel.listing.recruiter', {}, { defaultValue: 'Talent Partner' })}
            meta="Polaris · Hybrid · $110k–140k"
          />
        </div>
      </div>

      <p
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.textColor('white', 60),
        )}
      >
        {t(
          'loginBrandPanel.copyright',
          { year, app: APP_NAME },
          { defaultValue: '© {{year}} {{app}}. Built for hiring teams.' },
        )}
      </p>
    </aside>
  )
}

function MockListingRow({
  initial,
  title,
  meta,
  tone,
  indent,
  indent2,
}: {
  initial: string
  title: string
  meta: string
  tone: 'muted' | 'solid'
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
          cm.cornerRadius('lg'),
          cm.fontWeight('bold'),
          tone === 'solid'
            ? cm.cn(cm.bgColor('success'), cm.textColor('white'))
            : cm.cn(cm.bgColor('surface', 20), cm.textColor('white')),
        )}
      >
        {initial}
      </div>
      <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
        <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {title}
        </p>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('medium'),
            cm.textColor('white', 70),
          )}
        >
          {meta}
        </p>
      </div>
    </div>
  )
}
