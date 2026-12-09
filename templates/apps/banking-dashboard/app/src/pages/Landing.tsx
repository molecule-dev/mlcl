import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { SafeLink } from '../components/SafeLink.js'

const FEATURES = [
  {
    key: 'multi_account',
    defaultTitle: 'Unified accounts',
    defaultBody:
      'Consolidate balances, track liabilities, and manage global liquidity from a single, unfragmented view.',
    icon: 'account_balance',
  },
  {
    key: 'transfers',
    defaultTitle: 'Instant transfers',
    defaultBody:
      'Move money between linked accounts with sub-second latency and fees disclosed before you confirm.',
    icon: 'bolt',
  },
  {
    key: 'statements',
    defaultTitle: 'Intelligent insights',
    defaultBody:
      'Clean statements, cash-flow forecasting, and category search — reporting without the wall of red flags.',
    icon: 'insights',
  },
  {
    key: 'security',
    defaultTitle: 'Audit-grade security',
    defaultBody: 'Every sign-in, transfer, and password change logged for your records.',
    icon: 'shield',
  },
] as const

const STATS = [
  { value: '$4.2B', labelKey: 'landing.stat.volume', defaultLabel: 'Moved daily' },
  { value: '2.1M', labelKey: 'landing.stat.members', defaultLabel: 'Active members' },
  { value: '99.99%', labelKey: 'landing.stat.uptime', defaultLabel: 'Uptime SLA' },
  { value: 'SOC 2', labelKey: 'landing.stat.soc2', defaultLabel: 'Type II Certified' },
] as const

const TRUST_CHIPS = [
  { icon: 'shield', labelKey: 'landing.trust.security', defaultLabel: 'Bank-grade security' },
  { icon: 'verified', labelKey: 'landing.trust.fdic', defaultLabel: 'FDIC Insured' },
] as const

