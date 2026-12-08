import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { LandingFooter } from '../components/LandingFooter.js'
import { LandingNav } from '../components/LandingNav.js'
import { ProductPriceCard, type ProductPriceCardProduct } from '../components/ProductPriceCard.js'

/**
 * Landing — translated from reference/flagship-apps-designs/design-price-comparison-landing.html
 * ("Sift"): warm-paper precision-shopping identity. Centered hero with a
 * radial wash, a DM Sans "Never overpay again." headline, a pill search bar
 * with a gradient submit button (routes to /search), a verified-retailers
 * line, a "Trending Price Drops" card row, "The {{appName}} Methodology"
 * three medallions with a connecting rule, a "Built for Precision" bento
 * (price-history bars, smart-alert card, coverage, trust), a dark
 * inverse-surface stats band, and a rounded final-CTA card with a top
 * gradient bar and an email form that hands off to /signup.
 */

const DEMO_PRODUCTS: ProductPriceCardProduct[] = [
  {
    id: 'demo-001',
    name: 'Sony WH-1000XM5 Wireless Noise-Cancelling Headphones',
    brand: 'Sony',
    category: 'Headphones',
    best_price_cents: 32999,
    list_price_cents: 39999,
    retailer_count: 11,
    drop_pct: 18,
    in_stock: true,
  },
  {
    id: 'demo-002',
    name: 'Apple MacBook Air 13" M3 — 16GB / 512GB',
    brand: 'Apple',
    category: 'Laptops',
    best_price_cents: 119900,
    list_price_cents: 149900,
    retailer_count: 7,
    drop_pct: 20,
    in_stock: true,
  },
  {
    id: 'demo-003',
    name: 'Dyson V15 Detect Cordless Vacuum',
    brand: 'Dyson',
    category: 'Home',
    best_price_cents: 59999,
    list_price_cents: 74999,
    retailer_count: 9,
    drop_pct: 20,
    in_stock: true,
  },
  {
    id: 'demo-004',
    name: 'Nintendo Switch OLED — Neon Edition',
    brand: 'Nintendo',
    category: 'Gaming',
    best_price_cents: 31499,
    list_price_cents: 34999,
    retailer_count: 6,
    drop_pct: 10,
    in_stock: true,
  },
] as const

const METHODOLOGY = [
  {
    key: 'search',
    icon: 'manage_search',
    get tint() {
      return getClassMap().cn(
        getClassMap().bgColor('primary', 10),
        getClassMap().textColor('primary'),
      )
    },
    defaultBody:
      'Enter any product name or paste a URL. We immediately scan our database of millions of active listings.',
  },
  {
    key: 'compare',
    icon: 'compare_arrows',
    get tint() {
      return getClassMap().cn(
        getClassMap().bgColor('primary', 10),
        getClassMap().textColor('primary'),
      )
    },
    defaultBody:
      'We normalize prices, factoring in shipping costs and hidden fees to give you the true bottom-line comparison.',
  },
  {
    key: 'save',
    icon: 'savings',
    get tint() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary', 10),
        getClassMap().textColor('secondary'),
      )
    },
    defaultBody:
      'Buy instantly at the lowest price, or set a smart alert to be notified the second it drops further.',
  },
] as const

const STATS = [
  {
    key: 'products',
    value: '1.2M',
    label: 'Products tracked',
    get tint() {
      return getClassMap().textColor('primary-fixed-dim')
    },
  },
  {
    key: 'saved',
    value: '$42M',
    label: 'Saved this year',
    get tint() {
      return getClassMap().textColor('secondary-fixed-dim')
    },
  },
  {
    key: 'rating',
    value: '4.9',
    label: 'Avg rating',
    get tint() {
      return getClassMap().textColor('inverse-primary')
    },
  },
  {
    key: 'accuracy',
    value: '98%',
    label: 'Accuracy',
    get tint() {
      return getClassMap().textColor('tertiary-fixed-dim')
    },
  },
] as const

