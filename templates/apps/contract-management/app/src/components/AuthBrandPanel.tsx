import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

/**
 * Dark navy brand panel for the auth split-screen layout — gold "seal"
 * emblem, blurred decorative orbs, voice-of-the-customer quote.
 *
 * Translated from catalog §13.3 (Decorated-Card with Brand Panel) and
 * Vellum's brand — `#0f1d2f` navy + `#c49a2a` gold seal.
 */
export interface AuthBrandPanelProps {
  /** Optional customer testimonial. */
  quote?: string
  /** Attribution under the quote. */
  attribution?: string
}

export function AuthBrandPanel({ quote, attribution }: AuthBrandPanelProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const resolvedQuote =
    quote ??
    t(
      'authBrandPanel.quote',
      { appName: APP_NAME },
      {
        defaultValue:
          '“{{appName}} is now the system of record for every signed agreement we own.”',
      },
    )
  const resolvedAttribution =
    attribution ??
    t(
      'authBrandPanel.attribution',
      {},
      { defaultValue: 'Morgan Reyes — Head of Legal Ops, Northwind Traders' },
    )

  return (
    <aside
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 12),
        cm.position('relative'),
        cm.display('hidden'),
        cm.w('1/2'),
        cm.overflow('hidden'),
        cm.gradientDirection('br'),
        cm.gradientFrom('sidebar-bg'),
        cm.gradientVia({ var: '--mol-color-primary-dark' }),
        cm.gradientTo({ var: '--mol-color-primary' }),
        cm.textColor('white'),
        cm.when({ from: 'lg' }).display('flex'),
      )}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('top', -32),
          cm.h(80),
          cm.w(80),
          cm.cornerRadius('full'),
          cm.bgColor({ var: '--color-status-pending' }, 15),
          cm.blur('3xl'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('left', -20),
          cm.offset('bottom', -32),
          cm.h(80),
          cm.w(80),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 5),
          cm.blur('3xl'),
        )}
      />

      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <BrandWordmark as="span" size="lg" invert />
        <p className={cm.cn(cm.sp('mt', 3), cm.textSize('xl'), cm.textColor('white', 80))}>
          {t('authBrandPanel.tagline', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}.' })}
        </p>
      </div>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.position('relative'),
          cm.zIndex(10),
          cm.flexFactor(1),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h(44),
            cm.w(44),
            cm.cornerRadius('full'),
            cm.bgColor({ var: '--color-status-pending' }, 20),
            cm.ring(1),
            cm.ringColor({ var: '--color-status-pending' }, 40),
            cm.backdropBlur('md'),
          )}
          aria-hidden="true"
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textColor({ var: '--color-status-pending' }))}
            style={{ fontSize: '4rem' }}
          >
            workspace_premium
          </span>
        </div>
      </div>

      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.italic,
            cm.lineHeight('relaxed'),
            cm.textColor('white', 90),
          )}
        >
          {resolvedQuote}
        </p>
        <p
          className={cm.cn(
            cm.sp('mt', 3),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor({ var: '--color-status-pending' }),
          )}
        >
          {resolvedAttribution}
        </p>
      </div>
    </aside>
  )
}
