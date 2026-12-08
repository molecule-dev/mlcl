import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

/**
 * Landing chrome — the Stitch design's editorial top nav (shared-components
 * TopNavBar) and the full multi-column footer, both scoped to the marketing
 * surfaces. The authed workspace keeps the framework AppHeader/AppFooter.
 *
 * Nav anchors map the design's five links onto the sections that exist in
 * the rebuilt landing; the footer maps Product/Trust/Governance links onto
 * real anchors and routes so nothing dead-ends on '#'.
 */

const NAV_LINKS = [
  { key: 'intelligence', href: '#intelligence', label: 'Intelligence', active: true },
  { key: 'integrations', href: '#integrations', label: 'Integrations', active: false },
  { key: 'boutiqueRoi', href: '#boutique-roi', label: 'Boutique ROI', active: false },
  { key: 'architecture', href: '#architecture', label: 'Architecture', active: false },
  { key: 'journal', href: '#case-study', label: 'Journal', active: false },
] as const

const FOOTER_COLUMNS = [
  {
    key: 'product',
    title: 'Product',
    links: [
      { key: 'reception', href: '#intelligence', label: 'Autonomous Reception' },
      { key: 'pms', href: '#integrations', label: 'PMS Integrations' },
      { key: 'concierge', href: '#architecture', label: 'Concierge Architecture' },
    ],
  },
  {
    key: 'trust',
    title: 'Security & Trust',
    links: [
      { key: 'acoustic', href: '#intelligence', label: 'Acoustic Privacy' },
      { key: 'security', href: '/privacy', label: 'Security & Compliance' },
      { key: 'caseStudies', href: '#case-study', label: 'Boutique Case Studies' },
    ],
  },
  {
    key: 'governance',
    title: 'Governance',
    links: [
      { key: 'terms', href: '/terms', label: 'Terms of Service' },
      { key: 'privacy', href: '/privacy', label: 'Privacy Policy' },
    ],
  },
] as const

