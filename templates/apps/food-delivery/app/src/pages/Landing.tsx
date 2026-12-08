import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURED_CUISINES = [
  {
    key: 'sushi',
    name: 'Sakura Sushi',
    cuisine: 'Japanese',
    rating: 4.8,
    eta: '25–35',
    icon: 'ramen_dining',
    gradient: 'food-grad-sushi',
    freeDelivery: true,
    fee: '$0.00',
  },
  {
    key: 'italian',
    name: 'Bella Italia',
    cuisine: 'Italian',
    rating: 4.7,
    eta: '30–40',
    icon: 'restaurant',
    gradient: 'food-grad-italian',
    freeDelivery: false,
    fee: '$2.99',
  },
  {
    key: 'indian',
    name: 'Spice Route',
    cuisine: 'Indian',
    rating: 4.6,
    eta: '20–30',
    icon: 'ramen_dining',
    gradient: 'food-grad-indian',
    freeDelivery: false,
    fee: '$1.49',
  },
] as const

// Icon names must be members of the fleet SUBSET icon font
// (scripts/subset-flagship-icon-fonts.mjs breadth-ranked top-350) — long-tail
// names only render via the async runtime healer and flash raw text on first paint.
const CATEGORIES = [
  { key: 'pizza', label: 'Pizza', icon: 'restaurant' },
  { key: 'burgers', label: 'Burgers', icon: 'lunch_dining' },
  { key: 'sushi', label: 'Sushi', icon: 'ramen_dining' },
  { key: 'tacos', label: 'Tacos', icon: 'lunch_dining' },
  { key: 'ramen', label: 'Ramen', icon: 'ramen_dining' },
  { key: 'salads', label: 'Salads', icon: 'eco' },
  { key: 'desserts', label: 'Desserts', icon: 'local_cafe' },
  { key: 'healthy', label: 'Healthy', icon: 'restaurant' },
] as const

