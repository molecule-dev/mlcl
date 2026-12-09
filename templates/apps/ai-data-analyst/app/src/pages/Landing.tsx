import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { InsightHeroCard } from '../components/InsightHeroCard.js'
import { KpiTileGrid } from '../components/KpiTileGrid.js'
import { PublicFooter } from '../components/PublicFooter.js'
import { SafeLink } from '../components/SafeLink.js'

const FEATURES = [
  {
    key: 'nlquery',
    icon: 'mic',
    defaultTitle: 'Ask in plain English',
    defaultBody:
      '“Show top 10 customers by Q3 revenue” returns a chart, a table, and the SQL that ran.',
  },
  {
    key: 'autocharts',
    icon: 'auto_graph',
    defaultTitle: 'Charts that pick themselves',
    defaultBody:
      'Bar, line, scatter, heatmap — {{appName}} picks the right encoding for each query and tunes the axes.',
  },
  {
    key: 'insights',
    icon: 'auto_awesome',
    defaultTitle: 'AI-noticed anomalies',
    defaultBody:
      'Drift, outlier, and correlation alerts surface as cards in your feed — not buried in dashboards.',
  },
  {
    key: 'lineage',
    icon: 'account_tree',
    defaultTitle: 'Defensible lineage',
    defaultBody:
      'Every chart traces back through every transform to the original CSV row. Always reproducible.',
  },
] as const

const SAMPLE_KPIS = [
  {
    key: 'queries',
    label: 'Queries this month',
    value: '184',
    delta_pct: 12.4,
    sparkline: [12, 14, 18, 21, 28, 24, 32, 28],
  },
  {
    key: 'datasets',
    label: 'Active datasets',
    value: '12',
    delta_pct: 0.0,
    sparkline: [10, 11, 11, 11, 12, 12, 12, 12],
  },
  {
    key: 'insights',
    label: 'Insights surfaced',
    value: '42',
    delta_pct: 18.2,
    sparkline: [4, 6, 8, 12, 18, 24, 32, 42],
  },
  {
    key: 'shared',
    label: 'Shared reports',
    value: '8',
    delta_pct: 4.0,
    sparkline: [2, 3, 4, 4, 6, 6, 7, 8],
  },
]

const SAMPLE_HERO_SPARK = [4, 6, 8, 12, 18, 24, 32, 42]

const PROOF_POINTS = [
  { key: 'queries', icon: 'query_stats', defaultLabel: 'Million queries answered' },
  { key: 'datasets', icon: 'database', defaultLabel: 'Datasets indexed' },
  { key: 'teams', icon: 'groups', defaultLabel: 'Analytics teams onboard' },
  { key: 'lineage', icon: 'account_tree', defaultLabel: 'Lineage on every chart' },
  { key: 'soc2', icon: 'verified_user', defaultLabel: 'SOC 2 type II audited' },
  { key: 'export', icon: 'download', defaultLabel: 'One-click CSV export' },
] as const

/* Placeholder customer wordmarks for the social-proof band (per the Stitch
   design — typographic stand-ins, grayscale + dimmed). */
const PROOF_LOGOS = [
  {
    name: 'ACME CORP',
    get className() {
      return getClassMap().cn(
        getClassMap().fontWeight('extrabold'),
        getClassMap().letterSpacing('tighter'),
      )
    },
  },
  {
    name: 'Globex',
    get className() {
      return getClassMap().cn(
        getClassMap().fontWeight('bold'),
        getClassMap().letterSpacing('widest'),
        getClassMap().textTransform('uppercase'),
      )
    },
  },
  {
    name: 'Soylent',
    get className() {
      return getClassMap().cn(
        getClassMap().fontWeight('medium'),
        getClassMap().letterSpacing('tight'),
      )
    },
  },
  {
    name: 'Initech',
    get className() {
      return getClassMap().cn(getClassMap().fontWeight('bold'), getClassMap().italic)
    },
  },
  {
    name: 'Umbrella',
    get className() {
      return getClassMap().cn(
        getClassMap().fontWeight('extrabold'),
        getClassMap().textTransform('uppercase'),
      )
    },
  },
  {
    name: 'Stark Ind.',
    get className() {
      return getClassMap().cn(
        getClassMap().fontWeight('bold'),
        getClassMap().letterSpacing('tighter'),
      )
    },
  },
] as const

