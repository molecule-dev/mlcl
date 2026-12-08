import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_DESCRIPTION, APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { SafeLink } from '../components/SafeLink.js'

const FEATURES = [
  {
    icon: 'smart_toy',
    titleKey: 'landing.feature.ai.title',
    titleDefault: 'AI-assisted verdicts',
    bodyKey: 'landing.feature.ai.body',
    bodyDefault:
      'Automate routine decisions and surface high-risk content for human review instantly.',
  },
  {
    icon: 'rule',
    titleKey: 'landing.feature.rules.title',
    titleDefault: 'Rule builder',
    bodyKey: 'landing.feature.rules.body',
    bodyDefault: 'Create complex moderation logic without code. Adapt to new threats in minutes.',
  },
  {
    icon: 'layers',
    titleKey: 'landing.feature.bulk.title',
    titleDefault: 'Bulk moderation',
    bodyKey: 'landing.feature.bulk.body',
    bodyDefault: 'Review and action thousands of items simultaneously with powerful filtering.',
  },
  {
    icon: 'history',
    titleKey: 'landing.feature.audit.title',
    titleDefault: 'Audit trail',
    bodyKey: 'landing.feature.audit.body',
    bodyDefault: 'Immutable logs of every decision made, by AI or human, for full accountability.',
  },
  {
    icon: 'analytics',
    titleKey: 'landing.feature.analytics.title',
    titleDefault: 'Analytics',
    bodyKey: 'landing.feature.analytics.body',
    bodyDefault: 'Deep insights into queue health, team performance, and emerging content trends.',
  },
  {
    icon: 'group_work',
    titleKey: 'landing.feature.team.title',
    titleDefault: 'Team workflows',
    bodyKey: 'landing.feature.team.body',
    bodyDefault: 'Escalation paths, specialized queues, and peer review for complex cases.',
  },
] as const

const COMPLIANCE = [
  {
    icon: 'shield',
    titleKey: 'landing.compliance.soc2.title',
    titleDefault: 'SOC 2 Type II',
    bodyKey: 'landing.compliance.soc2.body',
    bodyDefault:
      'Independently audited for security, availability, and confidentiality principles.',
  },
  {
    icon: 'lock',
    titleKey: 'landing.compliance.gdpr.title',
    titleDefault: 'GDPR',
    bodyKey: 'landing.compliance.gdpr.body',
    bodyDefault: 'Fully compliant with European data protection and privacy regulations.',
  },
  {
    icon: 'health_and_safety',
    titleKey: 'landing.compliance.hipaa.title',
    titleDefault: 'HIPAA',
    bodyKey: 'landing.compliance.hipaa.body',
    bodyDefault: 'Safeguards in place to protect sensitive patient health information.',
  },
] as const

const STATS = [
  { value: '10M+', labelKey: 'landing.stat.items', defaultLabel: 'items reviewed daily' },
  { value: '94%', labelKey: 'landing.stat.accuracy', defaultLabel: 'AI accuracy' },
  { value: '<2s', labelKey: 'landing.stat.latency', defaultLabel: 'avg verdict time' },
  { value: '200+', labelKey: 'landing.stat.customers', defaultLabel: 'enterprise customers' },
] as const

const TRUST_LOGOS = [
  { key: 'landing.trust.logo1', defaultText: 'StreamNet' },
  { key: 'landing.trust.logo2', defaultText: 'NexaCore' },
  { key: 'landing.trust.logo3', defaultText: 'SecureLink' },
  { key: 'landing.trust.logo4', defaultText: 'DataFold' },
  { key: 'landing.trust.logo5', defaultText: 'Nimbusly' },
] as const

