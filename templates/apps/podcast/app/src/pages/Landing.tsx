import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

/**
 * Landing — translated from reference/flagship-apps-designs/design-podcast-landing.html
 * ("Wavelength"): orange-on-warm-paper broadcast identity. Fixed blurred nav
 * with an icon brand mark and active-link underline, a hero with a
 * "Premium Audio" badge pill, huge Sora headline with the italic-orange
 * accent line, dark pill CTA + listener avatars, and a rotated glass
 * episode card with progress bar and floating chips over concentric rings;
 * an "Editor's Picks" 4-card grid; a categories + trending bento; a violet
 * creator banner; and a mono-uppercase multi-column footer with a
 * mini-player chip. Show/episode covers render as gradient stand-ins from
 * the existing `--color-cover-*` artwork tokens (no raster assets ship with
 * the template).
 */

const PICKS = [
  {
    key: 'creative-code',
    cover: 'var(--color-cover-1)',
    categoryKey: 'landing.pick.cat.design',
    categoryDefault: 'Design & Tech',
    get categoryTint() {
      return getClassMap().textColor('accent')
    },
    titleKey: 'landing.pick.creativeCode.title',
    titleDefault: 'The Creative Code',
    authorKey: 'landing.pick.creativeCode.author',
    authorDefault: 'by Sarah Jenkins',
  },
  {
    key: 'night-owls',
    cover: 'var(--color-cover-4)',
    categoryKey: 'landing.pick.cat.comedy',
    categoryDefault: 'Comedy',
    get categoryTint() {
      return getClassMap().textColor('primary')
    },
    titleKey: 'landing.pick.nightOwls.title',
    titleDefault: 'Late Night Owls',
    authorKey: 'landing.pick.nightOwls.author',
    authorDefault: 'by The Comedy Crew',
  },
  {
    key: 'orbital',
    cover: 'var(--color-cover-2)',
    categoryKey: 'landing.pick.cat.science',
    categoryDefault: 'Science',
    get categoryTint() {
      return getClassMap().textColor('info')
    },
    titleKey: 'landing.pick.orbital.title',
    titleDefault: 'Orbital Mechanics',
    authorKey: 'landing.pick.orbital.author',
    authorDefault: 'by Dr. E. Vance',
  },
  {
    key: 'market-movers',
    cover: 'var(--color-cover-7)',
    categoryKey: 'landing.pick.cat.business',
    categoryDefault: 'Business',
    get categoryTint() {
      return getClassMap().textColor('success')
    },
    titleKey: 'landing.pick.marketMovers.title',
    titleDefault: 'Market Movers',
    authorKey: 'landing.pick.marketMovers.author',
    authorDefault: 'by Financial Times',
  },
] as const

const CATEGORIES = [
  {
    key: 'news',
    label: 'News',
    icon: 'newspaper',
    cover: 'var(--color-cover-11)',
    get overlay() {
      return getClassMap().cn(
        getClassMap().gradientFrom('black', 80),
        getClassMap().gradientVia('black', 30),
        getClassMap().gradientTo('transparent'),
      )
    },
  },
  {
    key: 'comedy',
    label: 'Comedy',
    icon: 'theater_comedy',
    cover: 'var(--color-cover-5)',
    overlay: '',
  },
  {
    key: 'true-crime',
    label: 'True Crime',
    icon: 'dark_mode',
    cover: 'var(--color-cover-4)',
    get overlay() {
      return getClassMap().cn(
        getClassMap().gradientFrom('black', 80),
        getClassMap().gradientVia('black', 30),
        getClassMap().gradientTo('transparent'),
      )
    },
  },
  {
    key: 'business',
    label: 'Business',
    icon: 'trending_up',
    cover: 'var(--color-cover-9)',
    overlay: '',
  },
  {
    key: 'science',
    label: 'Science',
    icon: 'science',
    cover: 'var(--color-cover-2)',
    get overlay() {
      return getClassMap().cn(
        getClassMap().gradientFrom('black', 80),
        getClassMap().gradientVia('black', 30),
        getClassMap().gradientTo('transparent'),
      )
    },
  },
  {
    key: 'society',
    label: 'Society',
    icon: 'groups',
    cover: 'var(--color-cover-0)',
    overlay: '',
  },
] as const