/* Hero mock chart — region bars mirroring the Stitch design (APAC highlighted). */
const HERO_BARS = [
  { region: 'NA', heightPct: 40, highlighted: false, value: '$1.2M' },
  { region: 'EMEA', heightPct: 60, highlighted: false, value: '$1.8M' },
  { region: 'APAC', heightPct: 90, highlighted: true, value: '$2.7M' },
  { region: 'LATAM', heightPct: 30, highlighted: false, value: '$0.9M' },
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
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.backdropBlur('md'),
          cm.bgColor('surface-container-lowest', 80),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
            cm.h(20),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.mxAuto,
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 8 }))}>
            <SafeLink to="/" className={cm.cn(cm.flexShrink(0))} aria-label={APP_NAME}>
              <BrandWordmark as="span" size="lg" />
            </SafeLink>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 6 }), cm.hiddenBelow('md'))}>
              <a
                href="#features"
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.features', {}, { defaultValue: 'Product' })}
              </a>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </Link>
              <SafeLink
                to="/about"
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.about', {}, { defaultValue: 'Docs' })}
              </SafeLink>
            </div>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="landing-nav-dashboard"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.cornerRadius('md'),
                  cm.letterSpacing('tight'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.when({ on: 'hover' }).shadowColor('primary', 20),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
                <span
                  className={cm.cn('material-symbols-outlined', cm.textSize('base'))}
                  aria-hidden="true"
                >
                  arrow_forward
                </span>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                    cm.letterSpacing('tight'),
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
                    cm.flex({ align: 'center', gap: 1 }),
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                    cm.cornerRadius('md'),
                    cm.letterSpacing('tight'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-container'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.when({ on: 'hover' }).shadowColor('primary', 20),
                    cm.when({ on: 'active' }).scale(95),
                    cm.transition('all'),
                  )}
                >
                  {t('landing.nav.tryFree', {}, { defaultValue: 'Get Started' })}
                  <span
                    className={cm.cn('material-symbols-outlined', cm.textSize('base'))}
                    aria-hidden="true"
                  >
                    arrow_forward
                  </span>
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — left copy + right sample-query visual, blurred blob behind */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
            cm.sp('pt', 16),
            cm.sp('pb', 24),
            cm.mxAuto,
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', '1/2'),
              cm.offset('left', '1/2'),
              cm.translateX('-1/2'),
              cm.translateY('-1/2'),
              cm.w({ px: 800 }),
              cm.h({ px: 800 }),
              cm.cornerRadius('full'),
              cm.blur('3xl'),
              cm.pointerEvents('none'),
              cm.zIndex(-10),
              cm.gradientDirection('tr'),
              cm.gradientFrom('primary', 5),
              cm.gradientTo('secondary', 10),
            )}
          />
          <div
            className={cm.cn(
              cm.grid({ cols: 2, gap: 8 }),
              cm.when({ from: 'lg' }).gap(16),
              cm.when({ from: 'lg' }).alignItems('center'),
            )}
          >
            <div className={cm.cn(cm.maxW('2xl'))}>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 4),
                  cm.sp('py', 1),
                  cm.roundedFull,
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.bgColor('secondary', 10),
                  cm.textColor('secondary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('mb', 6),
                  cm.display('inline-flex'),
                )}
              >
                <span
                  className={cm.cn('material-symbols-outlined', cm.textSize('sm'))}
                  aria-hidden="true"
                >
                  bolt
                </span>
                {t(
                  'landing.hero.eyebrow',
                  {},
                  { defaultValue: 'AI Data Analyst · for product & ops teams' },
                )}
              </span>
              <h1
                className={cm.cn(
                  cm.fontWeight('extrabold'),
                  cm.fontFamily('headline'),
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize({ px: 64 }),
                  cm.fontWeight('black'),
                  cm.lineHeight({ ratio: 1.1 }),
                  cm.letterSpacing({ em: -0.02 }),
                  cm.textColor('on-surface'),
                  cm.sp('mb', 6),
                )}
              >
                {t(
                  'landing.hero.title',
                  { tagline: APP_TAGLINE },
                  { defaultValue: '{{tagline}}.' },
                )}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                  cm.sp('mb', 10),
                )}
              >
                {t(
                  'landing.hero.subtitle',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'Upload a dataset, ask questions in plain English, get the right chart back. {{appName}} handles the SQL, the schema discovery, and the lineage — so analysts can ship 10× faster.',
                  },
                )}
              </p>
              <div className={cm.cn(cm.flex({ wrap: 'wrap', align: 'center', gap: 4 }))}>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 2 }),
                    cm.sp('px', 8),
                    cm.sp('py', 3),
                    cm.fontWeight('medium'),
                    cm.textSize('base'),
                    cm.cornerRadius('md'),
                    cm.letterSpacing('tight'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-container'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.when({ on: 'hover' }).shadowColor('primary', 20),
                    cm.when({ on: 'active' }).scale(95),
                    cm.transition('all'),
                  )}
                >
                  <span
                    className={cm.cn('material-symbols-outlined', cm.textSize('lg'))}
                    aria-hidden="true"
                  >
                    auto_awesome
                  </span>
                  {t(
                    'landing.hero.primaryCta',
                    { appName: APP_NAME },
                    { defaultValue: 'Try {{appName}} free for 14 days' },
                  )}
                </Link>
                <a
                  href="#preview"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 2 }),
                    cm.sp('px', 8),
                    cm.sp('py', 3),
                    cm.fontWeight('medium'),
                    cm.textSize('base'),
                    cm.cornerRadius('md'),
                    cm.letterSpacing('tight'),
                    cm.bgColor('surface-container-high'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).bgColor('surface-variant'),
                    cm.when({ on: 'active' }).scale(95),
                    cm.transition('all'),
                  )}
                >
                  <span
                    className={cm.cn('material-symbols-outlined', cm.textSize('lg'))}
                    aria-hidden="true"
                  >
                    play_circle
                  </span>
                  {t('landing.hero.secondaryCta', {}, { defaultValue: 'Watch demo' })}
                </a>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', wrap: 'wrap', gap: 3 }),
                  cm.sp('mt', 6),
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'center', gap: 1 }))}>
                  <span
                    className={cm.cn(
                      'material-symbols-outlined',
                      cm.textSize('sm'),
                      cm.textColor('success'),
                    )}
                    aria-hidden="true"
                  >
                    check_circle
                  </span>
                  {t('landing.hero.trust1', {}, { defaultValue: 'No credit card' })}
                </div>
                <span className={cm.opacity(30)}>·</span>
                <div className={cm.cn(cm.flex({ align: 'center', gap: 1 }))}>
                  <span
                    className={cm.cn(
                      'material-symbols-outlined',
                      cm.textSize('sm'),
                      cm.textColor('success'),
                    )}
                    aria-hidden="true"
                  >
                    check_circle
                  </span>
                  {t('landing.hero.trust2', {}, { defaultValue: 'SOC 2 type II' })}
                </div>
                <span className={cm.opacity(30)}>·</span>
                <div className={cm.cn(cm.flex({ align: 'center', gap: 1 }))}>
                  <span
                    className={cm.cn(
                      'material-symbols-outlined',
                      cm.textSize('sm'),
                      cm.textColor('success'),
                    )}
                    aria-hidden="true"
                  >
                    check_circle
                  </span>
                  {t('landing.hero.trust3', {}, { defaultValue: 'Lineage on every chart' })}
                </div>
              </div>
            </div>

            {/* Sample query + chart mock — the Stitch hero visual */}
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.sp('mt', 4),
                cm.when({ from: 'lg' }).sp('mt', 0),
              )}
            >
              <div
                data-mol-id="hero-query-preview"
                className={cm.cn(
                  cm.position('relative'),
                  cm.zIndex(10),
                  cm.translateX(4),
                  cm.translateY(4),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 25),
                  cm.sp('p', 6),
                  cm.shadow({ x: 0, y: 12, blur: 40, color: { rgb: [25, 28, 30], alpha: 0.06 } }),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 3 }),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('lg'),
                    cm.sp('p', 4),
                    cm.sp('mb', 6),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('secondary'),
                      cm.textSize('lg'),
                    )}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                    aria-hidden="true"
                  >
                    bolt
                  </span>
                  <span
                    className={cm.cn(
                      cm.fontWeight('medium'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(
                      'landing.hero.sampleQuery',
                      {},
                      { defaultValue: 'Show me revenue by region last quarter' },
                    )}
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 25),
                    cm.cornerRadius('lg'),
                    cm.sp('p', 6),
                    cm.bgColor('surface-container-lowest'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 1 }),
                      cm.position('absolute'),
                      cm.offset('top', -3),
                      cm.offset('right', -3),
                      cm.bgColor('secondary', 15),
                      cm.textColor('secondary'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.cornerRadius('full'),
                      cm.backdropBlur('md'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                      aria-hidden="true"
                    >
                      auto_awesome
                    </span>
                    AI
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ justify: 'between', align: 'start' }),
                      cm.sp('mb', 6),
                    )}
                  >
                    <div>
                      <h3
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing({ em: 0.05 }),
                          cm.textColor('on-surface-variant'),
                          cm.sp('mb', 1),
                        )}
                      >
                        {t('landing.hero.chartTitle', {}, { defaultValue: 'Q3 Revenue' })}
                      </h3>
                      <div
                        className={cm.cn(
                          cm.textSize('3xl'),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface'),
                          cm.fontWeight('bold'),
                          cm.tabularNumbers,
                        )}
                      >
                        $4.2M
                      </div>
                    </div>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 1 }),
                        cm.bgColor('surface-container-low'),
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.cornerRadius('md'),
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.textColor('secondary'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                        aria-hidden="true"
                      >
                        trending_up
                      </span>
                      +12%
                    </div>
                  </div>
                  <div
                    className={cm.cn(cm.flex({ align: 'end', gap: 4 }), cm.h(32), cm.sp('mt', 4))}
                  >
                    {HERO_BARS.map((bar) => (
                      <div
                        key={bar.region}
                        className={cm.cn(
                          cm.w('full'),
                          cm.position('relative'),
                          cm.cornerRadius('sm', 'top'),
                          bar.highlighted
                            ? cm.cn(
                                cm.gradientDirection('t'),
                                cm.gradientFrom('primary-container'),
                                cm.gradientTo('primary'),
                                cm.shadow('sm'),
                              )
                            : cm.bgColor('surface-container-high'),
                        )}
                        style={{ height: `${bar.heightPct}%` }}
                      >
                        {bar.highlighted ? (
                          <span
                            className={cm.cn(
                              cm.position('absolute'),
                              cm.offset('bottom', 'full'),
                              cm.offset('left', '1/2'),
                              cm.translateX('-1/2'),
                              cm.sp('mb', 2),
                              cm.bgColor('inverse-surface'),
                              cm.textColor('inverse-on-surface'),
                              cm.textSize('xs'),
                              cm.sp('py', 1),
                              cm.sp('px', 2),
                              cm.cornerRadius('default'),
                              cm.whiteSpace('nowrap'),
                              cm.fontFamily('mono'),
                            )}
                          >
                            {bar.value}
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ justify: 'between' }),
                      cm.sp('mt', 3),
                      cm.textSize('xs'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {HERO_BARS.map((bar) => (
                      <span
                        key={bar.region}
                        className={bar.highlighted ? cm.textColor('primary') : undefined}
                      >
                        {bar.region}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              {/* Offset decorative backing card */}
              <div
                aria-hidden="true"
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', 0),
                  cm.offset('left', 0),
                  cm.w('full'),
                  cm.h('full'),
                  cm.bgColor('surface-container-high'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.zIndex(-10),
                  cm.translateX(8),
                  cm.translateY(8),
                  cm.opacity(50),
                )}
              />
            </div>
          </div>
        </section>

        {/* Sample dashboard preview — mirrors the auth'd hero card */}
        <section
          id="preview"
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('pb', 16),
            cm.mxAuto,
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 5 }))}>
            <InsightHeroCard
              label={t(
                'landing.preview.label',
                {},
                { defaultValue: 'Insights surfaced this month' },
              )}
              value="42"
              deltaPct={18.2}
              sparkline={SAMPLE_HERO_SPARK}
              ctaLabel={t('landing.preview.cta', {}, { defaultValue: 'Try a query' })}
              ctaTo="/signup"
            />
            <KpiTileGrid tiles={SAMPLE_KPIS} />
          </div>
        </section>

        {/* Social-proof band — logo row over the proof-point strip */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 20),
            cm.bgColor('surface-container-low', 50),
            cm.sp('py', 12),
            cm.sp('px', 6),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.textCenter)}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 8),
              )}
            >
              {t(
                'landing.proof.heading',
                {},
                { defaultValue: 'Built for serious analytics teams' },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ wrap: 'wrap', justify: 'center', gap: 8 }),
                cm.opacity(70),
                cm.grayscale(),
                cm.sp('mb', 8),
              )}
            >
              {PROOF_LOGOS.map((logo) => (
                <span
                  key={logo.name}
                  className={cm.cn(cm.textSize('xl'), logo.className, cm.textColor('on-surface'))}
                >
                  {logo.name}
                </span>
              ))}
            </div>
            <div
              className={cm.cn(
                cm.flex({ wrap: 'wrap', justify: 'center', align: 'center', gap: 6 }),
                cm.textColor('on-surface-variant'),
                cm.opacity(80),
              )}
            >
              {PROOF_POINTS.map((p) => (
                <span
                  key={p.key}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 2 }),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                  )}
                >
                  <span
                    className={cm.cn(
                      'material-symbols-outlined',
                      cm.textSize('base'),
                      cm.textColor('primary'),
                    )}
                    aria-hidden="true"
                  >
                    {p.icon}
                  </span>
                  {t(`landing.proof.${p.key}`, {}, { defaultValue: p.defaultLabel })}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Features quad */}
        <section
          id="features"
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.mxAuto,
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <div
            className={cm.cn(
              cm.textCenter,
              cm.maxW('2xl'),
              cm.mxAuto,
              cm.sp('mb', 12),
              cm.flex({ direction: 'col', gap: 3 }),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.22 }),
                cm.textColor('primary'),
              )}
            >
              {t(
                'landing.features.eyebrow',
                { appName: APP_NAME },
                { defaultValue: 'How {{appName}} works' },
              )}
            </span>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('bold'),
                cm.fontFamily('headline'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'landing.features.heading',
                {},
                { defaultValue: 'Drop a CSV. Ask a question. Get the answer.' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.features.subhead',
                {},
                {
                  defaultValue:
                    'No SQL required. No dashboard sprawl. Every answer is a chart, a table, and the SQL that ran — exportable in one click.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 5 }),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {FEATURES.map((f) => (
              <article
                key={f.key}
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 3 }),
                  cm.sp('p', 6),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                  cm.transition('all'),
                  cm.duration(200),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary'),
                  )}
                >
                  <span
                    className={cm.cn('material-symbols-outlined', cm.textSize('xl'))}
                    aria-hidden="true"
                  >
                    {f.icon}
                  </span>
                </span>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.fontFamily('headline'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                    cm.lineHeight('snug'),
                  )}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.lineHeight('relaxed'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    `landing.feature.${f.key}.body`,
                    { appName: APP_NAME },
                    { defaultValue: f.defaultBody },
                  )}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Closing CTA band */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.mxAuto,
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 5 }),
              cm.textCenter,
              cm.sp('p', 12),
              cm.cornerRadius('xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.textColor('on-primary'),
              cm.shadow({ x: 0, y: 24, blur: 60, color: { rgb: [53, 37, 205], alpha: 0.25 } }),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', -24),
                cm.offset('right', -24),
                cm.w(72),
                cm.h(72),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 10),
                cm.blur('3xl'),
              )}
            />
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', -24),
                cm.offset('left', -24),
                cm.w(72),
                cm.h(72),
                cm.cornerRadius('full'),
                cm.bgColor('secondary', 30),
                cm.blur('3xl'),
              )}
            />
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.lineHeight('tight'),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              {t(
                'landing.closing.heading',
                {},
                { defaultValue: 'Stop building dashboards. Start asking questions.' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('on-primary', 80),
                cm.maxW('xl'),
                cm.lineHeight('relaxed'),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              {t(
                'landing.closing.subhead',
                {},
                {
                  defaultValue:
                    'Free for 14 days. Bring one CSV, get your first three insights in under five minutes.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.textSize('base'),
                cm.cornerRadius('md'),
                cm.bgColor('surface'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('surface', 90),
                cm.transition('colors'),
                cm.shadow('sm'),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              <span
                className={cm.cn('material-symbols-outlined', cm.textSize('lg'))}
                aria-hidden="true"
              >
                auto_awesome
              </span>
              {t(
                'landing.closing.cta',
                { appName: APP_NAME },
                { defaultValue: 'Try {{appName}} free' },
              )}
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  )
}

export default Landing
