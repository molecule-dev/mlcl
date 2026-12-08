import { Link } from 'react-router'

import { useLegalModals } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { VellumPortfolioHero } from '../components/VellumPortfolioHero.js'
import { loadContent } from '../config.js'

const FEATURES = [
  {
    key: 'templates',
    icon: 'article',
    defaultTitle: 'Templates that don\u2019t age',
    defaultBody:
      'Clause-by-clause templates with version history. Roll out updates and watch what propagates.',
  },
  {
    key: 'esign',
    icon: 'edit_document',
    defaultTitle: 'E-signing in any seat',
    defaultBody:
      'Send for signature in two clicks. Track view, sign, and decline events with timestamped receipts.',
  },
  {
    key: 'audit',
    icon: 'shield',
    defaultTitle: 'Defensible audit trail',
    defaultBody: 'Every edit, send, view, and signature recorded for legal evidentiary use.',
  },
  {
    key: 'renewal',
    icon: 'event_repeat',
    defaultTitle: 'Never miss a renewal',
    defaultBody:
      'Auto-alerts at 90 / 60 / 30 / 15 days. Pipeline view rolls up by counterparty and amount.',
  },
] as const

const PROOF = [
  { key: 'gc', defaultLabel: 'General Counsel\u2019s Office' },
  { key: 'procurement', defaultLabel: 'Strategic Procurement' },
  { key: 'revops', defaultLabel: 'Revenue Operations' },
  { key: 'compliance', defaultLabel: 'Compliance & Risk' },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  // Privacy/Terms open IN-PLACE modals (bonded legal HTML pre-loaded via
  // `loadContent`); the standalone `/privacy` + `/terms` routes still exist
  // for direct/deep links.
  const { openPrivacy, openTerms, modals } = useLegalModals({
    appName: APP_NAME,
    loadContent,
  })

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
          cm.bgColor('surface', 95),
          cm.backdropBlur(),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.flexWrap('wrap'),
            cm.columnGap(4),
            cm.rowGap(2),
            cm.mxAuto,
          )}
        >
          <BrandWordmark />
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.minW(0))}>
            <a
              href="#features"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline-flex'),
                cm.whiteSpace('nowrap'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.borderWidth(2, 'bottom'),
                cm.letterSpacing('tight'),
              )}
              style={{
                // amber fails WCAG AA as text (2.62:1) — it stays as the
                // active-tab underline accent; the label reads in brand primary
                color: 'var(--color-primary)',
                borderColor: 'var(--color-status-pending)',
              }}
            >
              {t('nav.product', {}, { defaultValue: 'Product' })}
            </a>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline-flex'),
                cm.whiteSpace('nowrap'),
                cm.alignItems('center'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('default'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline-flex'),
                cm.whiteSpace('nowrap'),
                cm.alignItems('center'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('default'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('nav.resources', {}, { defaultValue: 'Resources' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.whiteSpace('nowrap'),
                  cm.flexShrink(0),
                  cm.cornerRadius('full'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('sidebar-bg'),
                  cm.gradientTo({ var: '--mol-color-primary' }),
                  cm.textColor('white'),
                  cm.shadow('md'),
                  cm.transition('transform'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    // Tap-target floor: bare text links measured 20px tall on phones.
                    cm.display('inline-flex'),
                    cm.whiteSpace('nowrap'),
                    cm.alignItems('center'),
                    cm.sp('py', 2),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.whiteSpace('nowrap'),
                    cm.flexShrink(0),
                    cm.cornerRadius('lg'),
                    cm.shadow('sm'),
                    cm.transition('transform'),
                    cm.when({ on: 'hover' }).scale({ ratio: 0.98 }),
                  )}
                  style={{
                    background: 'var(--color-status-pending)',
                    color: 'var(--color-sidebar-bg)',
                  }}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Request Demo' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.offset('right', -32),
              cm.offset('top', -40),
              cm.h({ rem: 28 }),
              cm.w({ rem: 28 }),
              cm.cornerRadius('full'),
              cm.bgColor({ var: '--mol-color-primary' }, 10),
              cm.blur('3xl'),
            )}
          />
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.offset('left', -32),
              cm.offset('top', 40),
              cm.h({ rem: 24 }),
              cm.w({ rem: 24 }),
              cm.cornerRadius('full'),
              cm.bgColor({ var: '--color-status-pending' }, 15),
              cm.blur('3xl'),
            )}
          />

          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('px', 6),
              cm.sp('pt', 24),
              cm.sp('pb', 16),
              cm.mxAuto,
            )}
          >
            <div className={cm.cn(cm.grid({ cols: 12, gap: 'xl' }), cm.alignItems('center'))}>
              <div className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(7))}>
                <span
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.fontWeight('extrabold'),
                    cm.display('inline-flex'),
                    cm.cornerRadius('full'),
                    cm.bgColor({ var: '--color-status-pending' }, 15),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor({ var: '--mol-color-secondary' }),
                  )}
                >
                  {t('landing.eyebrow', {}, { defaultValue: 'For Legal Ops & Procurement' })}
                </span>
                <h1
                  className={cm.cn(
                    cm.sp('mt', 5),
                    cm.fontWeight('normal'),
                    cm.textSize('5xl'),
                    cm.letterSpacing('tight'),
                    cm.textColor('primary'),
                    cm.when({ from: 'md' }).textSize('6xl'),
                    cm.when({ from: 'lg' }).textSize('7xl'),
                    cm.lineHeight('tight'),
                  )}
                  style={{ fontFamily: 'var(--font-headline)' }}
                >
                  {t(
                    'landing.heroTitle',
                    {},
                    { defaultValue: 'Seal every deal with absolute certainty.' },
                  )}
                </h1>
                <p
                  className={cm.cn(
                    cm.sp('mt', 6),
                    cm.textSize('lg'),
                    cm.maxW('2xl'),
                    cm.lineHeight('relaxed'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    { appName: APP_NAME },
                    {
                      defaultValue:
                        '{{appName}} is the ultimate system of record for legal operations. Create, route, and audit contracts with a platform designed for defensibility and permanence.',
                    },
                  )}
                </p>
                <div
                  className={cm.cn(
                    cm.sp('mt', 8),
                    cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                  )}
                >
                  <Link
                    to="/signup"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('medium'),
                      cm.cornerRadius('lg'),
                      cm.gradientDirection('br'),
                      cm.gradientFrom('primary'),
                      cm.gradientTo('primary-container'),
                      cm.textColor('on-primary'),
                      cm.shadow('lg'),
                      cm.transition('all'),
                      cm.when({ on: 'hover' }).opacity(90),
                    )}
                  >
                    {t('landing.heroCta', {}, { defaultValue: 'Start free' })}
                  </Link>
                  <Link
                    to="/about"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('medium'),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-highest'),
                      cm.textColor('on-surface'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                      cm.transition('colors'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.gap(2),
                    )}
                  >
                    {t('landing.heroSecondary', {}, { defaultValue: 'Watch demo' })}
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                      play_arrow
                    </span>
                  </Link>
                </div>

                <div className={cm.cn(cm.sp('mt', 10))}>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('extrabold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'landing.proofHeading',
                      {},
                      { defaultValue: 'Built for the teams that bear the risk' },
                    )}
                  </p>
                  <ul className={cm.cn(cm.sp('mt', 4), cm.flex({ wrap: 'wrap', gap: 'md' }))}>
                    {PROOF.map((p) => (
                      <li
                        key={p.key}
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 2),
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.cornerRadius('full'),
                          cm.bgColor('surface-container'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t(`landing.proof.${p.key}`, {}, { defaultValue: p.defaultLabel })}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(5))}>
                <VellumPortfolioHero
                  totalValueCents={38400000}
                  activeCount={28}
                  pendingCount={5}
                  expiringCount={3}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Trust strip (Stitch design: serif wordmarks, grayscale) */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant'),
            cm.bgColor('surface-container-low', 50),
            cm.sp('py', 12),
            cm.sp('px', 6),
          )}
          data-mol-id="landing-trust-strip"
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.flex({ align: 'center', justify: 'between' }),
              cm.flexDirection('col'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.gap(8),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('landing.trustStrip', {}, { defaultValue: 'Trusted by leading legal teams' })}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.flexWrap('wrap'),
                cm.justifyContent('center'),
                cm.gap(8),
                cm.when({ from: 'lg' }).gap(16),
                cm.opacity(50),
                cm.grayscale(),
                cm.transition('all'),
              )}
            >
              {['Axiom', 'Nexus', 'Stratagem', 'Vanguard', 'Horizon'].map((name) => (
                <span
                  key={name}
                  className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}
                  style={{ fontFamily: 'var(--font-headline)' }}
                >
                  {name}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant'),
            cm.bgColor('surface-container-low'),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 20), cm.mxAuto)}>
            <div className={cm.cn(cm.maxW('2xl'), cm.mxAuto, cm.textCenter)}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('extrabold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--mol-color-secondary' }),
                )}
              >
                {t('landing.featuresEyebrow', {}, { defaultValue: 'What you get' })}
              </p>
              <h2
                className={cm.cn(
                  cm.sp('mt', 3),
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'landing.featuresHeading',
                  {},
                  { defaultValue: 'A workspace that respects the paper.' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.featuresSubtitle',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      '{{appName}} keeps the gravity of an executed contract while moving at the speed of revenue.',
                  },
                )}
              </p>
            </div>

            <div className={cm.cn(cm.sp('mt', 12), cm.grid({ cols: 4, gap: 'md' }))}>
              {FEATURES.map((f) => (
                <div
                  key={f.key}
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.ring(1),
                    cm.ringColor('outline-variant'),
                    cm.transition('transform'),
                    cm.when({ on: 'hover' }).translateY(-1),
                    cm.when({ on: 'hover' }).shadow('lg'),
                  )}
                >
                  {/* Tile is a separate flex box: sizing/centering utilities on the
                      glyph span itself lose the cascade to .material-symbols-outlined's
                      `display: inline-block` (icon font CSS loads after utilities),
                      which left the glyph pinned top-left. */}
                  <span
                    className={cm.cn(
                      cm.display('flex'),
                      cm.h(12),
                      cm.w(12),
                      cm.flexShrink(0),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.cornerRadius('xl'),
                      cm.bgColor('sidebar-bg'),
                    )}
                    aria-hidden="true"
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor({ var: '--color-status-pending' }),
                      )}
                      style={{ fontSize: '1.5rem' }}
                    >
                      {f.icon}
                    </span>
                  </span>
                  <h3
                    className={cm.cn(cm.sp('mt', 4), cm.textSize('lg'), cm.fontWeight('extrabold'))}
                  >
                    {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 2),
                      cm.textSize('sm'),
                      cm.lineHeight('relaxed'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          className={cm.cn(cm.borderWidth(undefined, 'top'), cm.borderColor('outline-variant'))}
        >
          <div
            className={cm.cn(
              cm.maxW('5xl'),
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.mxAuto,
              cm.textCenter,
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'landing.ctaHeading',
                {},
                { defaultValue: 'See your portfolio close on day one.' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.sp('mt', 4),
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Onboarding in a week. Migrate templates, import legacy records, and start sending in days.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.sp('mt', 8),
                cm.flex({ align: 'center', justify: 'center', gap: 'md' }),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('lg'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.textColor('on-primary'),
                  cm.shadow('lg'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).opacity(90),
                )}
              >
                {t('landing.ctaPrimary', {}, { defaultValue: 'Start a workspace' })}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
          cm.bgColor('surface-container-low'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.mxAuto,
            cm.grid({ cols: 1, gap: 'lg' }),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.textSize('sm'),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(4))}>
            <BrandWordmark as="span" size="sm" footer />
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.letterSpacing('wide'),
                cm.textTransform('uppercase'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 'auto'),
              )}
            >
              {t(
                'landing.copyright',
                { year: new Date().getFullYear(), app: APP_NAME },
                {
                  defaultValue:
                    '© {{year}} {{app}} Operations. All rights reserved. Part of the Sovereign Archive.',
                },
              )}
            </p>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            <button
              type="button"
              onClick={openPrivacy}
              className={cm.cn(
                cm.cursor('pointer'),
                cm.textAlign('left'),
                cm.textDecoration('underline'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
                cm.sp('py', 1),
              )}
              // Tap-target floor for footer links on phones.
              style={{ paddingTop: '0.25rem', paddingBottom: '0.25rem' }}
            >
              {t('nav.privacy', {}, { defaultValue: 'Privacy Policy' })}
            </button>
            <button
              type="button"
              onClick={openTerms}
              className={cm.cn(
                cm.cursor('pointer'),
                cm.textAlign('left'),
                cm.textDecoration('underline'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              style={{ paddingTop: '0.25rem', paddingBottom: '0.25rem' }}
            >
              {t('nav.terms', {}, { defaultValue: 'Terms of Service' })}
            </button>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            <Link
              to="/about"
              className={cm.cn(
                cm.textDecoration('underline'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
                cm.sp('py', 1),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textDecoration('underline'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
                cm.sp('py', 1),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            <Link
              to="/signup"
              className={cm.cn(
                cm.textDecoration('underline'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
                cm.sp('py', 1),
              )}
            >
              {t('landing.getStarted', {}, { defaultValue: 'Request Demo' })}
            </Link>
            <Link
              to="/login"
              className={cm.cn(
                cm.textDecoration('underline'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
                cm.sp('py', 1),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Log In' })}
            </Link>
          </div>
        </div>
      </footer>
      {modals}
    </div>
  )
}