const STEPS = [
  {
    key: 'browse',
    icon: 'storefront',
    defaultTitle: 'Browse',
    defaultBody: 'Find restaurants and dishes you love.',
  },
  {
    key: 'order',
    icon: 'shopping_bag',
    defaultTitle: 'Order',
    defaultBody: 'Pay securely and track your order in real time.',
  },
  {
    key: 'enjoy',
    icon: 'restaurant',
    defaultTitle: 'Enjoy',
    defaultBody: 'Receive your meal hot at your door.',
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const year = new Date().getFullYear()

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
          cm.bgColor('surface', 95),
          cm.backdropBlur('md'),
          cm.shadow({ x: 0, y: 2, blur: 15, spread: -3, color: { rgb: [0, 0, 0], alpha: 0.07 } }),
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
          <BrandWordmark />
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/restaurants"
                data-mol-id="landing-nav-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('full'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.transition('colors'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  data-mol-id="landing-nav-sign-in"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="landing-nav-get-started"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('full'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.transition('colors'),
                  )}
                >
                  {t('common.getStarted', {}, { defaultValue: 'Get started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — brand gradient band, DM Sans display headline, address pill */}
        <section
          className={cm.cn('landing-hero-grad', cm.position('relative'), cm.overflow('hidden'))}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.position('relative'),
              cm.zIndex(10),
              cm.sp('py', 20),
            )}
          >
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(2),
                cm.gap(12),
                cm.alignItems('center'),
              )}
            >
              <div className={cm.spaceBetween(8, 'vertical')}>
                <div className={cm.spaceBetween(4, 'vertical')}>
                  <h1
                    className={cm.cn(
                      cm.textSize('5xl'),
                      cm.when({ from: 'md' }).textSize({ px: 56 }),
                      cm.lineHeight({ ratio: 1.1 }),
                      cm.fontWeight('black'),
                      cm.letterSpacing('tight'),
                      cm.textColor('white'),
                      cm.fontFamily('headline'),
                    )}
                  >
                    {t(
                      'landing.heroTitle',
                      { tagline: APP_TAGLINE },
                      { defaultValue: '{{tagline}}' },
                    )}
                  </h1>
                  <p
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.when({ from: 'md' }).textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('white', 95),
                      cm.maxW('md'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(
                      'landing.heroSubtitle',
                      {},
                      {
                        defaultValue:
                          'Order from hundreds of local restaurants. Track every bite from kitchen to door. Hot, fresh, fast.',
                      },
                    )}
                  </p>
                </div>

                {/* Address pill → restaurant browsing */}
                <div
                  className={cm.cn(
                    cm.bgColor('surface'),
                    cm.sp('p', 2),
                    cm.cornerRadius('full'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.shadow('2xl'),
                    cm.h(16),
                    cm.w('full'),
                    cm.maxW({ px: 500 }),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('primary'),
                      cm.sp('pl', 4),
                      cm.sp('pr', 2),
                    )}
                    aria-hidden="true"
                  >
                    location_on
                  </span>
                  <input
                    type="text"
                    aria-label={t(
                      'landing.addressPlaceholder',
                      {},
                      { defaultValue: 'Enter delivery address' },
                    )}
                    placeholder={t(
                      'landing.addressPlaceholder',
                      {},
                      { defaultValue: 'Enter delivery address' },
                    )}
                    className={cm.cn(
                      cm.flexFactor(1),
                      cm.minW(0),
                      cm.bgColor('transparent'),
                      cm.borderStyle('none'),
                      cm.outline('none'),
                      cm.textColor('on-surface'),
                      cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                      cm.fontWeight('medium'),
                      cm.h('full'),
                    )}
                  />
                  <Link
                    to="/restaurants"
                    data-mol-id="landing-hero-find-food"
                    className={cm.cn(
                      cm.bgColor('success'),
                      cm.textColor('white'),
                      cm.sp('px', 6),
                      cm.when({ from: 'md' }).sp('px', 8),
                      cm.h('full'),
                      cm.cornerRadius('full'),
                      cm.fontWeight('semibold'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.when({ on: 'hover' }).opacity(90),
                      cm.transition('opacity'),
                      cm.flexShrink(0),
                    )}
                  >
                    {t('landing.findFood', {}, { defaultValue: 'Find food' })}
                  </Link>
                </div>

                {/* Trust chips */}
                <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
                  <span
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('white', 95),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      restaurant
                    </span>
                    {t('landing.trust.restaurants', {}, { defaultValue: '500+ local restaurants' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.w(1),
                      cm.h(1),
                      cm.bgColor('white', 50),
                      cm.cornerRadius('full'),
                    )}
                    aria-hidden="true"
                  />
                  <span
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('white', 95),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      timer
                    </span>
                    {t('landing.trust.avgDelivery', {}, { defaultValue: '25 min avg delivery' })}
                  </span>
                </div>
              </div>

              {/* Sample restaurant hero card */}
              <div
                className={cm.cn(cm.display('hidden'), cm.when({ from: 'lg' }).display('block'))}
              >
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.overflow('hidden'),
                    cm.cornerRadius({ rem: 2 }),
                    cm.textColor('white'),
                    cm.shadow('2xl'),
                    cm.shadowColor('black', 30),
                  )}
                  style={{ backgroundColor: 'var(--color-hero-mid)', minHeight: '420px' }}
                >
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('right', -16),
                      cm.offset('bottom', -16),
                      cm.w(56),
                      cm.h(56),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface', 15),
                      cm.blur('3xl'),
                    )}
                    aria-hidden="true"
                  />
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('right', 12),
                      cm.offset('top', 16),
                      cm.w(32),
                      cm.h(32),
                      cm.cornerRadius('full'),
                      cm.borderWidth(4),
                      cm.borderColor('surface', undefined, 20),
                    )}
                    aria-hidden="true"
                  />
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('right', 20),
                      cm.offset('top', 32),
                      cm.w(20),
                      cm.h(20),
                      cm.cornerRadius('full'),
                      cm.borderWidth(2),
                      cm.borderColor('surface', undefined, 30),
                    )}
                    aria-hidden="true"
                  />

                  <div
                    className={cm.cn(
                      cm.position('relative'),
                      cm.zIndex(10),
                      cm.sp('p', 7),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.justifyContent('between'),
                      cm.minH({ px: 420 }),
                    )}
                  >
                    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <span
                        className={cm.cn(
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.gap(1),
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 11 }),
                          cm.fontWeight('bold'),
                          cm.bgColor('surface', 95),
                          cm.textColor('on-surface'),
                          cm.backdropBlur('md'),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                          aria-hidden="true"
                        >
                          location_on
                        </span>
                        {t('landing.sample.deliverTo', {}, { defaultValue: 'Home · 215 Elm' })}
                      </span>
                      <span
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.bgColor('surface', 95),
                          cm.textColor('on-surface'),
                          cm.backdropBlur('md'),
                        )}
                      >
                        {t('landing.sample.openNow', {}, { defaultValue: 'Open now' })}
                      </span>
                    </div>

                    <div
                      className={cm.cn(
                        cm.bgColor('surface'),
                        cm.textColor('on-surface'),
                        cm.cornerRadius('2xl'),
                        cm.sp('p', 4),
                        cm.sp('my', 4),
                        cm.shadow('2xl'),
                        cm.shadowColor('black', 20),
                      )}
                    >
                      <div className={cm.flex({ align: 'start', gap: 'md' })}>
                        <div
                          className={cm.cn(
                            cm.w(16),
                            cm.h(16),
                            cm.cornerRadius('xl'),
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.justifyContent('center'),
                            cm.flexShrink(0),
                            'food-grad-sushi',
                          )}
                          aria-hidden="true"
                        >
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textSize('3xl'),
                              cm.textColor('white'),
                            )}
                          >
                            ramen_dining
                          </span>
                        </div>
                        <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                          <p
                            className={cm.cn(
                              cm.textSize({ px: 10 }),
                              cm.fontWeight('bold'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('widest'),
                              cm.textColor('on-surface-variant'),
                            )}
                          >
                            {t('landing.sample.cuisine', {}, { defaultValue: 'Japanese' })}
                          </p>
                          <h3
                            className={cm.cn(
                              cm.textSize('base'),
                              cm.fontWeight('extrabold'),
                              cm.letterSpacing('tight'),
                            )}
                          >
                            {t('landing.sample.restaurant', {}, { defaultValue: 'Sakura Sushi' })}
                          </h3>
                          <div
                            className={cm.cn(
                              cm.display('flex'),
                              cm.alignItems('center'),
                              cm.gap(2),
                              cm.sp('mt', 1),
                              cm.textSize({ px: 11 }),
                              cm.textColor('on-surface-variant'),
                            )}
                          >
                            <span
                              className={cm.cn(
                                cm.display('inline-flex'),
                                cm.alignItems('center'),
                                cm.gap(0.5),
                              )}
                            >
                              <span
                                className={cm.cn(
                                  cm.iconGlyphFont,
                                  cm.textSize({ px: 12 }),
                                  cm.textColor('warning'),
                                )}
                                aria-hidden="true"
                              >
                                star
                              </span>
                              <span className={cm.cn(cm.fontWeight('semibold'), cm.tabularNumbers)}>
                                4.8
                              </span>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {t('landing.sample.eta', {}, { defaultValue: '25–35 min' })}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className={cm.cn(cm.textColor('success'), cm.fontWeight('bold'))}>
                              {t('landing.sample.freeDelivery', {}, { defaultValue: 'Free' })}
                            </span>
                          </div>
                        </div>
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
                          aria-hidden="true"
                        >
                          favorite
                        </span>
                      </div>
                    </div>

                    <div>
                      <p
                        className={cm.cn(
                          cm.textSize({ px: 11 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('white'),
                        )}
                      >
                        {t('landing.sample.trending', {}, { defaultValue: 'Trending tonight' })}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('2xl'),
                          cm.fontWeight('extrabold'),
                          cm.sp('mt', 1),
                        )}
                      >
                        {t(
                          'landing.sample.delivering',
                          { count: 142 },
                          { defaultValue: '{{count}} restaurants delivering' },
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Category pill strip */}
        <section
          className={cm.cn(
            cm.bgColor({ var: '--color-landing-band' }),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 6))}>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.overflow('auto', 'x'),
                cm.gap(4),
                cm.sp('pb', 2),
              )}
            >
              {CATEGORIES.map((c, i) => (
                <Link
                  key={c.key}
                  to={`/restaurants?cuisine=${encodeURIComponent(c.key)}`}
                  data-mol-id={`landing-category-${c.key}`}
                  className={
                    cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.sp('px', 5),
                      cm.sp('py', 2.5),
                      cm.cornerRadius('full'),
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.whiteSpace('nowrap'),
                      cm.flexShrink(0),
                      cm.transition('colors'),
                    ) +
                    ' ' +
                    (i === 0
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                      : cm.cn(
                          cm.bgColor('surface'),
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).bgColor('surface-hover'),
                          cm.shadow('sm'),
                        ))
                  }
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                    {c.icon}
                  </span>
                  {t(`landing.category.${c.key}`, {}, { defaultValue: c.label })}
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Popular near you */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 16))}>
          <div
            className={cm.cn(
              cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }),
              cm.sp('mb', 8),
            )}
          >
            <div>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.fontFamily('headline'),
                )}
              >
                {t('landing.featuredHeading', {}, { defaultValue: "Tonight's favorites" })}
              </h2>
              <p className={cm.cn(cm.textColor('on-surface-variant'), cm.sp('mt', 1))}>
                {t(
                  'landing.featuredSubheading',
                  {},
                  { defaultValue: 'Highly rated local favorites.' },
                )}
              </p>
            </div>
            <Link
              to="/restaurants"
              data-mol-id="landing-view-all"
              className={cm.cn(
                cm.textColor({ var: '--mol-color-primary-dark' }),
                cm.fontWeight('semibold'),
                cm.when({ on: 'hover' }).opacity(80),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(1),
                'group',
              )}
            >
              {t('landing.viewAll', {}, { defaultValue: 'View all' })}
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('sm'),
                  cm.when({ group: 'hover' }).translateX(1),
                  cm.transition('transform'),
                )}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            {FEATURED_CUISINES.map((r) => (
              <div
                key={r.key}
                className={cm.cn(
                  cm.cornerRadius('2xl'),
                  cm.overflow('hidden'),
                  cm.bgColor('surface'),
                  cm.shadow({
                    x: 0,
                    y: 4,
                    blur: 20,
                    spread: -2,
                    color: { rgb: [0, 0, 0], alpha: 0.05 },
                  }),
                  cm.when({ on: 'hover' }).shadow('xl'),
                  cm.when({ on: 'hover' }).translateY(-1),
                  cm.transition('all'),
                  'group',
                )}
              >
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.aspectRatio([16, 9]),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                  aria-hidden="true"
                >
                  <span className={[cm.position('absolute'), cm.inset(0), r.gradient].join(' ')} />
                  <span
                    className={cm.cn(
                      cm.position('relative'),
                      cm.iconGlyphFont,
                      cm.textSize({ px: 80 }),
                      cm.textColor('white', 40),
                      cm.when({ group: 'hover' }).scale(110),
                      cm.transition('transform'),
                    )}
                  >
                    {r.icon}
                  </span>
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 4),
                      cm.offset('right', 4),
                      cm.bgColor('surface', 90),
                      cm.backdropBlur('sm'),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.cornerRadius('full'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.shadow('sm'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 14 }),
                        cm.textColor('primary'),
                      )}
                      aria-hidden="true"
                    >
                      schedule
                    </span>
                    <span className={cm.tabularNumbers}>{r.eta} min</span>
                  </span>
                </div>
                <div className={cm.sp('p', 5)}>
                  <div className={cm.flex({ align: 'start', justify: 'between', gap: 'sm' })}>
                    <h3
                      className={cm.cn(
                        cm.textSize('xl'),
                        cm.fontWeight('bold'),
                        cm.letterSpacing('tight'),
                        cm.fontFamily('headline'),
                        cm.when({ group: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                      )}
                    >
                      {t(`landing.featured.${r.key}.name`, {}, { defaultValue: r.name })}
                    </h3>
                    <span
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.bgColor('surface-container'),
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.cornerRadius('lg'),
                        cm.flexShrink(0),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize({ px: 14 }),
                          cm.textColor('warning'),
                          cm.sp('mr', 1),
                        )}
                      >
                        star
                      </span>
                      <span
                        className={cm.cn(
                          cm.fontWeight('semibold'),
                          cm.textSize('sm'),
                          cm.tabularNumbers,
                        )}
                      >
                        {r.rating.toFixed(1)}
                      </span>
                    </span>
                  </div>
                  <p
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.sp('mt', 2),
                    )}
                  >
                    {r.cuisine}
                    <span className={cm.sp('mx', 2)} aria-hidden="true">
                      •
                    </span>
                    {r.freeDelivery ? (
                      <span className={cm.cn(cm.textColor('success'), cm.fontWeight('semibold'))}>
                        {t('landing.card.freeDelivery', {}, { defaultValue: 'Free delivery' })}
                      </span>
                    ) : (
                      <span className={cm.tabularNumbers}>
                        {t('landing.card.fee', { price: r.fee }, { defaultValue: '{{price}} fee' })}
                      </span>
                    )}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Limited-time offer banner */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('mb', 16))}>
          <div
            className={cm.cn(
              'landing-offer-grad',
              cm.cornerRadius({ rem: 2 }),
              cm.sp('p', 10),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
              cm.overflow('hidden'),
              cm.position('relative'),
              cm.shadow('lg'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 0),
                cm.offset('right', 0),
                cm.w(64),
                cm.h(64),
                cm.bgColor('primary', 10),
                cm.cornerRadius('full'),
                cm.blur('3xl'),
                cm.translateY('-1/2'),
                cm.translateX('1/3'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.maxW('lg'),
                cm.sp('mb', 8),
                cm.when({ from: 'md' }).sp('mb', 0),
              )}
            >
              <span
                className={cm.cn(
                  cm.display('inline-block'),
                  cm.bgColor({ var: '--color-primary-deep' }),
                  cm.textColor('white'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.sp('mb', 4),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t('landing.offer.chip', {}, { defaultValue: 'Limited time' })}
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('black'),
                  cm.lineHeight('tight'),
                  cm.fontFamily('headline'),
                )}
              >
                {t('landing.offer.heading', {}, { defaultValue: 'Save 20% on your first order' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('medium'),
                  cm.sp('mt', 4),
                  cm.sp('mb', 8),
                )}
              >
                {t(
                  'landing.offer.body',
                  { app: APP_NAME },
                  {
                    defaultValue:
                      'Use the code below at checkout to claim your discount on participating local spots.',
                  },
                )}
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textColor('on-primary-container'),
                    cm.bgColor('surface'),
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.cornerRadius('default'),
                    cm.tabularNumbers,
                    cm.sp('ml', 2),
                    cm.whiteSpace('nowrap'),
                  )}
                >
                  CHARIOT20
                </span>
              </p>
              <Link
                to="/signup"
                data-mol-id="landing-offer-cta"
                className={cm.cn(
                  cm.display('inline-block'),
                  cm.bgColor('success'),
                  cm.textColor('white'),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.cornerRadius('full'),
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.shadow('md'),
                )}
              >
                {t('landing.offer.cta', {}, { defaultValue: 'Claim offer' })}
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.w(64),
                cm.h(64),
                cm.cornerRadius('full'),
                'food-grad-italian',
                cm.shadow('2xl'),
                cm.borderWidth(8),
                cm.borderColor('surface'),
                cm.rotate(-6),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.flexShrink(0),
              )}
              aria-hidden="true"
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 96 }),
                  cm.textColor('white', 50),
                )}
              >
                shopping_bag
              </span>
            </div>
          </div>
        </section>

        {/* How it works — circular step bubbles with connector line */}
        <section className={cm.bgColor({ var: '--color-landing-band' })}>
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.textAlign('center'),
            )}
          >
            <h2
              className={cm.cn(
                cm.sp('mb', 16),
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.fontFamily('headline'),
              )}
            >
              {t(
                'landing.stepsHeading',
                { appName: APP_NAME },
                { defaultValue: 'How {{appName}} delivers' },
              )}
            </h2>
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.maxW('5xl'),
                cm.sp('mx', 'auto'),
                cm.position('relative'),
              )}
            >
              <div
                className={cm.cn(
                  cm.display('hidden'),
                  cm.when({ from: 'md' }).display('block'),
                  cm.position('absolute'),
                  cm.offset('top', 12),
                  cm.offset('left', { percent: 16 }),
                  cm.offset('right', { percent: 16 }),
                  cm.h(0.5),
                  cm.bgColor('primary', 20),
                )}
                aria-hidden="true"
              />
              {STEPS.map((s, i) => (
                <div
                  key={s.key}
                  className={cm.cn(
                    cm.position('relative'),
                    cm.zIndex(10),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.alignItems('center'),
                    'group',
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(24),
                      cm.h(24),
                      cm.bgColor('surface'),
                      cm.cornerRadius('full'),
                      cm.shadow({
                        x: 0,
                        y: 4,
                        blur: 20,
                        spread: -2,
                        color: { rgb: [0, 0, 0], alpha: 0.05 },
                      }),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.sp('mb', 6),
                      cm.when({ group: 'hover' }).translateY(-2),
                      cm.transition('transform'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('4xl'),
                        cm.textColor('primary'),
                        cm.position('relative'),
                        cm.zIndex(10),
                      )}
                      aria-hidden="true"
                    >
                      {s.icon}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 3),
                      cm.fontFamily('headline'),
                    )}
                  >
                    {i + 1}.{' '}
                    {t(`landing.step.${s.key}.title`, {}, { defaultValue: s.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.fontWeight('medium'),
                      cm.maxW('xs'),
                    )}
                  >
                    {t(`landing.step.${s.key}.body`, {}, { defaultValue: s.defaultBody })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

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
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 4),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Hot, fresh, fast.' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('on-surface-variant'),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 8),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                { defaultValue: 'Free delivery on your first order. No subscription required.' },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-footer-cta"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.fontWeight('semibold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('full'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.transition('colors'),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Order now' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.bgColor({ var: '--color-footer-bg' }),
          cm.cornerRadius({ rem: 2 }, 'top'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.justifyContent('between'),
            cm.alignItems('center'),
            cm.gap(6),
          )}
        >
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(2),
              cm.alignItems('center'),
              cm.when({ from: 'md' }).alignItems('start'),
            )}
          >
            <BrandWordmark as="span" size="sm" footer withTagline />
          </div>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.textAlign('center'),
            )}
          >
            {t(
              'common.copyrightAllRightsReserved',
              { year, app: APP_NAME },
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
        </div>
      </footer>
    </div>
  )
}