const TRENDING = [
  {
    rank: 1,
    cover: 'var(--color-cover-0)',
    icon: null,
    titleDefault: 'Echoes of the Valley',
    subDefault: 'True Crime Weekly',
  },
  {
    rank: 2,
    cover: null,
    icon: 'science',
    titleDefault: 'Daily Science',
    subDefault: 'Dr. Vance',
  },
  {
    rank: 3,
    cover: 'var(--color-cover-4)',
    icon: null,
    titleDefault: 'Late Night Owls',
    subDefault: 'Comedy Central',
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
          cm.bgColor('background', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
          cm.shadow('sm'),
          cm.transition('all'),
          cm.duration(300),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.mxAuto,
            cm.flexWrap('wrap'),
            cm.columnGap(6),
            cm.rowGap(2),
          )}
        >
          <BrandWordmark size="lg" />
          <div
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.alignItems('center'),
              cm.gap(8),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.letterSpacing('tight'),
            )}
          >
            <Link
              to="/discover"
              className={cm.cn(
                cm.textColor('primary'),
                cm.borderWidth(2, 'bottom'),
                cm.borderColor('primary'),
                cm.sp('pb', 1),
                cm.when({ on: 'active' }).scale(95),
                cm.transition('transform'),
              )}
            >
              {t('landing.nav.discover', {}, { defaultValue: 'Discover' })}
            </Link>
            <Link
              to="/search"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
                cm.duration(300),
                cm.when({ on: 'active' }).scale(95),
              )}
            >
              {t('landing.nav.search', {}, { defaultValue: 'Search' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
                cm.duration(300),
                cm.when({ on: 'active' }).scale(95),
              )}
            >
              {t('landing.nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/discover"
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.shadow('md'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.transition('all'),
                  cm.when({ on: 'active' }).scale(95),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  aria-hidden="true"
                >
                  play_arrow
                </span>
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('block'),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.shadow('md'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.transition('all'),
                    cm.when({ on: 'active' }).scale(95),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                    aria-hidden="true"
                  >
                    play_arrow
                  </span>
                  {t('landing.getStarted', {}, { defaultValue: 'Try free' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — warm gradient, concentric rings, badge, glass episode card */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.sp('pt', 16),
            cm.sp('pb', 24),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.zIndex(-10),
              cm.gradientDirection('br'),
              cm.gradientFrom('background'),
              cm.gradientVia('background'),
              cm.gradientTo('primary-light', 40),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', '1/2'),
              cm.offset('right', { percent: -10 }),
              cm.translateY('-1/2'),
              cm.w({ px: 800 }),
              cm.h({ px: 800 }),
              cm.cornerRadius('full'),
              cm.borderWidth({ px: 40 }),
              cm.borderColor('primary', undefined, 5),
              cm.zIndex(-10),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', '1/2'),
              cm.offset('right', { percent: 0 }),
              cm.translateY('-1/2'),
              cm.w({ px: 600 }),
              cm.h({ px: 600 }),
              cm.cornerRadius('full'),
              cm.borderWidth({ px: 30 }),
              cm.borderColor('primary', undefined, 10),
              cm.zIndex(-10),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', '1/2'),
              cm.offset('right', { percent: 10 }),
              cm.translateY('-1/2'),
              cm.w({ px: 400 }),
              cm.h({ px: 400 }),
              cm.cornerRadius('full'),
              cm.borderWidth({ px: 20 }),
              cm.borderColor('primary', undefined, 20),
              cm.zIndex(-10),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.gap(12),
              cm.alignItems('center'),
            )}
          >
            <div className={cm.cn(cm.spaceBetween(8, 'vertical'), cm.zIndex(10))}>
              <div
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 3),
                  cm.sp('py', 1.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.shadow('sm'),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('accent'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  aria-hidden="true"
                >
                  new_releases
                </span>
                {t('landing.premiumBadge', {}, { defaultValue: 'Introducing Premium Audio' })}
              </div>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize({ px: 64 }),
                  cm.when({ from: 'lg' }).textSize({ px: 72 }),
                  cm.fontWeight('extrabold'),
                  cm.lineHeight({ ratio: 1.1 }),
                  cm.letterSpacing('tight'),
                )}
                style={{ fontFamily: 'var(--font-headline)' }}
              >
                {t('landing.heroLine1', {}, { defaultValue: 'Tune into' })}
                <br />
                <span className={cm.cn(cm.textColor('primary'), cm.italic, cm.sp('pr', 4))}>
                  {t('landing.heroLine2', {}, { defaultValue: 'every story.' })}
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
                  'landing.heroSubtitle',
                  { app: APP_NAME },
                  {
                    defaultValue:
                      'Experience broadcast-warm, cinematic soundscapes. {{app}} curates pro-quality podcasts for the immersive listener — with transcripts and chapters on every episode.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ gap: 'md' }),
                  cm.flexDirection('col'),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                  cm.gap(4),
                  cm.sp('pt', 4),
                )}
              >
                <Link
                  to="/signup"
                  data-mol-id="hero-cta"
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.gap(3),
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.cornerRadius('full'),
                    cm.fontWeight('semibold'),
                    cm.bgColor('on-surface'),
                    cm.textColor('background'),
                    cm.shadow('xl'),
                    cm.when({ on: 'hover' }).shadow('2xl'),
                    cm.when({ on: 'hover' }).bgColor('black'),
                    cm.transition('all'),
                    cm.when({ on: 'active' }).scale(95),
                  )}
                >
                  <span className={'material-symbols-outlined'} aria-hidden="true">
                    explore
                  </span>
                  {t('landing.heroCta', {}, { defaultValue: 'Start listening — free' })}
                </Link>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.gap(3),
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.cornerRadius('full'),
                    cm.fontWeight('semibold'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textColor('on-surface'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.transition('all'),
                    cm.when({ on: 'active' }).scale(95),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.alignItems('center'),
                  cm.gap(4),
                  cm.sp('pt', 8),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant', undefined, 60),
                  cm.maxW('sm'),
                )}
              >
                <div className={cm.cn(cm.display('flex'), cm.spaceBetween(-3, 'horizontal'))}>
                  {['var(--color-cover-1)', 'var(--color-cover-5)', 'var(--color-cover-2)'].map(
                    (cover, i) => (
                      <span
                        key={i}
                        className={cm.cn(
                          cm.w(10),
                          cm.h(10),
                          cm.cornerRadius('full'),
                          cm.borderWidth(2),
                          cm.borderColor('surface'),
                          cm.shadow('sm'),
                        )}
                        style={{ background: cover }}
                        aria-hidden="true"
                      />
                    ),
                  )}
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.fontWeight('medium'),
                  )}
                >
                  {t(
                    'landing.listenersLine',
                    { app: APP_NAME },
                    { defaultValue: 'Join 2M+ listeners on {{app}} today.' },
                  )}
                </p>
              </div>
            </div>

            {/* Floating glass episode card + decorative chips */}
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('block'),
              )}
            >
              <div
                className={cm.cn(
                  'glass-card',
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.shadow('2xl'),
                  cm.rotate(3),
                  cm.when({ on: 'hover' }).rotate(0),
                  cm.transition('transform'),
                  cm.duration(500),
                  cm.maxW('sm'),
                  cm.sp('mx', 'auto'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w('full'),
                    cm.aspectRatio('square'),
                    cm.cornerRadius('xl'),
                    cm.shadow('lg'),
                    cm.sp('mb', 6),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                  style={{ background: 'var(--color-cover-0)' }}
                  aria-hidden="true"
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('7xl'),
                      cm.textColor('white', 85),
                    )}
                  >
                    graphic_eq
                  </span>
                </div>
                <div
                  className={cm.cn(cm.flex({ justify: 'between', align: 'end' }), cm.sp('mb', 4))}
                >
                  <div className={cm.minW(0)}>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textColor('accent'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.sp('mb', 1),
                      )}
                    >
                      {t('landing.cardCategory', {}, { defaultValue: 'True Crime' })}
                    </p>
                    <h3
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('xl'),
                        cm.lineHeight('tight'),
                        cm.textTruncate,
                      )}
                      style={{ fontFamily: 'var(--font-headline)' }}
                    >
                      {t(
                        'landing.cardTitle',
                        {},
                        { defaultValue: 'When clock skew broke our payment processor' },
                      )}
                    </h3>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.sp('mt', 1),
                        cm.fontFamily('mono'),
                      )}
                    >
                      {t(
                        'landing.cardEpisode',
                        {},
                        { defaultValue: 'Ep 42 · Cortex Media · 45:20' },
                      )}
                    </p>
                  </div>
                  <span
                    className={cm.cn(
                      cm.w(12),
                      cm.h(12),
                      cm.flexShrink(0),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.shadow('lg'),
                      cm.when({ on: 'hover' }).scale(105),
                      cm.transition('transform'),
                    )}
                    aria-hidden="true"
                  >
                    <span
                      className="material-symbols-outlined"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      play_arrow
                    </span>
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.w('full'),
                    cm.bgColor('outline-variant'),
                    cm.cornerRadius('full'),
                    cm.h(1.5),
                    cm.sp('mt', 2),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.bgColor('primary'),
                      cm.h(1.5),
                      cm.cornerRadius('full'),
                      cm.w({ percent: 45 }),
                    )}
                  />
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', -6),
                  cm.offset('right', -6),
                  'glass-card',
                  cm.sp('p', 4),
                  cm.cornerRadius('xl'),
                  cm.shadow('lg'),
                  cm.rotate(-5),
                )}
                aria-hidden="true"
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('accent'), cm.textSize('3xl'))}
                >
                  headphones
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('bottom', -10),
                  cm.offset('left', -10),
                  cm.bgColor('surface'),
                  cm.sp('p', 4),
                  cm.cornerRadius('2xl'),
                  cm.shadow('xl'),
                  cm.rotate(5),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(3),
                )}
              >
                <span
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary-light'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textColor('primary'),
                  )}
                  aria-hidden="true"
                >
                  <span
                    className="material-symbols-outlined"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                </span>
                <div>
                  <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}>
                    {t('landing.topRatedTitle', {}, { defaultValue: 'Top Rated' })}
                  </p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {t('landing.topRatedSub', {}, { defaultValue: 'Audio Quality' })}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Editor's Picks */}
        <section className={cm.cn(cm.sp('py', 20), cm.bgColor('surface'))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <div className={cm.cn(cm.flex({ justify: 'between', align: 'end' }), cm.sp('mb', 10))}>
              <div>
                <h2
                  className={cm.cn(cm.fontWeight('bold'), cm.textSize('3xl'), cm.sp('mb', 2))}
                  style={{ fontFamily: 'var(--font-headline)' }}
                >
                  {t('landing.picksHeading', {}, { defaultValue: "Editor's Picks" })}
                </h2>
                <p className={cm.textColor('on-surface-variant')}>
                  {t('landing.picksSub', {}, { defaultValue: 'Hand-selected audio experiences.' })}
                </p>
              </div>
              <Link
                to="/discover"
                className={cm.cn(
                  cm.textColor('primary'),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                )}
              >
                {t('landing.viewAll', {}, { defaultValue: 'View all' })}
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                  aria-hidden="true"
                >
                  arrow_forward
                </span>
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(4),
                cm.gap(6),
              )}
            >
              {PICKS.map((pick) => (
                <Link
                  key={pick.key}
                  to="/discover"
                  className={cm.cn(
                    'group',
                    cm.position('relative'),
                    cm.bgColor('background-secondary'),
                    cm.cornerRadius('xl'),
                    cm.sp('p', 4),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 60),
                    cm.when({ on: 'hover' }).shadow('xl'),
                    cm.transition('all'),
                    cm.duration(300),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.position('relative'),
                      cm.sp('mb', 4),
                      cm.overflow('hidden'),
                      cm.cornerRadius('xl'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.w('full'),
                        cm.aspectRatio('square'),
                        cm.when({ group: 'hover' }).scale(105),
                        cm.transition('transform'),
                        cm.duration(500),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                      )}
                      style={{ background: pick.cover }}
                      aria-hidden="true"
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('5xl'),
                          cm.textColor('white', 80),
                        )}
                      >
                        podcasts
                      </span>
                    </div>
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.inset(0),
                        cm.bgColor('black', 20),
                        cm.opacity(0),
                        cm.when({ group: 'hover' }).opacity(100),
                        cm.transition('opacity'),
                        cm.duration(300),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.w(14),
                          cm.h(14),
                          cm.cornerRadius('full'),
                          cm.bgColor('surface', 90),
                          cm.textColor('primary'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.shadow('lg'),
                          cm.translateY(4),
                          cm.when({ group: 'hover' }).translateY(0),
                          cm.transition('all'),
                          cm.duration(300),
                        )}
                        aria-hidden="true"
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          play_arrow
                        </span>
                      </span>
                    </div>
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.sp('mb', 1),
                      pick.categoryTint,
                    )}
                  >
                    {t(pick.categoryKey, {}, { defaultValue: pick.categoryDefault })}
                  </p>
                  <h3
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                      cm.lineHeight('tight'),
                      cm.sp('mb', 1),
                      cm.textTruncate,
                      cm.when({ group: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                    style={{ fontFamily: 'var(--font-headline)' }}
                  >
                    {t(pick.titleKey, {}, { defaultValue: pick.titleDefault })}
                  </h3>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(pick.authorKey, {}, { defaultValue: pick.authorDefault })}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Categories & trending bento */}
        <section className={cm.cn(cm.sp('py', 20), cm.bgColor('background'))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(3),
                cm.gap(8),
              )}
            >
              <div className={cm.when({ from: 'lg' }).columnSpan(2)}>
                <h2
                  className={cm.cn(cm.fontWeight('bold'), cm.textSize('2xl'), cm.sp('mb', 6))}
                  style={{ fontFamily: 'var(--font-headline)' }}
                >
                  {t('landing.categoriesHeading', {}, { defaultValue: 'Explore by category' })}
                </h2>
                <div
                  className={cm.cn(
                    cm.display('grid'),
                    cm.gridColumns(2),
                    cm.when({ from: 'md' }).gridColumns(3),
                    cm.gap(4),
                  )}
                >
                  {CATEGORIES.map((cat) => (
                    <Link
                      key={cat.key}
                      to="/discover"
                      className={cm.cn(
                        'group',
                        cm.position('relative'),
                        cm.h(32),
                        cm.cornerRadius('xl'),
                        cm.overflow('hidden'),
                        cm.display('flex'),
                        cm.alignItems('end'),
                        cm.sp('p', 4),
                        cm.shadow('sm'),
                        cm.when({ on: 'hover' }).shadow('md'),
                        cm.transition('shadow'),
                      )}
                    >
                      <div
                        className={cm.cn(cm.position('absolute'), cm.inset(0))}
                        style={{ background: cat.cover }}
                        aria-hidden="true"
                      />
                      {cat.overlay ? (
                        <div
                          className={cm.cn(
                            cm.position('absolute'),
                            cm.inset(0),
                            cm.gradientDirection('t'),
                            cat.overlay,
                          )}
                          aria-hidden="true"
                        />
                      ) : null}
                      <span
                        className={cm.cn(
                          cm.position('relative'),
                          cm.zIndex(10),
                          cm.textColor('white'),
                          cm.fontWeight('semibold'),
                          cm.textSize('lg'),
                          cm.when({ group: 'hover' }).scale(105),
                          cm.transition('transform'),
                          cm.transformOrigin('left'),
                        )}
                        style={{ fontFamily: 'var(--font-headline)' }}
                      >
                        {t(`landing.cat.${cat.key}`, {}, { defaultValue: cat.label })}
                      </span>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.position('absolute'),
                          cm.offset('top', 4),
                          cm.offset('right', 4),
                          cm.textColor('white', 30),
                          cm.textSize('4xl'),
                        )}
                        aria-hidden="true"
                      >
                        {cat.icon}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.bgColor('surface'),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 6),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 60),
                  cm.shadow('sm'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ justify: 'between', align: 'center' }),
                    cm.sp('mb', 6),
                  )}
                >
                  <h2
                    className={cm.cn(cm.fontWeight('bold'), cm.textSize('2xl'))}
                    style={{ fontFamily: 'var(--font-headline)' }}
                  >
                    {t('landing.trendingHeading', {}, { defaultValue: 'Top 10 Trending' })}
                  </h2>
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                    aria-hidden="true"
                  >
                    local_fire_department
                  </span>
                </div>
                <ul className={cm.spaceBetween(4, 'vertical')}>
                  {TRENDING.map((item) => (
                    <li key={item.rank}>
                      <Link
                        to="/discover"
                        className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), 'group')}
                      >
                        <span
                          className={cm.cn(
                            cm.fontWeight('bold'),
                            cm.textSize('xl'),
                            cm.textColor('on-surface-variant'),
                            cm.w(6),
                            cm.textAlign('center'),
                            cm.when({ group: 'hover' }).textColor('primary'),
                            cm.transition('colors'),
                          )}
                          style={{ fontFamily: 'var(--font-headline)' }}
                        >
                          {item.rank}
                        </span>
                        {item.cover ? (
                          <span
                            className={cm.cn(
                              cm.w(12),
                              cm.h(12),
                              cm.cornerRadius('lg'),
                              cm.flexShrink(0),
                              cm.display('flex'),
                              cm.alignItems('center'),
                              cm.justifyContent('center'),
                            )}
                            style={{ background: item.cover }}
                            aria-hidden="true"
                          >
                            <span
                              className={cm.cn(
                                cm.iconGlyphFont,
                                cm.textSize('lg'),
                                cm.textColor('white', 80),
                              )}
                              aria-hidden="true"
                            >
                              graphic_eq
                            </span>
                          </span>
                        ) : (
                          <span
                            className={cm.cn(
                              cm.w(12),
                              cm.h(12),
                              cm.cornerRadius('lg'),
                              cm.flexShrink(0),
                              cm.bgColor('surface-container-high'),
                              cm.display('flex'),
                              cm.alignItems('center'),
                              cm.justifyContent('center'),
                              cm.textColor('on-surface-variant'),
                            )}
                            aria-hidden="true"
                          >
                            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>
                              {item.icon}
                            </span>
                          </span>
                        )}
                        <span className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                          <span
                            className={cm.cn(
                              cm.display('block'),
                              cm.fontWeight('semibold'),
                              cm.textSize('sm'),
                              cm.textTruncate,
                              cm.when({ group: 'hover' }).textColor('primary'),
                              cm.transition('colors'),
                            )}
                          >
                            {t(
                              `landing.trending.${item.rank}.title`,
                              {},
                              {
                                defaultValue: item.titleDefault,
                              },
                            )}
                          </span>
                          <span
                            className={cm.cn(
                              cm.display('block'),
                              cm.textSize('xs'),
                              cm.textColor('on-surface-variant'),
                              cm.textTruncate,
                            )}
                          >
                            {t(
                              `landing.trending.${item.rank}.sub`,
                              {},
                              {
                                defaultValue: item.subDefault,
                              },
                            )}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link
                      to="/search"
                      className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), 'group')}
                    >
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.textSize('xl'),
                          cm.textColor('on-surface-variant'),
                          cm.w(6),
                          cm.textAlign('center'),
                          cm.when({ group: 'hover' }).textColor('primary'),
                          cm.transition('colors'),
                        )}
                        style={{ fontFamily: 'var(--font-headline)' }}
                      >
                        4
                      </span>
                      <span
                        className={cm.cn(
                          cm.w(12),
                          cm.h(12),
                          cm.cornerRadius('lg'),
                          cm.flexShrink(0),
                          cm.bgColor('surface-container-high'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.textColor('on-surface-variant'),
                        )}
                        aria-hidden="true"
                      >
                        <span className="material-symbols-outlined">more_horiz</span>
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.textColor('on-surface-variant'),
                          cm.fontWeight('medium'),
                          cm.when({ group: 'hover' }).textColor('primary'),
                          cm.transition('colors'),
                        )}
                      >
                        {t(
                          'landing.trending.viewFullChart',
                          {},
                          { defaultValue: 'View full chart' },
                        )}
                      </span>
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Creator banner */}
        <section className={cm.cn(cm.sp('py', 24), cm.sp('px', 6))}>
          <div
            className={cm.cn(
              cm.maxW('5xl'),
              cm.sp('mx', 'auto'),
              cm.cornerRadius('3xl'),
              cm.overflow('hidden'),
              cm.position('relative'),
              cm.shadow('2xl'),
              cm.gradientDirection('r'),
              cm.gradientFrom('accent'),
              cm.gradientTo('violet-900'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.opacity(20),
                cm.pointerEvents('none'),
              )}
              style={{
                backgroundImage:
                  'radial-gradient(circle at 20% 150%, var(--color-surface) 0%, transparent 50%),' +
                  'radial-gradient(circle at 80% -50%, var(--color-primary) 0%, transparent 50%)',
              }}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.sp('px', 8),
                cm.sp('py', 16),
                cm.when({ from: 'md' }).sp('px', 16),
                cm.when({ from: 'md' }).sp('py', 20),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.when({ from: 'md' }).flexDirection('row'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.gap(10),
              )}
            >
              <div className={cm.cn(cm.textColor('white'), cm.maxW('xl'))}>
                <span
                  className={cm.cn(
                    cm.display('inline-block'),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.bgColor('white', 20),
                    cm.cornerRadius('full'),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.letterSpacing('wider'),
                    cm.textTransform('uppercase'),
                    cm.sp('mb', 4),
                    cm.backdropBlur('sm'),
                  )}
                >
                  {t('landing.forCreators', {}, { defaultValue: 'For Creators' })}
                </span>
                <h2
                  className={cm.cn(
                    cm.fontWeight('extrabold'),
                    cm.textSize('4xl'),
                    cm.when({ from: 'md' }).textSize('5xl'),
                    cm.sp('mb', 4),
                    cm.lineHeight('tight'),
                  )}
                  style={{ fontFamily: 'var(--font-headline)' }}
                >
                  {t('landing.creatorHeading', {}, { defaultValue: 'Start your own show.' })}
                </h2>
                <p
                  className={cm.cn(
                    cm.textColor('white', 80),
                    cm.textSize('lg'),
                    cm.sp('mb', 8),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.creatorBody',
                    { app: APP_NAME },
                    {
                      defaultValue:
                        'Join thousands of independent creators producing broadcast-quality audio. Host, distribute, and monetize your passion on {{app}}.',
                    },
                  )}
                </p>
                <Link
                  to="/signup"
                  data-mol-id="cta-creator"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.bgColor('surface'),
                    cm.textColor('accent'),
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.cornerRadius('full'),
                    cm.fontWeight('bold'),
                    cm.shadow('lg'),
                    cm.when({ on: 'hover' }).shadow('xl'),
                    cm.transition('all'),
                    cm.when({ on: 'active' }).scale(95),
                  )}
                >
                  <span className={'material-symbols-outlined'} aria-hidden="true">
                    mic
                  </span>
                  {t('landing.creatorCta', {}, { defaultValue: 'Create Studio Account' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.display('hidden'),
                  cm.when({ from: 'md' }).display('block'),
                  cm.w(64),
                  cm.h(64),
                  cm.position('relative'),
                )}
                aria-hidden="true"
              >
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.bgColor('white', 10),
                    cm.cornerRadius('full'),
                    cm.blur('2xl'),
                  )}
                />
                <div
                  className={cm.cn(
                    cm.w('full'),
                    cm.h('full'),
                    cm.borderWidth(),
                    cm.borderColor('white', undefined, 20),
                    cm.cornerRadius('full'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('white', 5),
                    cm.gradientTo('white', 20),
                    cm.backdropBlur('md'),
                    cm.shadow('2xl'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('white'),
                      cm.textSize({ px: 120 }),
                      cm.dropShadow('lg'),
                    )}
                    aria-hidden="true"
                  >
                    podcasts
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.w('full'),
          cm.sp('py', 12),
          cm.sp('px', 8),
          cm.bgColor('background-secondary'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.display('grid'),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.gap(8),
            cm.sp('mb', 12),
          )}
        >
          <div className={cm.cn(cm.columnSpan(2), cm.when({ from: 'md' }).columnSpan(1))}>
            <Link
              to="/"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('mb', 4),
              )}
            >
              <BrandWordmark as="span" size="sm" footer />
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(3),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <h4
              className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'), cm.sp('mb', 2))}
            >
              {t('landing.footer.platform', {}, { defaultValue: 'Platform' })}
            </h4>
            <Link
              to="/about"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.textDecoration('underline'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).opacity(80),
              )}
            >
              {t('about.eyebrow', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/discover"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.textDecoration('underline'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).opacity(80),
              )}
            >
              {t('landing.nav.discover', {}, { defaultValue: 'Discover' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.textDecoration('underline'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).opacity(80),
              )}
            >
              {t('landing.nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(3),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <h4
              className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'), cm.sp('mb', 2))}
            >
              {t('landing.footer.legal', {}, { defaultValue: 'Legal' })}
            </h4>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.textDecoration('underline'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).opacity(80),
              )}
            >
              {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.textDecoration('underline'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).opacity(80),
              )}
            >
              {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(3),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <h4
              className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'), cm.sp('mb', 2))}
            >
              {t('landing.footer.connect', {}, { defaultValue: 'Connect' })}
            </h4>
            <Link
              to="/about"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.textDecoration('underline'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).opacity(80),
              )}
            >
              {t('landing.footer.support', {}, { defaultValue: 'Support' })}
            </Link>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.flex({ justify: 'between', align: 'center' }),
            cm.sp('pt', 8),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant'),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.gap(4),
          )}
        >
          {/* App-scoped key: the shared `common.copyrightBuiltWithMolecule`
              already contains ". Built with Molecule.dev", which duplicated
              the sibling link below. */}
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'landing.copyright',
              { year, app: APP_NAME },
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
                cm.textTransform('normal'),
              )}
            >
              Molecule.dev
            </a>
          </p>
          {/* Persistent mini-player chip (decorative on the marketing page) */}
          <div
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.alignItems('center'),
              cm.gap(4),
              cm.bgColor('surface'),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.shadow('sm'),
            )}
            aria-hidden="true"
          >
            <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
              <span
                className={cm.cn(
                  cm.w(8),
                  cm.h(8),
                  cm.cornerRadius('default'),
                  cm.bgColor('primary'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textColor('on-primary'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>play_arrow</span>
              </span>
              <div>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('on-surface'),
                    cm.lineHeight('none'),
                  )}
                >
                  {t('landing.nowPlayingBadge', {}, { defaultValue: 'Now Playing' })}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.fontFamily('mono'),
                    cm.lineHeight('none'),
                    cm.sp('mt', 1),
                  )}
                >
                  00:12:45
                </p>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