const NAVY_LINK_COLUMNS = [
  {
    headingKey: 'footer.product',
    headingDefault: 'Product',
    links: [
      { labelKey: 'nav.features', labelDefault: 'Features', to: '/#features' },
      { labelKey: 'nav.pricing', labelDefault: 'Pricing', to: '/pricing' },
      { labelKey: 'landing.nav.security', labelDefault: 'Security', to: '/about' },
    ],
  },
  {
    headingKey: 'footer.company',
    headingDefault: 'Company',
    links: [
      { labelKey: 'about.eyebrow', labelDefault: 'About', to: '/about' },
      { labelKey: 'auth.login.signInButton', labelDefault: 'Sign in', to: '/login' },
    ],
  },
  {
    headingKey: 'footer.legal',
    headingDefault: 'Legal',
    links: [
      { labelKey: 'footer.termsOfService', labelDefault: 'Terms', to: '/terms' },
      { labelKey: 'footer.privacyPolicy', labelDefault: 'Privacy', to: '/privacy' },
    ],
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      {/* Top navigation — glass bar over the page */}
      <nav
        className={cm.cn(
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.w('full'),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.h(20),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 8),
          )}
        >
          <SafeLink
            to="/"
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tighter'),
              cm.textColor('primary'),
            )}
          >
            <BrandWordmark as="span" />
          </SafeLink>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'lg' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
          >
            <a
              href="#features"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.features', {}, { defaultValue: 'Products' })}
            </a>
            <a
              href="#stats"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </a>
            <a
              href="#features"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.nav.security', {}, { defaultValue: 'Security' })}
            </a>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
          >
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('lg'),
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
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign In' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-container'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('lg'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Open Account' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main className={cm.cn(cm.sp('pt', 32))}>
        {/* Hero — left copy + trust chips, right floating portfolio mockup */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('mb', 24),
            cm.when({ from: 'md' }).sp('mb', 32),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.gap(16),
            cm.alignItems('center'),
          )}
        >
          <div
            className={cm.cn(
              cm.w('full'),
              cm.spaceBetween(8, 'vertical'),
              cm.when({ from: 'lg' }).sp('pr', 12),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('landing.eyebrow', {}, { defaultValue: 'Personal & business banking' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.lineHeight('tight'),
              )}
            >
              {t('landing.heroTitle', {}, { defaultValue: 'Money in motion, always clear.' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
                cm.maxW('xl'),
              )}
            >
              {t(
                'landing.heroSubtitle',
                {},
                {
                  defaultValue:
                    'The architectural ledger for modern institutions. Unified accounts, instant transfers, and intelligent insights with zero visual clutter.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                cm.sp('pt', 2),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 3.5),
                  cm.fontWeight('medium'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.shadow({ x: 0, y: 12, blur: 32, color: { rgb: [13, 27, 42], alpha: 0.06 } }),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                )}
              >
                {t('landing.heroCta', {}, { defaultValue: 'Open an Account' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.sp('py', 3.5),
                  cm.sp('px', 8),
                  cm.cornerRadius('lg'),
                  cm.fontWeight('medium'),
                  cm.textColor('secondary'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                )}
              >
                {t('landing.heroSecondary', {}, { defaultValue: 'See how it works' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
                // No opacity de-emphasis here: on-surface-variant at 70%
                // measured 3.94:1 on the surface (axe serious). The token
                // color alone keeps the muted look and passes 4.5:1.
                cm.sp('pt', 4),
                cm.textColor('on-surface-variant'),
              )}
            >
              {TRUST_CHIPS.map((chip) => (
                <div key={chip.icon} className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                  <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>
                    {chip.icon}
                  </span>
                  <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                    {t(chip.labelKey, {}, { defaultValue: chip.defaultLabel })}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Floating portfolio mockup (decorative) */}
          <div className={cm.cn(cm.w('full'), cm.position('relative'))} aria-hidden="true">
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.w('full'),
                cm.aspectRatio([4, 3]),
                cm.cornerRadius('xl'),
                cm.overflow('hidden'),
                cm.shadow({ x: 0, y: 12, blur: 32, color: { rgb: [13, 27, 42], alpha: 0.06 } }),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                cm.display('flex'),
                cm.flexDirection('col'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.h(16),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('surface-container-low'),
                  cm.flexShrink(0),
                  cm.sp('px', 6),
                  cm.bgColor('surface-container-lowest'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('landing.mockup.title', {}, { defaultValue: 'Portfolio Overview' })}
                </div>
                <div className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('landing.mockup.range', {}, { defaultValue: 'Last 30 Days' })}
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.flexGrow(),
                  cm.sp('p', 8),
                  cm.bgColor('surface'),
                  cm.position('relative'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(6),
                )}
              >
                <div
                  className={cm.cn(
                    cm.bgColor('surface-container-lowest'),
                    cm.sp('p', 6),
                    cm.cornerRadius('lg'),
                    cm.shadow('sm'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                    cm.w('2/3'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mb', 2),
                    )}
                  >
                    {t('landing.sampleCardLabel', {}, { defaultValue: 'Total Balance' })}
                  </div>
                  <div
                    className={cm.cn(
                      cm.textSize('4xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                      cm.tabularNumbers,
                      cm.letterSpacing('tight'),
                    )}
                  >
                    $12,450,000.00
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.sp('mt', 2),
                      cm.textColor('primary'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                      trending_up
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.tabularNumbers,
                      )}
                    >
                      +2.4%
                    </span>
                  </div>
                </div>
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('bottom', 0),
                    cm.offset('left', 0),
                    cm.w('full'),
                    cm.h(48),
                    cm.bgColor('primary-fixed', 20),
                  )}
                >
                  <svg
                    className={cm.cn(cm.w('full'), cm.h('full'), cm.textColor('primary-container'))}
                    preserveAspectRatio="none"
                    viewBox="0 0 100 100"
                  >
                    <path
                      d="M0,100 L0,70 Q20,50 40,65 T80,40 T100,20 L100,100 Z"
                      fill="currentColor"
                      opacity="0.12"
                    />
                    <path
                      d="M0,70 Q20,50 40,65 T80,40 T100,20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Stats strip */}
        <section
          id="stats"
          className={cm.cn(
            cm.bgColor('surface-container-low'),
            cm.sp('py', 16),
            cm.sp('mb', 24),
            cm.when({ from: 'md' }).sp('mb', 32),
            cm.scrollMargin(24, 'top'),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <div
              className={cm.cn(
                cm.grid({ cols: 2, gap: 12 }),
                cm.when({ from: 'md' }).gridColumns(4),
              )}
            >
              {STATS.map((stat) => (
                <div key={stat.value} className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
                  <div
                    className={cm.cn(
                      cm.textSize('4xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                      cm.tabularNumbers,
                      cm.letterSpacing('tighter'),
                    )}
                  >
                    {stat.value}
                  </div>
                  <div
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.fontWeight('medium'),
                    )}
                  >
                    {t(stat.labelKey, {}, { defaultValue: stat.defaultLabel })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section
          id="features"
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('mb', 24),
            cm.when({ from: 'md' }).sp('mb', 32),
            cm.scrollMargin(24, 'top'),
          )}
        >
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 16), cm.spaceBetween(4, 'vertical'))}>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.featuresHeading', {}, { defaultValue: 'Engineered for clarity' })}
            </h2>
            <p
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.featuresSubheading',
                {},
                {
                  defaultValue:
                    'Complex financial logistics distilled into a seamless, high-performance interface.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.flex({ direction: 'col' }),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.shadow({ x: 0, y: 12, blur: 32, color: { rgb: [13, 27, 42], alpha: 0.06 } }),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(12),
                    cm.h(12),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('lg'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.sp('mb', 6),
                    cm.textColor('primary'),
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), 'fill-icon')}
                  >
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.sp('mb', 3),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mb', 8),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                    cm.flexGrow(),
                  )}
                >
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('secondary'),
                    cm.when({ on: 'hover' }).opacity(80),
                    cm.transition('opacity'),
                  )}
                >
                  {t('landing.feature.learnMore', {}, { defaultValue: 'Learn more' })}
                  <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
                    chevron_right
                  </span>
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* CTA strip */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 16),
              cm.textAlign('center'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('3xl'),
                cm.sp('mb', 4),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Open your account in minutes' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.sp('mb', 8),
                cm.textColor('on-surface-variant'),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'No paperwork, no waiting room. Get a debit card in the mail within a week.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.sp('px', 10),
                cm.sp('py', 3.5),
                cm.fontWeight('medium'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.textColor('on-primary'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Open an Account' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      {/* Footer — dark navy band */}
      <footer
        className={cm.cn(
          cm.w('full'),
          cm.bgColor('navy'),
          cm.textSize('sm'),
          cm.lineHeight('relaxed'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.grid({ cols: 2, gap: 12 }),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.sp('py', 16),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 8),
          )}
        >
          <div className={cm.cn(cm.columnSpan(2), cm.when({ from: 'md' }).columnSpan(1))}>
            <div className={cm.cn(cm.sp('mb', 6))}>
              <BrandWordmark as="span" invert footer size="sm" />
            </div>
            <p className={cm.cn(cm.textColor('navy-muted'), cm.sp('mt', 4))}>
              {t(
                'landing.copyright',
                { year: new Date().getFullYear(), app: APP_NAME },
                { defaultValue: '© {{year}} {{app}}. Member FDIC. Equal Housing Lender.' },
              )}
            </p>
          </div>
          {NAVY_LINK_COLUMNS.map((column) => (
            <div key={column.headingKey}>
              <h4 className={cm.cn(cm.textColor('white'), cm.fontWeight('medium'), cm.sp('mb', 4))}>
                {t(column.headingKey, {}, { defaultValue: column.headingDefault })}
              </h4>
              <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
                {column.links.map((link) => (
                  <li key={link.to + link.labelKey}>
                    <Link
                      to={link.to}
                      className={cm.cn(
                        cm.textColor('navy-muted'),
                        cm.when({ on: 'hover' }).textColor('white'),
                        cm.transition('colors'),
                      )}
                    >
                      {t(link.labelKey, {}, { defaultValue: link.labelDefault })}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </footer>
    </div>
  )
}

export default Landing