// Sparkline bars for the price-history card (design: six bars, last in green).
const HISTORY_BARS = [
  {
    get h() {
      return getClassMap().h({ percent: 40 })
    },
    get tint() {
      return getClassMap().bgColor('primary', 20)
    },
  },
  {
    get h() {
      return getClassMap().h({ percent: 60 })
    },
    get tint() {
      return getClassMap().bgColor('primary', 30)
    },
  },
  {
    get h() {
      return getClassMap().h({ percent: 80 })
    },
    get tint() {
      return getClassMap().bgColor('primary', 40)
    },
  },
  {
    get h() {
      return getClassMap().h({ percent: 30 })
    },
    get tint() {
      return getClassMap().bgColor('primary', 20)
    },
  },
  {
    get h() {
      return getClassMap().h({ percent: 90 })
    },
    get tint() {
      return getClassMap().bgColor('primary', 50)
    },
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [email, setEmail] = useState('')

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <LandingNav />

      <main>
        {/* Hero — centered, radial wash, pill search bar */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.sp('px', 6),
            cm.sp('py', 24),
            cm.when({ from: 'md' }).sp('py', 32),
          )}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.zIndex(-10),
              cm.gradientDirection('b'),
              cm.gradientFrom('surface-container-high', 40),
              cm.gradientVia('background'),
              cm.gradientTo('background'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('center'),
              cm.textAlign('center'),
            )}
          >
            <h1 className={cnHeroH1()} style={{ fontFamily: 'var(--font-headline)' }}>
              {t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' })}
            </h1>
            <p className={cnHeroSub()}>
              {t(
                'landing.heroSubtitle',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'The precision curator for savvy shoppers. {{appName}} monitors millions of products across thousands of retailers to ensure you always get the lowest price.',
                },
              )}
            </p>

            {/* Pill search bar */}
            <form
              className={cnSearchWrap()}
              onSubmit={(e) => {
                e.preventDefault()
                navigate(query.trim() ? `/search?q=${encodeURIComponent(query.trim())}` : '/deals')
              }}
            >
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(-1),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary', 20),
                  cm.gradientTo('tertiary', 20),
                  cm.cornerRadius('full'),
                  cm.blur(),
                  cm.opacity(0),
                  cm.when({ group: 'hover' }).opacity(100),
                  cm.transition(),
                  cm.duration(500),
                )}
                aria-hidden="true"
              />
              <div className={cnSearchBar()}>
                <span
                  className={cnSearchIcon()}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t(
                    'landing.searchPlaceholder',
                    {},
                    { defaultValue: 'Search for a product, brand, or URL...' },
                  )}
                  aria-label={t(
                    'landing.searchPlaceholder',
                    {},
                    { defaultValue: 'Search for a product, brand, or URL...' },
                  )}
                  className={cnSearchInput()}
                />
                <button type="submit" data-mol-id="hero-search" className={cnSearchButton()}>
                  {t('landing.searchButton', { app: APP_NAME }, { defaultValue: '{{app}} it' })}
                </button>
              </div>
            </form>

            <div className={cnVerifiedRow()}>
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('secondary'), cm.textSize('base'))}
                aria-hidden="true"
              >
                verified
              </span>
              {t(
                'landing.retailerProof',
                {},
                { defaultValue: 'Compared across 1,200+ retailers in real-time' },
              )}
            </div>
          </div>
        </section>

        {/* Trending price drops */}
        <section className={cm.cn(cm.sp('py', 16), cm.bgColor('surface-container-low', 50))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <div className={cm.cn(cm.flex({ justify: 'between', align: 'end' }), cm.sp('mb', 8))}>
              <div>
                <h2 className={cnH2()} style={{ fontFamily: 'var(--font-headline)' }}>
                  {t('landing.trendingHeading', {}, { defaultValue: 'Trending Price Drops' })}
                </h2>
                <p className={cnSub()}>
                  {t(
                    'landing.trendingSub',
                    {},
                    { defaultValue: 'Curated deals verified in the last hour.' },
                  )}
                </p>
              </div>
              <Link to="/deals" className={cnViewAll()}>
                {t('landing.viewAll', {}, { defaultValue: 'View all' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.grid({ gap: 'md' }),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(4),
              )}
            >
              {DEMO_PRODUCTS.map((product) => (
                <ProductPriceCard key={product.id} product={product} linked={false} />
              ))}
            </div>
          </div>
        </section>

        {/* Methodology — three medallions + connecting rule */}
        <section className={cnMethodSection()}>
          <div className={cnMethodHead()}>
            <h2 className={cnH2Big()} style={{ fontFamily: 'var(--font-headline)' }}>
              {t(
                'landing.methodologyHeading',
                { app: APP_NAME },
                { defaultValue: 'The {{app}} Methodology' },
              )}
            </h2>
            <p className={cnSub()}>
              {t(
                'landing.methodologySub',
                {},
                { defaultValue: 'Three steps to guarantee you never miss a price drop.' },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(12),
            )}
          >
            <div
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('block'),
                cm.position('absolute'),
                cm.offset('top', 12),
                cm.offset('left', '1/6'),
                cm.offset('right', '1/6'),
                cm.h('px'),
                cm.bgColor('surface-variant'),
                cm.opacity(50),
                cm.zIndex(0),
              )}
              aria-hidden="true"
            />
            {METHODOLOGY.map((step, i) => (
              <div
                key={step.key}
                className={cm.cn(
                  cm.position('relative'),
                  cm.zIndex(10),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.alignItems('center'),
                  cm.textAlign('center'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(24),
                    cm.h(24),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-lowest'),
                    cm.shadow({ x: 0, y: 8, blur: 32, color: { var: '--shadow-tint' } }),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.sp('mb', 6),
                  )}
                  aria-hidden="true"
                >
                  <div
                    className={cm.cn(
                      cm.w(16),
                      cm.h(16),
                      cm.cornerRadius('full'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      step.tint,
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      {step.icon}
                    </span>
                  </div>
                </div>
                <h3 className={cnH3()} style={{ fontFamily: 'var(--font-headline)' }}>
                  {t(
                    `landing.method.${step.key}.title`,
                    {},
                    {
                      defaultValue: `${i + 1}. ${step.key.charAt(0).toUpperCase()}${step.key.slice(1)}`,
                    },
                  )}
                </h3>
                <p className={cnBody()}>
                  {t(`landing.method.${step.key}.body`, {}, { defaultValue: step.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Built for precision bento */}
        <section className={cm.cn(cm.sp('py', 24), cm.bgColor('surface-container-low'))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <div className={cm.sp('mb', 12)}>
              <h2 className={cnH2Big()} style={{ fontFamily: 'var(--font-headline)' }}>
                {t('landing.precisionHeading', {}, { defaultValue: 'Built for Precision' })}
              </h2>
              <p className={cnSub()}>
                {t(
                  'landing.precisionSub',
                  {},
                  { defaultValue: 'Advanced tools disguised as a simple interface.' },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.gap(6),
              )}
            >
              {/* Historical price graphs */}
              <div className={cnBentoCard()}>
                <div className={cnBentoIcon()}>
                  <span className={'material-symbols-outlined'} aria-hidden="true">
                    monitoring
                  </span>
                </div>
                <h3 className={cnH3()} style={{ fontFamily: 'var(--font-headline)' }}>
                  {t(
                    'landing.precision.history.title',
                    {},
                    {
                      defaultValue: 'Historical Price Graphs',
                    },
                  )}
                </h3>
                <p className={cm.cn(cnBody(), cm.sp('mb', 6))}>
                  {t(
                    'landing.precision.history.body',
                    {},
                    {
                      defaultValue:
                        'Never buy at the peak. View up to 12 months of pricing history to understand if a "sale" is genuinely a deal or just a marketing tactic.',
                    },
                  )}
                </p>
                <div
                  className={cm.cn(
                    cm.h(32),
                    cm.bgColor('surface-container'),
                    cm.cornerRadius('lg'),
                    cm.position('relative'),
                    cm.overflow('hidden'),
                    cm.display('flex'),
                    cm.alignItems('end'),
                    cm.sp('px', 4),
                    cm.sp('pb', 4),
                  )}
                  aria-hidden="true"
                >
                  <div
                    className={cm.cn(
                      cm.w('full'),
                      cm.display('flex'),
                      cm.alignItems('end'),
                      cm.gap(1),
                      cm.h('full'),
                      cm.sp('pt', 8),
                    )}
                  >
                    {HISTORY_BARS.map((bar, i) => (
                      <div
                        key={i}
                        className={cm.cn(
                          cm.w('1/6'),
                          cm.cornerRadius('default', 'top'),
                          bar.h,
                          bar.tint,
                        )}
                      />
                    ))}
                    <div
                      className={cm.cn(
                        cm.w('1/6'),
                        cm.bgColor('secondary', 80),
                        cm.cornerRadius('default', 'top'),
                        cm.h({ percent: 20 }),
                        cm.position('relative'),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('top', -3),
                          cm.offset('left', '1/2'),
                          cm.translateX('-1/2'),
                          cm.w(2),
                          cm.h(2),
                          cm.cornerRadius('full'),
                          cm.bgColor('secondary'),
                        )}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Smart alerts */}
              <div className={cnBentoCard()}>
                <div className={cnBentoIcon()}>
                  <span className={'material-symbols-outlined'} aria-hidden="true">
                    notifications_active
                  </span>
                </div>
                <h3 className={cnH3()} style={{ fontFamily: 'var(--font-headline)' }}>
                  {t('landing.precision.alerts.title', {}, { defaultValue: 'Smart Alerts' })}
                </h3>
                <p className={cm.cn(cnBody(), cm.sp('mb', 6))}>
                  {t(
                    'landing.precision.alerts.body',
                    {},
                    {
                      defaultValue:
                        "Set target prices and walk away. We'll ping your inbox the moment the price hits your threshold.",
                    },
                  )}
                </p>
                <div
                  className={cm.cn(
                    cm.bgColor('surface-container'),
                    cm.cornerRadius('lg'),
                    cm.sp('p', 4),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(4),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-container-lowest'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.flexShrink(0),
                    )}
                    aria-hidden="true"
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textColor('tertiary'))}>mail</span>
                  </div>
                  <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                    <div className={cnAlertTitle()}>
                      {t(
                        'landing.precision.alerts.rowTitle',
                        {},
                        {
                          defaultValue: 'Target Reached: Sony WH-1000XM5',
                        },
                      )}
                    </div>
                    <div className={cnAlertSub()}>
                      {t(
                        'landing.precision.alerts.rowBody',
                        {},
                        {
                          defaultValue: 'Price dropped to $298 (Your target: $300)',
                        },
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Coverage */}
              <div className={cnBentoCard()}>
                <div className={cnBentoIcon()}>
                  <span className={'material-symbols-outlined'} aria-hidden="true">
                    travel_explore
                  </span>
                </div>
                <h3 className={cnH3()} style={{ fontFamily: 'var(--font-headline)' }}>
                  {t(
                    'landing.precision.coverage.title',
                    {},
                    {
                      defaultValue: 'Massive Retailer Coverage',
                    },
                  )}
                </h3>
                <p className={cnBody()}>
                  {t(
                    'landing.precision.coverage.body',
                    {},
                    {
                      defaultValue:
                        'We index over 1,200 verified retailers globally. From the massive marketplaces to niche specialist stores, we ensure no deal slips through the cracks.',
                    },
                  )}
                </p>
              </div>

              {/* Trust */}
              <div className={cnBentoCard()}>
                <div className={cnBentoIcon()}>
                  <span className={'material-symbols-outlined'} aria-hidden="true">
                    shield
                  </span>
                </div>
                <h3 className={cnH3()} style={{ fontFamily: 'var(--font-headline)' }}>
                  {t('landing.precision.trust.title', {}, { defaultValue: 'Trust Signals' })}
                </h3>
                <p className={cnBody()}>
                  {t(
                    'landing.precision.trust.body',
                    {},
                    {
                      defaultValue:
                        "Cheap isn't good if it's a scam. We aggregate seller ratings and highlight authorized dealers so you can buy with confidence.",
                    },
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Stats band */}
        <section
          className={cm.cn(
            cm.sp('py', 20),
            cm.bgColor('inverse-surface'),
            cm.textColor('inverse-on-surface'),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(2),
                cm.when({ from: 'md' }).gridColumns(4),
                cm.gap(8),
                cm.when({ from: 'md' }).divider('x'),
                cm.when({ from: 'md' }).dividerColor('inverse-on-surface', 10),
              )}
            >
              {STATS.map((stat) => (
                <div
                  key={stat.key}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.alignItems('center'),
                    cm.textAlign('center'),
                    cm.sp('px', 4),
                  )}
                >
                  <div
                    className={cnStatValue(stat.tint)}
                    style={{ fontFamily: 'var(--font-headline)' }}
                  >
                    {stat.value}
                  </div>
                  <div className={cnStatLabel()}>
                    {t(`landing.stat.${stat.key}`, {}, { defaultValue: stat.label })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA — white card, top gradient bar, email hand-off */}
        <section className={cnCtaSection()}>
          <div className={cnCtaCard()}>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 0),
                cm.offset('left', 0),
                cm.w('full'),
                cm.h(2),
                cm.gradientDirection('r'),
                cm.gradientFrom('primary-deep'),
                cm.gradientTo('primary'),
              )}
              aria-hidden="true"
            />
            <h2 className={cnH2Big()} style={{ fontFamily: 'var(--font-headline)' }}>
              {t('landing.ctaHeading', {}, { defaultValue: 'Stop overpaying today.' })}
            </h2>
            <p className={cnCtaSub()}>
              {t(
                'landing.ctaSubheading',
                {},
                {
                  defaultValue:
                    'Join 200,000+ savvy shoppers who get our weekly digest of the biggest verified price drops.',
                },
              )}
            </p>
            <form
              className={cnCtaForm()}
              onSubmit={(e) => {
                e.preventDefault()
                navigate('/signup')
              }}
            >
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t(
                  'landing.ctaEmailPlaceholder',
                  {},
                  {
                    defaultValue: 'Enter your email address',
                  },
                )}
                aria-label={t(
                  'landing.ctaEmailPlaceholder',
                  {},
                  {
                    defaultValue: 'Enter your email address',
                  },
                )}
                className={cnCtaInput()}
              />
              <button type="submit" data-mol-id="cta-signup" className={cnCtaButton()}>
                {t('landing.ctaButton', {}, { defaultValue: 'Subscribe Now' })}
              </button>
            </form>
            <p className={cnCtaNote()}>
              {t('landing.ctaNote', {}, { defaultValue: 'No spam. Unsubscribe anytime.' })}
            </p>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  )
}

/* — class strings (kept as named constants to stay under Tailwind's scanner) — */

const cnHeroH1 = () =>
  getClassMap().cn(
    getClassMap().textSize('5xl'),
    getClassMap().when({ from: 'md' }).textSize('7xl'),
    getClassMap().fontWeight('bold'),
    getClassMap().letterSpacing('tight'),
    getClassMap().textColor('on-surface'),
    getClassMap().sp('mb', 6),
    getClassMap().lineHeight('tight'),
  )
const cnHeroSub = () =>
  getClassMap().cn(
    getClassMap().textColor('on-surface-variant'),
    getClassMap().textSize('lg'),
    getClassMap().when({ from: 'md' }).textSize('xl'),
    getClassMap().maxW('2xl'),
    getClassMap().sp('mb', 12),
    getClassMap().lineHeight('relaxed'),
  )
const cnSearchWrap = () => 'w-full max-w-3xl relative group'
const cnSearchBar = () =>
  getClassMap().cn(
    getClassMap().position('relative'),
    getClassMap().bgColor('surface-container-lowest'),
    getClassMap().cornerRadius('full'),
    getClassMap().sp('p', 2),
    getClassMap().display('flex'),
    getClassMap().alignItems('center'),
    getClassMap().shadow({ x: 0, y: 8, blur: 32, color: { var: '--shadow-tint' } }),
    getClassMap().when({ on: 'focus-within' }).bgColor('surface-bright'),
    getClassMap().when({ on: 'focus-within' }).ring(2),
    getClassMap().when({ on: 'focus-within' }).ringColor('primary', 30),
    getClassMap().transition('all'),
  )
const cnSearchIcon = () => 'material-symbols-outlined text-primary ml-4 mr-2'
const cnSearchInput = () =>
  getClassMap().cn(
    getClassMap().flexFactor(1),
    getClassMap().minW(0),
    getClassMap().bgColor('transparent'),
    getClassMap().outline('none'),
    getClassMap().borderStyle('none'),
    getClassMap().textColor('on-background'),
    getClassMap().textSize('lg'),
    getClassMap().sp('py', 3),
    getClassMap().when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
  )
const cnSearchButton = () =>
  getClassMap().cn(
    getClassMap().gradientDirection('br'),
    getClassMap().gradientFrom('primary-deep'),
    getClassMap().gradientTo('primary'),
    getClassMap().textColor('on-primary'),
    getClassMap().sp('px', 6),
    getClassMap().when({ from: 'sm' }).sp('px', 8),
    getClassMap().sp('py', 3),
    getClassMap().cornerRadius('full'),
    getClassMap().fontWeight('medium'),
    getClassMap().when({ on: 'hover' }).shadow('md'),
    getClassMap().transition('shadow'),
    getClassMap().flexShrink(0),
  )
const cnVerifiedRow = () =>
  getClassMap().cn(
    getClassMap().sp('mt', 10),
    getClassMap().display('flex'),
    getClassMap().alignItems('center'),
    getClassMap().gap(2),
    getClassMap().textSize('sm'),
    getClassMap().textColor('on-surface-variant'),
    getClassMap().fontWeight('medium'),
  )
const cnH2 = () =>
  getClassMap().cn(
    getClassMap().textSize('2xl'),
    getClassMap().fontWeight('bold'),
    getClassMap().textColor('on-surface'),
  )
const cnH2Big = () =>
  getClassMap().cn(
    getClassMap().textSize('3xl'),
    getClassMap().when({ from: 'md' }).textSize('4xl'),
    getClassMap().fontWeight('bold'),
    getClassMap().textColor('on-surface'),
    getClassMap().sp('mb', 4),
  )
const cnSub = () =>
  getClassMap().cn(getClassMap().textColor('on-surface-variant'), getClassMap().sp('mt', 1))
const cnViewAll = () =>
  getClassMap().cn(
    getClassMap().textColor('tertiary'),
    getClassMap().fontWeight('medium'),
    getClassMap().when({ on: 'hover' }).textColor('primary'),
    getClassMap().transition('colors'),
    getClassMap().display('flex'),
    getClassMap().alignItems('center'),
    getClassMap().gap(1),
  )
const cnMethodSection = () =>
  getClassMap().cn(
    getClassMap().sp('py', 24),
    getClassMap().maxW('7xl'),
    getClassMap().sp('mx', 'auto'),
    getClassMap().sp('px', 6),
  )
const cnMethodHead = () =>
  getClassMap().cn(getClassMap().textAlign('center'), getClassMap().sp('mb', 16))
const cnH3 = () =>
  getClassMap().cn(
    getClassMap().textSize('xl'),
    getClassMap().fontWeight('bold'),
    getClassMap().textColor('on-surface'),
    getClassMap().sp('mb', 3),
  )
const cnBody = () =>
  getClassMap().cn(
    getClassMap().textColor('on-surface-variant'),
    getClassMap().lineHeight('relaxed'),
  )
const cnBentoCard = () =>
  getClassMap().cn(
    getClassMap().bgColor('surface-container-lowest'),
    getClassMap().cornerRadius('xl'),
    getClassMap().sp('p', 8),
    getClassMap().shadow({ x: 0, y: 4, blur: 24, color: { var: '--shadow-tint-soft' } }),
    getClassMap()
      .when({ on: 'hover' })
      .shadow({ x: 0, y: 8, blur: 32, color: { var: '--shadow-tint' } }),
    getClassMap().transition('shadow'),
    getClassMap().duration(300),
  )
const cnBentoIcon = () =>
  getClassMap().cn(
    getClassMap().w(12),
    getClassMap().h(12),
    getClassMap().cornerRadius('lg'),
    getClassMap().bgColor('surface-container'),
    getClassMap().display('flex'),
    getClassMap().alignItems('center'),
    getClassMap().justifyContent('center'),
    getClassMap().textColor('on-surface'),
    getClassMap().sp('mb', 6),
  )
const cnAlertTitle = () =>
  getClassMap().cn(
    getClassMap().textSize('sm'),
    getClassMap().fontWeight('bold'),
    getClassMap().textColor('on-surface'),
    getClassMap().textTruncate,
  )
const cnAlertSub = () =>
  getClassMap().cn(
    getClassMap().textSize('xs'),
    getClassMap().textColor('on-surface-variant'),
    getClassMap().sp('mt', 1),
    getClassMap().textTruncate,
  )
const cnStatValue = (tint: string) =>
  [
    getClassMap().textSize('4xl'),
    getClassMap().when({ from: 'md' }).textSize('5xl'),
    getClassMap().fontWeight('bold'),
    getClassMap().tabularNumbers,
    getClassMap().sp('mb', 2),
    tint,
  ].join(' ')
const cnStatLabel = () =>
  getClassMap().cn(
    getClassMap().textSize('sm'),
    getClassMap().textColor('inverse-on-surface', 70),
    getClassMap().fontWeight('medium'),
    getClassMap().letterSpacing('wide'),
    getClassMap().textTransform('uppercase'),
  )
const cnCtaSection = () => getClassMap().cn(getClassMap().sp('py', 32), getClassMap().sp('px', 6))
const cnCtaCard = () =>
  getClassMap().cn(
    getClassMap().maxW('3xl'),
    getClassMap().sp('mx', 'auto'),
    getClassMap().bgColor('surface-container-lowest'),
    getClassMap().cornerRadius('3xl'),
    getClassMap().sp('p', 10),
    getClassMap().when({ from: 'md' }).sp('p', 16),
    getClassMap().textAlign('center'),
    getClassMap().shadow({ x: 0, y: 8, blur: 32, color: { var: '--shadow-tint' } }),
    getClassMap().position('relative'),
    getClassMap().overflow('hidden'),
  )
const cnCtaSub = () =>
  getClassMap().cn(
    getClassMap().textColor('on-surface-variant'),
    getClassMap().sp('mb', 10),
    getClassMap().textSize('lg'),
  )
const cnCtaForm = () =>
  getClassMap().cn(
    getClassMap().display('flex'),
    getClassMap().flexDirection('col'),
    getClassMap().when({ from: 'sm' }).flexDirection('row'),
    getClassMap().gap(4),
    getClassMap().maxW('xl'),
    getClassMap().sp('mx', 'auto'),
  )
const cnCtaInput = () =>
  getClassMap().cn(
    getClassMap().flexFactor(1),
    getClassMap().minW(0),
    getClassMap().bgColor('surface-container-highest'),
    getClassMap().cornerRadius('xl'),
    getClassMap().sp('px', 6),
    getClassMap().sp('py', 4),
    getClassMap().textColor('on-surface'),
    getClassMap().outline('none'),
    getClassMap().when({ on: 'focus' }).ring(2),
    getClassMap().when({ on: 'focus' }).ringColor('primary', 50),
    getClassMap().transition('shadow'),
  )
const cnCtaButton = () =>
  getClassMap().cn(
    getClassMap().gradientDirection('br'),
    getClassMap().gradientFrom('primary-deep'),
    getClassMap().gradientTo('primary'),
    getClassMap().textColor('on-primary'),
    getClassMap().sp('px', 8),
    getClassMap().sp('py', 4),
    getClassMap().cornerRadius('xl'),
    getClassMap().fontWeight('bold'),
    getClassMap().when({ on: 'hover' }).shadow('lg'),
    getClassMap().when({ on: 'hover' }).shadowColor('primary', 20),
    getClassMap().transition('all'),
    getClassMap().when({ on: 'active' }).scale(95),
    getClassMap().whiteSpace('nowrap'),
  )
const cnCtaNote = () =>
  getClassMap().cn(
    getClassMap().textSize('xs'),
    getClassMap().textColor('on-surface-variant'),
    getClassMap().sp('mt', 4),
  )

export default Landing
