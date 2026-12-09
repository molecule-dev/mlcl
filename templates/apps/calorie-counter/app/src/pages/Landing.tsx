import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { SafeLink } from '../components/SafeLink.js'

interface FeatureCard {
  icon: string
  titleKey: string
  defaultTitle: string
  bodyKey: string
  defaultBody: string
}

const FEATURES: FeatureCard[] = [
  {
    icon: 'pie_chart',
    titleKey: 'nosh.landing.features.macros.title',
    defaultTitle: 'Macro tracking',
    bodyKey: 'nosh.landing.features.macros.body',
    defaultBody: 'Balance protein, carbs, and fat automatically.',
  },
  {
    icon: 'barcode_scanner',
    titleKey: 'nosh.landing.features.barcode.title',
    defaultTitle: 'Barcode scanner',
    bodyKey: 'nosh.landing.features.barcode.body',
    defaultBody: 'Scan over 3 million products instantly.',
  },
  {
    icon: 'blender',
    titleKey: 'nosh.landing.features.recipes.title',
    defaultTitle: 'Recipe builder',
    bodyKey: 'nosh.landing.features.recipes.body',
    defaultBody: 'Save your favorite meals for quick logging.',
  },
]

const CATEGORIES: { emoji: string; key: string; defaultLabel: string; tone: string }[] = [
  {
    emoji: '🍳',
    key: 'breakfast',
    defaultLabel: 'Breakfast',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('orange-50'),
        getClassMap().borderColor('orange-100'),
        getClassMap().textColor('orange-800'),
      )
    },
  },
  {
    emoji: '🥗',
    key: 'lunch',
    defaultLabel: 'Lunch',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-container'),
        getClassMap().borderColor('primary', undefined, 20),
        getClassMap().textColor('on-primary-container'),
      )
    },
  },
  {
    emoji: '🍝',
    key: 'dinner',
    defaultLabel: 'Dinner',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('indigo-50'),
        getClassMap().borderColor('indigo-100'),
        getClassMap().textColor('indigo-800'),
      )
    },
  },
  {
    emoji: '🥨',
    key: 'snacks',
    defaultLabel: 'Snacks',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('pink-50'),
        getClassMap().borderColor('pink-100'),
        getClassMap().textColor('pink-800'),
      )
    },
  },
  {
    emoji: '🥤',
    key: 'drinks',
    defaultLabel: 'Drinks',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('blue-50'),
        getClassMap().borderColor('blue-100'),
        getClassMap().textColor('blue-800'),
      )
    },
  },
  {
    emoji: '🍎',
    key: 'fruit',
    defaultLabel: 'Fruit',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('success-light'),
        getClassMap().borderColor('green-100'),
        getClassMap().textColor('success'),
      )
    },
  },
  {
    emoji: '🥦',
    key: 'vegetables',
    defaultLabel: 'Vegetables',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('emerald-50'),
        getClassMap().borderColor('emerald-100'),
        getClassMap().textColor('emerald-800'),
      )
    },
  },
  {
    emoji: '🍗',
    key: 'protein',
    defaultLabel: 'Protein',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('purple-50'),
        getClassMap().borderColor('purple-100'),
        getClassMap().textColor('purple-800'),
      )
    },
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.when({ part: 'selection' }).bgColor('primary'),
        cm.when({ part: 'selection' }).textColor('on-primary'),
      )}
    >
      <nav
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.inset(0, 'x'),
          cm.zIndex(50),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('primary-container'),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.h(16),
          )}
        >
          <SafeLink to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
            <BrandWordmark as="span" />
          </SafeLink>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
          >
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/today"
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 2),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.bgColor('accent'),
                  cm.textColor('on-accent'),
                  cm.cornerRadius('full'),
                  cm.when({ on: 'hover' }).bgColor('accent', 90),
                  cm.transition('colors'),
                  cm.shadow('sm'),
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
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 2),
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                    cm.bgColor('accent'),
                    cm.textColor('on-accent'),
                    cm.cornerRadius('full'),
                    cm.when({ on: 'hover' }).bgColor('accent', 90),
                    cm.transition('colors'),
                    cm.shadow('sm'),
                  )}
                >
                  {t('common.startFree', {}, { defaultValue: 'Start free' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main className={cm.cn(cm.sp('pt', 24), cm.sp('pb', 16))}>
        {/* Hero */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.when({ from: 'md' }).sp('py', 24),
            cm.display('grid'),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.gap(12),
            cm.alignItems('center'),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('inline-flex'),
                cm.w('fit'),
                cm.cornerRadius('full'),
                cm.bgColor('primary-container'),
                cm.textColor('on-primary-container'),
              )}
            >
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
                stars
              </span>
              {t('nosh.landing.hero.eyebrow', {}, { defaultValue: 'Friendly calorie tracking' })}
            </span>
            <h1
              className={cm.cn(
                cm.fontWeight('extrabold'),
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.lineHeight('tight'),
              )}
            >
              {t('nosh.landing.hero.title1', {}, { defaultValue: 'Every bite,' })}
              <br />
              <span className={cm.cn(cm.textColor('primary'))}>
                {t('nosh.landing.hero.title2', {}, { defaultValue: 'balanced.' })}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.textColor('on-surface-variant'),
                cm.maxW('lg'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'nosh.landing.hero.body',
                {},
                {
                  defaultValue:
                    'A friendly food log that helps you hit your goals without the guilt. Focus on nourishment, not just numbers.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.when({ from: 'sm' }).flexDirection('row'),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.fontWeight('semibold'),
                  cm.textSize('lg'),
                  cm.bgColor('accent'),
                  cm.textColor('on-accent'),
                  cm.cornerRadius('full'),
                  cm.when({ on: 'hover' }).bgColor('accent', 90),
                  cm.transition('colors'),
                  cm.shadow('md'),
                )}
              >
                {t('nosh.landing.hero.primary', {}, { defaultValue: 'Get started — free' })}
              </Link>
              <a
                href="#features"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.fontWeight('semibold'),
                  cm.textSize('lg'),
                  cm.cornerRadius('full'),
                  cm.textColor('on-surface'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline'),
                  cm.when({ on: 'hover' }).bgColor('surface-variant'),
                  cm.transition('colors'),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                >
                  play_circle
                </span>
                {t('nosh.landing.hero.secondary', {}, { defaultValue: 'See how it works' })}
              </a>
            </div>
            {/* Social proof — avatar cluster + member count */}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('pt', 4),
              )}
            >
              <div
                className={cm.cn(cm.flex({ align: 'center' }), cm.spaceBetween(-2, 'horizontal'))}
              >
                {[
                  { initials: 'AK', tone: cm.cn(cm.bgColor('teal-100'), cm.textColor('teal-700')) },
                  {
                    initials: 'JM',
                    tone: cm.cn(cm.bgColor('orange-100'), cm.textColor('orange-700')),
                  },
                  {
                    initials: 'RS',
                    tone: cm.cn(cm.bgColor('indigo-100'), cm.textColor('indigo-700')),
                  },
                ].map((u) => (
                  <span
                    key={u.initials}
                    aria-hidden="true"
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(8),
                      cm.h(8),
                      cm.cornerRadius('full'),
                      cm.borderWidth(2),
                      cm.borderColor('white'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      u.tone,
                    )}
                  >
                    {u.initials}
                  </span>
                ))}
              </div>
              <p>
                {t('nosh.landing.hero.join', {}, { defaultValue: 'Join ' })}
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                    cm.tabularNumbers,
                  )}
                >
                  50,000+
                </span>
                {t('nosh.landing.hero.joinTail', {}, { defaultValue: ' happy users' })}
              </p>
            </div>
          </div>

          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.position('relative'),
              cm.aspectRatio('square'),
              cm.maxW('md'),
              cm.sp('mx', 'auto'),
              cm.w('full'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.bgColor('primary-container'),
                cm.cornerRadius('full'),
                cm.blur('3xl'),
                cm.opacity(50),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.position('relative'),
                cm.w(72),
                cm.h(72),
                cm.cornerRadius('full'),
                cm.bgColor('surface'),
                cm.shadow('xl'),
                cm.borderWidth(),
                cm.borderColor('primary-container'),
                cm.zIndex(10),
              )}
            >
              <svg
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.w('full'),
                  cm.h('full'),
                  cm.rotate(-90),
                )}
                viewBox="0 0 100 100"
                aria-hidden="true"
              >
                <circle
                  cx="50"
                  cy="50"
                  fill="none"
                  r="45"
                  className={cm.cn(cm.textColor('primary-container'), cm.strokeColor('current'))}
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  fill="none"
                  r="45"
                  className={cm.cn(cm.textColor('primary'), cm.strokeColor('current'))}
                  strokeDasharray="283"
                  strokeDashoffset="100"
                  strokeLinecap="round"
                  strokeWidth="8"
                />
              </svg>
              <div className={cm.cn(cm.textAlign('center'), cm.spaceBetween(1, 'vertical'))}>
                <p
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('black'),
                    cm.textColor('on-surface'),
                    cm.tabularNumbers,
                  )}
                >
                  1,247
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wide'),
                  )}
                >
                  / 2,000 cal
                </p>
                <p
                  className={cm.cn(
                    cm.textColor('primary'),
                    cm.fontWeight('semibold'),
                    cm.sp('mt', 2),
                  )}
                >
                  {t('nosh.landing.hero.remaining', {}, { defaultValue: 'Remaining' })}
                </p>
              </div>
            </div>

            {/* Floating meal cards — the design's orbiting log chips */}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.position('absolute'),
                cm.offset('top', 10),
                cm.offset('left', -2),
                cm.when({ from: 'md' }).offset('left', -6),
                cm.bgColor('surface'),
                cm.sp('p', 3),
                cm.cornerRadius('xl'),
                cm.shadow('lg'),
                cm.borderWidth(),
                cm.borderColor('outline'),
                cm.zIndex(20),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(10),
                  cm.h(10),
                  cm.cornerRadius('full'),
                  cm.bgColor('accent-container'),
                  cm.textColor('accent'),
                )}
                aria-hidden="true"
              >
                <span className={cm.cn('material-symbols-outlined')}>coffee</span>
              </div>
              <div>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('nosh.landing.categories.breakfast', {}, { defaultValue: 'Breakfast' })}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.tabularNumbers,
                  )}
                >
                  350 cal
                </p>
              </div>
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.position('absolute'),
                cm.offset('bottom', 20),
                cm.offset('right', -2),
                cm.when({ from: 'md' }).offset('right', -8),
                cm.bgColor('surface'),
                cm.sp('p', 3),
                cm.cornerRadius('xl'),
                cm.shadow('lg'),
                cm.borderWidth(),
                cm.borderColor('outline'),
                cm.zIndex(20),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(10),
                  cm.h(10),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary-container'),
                  cm.textColor('primary'),
                )}
                aria-hidden="true"
              >
                <span className={cm.cn('material-symbols-outlined')}>restaurant_menu</span>
              </div>
              <div>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('nosh.landing.categories.lunch', {}, { defaultValue: 'Lunch' })}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.tabularNumbers,
                  )}
                >
                  403 cal
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Stats strip */}
        <section
          className={cm.cn(
            cm.gradientDirection('r'),
            cm.gradientFrom('primary-dark'),
            cm.gradientTo('primary'),
            cm.sp('py', 12),
            cm.textColor('white'),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('px', 6),
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(8),
              cm.textAlign('center'),
              cm.when({ from: 'md' }).divider('x'),
              cm.dividerColor('white', 30),
            )}
          >
            {[
              { value: '50,000+', key: 'users', defaultLabel: 'active users' },
              { value: '2.5M+', key: 'meals', defaultLabel: 'meals logged' },
              { value: '4.8 ★', key: 'rating', defaultLabel: 'App Store' },
            ].map((s) => (
              <div
                key={s.key}
                className={cm.cn(cm.sp('pt', 6), cm.when({ from: 'md' }).sp('pt', 0))}
              >
                <p
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('black'),
                    cm.tabularNumbers,
                    cm.letterSpacing('tight'),
                  )}
                >
                  {s.value}
                </p>
                <p
                  className={cm.cn(
                    cm.textColor('white', 80),
                    cm.sp('mt', 2),
                    cm.fontWeight('medium'),
                  )}
                >
                  {t(`nosh.landing.stats.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Feature grid */}
        <section
          id="features"
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 12), cm.maxW('7xl'), cm.sp('mx', 'auto'))}
        >
          <div
            className={cm.cn(
              cm.textCenter,
              cm.sp('mb', 12),
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
            )}
          >
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'nosh.landing.features.heading',
                {},
                { defaultValue: "Everything you need, nothing you don't" },
              )}
            </h2>
            <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
              {t(
                'nosh.landing.features.body',
                {},
                {
                  defaultValue:
                    'Powerful tools designed to stay out of your way, so you can focus on enjoying your food.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(6),
            )}
          >
            <div
              className={cm.cn(
                cm.sp('p', 8),
                cm.when({ from: 'md' }).columnSpan(2),
                cm.bgColor('surface-variant'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline', undefined, 50),
                cm.shadow('sm'),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.transition('shadow'),
                cm.position('relative'),
                cm.overflow('hidden'),
                'group',
              )}
            >
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', 0),
                  cm.offset('right', 0),
                  cm.sp('p', 8),
                  cm.opacity(10),
                  cm.when({ group: 'hover' }).opacity(20),
                  cm.transition('opacity'),
                )}
                aria-hidden="true"
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('9xl'), cm.textColor('primary'))}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  donut_large
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.sp('mb', 6),
                  cm.position('relative'),
                  cm.zIndex(10),
                  cm.w(12),
                  cm.h(12),
                  cm.bgColor('surface'),
                  cm.cornerRadius('full'),
                  cm.textColor('primary'),
                  cm.shadow('sm'),
                )}
              >
                <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
                  donut_large
                </span>
              </div>
              <h3
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 2),
                  cm.textColor('on-surface'),
                  cm.position('relative'),
                  cm.zIndex(10),
                )}
              >
                {t(
                  'nosh.landing.features.smartRing.title',
                  {},
                  { defaultValue: 'Smart Calorie Ring' },
                )}
              </h3>
              <p
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.position('relative'),
                  cm.zIndex(10),
                  cm.maxW('md'),
                )}
              >
                {t(
                  'nosh.landing.features.smartRing.body',
                  {},
                  {
                    defaultValue:
                      'Our signature ring dynamically adjusts based on your activity, giving you a clear, visual snapshot of your day without making you do math.',
                  },
                )}
              </p>
            </div>
            {FEATURES.map((f) => (
              <div
                key={f.icon}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.bgColor('surface'),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('shadow'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.sp('mb', 6),
                    cm.w(12),
                    cm.h(12),
                    cm.bgColor('primary-container'),
                    cm.cornerRadius('full'),
                    cm.textColor('primary'),
                  )}
                >
                  <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 2),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(f.titleKey, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p className={cm.cn(cm.textColor('on-surface-variant'))}>
                  {t(f.bodyKey, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
            {/* Double-width progress card with mini bar chart (design bento) */}
            <div
              className={cm.cn(
                cm.sp('p', 8),
                cm.when({ from: 'md' }).columnSpan(2),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary-container'),
                cm.gradientTo('surface'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('primary', undefined, 20),
                cm.shadow('sm'),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.transition('shadow'),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.when({ from: 'md' }).flexDirection('row'),
                cm.when({ from: 'md' }).alignItems('center'),
                cm.when({ from: 'md' }).justifyContent('between'),
                cm.gap(6),
              )}
            >
              <div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.sp('mb', 6),
                    cm.w(12),
                    cm.h(12),
                    cm.bgColor('surface'),
                    cm.cornerRadius('full'),
                    cm.textColor('primary'),
                    cm.shadow('sm'),
                  )}
                >
                  <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
                    insights
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 2),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(
                    'nosh.landing.features.progress.title',
                    {},
                    { defaultValue: 'Progress charts' },
                  )}
                </h3>
                <p className={cm.cn(cm.textColor('on-surface-variant'), cm.maxW('sm'))}>
                  {t(
                    'nosh.landing.features.progress.body',
                    {},
                    {
                      defaultValue:
                        'Visualize your journey with encouraging, non-judgmental trend lines over time.',
                    },
                  )}
                </p>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'end', justify: 'center', gap: 'xs' }),
                  cm.display('hidden'),
                  cm.when({ from: 'md' }).display('flex'),
                  cm.w(32),
                  cm.h(24),
                  cm.bgColor('surface'),
                  cm.cornerRadius('xl'),
                  cm.shadow('sm'),
                  cm.borderWidth(),
                  cm.borderColor('outline'),
                  cm.sp('p', 2),
                )}
                aria-hidden="true"
              >
                <div
                  className={cm.cn(
                    cm.w(4),
                    cm.bgColor('primary', 20),
                    cm.cornerRadius('sm', 'top'),
                    cm.h(8),
                  )}
                />
                <div
                  className={cm.cn(
                    cm.w(4),
                    cm.bgColor('primary', 30),
                    cm.cornerRadius('sm', 'top'),
                    cm.h(12),
                  )}
                />
                <div
                  className={cm.cn(
                    cm.w(4),
                    cm.bgColor('primary', 40),
                    cm.cornerRadius('sm', 'top'),
                    cm.h(10),
                  )}
                />
                <div
                  className={cm.cn(
                    cm.w(4),
                    cm.bgColor('primary', 60),
                    cm.cornerRadius('sm', 'top'),
                    cm.h(16),
                  )}
                />
                <div
                  className={cm.cn(
                    cm.w(4),
                    cm.bgColor('primary'),
                    cm.cornerRadius('sm', 'top'),
                    cm.h(20),
                  )}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Categories */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 6),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ gap: 'sm' }),
              cm.overflow('auto', 'x'),
              cm.sp('pb', 4),
              cm.hideScrollbar,
            )}
          >
            {CATEGORIES.map((c) => (
              <span
                key={c.key}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontWeight('medium'),
                  cm.flexFactor('none'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  c.tone,
                )}
              >
                <span aria-hidden="true">{c.emoji}</span>
                {t(`nosh.landing.categories.${c.key}`, {}, { defaultValue: c.defaultLabel })}
              </span>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.maxW('4xl'),
            cm.sp('mx', 'auto'),
            cm.textAlign('center'),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 12),
              cm.bgColor('primary-container'),
              cm.cornerRadius('3xl'),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 20),
              cm.shadow('sm'),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', -24),
                cm.offset('right', -24),
                cm.w(64),
                cm.h(64),
                cm.bgColor('primary', 30),
                cm.cornerRadius('full'),
                cm.mixBlend('multiply'),
                cm.blur('3xl'),
                cm.opacity(50),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', -24),
                cm.offset('left', -24),
                cm.w(64),
                cm.h(64),
                cm.bgColor('accent', 30),
                cm.cornerRadius('full'),
                cm.mixBlend('multiply'),
                cm.blur('3xl'),
                cm.opacity(50),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'lg' }),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              <h2
                className={cm.cn(
                  cm.fontWeight('black'),
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.textColor('on-surface'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('nosh.landing.cta.title', {}, { defaultValue: 'Start fueling smarter' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('xl'),
                  cm.sp('mx', 'auto'),
                )}
              >
                {t(
                  'nosh.landing.cta.body',
                  { app: APP_NAME },
                  {
                    defaultValue:
                      'Get {{app}} free today and build a better relationship with your food.',
                  },
                )}
              </p>
              <div className={cm.cn(cm.flex({ justify: 'center', gap: 'sm' }))}>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 3),
                    cm.fontWeight('semibold'),
                    cm.bgColor('accent'),
                    cm.textColor('on-accent'),
                    cm.cornerRadius('full'),
                    cm.when({ on: 'hover' }).bgColor('accent', 90),
                    cm.transition('colors'),
                    cm.shadow('sm'),
                  )}
                >
                  {t('nosh.landing.cta.primary', {}, { defaultValue: 'Create your free account' })}
                </Link>
              </div>
              {/* Store badges — decorative chips per the design */}
              <div
                className={cm.cn(
                  cm.flex({ justify: 'center', align: 'center', gap: 'md' }),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('pt', 2),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline'),
                    cm.bgColor('surface'),
                  )}
                >
                  <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>
                    ios
                  </span>
                  {t('nosh.landing.cta.appStore', {}, { defaultValue: 'App Store' })}
                </span>
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline'),
                    cm.bgColor('surface'),
                  )}
                >
                  <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>
                    android
                  </span>
                  {t('nosh.landing.cta.playStore', {}, { defaultValue: 'Google Play' })}
                </span>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.bgColor('primary-container'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('primary', undefined, 20),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'between', align: 'center', gap: 'lg' }),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
              cm.when({ from: 'md' }).alignItems('start'),
            )}
          >
            <BrandWordmark as="span" footer />
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'nosh.landing.footer.tagline',
                { app: APP_NAME, tagline: APP_TAGLINE },
                { defaultValue: '© {{app}} — {{tagline}}.' },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.flex({ wrap: 'wrap', justify: 'center', gap: 'lg' }),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <Link
              to="/about"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.terms', {}, { defaultValue: 'Terms' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
            </Link>
            <Link
              to="/login"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
            <Link
              to="/signup"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