export function LandingNav() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <header
      className={cm.cn(
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.bgColor('surface', 90),
        cm.backdropBlur('md'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 40),
        'lp-nav-shadow',
      )}
    >
      <div
        className={cm.cn(
          cm.maxW('7xl'),
          cm.mxAuto,
          cm.sp('px', 6),
          cm.when({ from: 'md' }).sp('px', 10),
          cm.h(20),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('between'),
          cm.gap(4),
        )}
      >
        {/* Brand logo anchor — the ONE shared brand component (concierge tile
            + serif wordmark). The nav's surface is the LIGHT `bg-surface/90`
            blurred bar in both themes, so no `invert`. The tile color-flip
            hover moves to the anchor (group-hover opacity) since the shared
            mark owns its own tile classes. */}
        <Link
          to="/"
          data-mol-id="nav-brand-home"
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
            'group',
            cm.flexShrink(0),
            cm.transition('opacity'),
            cm.duration(200),
            cm.when({ group: 'hover' }).opacity(80),
          )}
        >
          <BrandWordmark as="span" size="lg" />
        </Link>

        {/* Desktop nav items */}
        <nav
          className={cm.cn(
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
            cm.alignItems('center'),
            cm.gap(8),
          )}
          aria-label={t('landing.nav.label', {}, { defaultValue: 'Landing sections' })}
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.key}
              href={link.href}
              className={cm.cn(
                cm.textSize('sm'),
                cm.transition('all'),
                cm.duration(150),
                cm.when({ on: 'active' }).scale(95),
                link.active
                  ? cm.cn(
                      cm.fontWeight('semibold'),
                      cm.textColor('primary'),
                      cm.borderWidth(2, 'bottom'),
                      cm.borderColor('secondary'),
                      cm.sp('pb', 1),
                    )
                  : cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    ),
              )}
            >
              {t(`landing.nav.${link.key}`, {}, { defaultValue: link.label })}
            </a>
          ))}
        </nav>

        {/* Trailing action controls */}
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(3),
            cm.when({ from: 'md' }).gap(4),
          )}
        >
          <Link
            to="/login"
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1.5),
              cm.textSize('sm'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textColor('secondary'),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.transition('colors'),
              cm.duration(150),
            )}
          >
            <span>{t('landing.nav.operatorPortal', {}, { defaultValue: 'Operator Portal' })}</span>
            <span
              className={cm.cn(
                'sb-icon',
                cm.display('flex'),
                cm.h(4),
                cm.w(4),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">arrow_outward</span>
            </span>
          </Link>
          <span
            role="img"
            title={t('landing.nav.alertsTitle', {}, { defaultValue: 'Live System Alerts' })}
            aria-label={t('landing.nav.alertsTitle', {}, { defaultValue: 'Live System Alerts' })}
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('flex'),
              cm.h(9),
              cm.w(9),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.cornerRadius('lg'),
              'lp-hairline',
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
            )}
          >
            <span
              className={cm.cn(
                'sb-icon',
                cm.display('flex'),
                cm.h(4),
                cm.w(4),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">notifications_active</span>
            </span>
          </span>
          <a
            href="#demo-simulator"
            data-mol-id="nav-cta-demo"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.bgColor('primary'),
              cm.textColor('surface'),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.sp('px', 4),
              cm.sp('py', 2.5),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('primary'),
              cm.when({ on: 'hover' }).bgColor('primary-container'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('secondary'),
              cm.transition('all'),
              cm.duration(150),
              cm.when({ on: 'active' }).scale(95),
              cm.shadow('sm'),
            )}
          >
            <span
              className={cm.cn(
                'sb-icon',
                cm.display('flex'),
                cm.h(4),
                cm.w(4),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined fill">phone_in_talk</span>
            </span>
            <span>{t('landing.nav.triggerDemo', {}, { defaultValue: 'Trigger Live Demo' })}</span>
          </a>
        </div>
      </div>
    </header>
  )
}

export function LandingFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <footer
      className={cm.cn(
        cm.bgColor('surface-container-low'),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('outline-variant', undefined, 50),
      )}
      data-mol-id="landing-footer"
    >
      <div
        className={cm.cn(
          cm.maxW('7xl'),
          cm.mxAuto,
          cm.sp('px', 6),
          cm.when({ from: 'md' }).sp('px', 10),
          cm.sp('py', 16),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.gap(12),
        )}
      >
        {/* Top row: brand identity block + multi-column links */}
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(12),
            cm.gap(10),
          )}
        >
          <div
            className={cm.cn(
              cm.when({ from: 'md' }).columnSpan(5),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(4),
            )}
          >
            {/* footer lockup: shared BrandWordmark (footer variant keeps the
      per-page brand-wordmark e2e contract header-scoped) */}
            <BrandWordmark as="span" size="md" footer />
            <p
              className={cm.cn(
                cm.textSize({ px: 13 }),
                cm.lineHeight('relaxed'),
                cm.textColor('on-surface-variant'),
                cm.maxW('sm'),
              )}
            >
              {t(
                'landing.footer.mission',
                {},
                {
                  defaultValue:
                    'The autonomous hotel receptionist & night auditor engineered specifically for independent boutique hoteliers (30–120 rooms).',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('pt', 2),
                cm.textSize('xs'),
                cm.textColor('secondary'),
                cm.fontFamily('mono'),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(2),
                  cm.h(2),
                  cm.cornerRadius('full'),
                  cm.bgColor('emerald-600'),
                )}
                aria-hidden="true"
              />
              <span>
                {t(
                  'landing.footer.uptime',
                  {},
                  { defaultValue: 'Global Telephony Grid Active · 99.99% PBX Uptime' },
                )}
              </span>
            </div>
          </div>

          <div
            className={cm.cn(
              cm.when({ from: 'md' }).columnSpan(7),
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'sm' }).gridColumns(3),
              cm.gap(6),
            )}
          >
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.key}>
                <div
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('primary'),
                    cm.sp('mb', 3),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                >
                  {t(`landing.footer.${col.key}.title`, {}, { defaultValue: col.title })}
                </div>
                <ul className={cm.cn(cm.spaceBetween(2.5, 'vertical'))}>
                  {col.links.map((link) => (
                    <li key={link.key}>
                      {link.href.startsWith('/') ? (
                        <Link
                          to={link.href}
                          className={cm.cn(
                            cm.textSize({ px: 13 }),
                            cm.textColor('on-surface-variant'),
                            cm.when({ on: 'hover' }).textColor('secondary'),
                            cm.transition('colors'),
                            cm.duration(200),
                          )}
                        >
                          {t(
                            `landing.footer.${col.key}.${link.key}`,
                            {},
                            { defaultValue: link.label },
                          )}
                        </Link>
                      ) : (
                        <a
                          href={link.href}
                          className={cm.cn(
                            cm.textSize({ px: 13 }),
                            cm.textColor('on-surface-variant'),
                            cm.when({ on: 'hover' }).textColor('secondary'),
                            cm.transition('colors'),
                            cm.duration(200),
                          )}
                        >
                          {t(
                            `landing.footer.${col.key}.${link.key}`,
                            {},
                            { defaultValue: link.label },
                          )}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom rows: copyright, compliance chips, AI disclosure */}
        <div
          className={cm.cn(
            'lp-hairline-t',
            cm.sp('pt', 8),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(4),
          )}
        >
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'sm' }).flexDirection('row'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
              cm.gap(4),
              cm.textSize({ px: 13 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            <div>
              {t(
                'landing.footer.copyright',
                {},
                {
                  defaultValue:
                    '© 2025 Switchboard Technologies Inc. Autonomous hospitality intelligence for independent hoteliers. All rights reserved.',
                },
              )}
            </div>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(4),
                cm.textSize('xs'),
                cm.fontFamily('mono'),
              )}
            >
              <span>{t('landing.footer.pci', {}, { defaultValue: 'PCI-DSS Level 1' })}</span>
              <span aria-hidden="true">•</span>
              <span>{t('landing.footer.gdpr', {}, { defaultValue: 'GDPR / CCPA Compliant' })}</span>
              <span aria-hidden="true">•</span>
              <span>
                {t('landing.footer.soc2', {}, { defaultValue: 'SOC2 Type II Certified' })}
              </span>
            </div>
          </div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
              cm.maxW('3xl'),
            )}
          >
            {t(
              'landing.footer.aiDisclosure',
              {},
              {
                defaultValue:
                  'AI disclosure: Switchboard is an autonomous voice agent. Every caller is told they are speaking with an automated assistant, and a human operator can intercept any call at any moment.',
              },
            )}
          </p>
        </div>
      </div>
    </footer>
  )
}
