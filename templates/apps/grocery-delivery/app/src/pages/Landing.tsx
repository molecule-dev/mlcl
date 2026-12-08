import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { BushelHero } from '../components/BushelHero.js'
import { FeaturedProductsGrid } from '../components/FeaturedProductsGrid.js'

const FEATURED_CATEGORIES = [
  { key: 'produce', defaultLabel: 'Produce', icon: 'eco' },
  { key: 'dairy', defaultLabel: 'Dairy & eggs', icon: 'icecream' },
  { key: 'bakery', defaultLabel: 'Bakery', icon: 'bakery_dining' },
  { key: 'meat', defaultLabel: 'Meat & seafood', icon: 'set_meal' },
  { key: 'pantry', defaultLabel: 'Pantry', icon: 'kitchen' },
  { key: 'frozen', defaultLabel: 'Frozen', icon: 'ac_unit' },
  { key: 'beverages', defaultLabel: 'Beverages', icon: 'local_drink' },
  { key: 'household', defaultLabel: 'Household', icon: 'cleaning_services' },
] as const

const STEPS = [
  {
    key: 'shop',
    icon: 'storefront',
    defaultTitle: 'Shop',
    defaultBody: 'Browse thousands of fresh items from local stores.',
  },
  {
    key: 'pick',
    icon: 'event',
    defaultTitle: 'Pick a slot',
    defaultBody: 'Choose a same-day or scheduled delivery window.',
  },
  {
    key: 'enjoy',
    icon: 'home',
    defaultTitle: 'Unpack',
    defaultBody: 'Your shopper hand-picks and delivers in hours.',
  },
] as const

