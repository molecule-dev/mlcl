/**
 * Brand panel for the auth shell — left-side indigo gradient card with
 * decorative blurred orbs, brand wordmark, headline, stylized pipeline-stage
 * mock cards, and a copyright line. Used by Login / Signup / ForgotPassword
 * / ResetPassword as the §13.3 Decorated-Card brand panel.
 *
 * Translated from crm's LoginBackground / property-listing's brand panel +
 * the original Stitch-generated indigo gradient panel for Shortlist.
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
          {t('loginBrandPanel.headline', {}, { defaultValue: 'Hire with' })}
          <br />
          {t(
            'loginBrandPanel.headlineLine2',
            { tagline: APP_TAGLINE },
            { defaultValue: 'clarity.' },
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
                'Drag candidates through Sourced → Screening → Interview → Offer → Hired. AI screens. Fairness pulse keeps every stage honest.',
            },
          )}
        </p>

        {/* Stylized pipeline-stage cards */}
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
          <PipelineMockCard
            icon="person_search"
            tone="muted"
            label={t('loginBrandPanel.stage.sourced', {}, { defaultValue: 'Sourced' })}
          />
          <PipelineMockCard
            icon="checklist"
            tone="muted"
            indent
            label={t('loginBrandPanel.stage.screening', {}, { defaultValue: 'Screening' })}
          />
          <PipelineMockCard
            icon="check_circle"
            tone="solid"
            indent2
            label={t('loginBrandPanel.stage.interview', {}, { defaultValue: 'Interview' })}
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
          { defaultValue: '© {{year}} {{app}} Inc. Built for hiring teams.' },
        )}
      </p>
    </aside>
  )
}

function PipelineMockCard({
  icon,
  label,
  tone,
  indent,
  indent2,
}: {
  icon: string
  label: string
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
          cm.cornerRadius('full'),
          tone === 'solid'
            ? cm.cn(cm.bgColor('secondary'), cm.textColor('on-secondary'))
            : cm.cn(cm.bgColor('surface', 20), cm.textColor('on-primary')),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))} aria-hidden="true">
          {icon}
        </span>
      </div>
      <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
        <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {label}
        </p>
        <div
          className={cm.cn(
            cm.sp('mt', 1),
            cm.h(1.5),
            cm.w('2/3'),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 35),
          )}
        />
      </div>
    </div>
  )
}
