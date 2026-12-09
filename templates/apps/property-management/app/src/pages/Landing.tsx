import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { loadContent } from '../config.js'

const NAV_LINKS = [
  { key: 'features', href: '#features', defaultLabel: 'Features' },
  { key: 'pricing', href: '/pricing', defaultLabel: 'Pricing' },
  { key: 'about', href: '/about', defaultLabel: 'About' },
] as const

const TRUST_MARKS = ['OAKWOOD', 'AVANT', 'MERIDIAN', 'STONEHURST', 'PARKLINE', 'HOMESTEAD']

const FEATURES = [
  {
    key: 'dashboard',
    defaultTitle: 'Portfolio Dashboard',
    defaultBody:
      'High-level insights and granular data perfectly balanced for strategic decision-making.',
    icon: 'dashboard',
  },
  {
    key: 'leases',
    defaultTitle: 'Lease Management',
    defaultBody:
      'Automated renewals, document storage, and digital signatures in one secure vault.',
    icon: 'description',
  },
  {
    key: 'rent_roll',
    defaultTitle: 'Rent Collection',
    defaultBody:
      'Frictionless digital payments, automatic late fee calculations, and direct deposit.',
    icon: 'payments',
  },
  {
    key: 'maintenance',
    defaultTitle: 'Maintenance Requests',
    defaultBody: 'Streamlined ticketing, vendor dispatching, and resident communication tools.',
    icon: 'build',
  },
  {
    key: 'screening',
    defaultTitle: 'Tenant Screening',
    defaultBody:
      'Comprehensive background checks, credit reports, and eviction history integration.',
    icon: 'person_search',
  },
  {
    key: 'reporting',
    defaultTitle: 'Financial Reporting',
    defaultBody: 'Tabular accuracy for ledgers, P&L statements, and tax preparation documentation.',
    icon: 'bar_chart',
  },
] as const