const QUEUE_ROWS = [
  {
    get line() {
      return getClassMap().w('3/4')
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('custom-green', 10),
        getClassMap().textColor('custom-green'),
      )
    },
    accent: 'var(--color-custom-green)',
    labelKey: 'landing.mockup.approved',
    labelDefault: 'Approved',
  },
  {
    get line() {
      return getClassMap().w('1/2')
    },
    get pill() {
      return getClassMap().cn(getClassMap().bgColor('error', 10), getClassMap().textColor('error'))
    },
    accent: 'var(--color-error)',
    labelKey: 'landing.mockup.rejected',
    labelDefault: 'Rejected',
  },
  {
    get line() {
      return getClassMap().w('2/3')
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('custom-amber', 10),
        getClassMap().textColor('custom-amber'),
      )
    },
    accent: 'var(--color-custom-amber)',
    labelKey: 'landing.mockup.pending',
    labelDefault: 'Pending',
  },
  {
    get line() {
      return getClassMap().w('full')
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('escalated', 10),
        getClassMap().textColor('escalated'),
      )
    },
    accent: 'var(--color-escalated)',
    labelKey: 'landing.mockup.escalated',
    labelDefault: 'Escalated',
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
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      {/* Top navigation — dark navy band */}
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.w('full'),
          cm.h(20),
          cm.bgColor('navy'),
          cm.sp('px', 6),
          cm.when({ from: 'md' }).sp('px', 10),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(10))}>
          <SafeLink to="/" className={cm.cn(cm.flexShrink(0))} aria-label={APP_NAME}>
            <BrandWordmark as="span" invert />
          </SafeLink>
          <nav
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.gap(6),
            )}
          >
            <a
              href="#features"
              className={cm.cn(
                cm.textColor('navy-muted'),
                cm.when({ on: 'hover' }).textColor('white'),
                cm.transition('colors'),
              )}
            >
              {t('nav.features', {}, { defaultValue: 'Product' })}
            </a>
            <a
              href="#compliance"
              className={cm.cn(
                cm.textColor('navy-muted'),
                cm.when({ on: 'hover' }).textColor('white'),
                cm.transition('colors'),
              )}
            >
              {t('landing.nav.compliance', {}, { defaultValue: 'Compliance' })}
            </a>
            <a
              href="#stats"
              className={cm.cn(
                cm.textColor('navy-muted'),
                cm.when({ on: 'hover' }).textColor('white'),
                cm.transition('colors'),
              )}
            >
              {t('landing.nav.results', {}, { defaultValue: 'Customers' })}
            </a>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textColor('navy-muted'),
                cm.when({ on: 'hover' }).textColor('white'),
                cm.transition('colors'),
              )}
            >
              {t('pricing.title', {}, { defaultValue: 'Pricing' })}
            </Link>
          </nav>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(4))}>
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className={cm.cn(
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.textColor('white'),
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.cornerRadius('lg'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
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
                  cm.display('hidden'),
                  cm.when({ from: 'md' }).display('block'),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).textColor('indigo-accent-light'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign In' })}
              </Link>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.textColor('white'),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('lg'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                {t('landing.nav.requestDemo', {}, { defaultValue: 'Request Demo' })}
              </Link>
            </>
          )}
        </div>
      </header>

      <main>
        {/* Hero — left copy, right moderation-queue mockup */}
        <section
          className={cm.cn(
            cm.sp('pt', 40),
            cm.sp('pb', 24),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 10),
            cm.bgColor('surface-container-lowest'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 16 }),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.alignItems('center'),
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
            )}
          >
            <div className={cm.cn(cm.maxW('2xl'), cm.position('relative'), cm.zIndex(10))}>
              <h1
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.textSize({ px: 44 }),
                  cm.when({ from: 'md' }).textSize({ px: 60 }),
                  cm.lineHeight({ ratio: 1.1 }),
                  cm.fontWeight('black'),
                  cm.letterSpacing({ em: -0.02 }),
                  cm.textColor('on-surface'),
                  cm.sp('mb', 6),
                )}
              >
                {t('landing.hero.title', {}, { defaultValue: 'Signal through the noise' })}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.when({ from: 'md' }).textSize('xl'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                  cm.sp('mb', 10),
                  cm.maxW('lg'),
                )}
              >
                {APP_DESCRIPTION}
              </p>
              <div className={cm.cn(cm.flex({}), cm.flexWrap('wrap'), cm.gap(4))}>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-container'),
                    cm.textColor('white'),
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.cornerRadius('lg'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                    cm.shadow({ x: 0, y: 20, blur: 40, color: { rgb: [15, 23, 42], alpha: 0.15 } }),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                  )}
                >
                  {t('landing.hero.primary', {}, { defaultValue: 'Request Demo' })}
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  >
                    arrow_forward
                  </span>
                </Link>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.bgColor('surface-container-high'),
                    cm.textColor('on-surface'),
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.cornerRadius('lg'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.hero.secondary', {}, { defaultValue: 'See it in action' })}
                </Link>
              </div>
            </div>
            {/* Decorative moderation-console mockup (design: abstract product preview) */}
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.display('hidden'),
                cm.when({ from: 'lg' }).display('block'),
              )}
              aria-hidden="true"
            >
              <div
                className={cm.cn(
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                  cm.overflow('hidden'),
                  cm.shadow({ x: 0, y: 20, blur: 40, color: { rgb: [15, 23, 42], alpha: 0.08 } }),
                  cm.display('flex'),
                  cm.h({ px: 500 }),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(20),
                    cm.bgColor('navy'),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.alignItems('center'),
                    cm.sp('py', 6),
                    cm.gap(6),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(8),
                      cm.h(8),
                      cm.cornerRadius('default'),
                      cm.bgColor('primary-container', 30),
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.w(6),
                      cm.h(6),
                      cm.cornerRadius('full'),
                      cm.bgColor('white', 10),
                      cm.sp('mt', 4),
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.w(6),
                      cm.h(6),
                      cm.cornerRadius('full'),
                      cm.bgColor('white', 10),
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.w(6),
                      cm.h(6),
                      cm.cornerRadius('full'),
                      cm.bgColor('white', 10),
                    )}
                  />
                </div>
                <div
                  className={cm.cn(
                    cm.flexFactor(1),
                    cm.bgColor('surface'),
                    cm.sp('p', 6),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.gap(4),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.h(8),
                      cm.w(48),
                      cm.bgColor('surface-container-highest'),
                      cm.cornerRadius('md'),
                      cm.sp('mb', 4),
                    )}
                  />
                  {QUEUE_ROWS.map((row) => (
                    <div
                      key={row.labelKey}
                      className={cm.cn(
                        cm.accentCard({ tone: 'custom' }),
                        cm.h(16),
                        cm.bgColor('surface-container-lowest'),
                        cm.cornerRadius('md'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.sp('pr', 4),
                        cm.gap(4),
                        cm.shadow('sm'),
                      )}
                      style={{ ['--mol-accent' as string]: row.accent }}
                    >
                      <div
                        className={cm.cn(
                          cm.h(10),
                          cm.w(10),
                          cm.cornerRadius('default'),
                          cm.bgColor('surface-container-high'),
                        )}
                      />
                      <div
                        className={cm.cn(
                          [
                            cm.flexFactor(1),
                            cm.h(4),
                            cm.bgColor('surface-container-high'),
                            cm.cornerRadius('default'),
                            row.line,
                          ].join(' '),
                        )}
                      />
                      <div
                        className={cm.cn(
                          cm.w(20),
                          cm.h(6),
                          cm.cornerRadius('default'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          row.pill,
                        )}
                      >
                        {t(row.labelKey, {}, { defaultValue: row.labelDefault })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Trust strip — enterprise wordmarks */}
        <section
          className={cm.cn(
            cm.sp('py', 12),
            cm.bgColor('surface'),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 15),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.when({ from: 'md' }).sp('px', 10),
              cm.flexWrap('wrap'),
              cm.gap(8),
              cm.opacity(60),
              cm.grayscale(),
            )}
          >
            {TRUST_LOGOS.map((logo) => (
              <span
                key={logo.key}
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('black'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(logo.key, {}, { defaultValue: logo.defaultText })}
              </span>
            ))}
          </div>
        </section>

        {/* Compliance */}
        <section
          id="compliance"
          className={cm.cn(
            cm.sp('py', 24),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 10),
            cm.bgColor('surface'),
            cm.scrollMargin(20, 'top'),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'))}>
            <div className={cm.cn(cm.sp('mb', 16), cm.maxW('2xl'))}>
              <h2
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                  cm.sp('mb', 4),
                )}
              >
                {t(
                  'landing.compliance.heading',
                  {},
                  { defaultValue: 'Built for Enterprise Compliance' },
                )}
              </h2>
              <p className={cm.cn(cm.textColor('on-surface-variant'))}>
                {t(
                  'landing.compliance.subheading',
                  {},
                  {
                    defaultValue:
                      'Security and privacy are foundational. Our platform meets the most stringent global requirements.',
                  },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.grid({ cols: 1, gap: 8 }),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {COMPLIANCE.map((item) => (
                <div
                  key={item.titleKey}
                  className={cm.cn(
                    cm.bgColor('surface-container-lowest'),
                    cm.sp('p', 8),
                    cm.cornerRadius('xl'),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.gap(4),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.h(12),
                      cm.w(12),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary-fixed', 30),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textColor('primary'),
                      cm.sp('mb', 2),
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'), 'fill-icon')}
                    >
                      {item.icon}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.fontFamily('headline'),
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(item.titleKey, {}, { defaultValue: item.titleDefault })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.textSize('sm'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(item.bodyKey, {}, { defaultValue: item.bodyDefault })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section
          id="features"
          className={cm.cn(
            cm.sp('py', 24),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 10),
            cm.bgColor('surface-container-low'),
            cm.scrollMargin(20, 'top'),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'))}>
            <h2
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('4xl'),
                cm.fontWeight('black'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.sp('mb', 16),
              )}
            >
              {t('landing.featuresHeading', {}, { defaultValue: 'The moderation workbench' })}
            </h2>
            <div
              className={cm.cn(
                cm.grid({ cols: 1, gap: 6 }),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(3),
              )}
            >
              {FEATURES.map((feature) => (
                <article
                  key={feature.titleKey}
                  className={cm.cn(
                    cm.bgColor('surface-container-lowest'),
                    cm.sp('p', 8),
                    cm.cornerRadius('xl'),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.h('full'),
                    cm
                      .when({ on: 'hover' })
                      .shadow({ x: 0, y: 20, blur: 40, color: { rgb: [15, 23, 42], alpha: 0.04 } }),
                    cm.transition('shadow'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.sp('mb', 6),
                      cm.h(10),
                      cm.w(10),
                      cm.textColor('primary'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.bgColor('primary-fixed', 20),
                      cm.cornerRadius('lg'),
                    )}
                  >
                    <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
                      {feature.icon}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.fontFamily('headline'),
                      cm.textSize('lg'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                      cm.sp('mb', 2),
                    )}
                  >
                    {t(feature.titleKey, {}, { defaultValue: feature.titleDefault })}
                  </h3>
                  <p className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}>
                    {t(feature.bodyKey, {}, { defaultValue: feature.bodyDefault })}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Stats band */}
        <section
          id="stats"
          className={cm.cn(
            cm.sp('py', 20),
            cm.bgColor('navy'),
            cm.textColor('white'),
            cm.scrollMargin(20, 'top'),
          )}
        >
          <div
            className={cm.cn(
              cm.grid({ cols: 2, gap: 12 }),
              cm.when({ from: 'md' }).gridColumns(4),
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.when({ from: 'md' }).sp('px', 10),
              cm.textAlign('center'),
              cm.when({ from: 'md' }).textAlign('left'),
            )}
          >
            {STATS.map((stat) => (
              <div key={stat.value}>
                <p
                  className={cm.cn(
                    cm.fontFamily('headline'),
                    cm.textSize('4xl'),
                    cm.when({ from: 'lg' }).textSize('5xl'),
                    cm.fontWeight('black'),
                    cm.letterSpacing('tight'),
                    cm.sp('mb', 2),
                    cm.textColor('indigo-accent'),
                    cm.tabularNumbers,
                  )}
                >
                  {stat.value}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.fontWeight('semibold'),
                    cm.textColor('navy-muted'),
                  )}
                >
                  {t(stat.labelKey, {}, { defaultValue: stat.defaultLabel })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Testimonial */}
        <section
          className={cm.cn(
            cm.sp('py', 32),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 10),
            cm.bgColor('surface-container-lowest'),
          )}
        >
          <div className={cm.cn(cm.maxW('4xl'), cm.sp('mx', 'auto'), cm.textAlign('center'))}>
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.iconGlyphFont,
                'icon-6xl',
                cm.textColor('primary-fixed'),
                cm.sp('mb', 8),
                cm.opacity(50),
                'fill-icon',
              )}
            >
              format_quote
            </span>
            <h2
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('medium'),
                cm.lineHeight('tight'),
                cm.textColor('on-surface'),
                cm.sp('mb', 12),
              )}
            >
              {t(
                'landing.testimonial.quote',
                {},
                {
                  defaultValue:
                    'Sift transformed our Trust & Safety operations. What used to take a team of fifty hours now happens in real-time. The AI doesn’t just block bad content; it provides nuanced context that makes our human reviewers exponentially more effective.',
                },
              )}
            </h2>
            <div className={cm.cn(cm.flex({ direction: 'col', align: 'center' }), cm.gap(4))}>
              <div
                className={cm.cn(
                  cm.w(16),
                  cm.h(16),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary-fixed', 30),
                  cm.textColor('primary'),
                  cm.fontFamily('headline'),
                  cm.fontWeight('bold'),
                  cm.textSize('xl'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                )}
                aria-hidden="true"
              >
                SJ
              </div>
              <div>
                <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                  {t('landing.testimonial.name', {}, { defaultValue: 'Sarah Jenkins' })}
                </p>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'landing.testimonial.role',
                    {},
                    { defaultValue: 'Global Head of Trust & Safety, StreamNet' },
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* CTA band */}
        <section
          className={cm.cn(
            cm.sp('py', 24),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary-container'),
            cm.gradientTo('primary'),
            cm.textColor('white'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ justify: 'between', align: 'center' }),
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.when({ from: 'md' }).sp('px', 10),
              cm.flexDirection('col'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.gap(10),
            )}
          >
            <h2
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('black'),
                cm.letterSpacing('tight'),
                cm.maxW('2xl'),
                cm.textAlign('center'),
                cm.when({ from: 'md' }).textAlign('left'),
              )}
            >
              {t('landing.cta.heading', {}, { defaultValue: 'Ready to cut review time in half?' })}
            </h2>
            <div
              className={cm.cn(
                cm.flex({}),
                cm.flexDirection('col'),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.gap(4),
                cm.flexShrink(0),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.bgColor('white'),
                  cm.textColor('primary'),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.cornerRadius('lg'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                  cm.shadow({ x: 0, y: 20, blur: 40, color: { rgb: [15, 23, 42], alpha: 0.2 } }),
                  cm.textAlign('center'),
                )}
              >
                {t('landing.nav.requestDemo', {}, { defaultValue: 'Request Demo' })}
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.bgColor('transparent'),
                  cm.borderWidth(),
                  cm.borderColor('white', undefined, 30),
                  cm.textColor('white'),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.cornerRadius('lg'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.when({ on: 'hover' }).bgColor('white', 10),
                  cm.transition('colors'),
                  cm.textAlign('center'),
                )}
              >
                {t('landing.cta.secondary', {}, { defaultValue: 'Talk to sales' })}
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer — dark navy */}
      <footer
        className={cm.cn(
          cm.w('full'),
          cm.sp('py', 20),
          cm.bgColor('navy'),
          cm.textSize('xs'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.fontWeight('semibold'),
        )}
      >
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 12 }),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 10),
          )}
        >
          <div className={cm.cn(cm.when({ from: 'md' }).columnSpan(2))}>
            <div className={cm.cn(cm.sp('mb', 6))}>
              <BrandWordmark as="span" invert footer size="sm" />
            </div>
            <p
              className={cm.cn(
                cm.textColor('navy-faint'),
                cm.textTransform('normal'),
                cm.letterSpacing('normal'),
                cm.textSize('sm'),
                cm.maxW('sm'),
                cm.sp('mb', 6),
              )}
            >
              {t(
                'landing.footer.copyright',
                { year: new Date().getFullYear(), appName: APP_NAME },
                {
                  defaultValue: `© ${new Date().getFullYear()} ${APP_NAME}. The Digital Curator. All rights reserved.`,
                },
              )}
            </p>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(4))}>
            <Link
              to="/about"
              className={cm.cn(
                cm.textColor('navy-faint'),
                cm.when({ on: 'hover' }).textColor('indigo-accent'),
                cm.transition('colors'),
              )}
            >
              {t('about.eyebrow', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textColor('navy-faint'),
                cm.when({ on: 'hover' }).textColor('indigo-accent'),
                cm.transition('colors'),
              )}
            >
              {t('pricing.title', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(4))}>
            <Link
              to="/terms"
              className={cm.cn(
                cm.textColor('navy-faint'),
                cm.when({ on: 'hover' }).textColor('indigo-accent'),
                cm.transition('colors'),
              )}
            >
              {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.textColor('navy-faint'),
                cm.when({ on: 'hover' }).textColor('indigo-accent'),
                cm.transition('colors'),
              )}
            >
              {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
            </Link>
            <span
              className={cm.cn(
                cm.textColor('navy-faint'),
                cm.textTransform('normal'),
                cm.letterSpacing('normal'),
              )}
            >
              {t('landing.footer.tag', {}, { defaultValue: 'Built with' })}{' '}
              <a
                href="https://molecule.dev"
                target="_blank"
                rel="noopener noreferrer"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.textColor('navy-faint'),
                )}
              >
                Molecule.dev
              </a>
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