const SAMPLE_PRODUCTS = [
  {
    id: 'p-1',
    name: 'Hass Avocados',
    brand: 'Bushel Farms',
    category: 'produce',
    size: '4 ct',
    price_cents: 599,
    badges: ['organic', 'local'] as const,
  },
  {
    id: 'p-2',
    name: 'Sourdough Boule',
    brand: 'Hearth Bakery',
    category: 'bakery',
    size: '24 oz',
    price_cents: 649,
    badges: ['new'] as const,
  },
  {
    id: 'p-3',
    name: 'Whole Milk',
    brand: 'Pasture Dairy',
    category: 'dairy',
    size: '1 gal',
    price_cents: 549,
    badges: ['local'] as const,
  },
  {
    id: 'p-4',
    name: 'Free-Range Eggs',
    brand: 'Fjord Farms',
    category: 'dairy',
    size: '12 ct',
    price_cents: 699,
    badges: ['organic'] as const,
  },
]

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
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
        )}
        style={{ background: 'color-mix(in srgb, var(--color-surface) 85%, transparent)' }}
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
          <BrandWordmark />
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/shop"
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.textColor('white'),
                  cm.cornerRadius('full'),
                  cm.shadow('md'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.transition('shadow'),
                )}
                style={{
                  background:
                    'linear-gradient(135deg, var(--color-gradient-mid), var(--color-gradient-end))',
                }}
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
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.textColor('white'),
                    cm.cornerRadius('full'),
                    cm.shadow('md'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.transition('shadow'),
                  )}
                  style={{
                    background:
                      'linear-gradient(135deg, var(--color-gradient-mid), var(--color-gradient-end))',
                  }}
                >
                  {t('common.getStarted', {}, { defaultValue: 'Get started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main
        className={cm.cn(
          cm.maxW('7xl'),
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.mxAuto,
          cm.spaceBetween(16, 'vertical'),
        )}
      >
        {/* Hero — left copy + ZIP gate, right live-bushel preview (design split) */}
        <section
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.gap(12),
            cm.alignItems('center'),
          )}
        >
          <div className={cm.spaceBetween(8, 'vertical')}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary-dark'),
                cm.sp('mb', 1),
              )}
            >
              {t('landing.eyebrow', {}, { defaultValue: 'Same-day grocery delivery' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
                cm.textColor('on-surface'),
                '[font-family:var(--font-headline)]',
              )}
            >
              {t('landing.heroTitle', {}, { defaultValue: 'Freshness at your door, in hours.' })}
            </h1>
            <p className={cm.cn(cm.textSize('lg'), cm.textMuted, cm.maxW('lg'))}>
              {t(
                'landing.heroSubtitle',
                {},
                {
                  defaultValue:
                    'Schedule weekly deliveries with smart reorder of staples and live driver tracking.',
                },
              )}
            </p>
            {/* ZIP gate → store browsing */}
            <div
              className={cm.cn(
                cm.flex({ align: 'stretch', gap: 'sm' }),
                cm.flexDirection('col'),
                cm.when({ from: 'sm' }).flexDirection('row'),
              )}
            >
              <div className={cm.cn(cm.position('relative'), cm.flexGrow(), cm.maxW('sm'))}>
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.position('absolute'),
                    cm.offset('left', 4),
                    cm.offset('top', '1/2'),
                    cm.translateY('-1/2'),
                    cm.textColor('on-surface-variant'),
                  )}
                  aria-hidden="true"
                >
                  location_on
                </span>
                <input
                  type="text"
                  aria-label={t(
                    'landing.zipPlaceholder',
                    {},
                    { defaultValue: 'Enter your ZIP code' },
                  )}
                  placeholder={t(
                    'landing.zipPlaceholder',
                    {},
                    { defaultValue: 'Enter your ZIP code' },
                  )}
                  className={cm.cn(
                    cm.w('full'),
                    cm.h('full'),
                    cm.sp('pl', 12),
                    cm.sp('pr', 4),
                    cm.sp('py', 4),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.bgColor('surface'),
                    cm.shadow('sm'),
                    cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                    cm.textSize('base'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                  )}
                />
              </div>
              <Link
                to="/shop"
                data-mol-id="landing-hero-see-options"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.fontWeight('medium'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'hover' }).bgColor('primary-dark'),
                  cm.transition('colors'),
                  cm.shadow('sm'),
                  cm.flexShrink(0),
                )}
              >
                {t('landing.seeDeliveryOptions', {}, { defaultValue: 'See delivery options' })}
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                cm.sp('pt', 4),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant', undefined, 40),
              )}
            >
              {[
                { icon: 'storefront', key: 'localStores', default: 'Local stores' },
                { icon: 'verified', key: 'freshness', default: '100% freshness' },
                { icon: 'local_shipping', key: 'sameDay', default: 'Same-day' },
              ].map((chip) => (
                <span key={chip.key} className={cm.flex({ align: 'center', gap: 'xs' })}>
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('primary'),
                      cm.textSize({ px: 20 }),
                    )}
                    aria-hidden="true"
                  >
                    {chip.icon}
                  </span>
                  <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                    {t(`landing.trust.${chip.key}`, {}, { defaultValue: chip.default })}
                  </span>
                </span>
              ))}
            </div>
          </div>

          <BushelHero
            itemsInStock={4823}
            averageDeliveryMins="58"
            freshDealsCount={42}
            deliverToLabel="Springfield, OR"
            headlineKey="landing.previewHeadline"
            headlineDefault="Tonight's bushel: 4,800+ items, ready to deliver."
            subtitleKey="landing.previewSubtitle"
            subtitleDefault="Pick a slot and we'll have your essentials at the door before sunset."
            primaryCta={{
              to: '/signup',
              key: 'landing.previewCta',
              defaultLabel: 'Get started',
              icon: 'arrow_forward',
            }}
            secondaryCta={{
              to: '/shop',
              key: 'landing.previewSecondary',
              defaultLabel: 'Browse',
              icon: 'storefront',
            }}
          />
        </section>

        {/* Delivery promise strip (design: categoryBanner band) */}
        <section
          className={cm.cn(
            cm.sp('mx', -6),
            cm.bgColor({ var: '--color-promise-band' }),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 8))}>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(2),
                cm.when({ from: 'md' }).gridColumns(4),
                cm.gap(6),
                cm.textAlign('center'),
              )}
            >
              {[
                { icon: 'timer', key: 'promise60', default: 'Delivered in 60 min' },
                { icon: 'calendar_today', key: 'promiseSlots', default: 'Same-day slots' },
                { icon: 'thumb_up', key: 'promiseFresh', default: 'Fresh or refund' },
                { icon: 'local_mall', key: 'promiseFree', default: 'Free over $35' },
              ].map((p) => (
                <div
                  key={p.key}
                  className={cm.flex({ direction: 'col', align: 'center', gap: 'sm' })}
                >
                  <span
                    className={cm.cn(
                      cm.w(12),
                      cm.h(12),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textColor('primary'),
                      cm.shadow('sm'),
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">{p.icon}</span>
                  </span>
                  <span
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                      cm.fontFamily('headline'),
                    )}
                  >
                    {t(`landing.promise.${p.key}`, {}, { defaultValue: p.default })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section>
          <div
            className={cm.cn(
              cm.flex({ align: 'end', justify: 'between', wrap: 'wrap' }),
              cm.sp('mb', 6),
              cm.gap(3),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary-dark'),
                  cm.sp('mb', 1),
                )}
              >
                {t('landing.categoriesEyebrow', {}, { defaultValue: 'Aisles' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  '[font-family:var(--font-headline)]',
                )}
              >
                {t('landing.categoriesHeading', {}, { defaultValue: 'Shop by category' })}
              </h2>
            </div>
            <Link
              to="/shop"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textColor('primary-dark'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('common.viewAll', {}, { defaultValue: 'View all' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
          <div className={cm.grid({ cols: 4, gap: 'md' })}>
            {FEATURED_CATEGORIES.map((cat) => (
              <Link
                key={cat.key}
                to={`/shop?category=${cat.key}`}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('all'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('xl'),
                    cm.textColor('primary-dark'),
                  )}
                  style={{
                    background: 'color-mix(in srgb, var(--color-primary) 10%, transparent)',
                  }}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>{cat.icon}</span>
                </span>
                <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                  {t(`landing.category.${cat.key}`, {}, { defaultValue: cat.defaultLabel })}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <div className={cm.sp('mb', 6)}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary-dark'),
                cm.sp('mb', 1),
              )}
            >
              {t('landing.featuredEyebrow', {}, { defaultValue: "Editor's picks" })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                '[font-family:var(--font-headline)]',
              )}
            >
              {t('landing.featuredHeading', {}, { defaultValue: 'Fresh today' })}
            </h2>
          </div>
          <FeaturedProductsGrid products={SAMPLE_PRODUCTS} cols="2-3-4" />
        </section>

        <section
          className={cm.cn(
            cm.cornerRadius('3xl'),
            cm.sp('p', 10),
            cm.when({ from: 'lg' }).sp('p', 14),
            cm.bgColor('surface-container'),
          )}
        >
          <div className={cm.cn(cm.textAlign('center'), cm.sp('mb', 10))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary-dark'),
                cm.sp('mb', 2),
              )}
            >
              {t('landing.howEyebrow', {}, { defaultValue: 'Three steps' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                '[font-family:var(--font-headline)]',
              )}
            >
              {t(
                'landing.howItWorksHeading',
                { app: APP_NAME },
                { defaultValue: 'How {{app}} works' },
              )}
            </h2>
          </div>
          <div className={cm.grid({ cols: 3, gap: 'lg' })}>
            {STEPS.map((step, idx) => (
              <div
                key={step.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.position('relative'),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', -3),
                    cm.offset('left', -3),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.w(8),
                    cm.h(8),
                    cm.cornerRadius('full'),
                    cm.textColor('on-primary'),
                    cm.textSize('xs'),
                    cm.fontWeight('black'),
                    cm.shadow('md'),
                  )}
                  style={{ background: 'var(--color-primary)' }}
                >
                  {idx + 1}
                </span>
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('xl'),
                    cm.textColor('primary-dark'),
                    cm.sp('mb', 4),
                  )}
                  style={{
                    background: 'color-mix(in srgb, var(--color-primary) 10%, transparent)',
                  }}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>{step.icon}</span>
                </span>
                <h3
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.sp('mb', 2),
                  )}
                >
                  {t(`landing.step.${step.key}.title`, {}, { defaultValue: step.defaultTitle })}
                </h3>
                <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
                  {t(`landing.step.${step.key}.body`, {}, { defaultValue: step.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.cornerRadius({ rem: 2 }),
            cm.sp('p', 10),
            cm.when({ from: 'lg' }).sp('p', 14),
            cm.textAlign('center'),
            cm.textColor('white'),
            cm.shadow('xl'),
          )}
          style={{
            background:
              'linear-gradient(135deg, var(--color-gradient-start) 0%, var(--color-gradient-mid) 50%, var(--color-gradient-end) 100%)',
          }}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', -20),
              cm.offset('bottom', -20),
              cm.w(72),
              cm.h(72),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 15),
              cm.blur('3xl'),
              cm.pointerEvents('none'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('left', -20),
              cm.offset('top', -20),
              cm.w(56),
              cm.h(56),
              cm.cornerRadius('full'),
              cm.bgColor('lime-300', 30),
              cm.blur('3xl'),
              cm.pointerEvents('none'),
            )}
            aria-hidden="true"
          />
          <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 85),
                cm.sp('mb', 3),
              )}
            >
              {t('landing.ctaEyebrow', {}, { defaultValue: 'Ready when you are' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('black'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.ctaHeadline', {}, { defaultValue: 'Your first delivery is on us.' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.when({ from: 'md' }).textSize('lg'),
                cm.textColor('white', 90),
                cm.sp('mt', 4),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Sign up and skip the delivery fee on your first bushel — no minimum order.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('mt', 6),
                cm.sp('px', 8),
                cm.sp('py', 3.5),
                cm.fontWeight('bold'),
                cm.bgColor('surface'),
                cm.textColor('primary-dark'),
                cm.cornerRadius('full'),
                cm.shadow('lg'),
                cm.when({ on: 'hover' }).shadow('xl'),
                cm.transition('shadow'),
              )}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                add_shopping_cart
              </span>
              {t('landing.ctaButton', {}, { defaultValue: 'Claim your free delivery' })}
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.sp('py', 10),
          cm.textCenter,
          cm.textSize('sm'),
          cm.bgColor('surface-container'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <p>
          {t(
            'common.copyrightAllRightsReserved',
            { year: new Date().getFullYear(), app: APP_NAME },
            { defaultValue: '© {{year}} {{app}}. All rights reserved.' },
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
      </footer>
    </div>
  )
}
