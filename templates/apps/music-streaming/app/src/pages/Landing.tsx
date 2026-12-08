import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { Footer } from '../components/Footer.js'

const FEATURES = [
  {
    key: 'library',
    defaultTitle: '50 million songs',
    defaultBody:
      'Major labels, indies, and global imports. The catalog you actually want, ad-free.',
    icon: 'library_music',
  },
  {
    key: 'curated',
    defaultTitle: 'Curated for your week',
    defaultBody: 'Daily Mix, Discover Weekly, Release Radar. Your taste, learned every day.',
    icon: 'auto_awesome',
  },
  {
    key: 'lossless',
    defaultTitle: 'Lossless audio',
    defaultBody: 'FLAC quality on every device. Spatial audio in supported tracks.',
    icon: 'graphic_eq',
  },
  {
    key: 'social',
    defaultTitle: 'Listen together',
    defaultBody: "Live-sync your queue with friends. See what they're hearing right now.",
    icon: 'group',
  },
] as const

const STATS = [
  { key: 'songs', defaultLabel: 'Songs', value: '50M+' },
  { key: 'playlists', defaultLabel: 'Playlists made', value: '4.2B' },
  { key: 'listeners', defaultLabel: 'Active listeners', value: '180M' },
  { key: 'genres', defaultLabel: 'Genres covered', value: '700+' },
]

const FREE_FEATURES = [
  { key: 'f1', defaultText: 'Ad-supported listening' },
  { key: 'f2', defaultText: 'Standard audio quality' },
  { key: 'f3', defaultText: 'Mobile shuffle play' },
] as const