const RENT_ROLL_ROWS = [
  { unit: '4A', amount: '$2,450.00', pending: false },
  { unit: '7B', amount: '$3,100.00', pending: false },
  { unit: '12C', amount: '', pending: true },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const monthLabel = new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.overflow('clip', 'x'),
      )}
    >
      {/* Top navigation */}
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 20),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.mxAuto,
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'xl' }))}>
            <BrandWordmark size="lg" />
            <div
              className={cm.cn(
                cm.flex({ gap: 'md' }),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('flex'),
              )}
            >
              {NAV_LINKS.map((l) => (
                <Link
                  key={l.key}
                  to={l.href}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.cornerRadius('lg'),
                    cm.transition('colors'),
                  )}
                >
                  {t(`nav.${l.key}`, {}, { defaultValue: l.defaultLabel })}
                </Link>
              ))}
            </div>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.fontWeight('semibold'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('xl'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('block'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.cornerRadius('lg'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.fontWeight('semibold'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('xl'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                  )}
                >
                  {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — 60/40 split: copy left, Portfolio Overview card right */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 20),
            cm.when({ from: 'lg' }).sp('py', 24),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.when({ from: 'lg' }).flexDirection('row'),
            cm.alignItems('center'),
            cm.gap(12),
            cm.when({ from: 'lg' }).gap(16),
          )}
        >
          <div
            className={cm.cn(
              cm.when({ from: 'lg' }).w({ percent: 60 }),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(8),
            )}
          >
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.fontWeight('bold'),
                cm.fontFamily('headline'),
                cm.textColor('primary'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.1 }),
              )}
            >
              {t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.heroSubtitle',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'The architectural ledger for modern property management. Streamline portfolios, elevate tenant experiences, and command your financials with institutional-grade clarity.',
                },
              )}
            </p>
            <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'md' }), cm.sp('pt', 4))}>
              <Link
                to="/signup"
                data-mol-id="cta-get-started"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('bold'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('xl'),
                  cm.shadow('xl'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                )}
              >
                {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('bold'),
                  cm.bgColor('surface-container-lowest'),
                  cm.textColor('on-surface-variant'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            </div>
          </div>

          {/* Portfolio Overview sample card */}
          <div
            className={cm.cn(
              cm.when({ from: 'lg' }).w({ percent: 40 }),
              cm.w('full'),
              cm.position('relative'),
            )}
          >
            <div
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius({ px: 24 }),
                cm.sp('p', 6),
                cm.shadow('2xl'),
                cm.shadowColor('on-surface', 5),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 10),
              )}
              data-mol-id="portfolio-overview-card"
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.sp('mb', 6),
                  cm.sp('pb', 4),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('surface-container-low'),
                )}
              >
                <span className={cm.fontWeight('bold')}>
                  {t('landing.heroCard.title', {}, { defaultValue: 'Portfolio Overview' })}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {monthLabel}
                </span>
              </div>
              <div className={cm.cn(cm.grid({ cols: 2, gap: 'md' }), cm.sp('mb', 6))}>
                <div
                  className={cm.cn(
                    cm.bgColor('surface-container-low'),
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.display('block'),
                      cm.sp('mb', 1),
                    )}
                  >
                    {t(
                      'landing.heroCard.totalProperties',
                      {},
                      { defaultValue: 'Total Properties' },
                    )}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                      cm.tabularNumbers,
                    )}
                  >
                    42
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.bgColor('surface-container-low'),
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.display('block'),
                      cm.sp('mb', 1),
                    )}
                  >
                    {t('landing.heroCard.totalUnits', {}, { defaultValue: 'Total Units' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                      cm.tabularNumbers,
                    )}
                  >
                    384
                  </span>
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 4),
                  cm.sp('mb', 6),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 3),
                  )}
                >
                  <span className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>
                    {t('landing.heroCard.occupancy', {}, { defaultValue: 'Occupancy' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.tabularNumbers,
                      cm.textColor('primary'),
                    )}
                  >
                    94.2%
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.h(2),
                    cm.w('full'),
                    cm.bgColor('surface-variant'),
                    cm.cornerRadius('full'),
                    cm.overflow('hidden'),
                    cm.display('flex'),
                  )}
                >
                  <div
                    className={cm.cn(cm.h('full'), cm.bgColor('primary'), cm.w({ percent: 94.2 }))}
                  />
                </div>
              </div>
              <div>
                <span
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.display('block'),
                    cm.sp('mb', 3),
                  )}
                >
                  {t('landing.heroCard.rentRoll', {}, { defaultValue: 'Recent Rent Roll' })}
                </span>
                <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
                  {RENT_ROLL_ROWS.map((row) => (
                    <div
                      key={row.unit}
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between' }),
                        cm.sp('py', 2),
                        cm.sp('px', 3),
                        cm.bgColor('surface'),
                        cm.cornerRadius('lg'),
                      )}
                    >
                      <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                        {t(
                          'landing.heroCard.unitLabel',
                          { unit: row.unit },
                          { defaultValue: 'Unit {{unit}}' },
                        )}
                      </span>
                      {row.pending ? (
                        <span
                          className={cm.cn(
                            cm.textSize('sm'),
                            // No opacity-* on text: on-surface-variant at 70% over white = 2.95:1 (axe fail); full token = 5.48:1
                            cm.tabularNumbers,
                            cm.fontWeight('bold'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t('common.pending', {}, { defaultValue: 'Pending' })}
                        </span>
                      ) : (
                        <span
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.tabularNumbers,
                            cm.fontWeight('bold'),
                          )}
                        >
                          {row.amount}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {/* Decorative blur */}
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.zIndex(-10),
                cm.offset('top', '1/2'),
                cm.offset('left', '1/2'),
                cm.translateX('-1/2'),
                cm.translateY('-1/2'),
                cm.w({ percent: 120 }),
                cm.h({ percent: 120 }),
                cm.bgColor('primary', 5),
                cm.cornerRadius('full'),
                cm.blur({ px: 80 }),
              )}
              aria-hidden="true"
            />
          </div>
        </section>

        {/* Trust bar */}
        <section className={cm.cn(cm.sp('py', 12), cm.bgColor('surface-container-low'))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 8), cm.textCenter)}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface-variant'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.sp('mb', 8),
              )}
            >
              {t(
                'landing.trust.heading',
                { count: '2,400' },
                { defaultValue: 'Trusted by {{count}}+ property managers' },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ justify: 'center', wrap: 'wrap', gap: 'xl' }),
                cm.opacity(60),
              )}
            >
              {TRUST_MARKS.map((mark) => (
                <span
                  key={mark}
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('xl'),
                    cm.textColor('primary'),
                    cm.fontFamily('headline'),
                  )}
                >
                  {mark}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Features grid — left-aligned heading, 3-col cards */}
        <section
          id="features"
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 20),
            cm.when({ from: 'lg' }).sp('py', 24),
          )}
        >
          <div className={cm.sp('mb', 12)}>
            <h2 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.sp('mb', 4))}>
              {t(
                'landing.featuresHeading',
                {},
                { defaultValue: 'Command every aspect of your portfolio' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
              )}
            >
              {t(
                'landing.featuresSub',
                {},
                {
                  defaultValue:
                    'A comprehensive suite designed for institutional clarity and operational excellence.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius({ px: 20 }),
                  cm.when({ on: 'hover' }).shadow('2xl'),
                  cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
                  cm.transition('all'),
                  cm.duration(300),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.sp('mb', 6),
                    cm.w(12),
                    cm.h(12),
                    cm.bgColor('primary', 10),
                    cm.cornerRadius('full'),
                    cm.textColor('primary'),
                  )}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <h3 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 3))}>
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}>
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA — deep navy panel with decorative blurs */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 20),
            cm.when({ from: 'lg' }).sp('py', 24),
          )}
        >
          <div
            className={cm.cn(
              cm.bgColor('primary'),
              cm.cornerRadius({ px: 32 }),
              cm.sp('p', 10),
              cm.when({ from: 'md' }).sp('p', 16),
              cm.textAlign('center'),
              cm.shadow('2xl'),
              cm.shadowColor('on-surface', 10),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
            data-mol-id="final-cta"
          >
            <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.when({ from: 'lg' }).textSize('5xl'),
                  cm.fontWeight('bold'),
                  cm.fontFamily('headline'),
                  cm.textColor('on-primary'),
                  cm.sp('mb', 6),
                )}
              >
                {t(
                  'landing.ctaHeading',
                  {},
                  { defaultValue: 'Ready to streamline your portfolio?' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.textColor('on-primary', 80),
                  cm.maxW('2xl'),
                  cm.sp('mx', 'auto'),
                  cm.sp('mb', 10),
                )}
              >
                {t(
                  'landing.ctaBody',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'Join thousands of property managers who have elevated their operations with {{appName}}.',
                  },
                )}
              </p>
              <Link
                to="/signup"
                data-mol-id="cta-start-free-trial"
                className={cm.cn(
                  cm.sp('px', 10),
                  cm.sp('py', 4),
                  cm.fontWeight('bold'),
                  cm.display('inline-block'),
                  cm.bgColor('surface'),
                  cm.textColor('primary'),
                  cm.cornerRadius('xl'),
                  cm.shadow('lg'),
                  cm.when({ on: 'hover' }).scale(105),
                  cm.transition('transform'),
                  cm.duration(300),
                )}
              >
                {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
              </Link>
            </div>
            {/* Decorative background elements */}
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 0),
                cm.offset('right', 0),
                cm.sp('mr', -20),
                cm.sp('mt', -20),
                cm.w(64),
                cm.h(64),
                cm.bgColor('secondary', 40),
                cm.cornerRadius('full'),
                cm.blur({ px: 40 }),
                cm.opacity(50),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', 0),
                cm.offset('left', 0),
                cm.sp('ml', -20),
                cm.sp('mb', -20),
                cm.w(80),
                cm.h(80),
                cm.bgColor('surface', 10),
                cm.cornerRadius('full'),
                cm.blur({ px: 60 }),
                cm.opacity(40),
              )}
              aria-hidden="true"
            />
          </div>
        </section>
      </main>

      {/* Footer — deep navy, four columns */}
      <footer
        className={cm.cn(
          cm.w('full'),
          cm.sp('pt', 16),
          cm.sp('pb', 8),
          cm.bgColor({ var: '--hs-sidebar' }),
          cm.textColor('on-primary'),
          cm.textSize('sm'),
        )}
        data-mol-id="landing-footer"
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 8),
            cm.sp('pt', 12),
            cm.grid({ gap: 'xl' }),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('surface', undefined, 10),
          )}
        >
          <div className={cm.cn(cm.columnSpan(2), cm.when({ from: 'md' }).columnSpan(1))}>
            <span className={cm.cn(cm.sp('mb', 4), cm.display('block'))}>
              <BrandWordmark as="span" footer invert />
            </span>
            <p
              className={cm.cn(
                cm.textColor({ var: '--hs-sidebar-text' }),
                cm.sp('mt', 4),
                cm.sp('mb', 6),
                cm.sp('pr', 4),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.footer.tagline',
                {},
                { defaultValue: 'The architectural ledger for modern property management.' },
              )}
            </p>
          </div>
          <div>
            <h4 className={cm.cn(cm.fontWeight('semibold'), cm.sp('mb', 4))}>
              {t('landing.footer.productLabel', {}, { defaultValue: 'Product' })}
            </h4>
            <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              <li>
                <Link
                  className={cm.cn(
                    cm.textColor({ var: '--hs-sidebar-text' }),
                    cm.when({ on: 'hover' }).textColor('on-primary'),
                    cm.transition('colors'),
                  )}
                  to="/#features"
                >
                  {t('nav.features', {}, { defaultValue: 'Features' })}
                </Link>
              </li>
              <li>
                <Link
                  className={cm.cn(
                    cm.textColor({ var: '--hs-sidebar-text' }),
                    cm.when({ on: 'hover' }).textColor('on-primary'),
                    cm.transition('colors'),
                  )}
                  to="/pricing"
                >
                  {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
                </Link>
              </li>
              <li>
                <Link
                  className={cm.cn(
                    cm.textColor({ var: '--hs-sidebar-text' }),
                    cm.when({ on: 'hover' }).textColor('on-primary'),
                    cm.transition('colors'),
                  )}
                  to="/signup"
                >
                  {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className={cm.cn(cm.fontWeight('semibold'), cm.sp('mb', 4))}>
              {t('landing.footer.companyLabel', {}, { defaultValue: 'Company' })}
            </h4>
            <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              <li>
                <Link
                  className={cm.cn(
                    cm.textColor({ var: '--hs-sidebar-text' }),
                    cm.when({ on: 'hover' }).textColor('on-primary'),
                    cm.transition('colors'),
                  )}
                  to="/about"
                >
                  {t('nav.about', {}, { defaultValue: 'About' })}
                </Link>
              </li>
              <li>
                <Link
                  className={cm.cn(
                    cm.textColor({ var: '--hs-sidebar-text' }),
                    cm.when({ on: 'hover' }).textColor('on-primary'),
                    cm.transition('colors'),
                  )}
                  to="/login"
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className={cm.cn(cm.fontWeight('semibold'), cm.sp('mb', 4))}>
              {t('landing.footer.legalLabel', {}, { defaultValue: 'Legal' })}
            </h4>
            <div
              className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.alignItems('start'))}
            >
              <LegalModalLinks
                linkClassName={cm.cn(
                  cm.textColor({ var: '--hs-sidebar-text' }),
                  cm.when({ on: 'hover' }).textColor('on-primary'),
                  cm.transition('colors'),
                )}
                appName={APP_NAME}
                loadContent={loadContent}
                privacyLabel={t(
                  'landing.footer.privacyPolicy',
                  {},
                  { defaultValue: 'Privacy Policy' },
                )}
                termsLabel={t(
                  'landing.footer.termsOfService',
                  {},
                  { defaultValue: 'Terms of Service' },
                )}
              />
            </div>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 8),
            cm.sp('mt', 12),
            cm.sp('pt', 8),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('surface', undefined, 10),
          )}
        >
          <p className={cm.textColor({ var: '--hs-sidebar-text' })}>
            {t(
              'landing.copyright',
              { year: new Date().getFullYear(), app: APP_NAME },
              { defaultValue: '© {{year}} {{app}}' },
            )}
            {' — Built with '}
            <a
              href="https://molecule.dev"
              target="_blank"
              rel="noopener noreferrer"
              className={cm.cn(
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.fontWeight('medium'),
              )}
            >
              Molecule.dev
            </a>
          </p>
        </div>
      </footer>
    </div>
  )
}

export default Landing
export { Landing as LandingPage }