const PREMIUM_FEATURES = [
  { key: 'p1', defaultText: 'Ad-free music listening' },
  { key: 'p2', defaultText: 'Lossless audio quality' },
  { key: 'p3', defaultText: 'Offline downloads' },
  { key: 'p4', defaultText: 'Unlimited skips' },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  const pillCta = cm.cn(
    cm.sp('px', 8),
    cm.sp('py', 4),
    cm.fontWeight('bold'),
    cm.textSize('sm'),
    cm.letterSpacing('widest'),
    cm.textTransform('uppercase'),
    cm.cornerRadius('full'),
    cm.transition('all'),
    cm.duration(300),
  )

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
          cm.bgColor('surface', 70),
          cm.backdropBlur('xl'),
          cm.shadow({ x: 0, y: 32, blur: 48, spread: -12, color: 'primary', alpha: 4 }),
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
          <BrandWordmark size="lg" />
          <div className={cm.flex({ align: 'center', gap: 'lg' })}>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.display('hidden'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.when({ from: 'md' }).display('block'),
              )}
            >
              {t('landing.pricingLink', {}, { defaultValue: 'Pricing' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/home"
                data-mol-id="landing-go-dashboard"
                className={cm.cn(
                  pillCta,
                  cm.sp('px', 6),
                  cm.sp('py', 2),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary-container'),
                  cm.when({ on: 'hover' }).opacity(90),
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
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.when({ from: 'md' }).display('block'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="landing-try-free"
                  className={cm.cn(
                    pillCta,
                    cm.sp('px', 6),
                    cm.sp('py', 2),
                    cm.bgColor('primary-container'),
                    cm.textColor('on-primary-container'),
                    cm.when({ on: 'hover' }).opacity(90),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Try free' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — centered over a violet radial glow with floating cover shapes */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.display('flex'),
            cm.minH({ px: 560 }),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.overflow('hidden'),
            cm.bgColor('surface-container-lowest'),
            cm.when({ from: 'md' }).minH({ px: 720 }),
          )}
        >
          <div
            className={cm.cn(cm.position('absolute'), cm.inset(0), cm.appStyle('hero-stage-glow'))}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 20),
              cm.offset('right', 20),
              cm.h(64),
              cm.w(64),
              cm.rotate(12),
              cm.cornerRadius('lg'),
              cm.bgColor('primary-container'),
              cm.opacity(20),
              cm.blur('xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', 20),
              cm.offset('left', 20),
              cm.h(48),
              cm.w(48),
              cm.rotate(-6),
              cm.cornerRadius('lg'),
              cm.bgColor('secondary'),
              cm.opacity(10),
              cm.blur('lg'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.sp('mx', 'auto'),
              cm.maxW('4xl'),
              cm.sp('px', 6),
              cm.textAlign('center'),
            )}
          >
            <h1
              className={cm.cn(
                cm.sp('mb', 10),
                cm.textSize('5xl'),
                cm.fontWeight('black'),
                cm.lineHeight('tight'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize({ px: 72 }),
              )}
            >
              {t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' })}
            </h1>
            <div
              className={cm.cn(
                cm.flex({ gap: 'md', wrap: 'wrap' }),
                cm.flexDirection('col'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.when({ from: 'sm' }).flexDirection('row'),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="landing-hero-signup"
                className={cm.cn(
                  pillCta,
                  cm.w('full'),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary-container'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.when({ from: 'sm' }).w('auto'),
                )}
              >
                {t('landing.heroCta', {}, { defaultValue: 'Start listening — free for 30 days' })}
              </Link>
              <Link
                to="/pricing"
                data-mol-id="landing-hero-premium"
                className={cm.cn(
                  pillCta,
                  cm.w('full'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-bright'),
                  cm.when({ from: 'sm' }).w('auto'),
                )}
              >
                {t('landing.heroPremiumCta', {}, { defaultValue: 'Try premium 30 days' })}
              </Link>
            </div>
          </div>
        </section>

        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 12))}>
          <div
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(4),
            )}
          >
            {STATS.map((s) => (
              <div
                key={s.key}
                className={cm.cn(
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container'),
                  cm.sp('p', 6),
                  cm.textAlign('center'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.transition('shadow'),
                )}
              >
                <p
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.when({ from: 'md' }).textSize('4xl'),
                    cm.fontWeight('black'),
                    cm.letterSpacing('tight'),
                    cm.textColor('primary'),
                    cm.tabularNumbers,
                  )}
                >
                  {s.value}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 2),
                  )}
                >
                  {t(`landing.stat.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Feature cards — Sonic Noir surface-container panels with filled icons */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
          <h2
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textAlign('center'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('black'),
              cm.letterSpacing('tight'),
            )}
          >
            {t(
              'landing.featuresHeading',
              {},
              { defaultValue: 'Built for people who actually listen' },
            )}
          </h2>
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
                  'group',
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container'),
                  cm.sp('p', 8),
                  cm.transition('all'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary-container', 10),
                    cm.gradientTo('transparent'),
                    cm.opacity(0),
                    cm.transition('opacity'),
                    cm.duration(500),
                    cm.when({ group: 'hover' }).opacity(100),
                  )}
                  aria-hidden="true"
                />
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.position('relative'),
                    cm.sp('mb', 6),
                    cm.display('block'),
                    cm.textSize('4xl'),
                    cm.textColor('primary'),
                  )}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  {f.icon}
                </span>
                <h3
                  className={cm.cn(
                    cm.position('relative'),
                    cm.sp('mb', 2),
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                  )}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.position('relative'),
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
        </section>

        {/* Pricing — Free + glowing-border Premium per the Stitch design */}
        <section className={cm.bgColor('surface-container-lowest')}>
          <div className={cm.cn(cm.maxW('4xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 24))}>
            <h2
              className={cm.cn(
                cm.sp('mb', 16),
                cm.textAlign('center'),
                cm.textSize('4xl'),
                cm.fontWeight('black'),
                cm.letterSpacing('tight'),
                cm.when({ from: 'md' }).textSize('5xl'),
              )}
            >
              {t('landing.pricing.heading', {}, { defaultValue: 'Choose your frequency.' })}
            </h2>
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
              )}
            >
              <div
                className={cm.cn(
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.bgColor('surface-container'),
                  cm.sp('p', 10),
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('mb', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('landing.pricing.free', {}, { defaultValue: 'Free' })}
                </div>
                <div className={cm.cn(cm.sp('mb', 8), cm.textSize('5xl'), cm.fontWeight('black'))}>
                  $0
                  <span
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('landing.pricing.perMonth', {}, { defaultValue: '/mo' })}
                  </span>
                </div>
                <ul
                  className={cm.cn(
                    cm.sp('mb', 10),
                    cm.spaceBetween(4, 'vertical'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {FREE_FEATURES.map((f) => (
                    <li key={f.key} className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('sm'),
                          cm.textColor('primary'),
                        )}
                        aria-hidden="true"
                      >
                        check
                      </span>
                      {t(`landing.pricing.${f.key}`, {}, { defaultValue: f.defaultText })}
                    </li>
                  ))}
                </ul>
                <Link
                  to="/signup"
                  data-mol-id="landing-pricing-free"
                  className={cm.cn(
                    pillCta,
                    cm.display('block'),
                    cm.w('full'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textAlign('center'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).bgColor('surface-bright'),
                  )}
                >
                  {t('landing.pricing.freeCta', {}, { defaultValue: 'Get Free' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  'glowing-border',
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-high'),
                  cm.sp('p', 10),
                )}
              >
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', 0),
                    cm.offset('right', 0),
                    cm.cornerRadius('lg', 'bottom-left'),
                    cm.bgColor('primary-container'),
                    cm.sp('px', 4),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-primary-container'),
                  )}
                >
                  {t('landing.pricing.popular', {}, { defaultValue: 'Popular' })}
                </div>
                <div
                  className={cm.cn(
                    cm.sp('mb', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('primary'),
                  )}
                >
                  {t('landing.pricing.premium', {}, { defaultValue: 'Premium' })}
                </div>
                <div className={cm.cn(cm.sp('mb', 8), cm.textSize('5xl'), cm.fontWeight('black'))}>
                  $9.99
                  <span
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('landing.pricing.perMonth', {}, { defaultValue: '/mo' })}
                  </span>
                </div>
                <ul
                  className={cm.cn(
                    cm.sp('mb', 10),
                    cm.spaceBetween(4, 'vertical'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {PREMIUM_FEATURES.map((f) => (
                    <li key={f.key} className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('sm'),
                          cm.textColor('primary'),
                        )}
                        aria-hidden="true"
                      >
                        check
                      </span>
                      {t(`landing.pricing.${f.key}`, {}, { defaultValue: f.defaultText })}
                    </li>
                  ))}
                </ul>
                <Link
                  to="/signup"
                  data-mol-id="landing-pricing-premium"
                  className={cm.cn(
                    pillCta,
                    cm.display('block'),
                    cm.w('full'),
                    cm.bgColor('primary-container'),
                    cm.textAlign('center'),
                    cm.textColor('on-primary-container'),
                    cm.when({ on: 'hover' }).opacity(90),
                  )}
                >
                  {t('landing.pricing.premiumCta', {}, { defaultValue: 'Get Premium' })}
                </Link>
              </div>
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
                cm.fontWeight('black'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 4),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Find your next favorite track' })}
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
                { defaultValue: 'Free for 30 days. No ads. Cancel anytime.' },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-final-cta"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.gap(2),
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.letterSpacing('widest'),
                cm.textTransform('uppercase'),
                cm.bgColor('primary-container'),
                cm.textColor('on-primary-container'),
                cm.cornerRadius('full'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('all'),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Start listening — free for 30 days' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}

export default Landing
