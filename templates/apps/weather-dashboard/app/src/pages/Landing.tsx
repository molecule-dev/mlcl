import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { LandingNav } from '../components/LandingNav.js'

const FEATURES = [
  {
    key: 'forecasts',
    defaultTitle: 'Forecasts that read the sky',
    defaultBody:
      'Hourly precision and 10-day outlooks in one editorial strip — never tap-and-pinch through a pop-up again.',
    icon: 'thermostat',
    get tint() {
      return getClassMap().cn(
        getClassMap().bgColor('primary', 15),
        getClassMap().textColor('primary'),
      )
    },
  },
  {
    key: 'radar',
    defaultTitle: 'Radar that scrubs',
    defaultBody:
      'Drag the time scrubber across rain, snow, and lightning layers; swap to satellite when the front is on the way.',
    icon: 'radar',
    get tint() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary', 15),
        getClassMap().textColor('secondary'),
      )
    },
  },
  {
    key: 'alerts',
    defaultTitle: 'Alerts that respect quiet',
    defaultBody:
      'Watches, warnings, and emergencies — per-location subscriptions so the phone only buzzes when it really matters.',
    icon: 'notifications_active',
    get tint() {
      return getClassMap().cn(
        getClassMap().bgColor('warning', 15),
        getClassMap().textColor('warning'),
      )
    },
  },
  {
    key: 'trends',
    defaultTitle: 'Trends with context',
    defaultBody:
      'Compare today against the 30-year climatology, and see whether this winter is actually worse than last year.',
    icon: 'trending_up',
    get tint() {
      return getClassMap().cn(
        getClassMap().bgColor('accent', 15),
        getClassMap().textColor('accent'),
      )
    },
  },
] as const

const BADGES = [
  { icon: 'shield', key: 'secure', defaultLabel: 'Encrypted in transit' },
  { icon: 'cloud_download', key: 'cached', defaultLabel: 'Smart cached' },
  { icon: 'place', key: 'multi', defaultLabel: 'Unlimited saved locations' },
] as const

/* Decorative sample hourly strip for the hero glass card (design: 6-up strip
   with the 4PM/5PM rain cells highlighted in the primary). */
const HOURLY = [
  { key: 'now', defaultLabel: 'Now', icon: 'partly_cloudy_day', defaultTemp: '62°', rain: false },
  { key: 'h2', defaultLabel: '2 PM', icon: 'cloud', defaultTemp: '61°', rain: false },
  { key: 'h3', defaultLabel: '3 PM', icon: 'cloud', defaultTemp: '59°', rain: false },
  { key: 'h4', defaultLabel: '4 PM', icon: 'rainy', defaultTemp: '57°', rain: true },
  { key: 'h5', defaultLabel: '5 PM', icon: 'rainy', defaultTemp: '55°', rain: true },
  { key: 'h6', defaultLabel: '6 PM', icon: 'cloudy', defaultTemp: '54°', rain: false },
] as const

const STATS = [
  {
    key: 'stations',
    defaultValue: '10,000+',
    labelKey: 'weatherStations',
    defaultLabel: 'Weather Stations',
    accent: false,
  },
  {
    key: 'precision',
    defaultValue: '99.8%',
    labelKey: 'alertPrecision',
    defaultLabel: 'Alert Precision',
    accent: true,
  },
  {
    key: 'countries',
    defaultValue: '62',
    labelKey: 'countries',
    defaultLabel: 'Countries',
    accent: false,
  },
  {
    key: 'updates',
    defaultValue: '60s',
    labelKey: 'updateFrequency',
    defaultLabel: 'Update Frequency',
    accent: false,
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()

  // The design splits the hero headline into a light first movement and an
  // extralight, muted final word ("See what's / coming"). Splitting the
  // translated title at its last word keeps the treatment working in every
  // locale.
  const heroTitle = t(
    'landing.heroTitle',
    { tagline: APP_TAGLINE },
    { defaultValue: '{{tagline}}' },
  )
  const titleWords = heroTitle.split(' ')
  const titleTail = titleWords.pop() ?? ''
  const titleHead = titleWords.join(' ')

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

      <main className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
        {/* Atmospheric background gradients (design: fixed cyan/navy blobs) */}
        <div
          className={cm.cn(
            cm.position('fixed'),
            cm.inset(0),
            cm.zIndex(-10),
            cm.pointerEvents('none'),
          )}
          aria-hidden="true"
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', { percent: -20 }),
              cm.offset('left', { percent: -10 }),
              cm.w({ percent: 50 }),
              cm.h({ percent: 50 }),
              cm.cornerRadius('full'),
              cm.bgColor('primary', 20),
              cm.blur({ px: 120 }),
            )}
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', { percent: -10 }),
              cm.offset('right', { percent: -10 }),
              cm.w({ percent: 60 }),
              cm.h({ percent: 60 }),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 50),
              cm.blur({ px: 100 }),
            )}
          />
        </div>

        {/* Hero */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('pt', 16),
            cm.sp('pb', 24),
            cm.when({ from: 'md' }).sp('pt', 24),
            cm.when({ from: 'md' }).sp('pb', 32),
          )}
        >
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.gap(16),
              cm.alignItems('center'),
            )}
          >
            <div className={cm.spaceBetween(8, 'vertical')}>
              <p
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.letterSpacing('wide'),
                  cm.textColor('primary'),
                  cm.gap(2),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                  satellite_alt
                </span>
                {t('landing.eyebrow', {}, { defaultValue: 'Hyperlocal weather intelligence' })}
              </p>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('7xl'),
                  cm.when({ from: 'lg' }).textSize({ px: 96 }),
                  cm.fontWeight('light'),
                  cm.lineHeight({ ratio: 0.95 }),
                  cm.letterSpacing('tight'),
                )}
              >
                {titleHead ? `${titleHead} ` : ''}
                <span
                  className={cm.cn(cm.fontWeight('extralight'), cm.textColor('on-surface-variant'))}
                >
                  {titleTail}
                </span>
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('lg'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.heroSubtitle',
                  {},
                  {
                    defaultValue:
                      'Atmospheric forecasts, scrub-able radar, and severity-tinted alerts across every saved location — built for outdoor planners who want depth without the clutter.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                  cm.flexDirection('col'),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                  cm.gap(4),
                  cm.sp('pt', 4),
                )}
              >
                <Link
                  to="/signup"
                  data-mol-id="landing-hero-signup"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontWeight('medium'),
                    cm.textSize('lg'),
                    cm.bgColor('primary'),
                    cm.when({ on: 'hover' }).bgColor('primary-light'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('full'),
                    cm.transition('colors'),
                    cm.shadow('lg'),
                    cm.shadowColor('primary', 25),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.gap(2),
                  )}
                >
                  {t('landing.heroCta', {}, { defaultValue: 'Start tracking' })}
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
                <Link
                  to="/login"
                  data-mol-id="landing-hero-signin"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontWeight('medium'),
                    cm.textSize('lg'),
                    cm.cornerRadius('full'),
                    cm.borderWidth(),
                    cm.borderColor('on-surface', undefined, 10),
                    cm.when({ on: 'hover' }).bgColor('on-surface', 5),
                    cm.transition('colors'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
                  cm.sp('pt', 4),
                  cm.gap(6),
                )}
              >
                {BADGES.map((b) => (
                  <div
                    key={b.key}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                      cm.gap(2),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      {b.icon}
                    </span>
                    {t(`landing.badge.${b.key}`, {}, { defaultValue: b.defaultLabel })}
                  </div>
                ))}
              </div>
            </div>

            {/* Hero glass weather card */}
            <div className={cm.position('relative')}>
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(-4),
                  cm.bgColor('primary', 20),
                  cm.cornerRadius('full'),
                  cm.blur('3xl'),
                  cm.opacity(50),
                )}
                aria-hidden="true"
              />
              <div
                className={cm.cn(
                  'glass',
                  cm.cornerRadius('3xl'),
                  cm.sp('p', 6),
                  cm.when({ from: 'md' }).sp('p', 8),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.justifyContent('between'),
                    cm.alignItems('start'),
                    cm.sp('mb', 8),
                  )}
                >
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize('2xl'),
                        cm.fontWeight('semibold'),
                        cm.letterSpacing('tight'),
                      )}
                    >
                      {t('landing.sampleLocation', {}, { defaultValue: 'Brooklyn, NY' })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.sp('mt', 1),
                      )}
                    >
                      {t('landing.sampleCoords', {}, { defaultValue: '40.7128° N, 74.0060° W' })}
                    </p>
                  </div>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('accent'),
                      cm.bgColor('accent', 10),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.cornerRadius('full'),
                      cm.gap(1.5),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.w(1.5),
                        cm.h(1.5),
                        cm.cornerRadius('full'),
                        cm.bgColor('accent'),
                        cm.animation('pulse'),
                      )}
                      aria-hidden="true"
                    />
                    {t('landing.sampleLive', {}, { defaultValue: 'Live' })}
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(6),
                    cm.sp('mb', 8),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('8xl'),
                      cm.lineHeight('none'),
                      cm.fontWeight('extralight'),
                      cm.letterSpacing('tighter'),
                      cm.tabularNumbers,
                    )}
                  >
                    {t('landing.sampleTemp', {}, { defaultValue: '64°' })}
                  </span>
                  <div className={cm.spaceBetween(1, 'vertical')}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('5xl'),
                        cm.textColor('on-surface-variant'),
                      )}
                      aria-hidden="true"
                    >
                      partly_cloudy_day
                    </span>
                    <p className={cm.cn(cm.textSize('xl'), cm.fontWeight('medium'))}>
                      {t('landing.sampleCondition', {}, { defaultValue: 'Partly cloudy' })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('landing.sampleFeelsLike', {}, { defaultValue: 'Feels like 61°' })}
                    </p>
                  </div>
                </div>
                {/* Hourly strip */}
                <div
                  className={cm.cn(
                    cm.grid({ gap: 'xs' }),
                    cm.gridColumns(3),
                    cm.when({ from: 'sm' }).gridColumns(6),
                    cm.gap(2),
                    cm.sp('mb', 6),
                    cm.bgColor('background', 50),
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                  )}
                >
                  {HOURLY.map((h) => (
                    <div
                      key={h.key}
                      className={cm.cn(
                        cm.display('flex'),
                        cm.flexDirection('col'),
                        cm.alignItems('center'),
                        cm.gap(2),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.textTransform('uppercase'),
                        )}
                      >
                        {t(`landing.sampleHour.${h.key}`, {}, { defaultValue: h.defaultLabel })}
                      </span>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('xl'),
                          h.rain ? cm.textColor('primary') : cm.textColor('on-surface-variant'),
                        )}
                        aria-hidden="true"
                      >
                        {h.icon}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('medium'),
                          h.rain ? cm.textColor('primary') : undefined,
                        )}
                      >
                        {t(`landing.sampleHourTemp.${h.key}`, {}, { defaultValue: h.defaultTemp })}
                      </span>
                    </div>
                  ))}
                </div>
                {/* Gauges */}
                <div className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(4))}>
                  <div
                    className={cm.cn(
                      cm.bgColor('background', 50),
                      cm.sp('p', 4),
                      cm.cornerRadius('xl'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                    )}
                  >
                    <div>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.sp('mb', 1),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                          cm.fontWeight('semibold'),
                        )}
                      >
                        {t('landing.sampleUv', {}, { defaultValue: 'UV Index' })}
                      </p>
                      <p
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize('lg'),
                          cm.fontWeight('medium'),
                          cm.textColor('accent'),
                        )}
                      >
                        {t('landing.sampleUvValue', {}, { defaultValue: '3 Moderate' })}
                      </p>
                    </div>
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('accent'))}
                      aria-hidden="true"
                    >
                      light_mode
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.bgColor('background', 50),
                      cm.sp('p', 4),
                      cm.cornerRadius('xl'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                    )}
                  >
                    <div>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.sp('mb', 1),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                          cm.fontWeight('semibold'),
                        )}
                      >
                        {t('landing.sampleHumidity', {}, { defaultValue: 'Humidity' })}
                      </p>
                      <p
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize('lg'),
                          cm.fontWeight('medium'),
                          cm.textColor('primary'),
                        )}
                      >
                        {t('landing.sampleHumidityValue', {}, { defaultValue: '72%' })}
                      </p>
                    </div>
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                      aria-hidden="true"
                    >
                      water_drop
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Stats band */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 50),
            cm.bgColor('surface', 40),
            cm.backdropBlur('sm'),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 12))}>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(2),
                cm.when({ from: 'md' }).gridColumns(4),
                cm.when({ from: 'md' }).divider('x'),
                cm.dividerColor('primary', 20),
              )}
            >
              {STATS.map((s) => (
                <div
                  key={s.key}
                  className={cm.cn(cm.textAlign('center'), cm.sp('px', 4), cm.sp('py', 4))}
                >
                  <div
                    className={cm.cn(
                      cm.textSize('4xl'),
                      cm.when({ from: 'md' }).textSize('5xl'),
                      cm.fontWeight('extralight'),
                      cm.letterSpacing('tight'),
                      cm.sp('mb', 2),
                      s.accent ? cm.textColor('accent') : undefined,
                    )}
                  >
                    {t(`landing.stat.${s.key}`, {}, { defaultValue: s.defaultValue })}
                  </div>
                  <div
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {t(`landing.statLabel.${s.labelKey}`, {}, { defaultValue: s.defaultLabel })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 24))}>
          <div className={cm.cn(cm.textAlign('center'), cm.sp('mb', 16))}>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('light'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 4),
              )}
            >
              {t(
                'landing.featuresHeading',
                {},
                { defaultValue: 'Atmospheric depth, glanceable detail' },
              )}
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
                    'From hyper-local point forecasts to scrub-able radar, Tempest provides clarity in a chaotic atmosphere.',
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
              cm.gap(6),
            )}
          >
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  'glass',
                  cm.cornerRadius('2xl'),
                  cm.sp('p', 8),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.alignItems('start'),
                  'group',
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(12),
                    cm.h(12),
                    cm.roundedFull,
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.sp('mb', 6),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                    f.tint,
                  )}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.sp('mb', 3),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className={cm.cn(cm.maxW('4xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('pb', 24))}>
          <div
            className={cm.cn(
              'glass',
              cm.cornerRadius('3xl'),
              cm.sp('p', 10),
              cm.when({ from: 'md' }).sp('p', 16),
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.textAlign('center'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.gradientDirection('b'),
                cm.gradientFrom('primary', 10),
                cm.gradientTo('transparent'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.spaceBetween(6, 'vertical'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.fontWeight('light'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(
                  'landing.ctaHeading',
                  {},
                  { defaultValue: 'See what is coming, before it gets here' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('xl'),
                  cm.sp('mx', 'auto'),
                )}
              >
                {t(
                  'landing.ctaBody',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'Pin every place you care about. {{appName}} keeps the radar warm and the alerts quiet until the sky actually changes.',
                  },
                )}
              </p>
              <Link
                to="/signup"
                data-mol-id="landing-final-signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('semibold'),
                  cm.textSize('lg'),
                  cm.bgColor('inverse-surface'),
                  cm.textColor('inverse-on-surface'),
                  cm.when({ on: 'hover' }).bgColor('primary'),
                  cm.when({ on: 'hover' }).textColor('on-primary'),
                  cm.cornerRadius('full'),
                  cm.transition('colors'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.gap(2),
                )}
              >
                {t('landing.heroCta', {}, { defaultValue: 'Start tracking' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 50),
          cm.bgColor('surface', 60),
          cm.sp('py', 12),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.flex({ direction: 'col', align: 'center', justify: 'between' }),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.gap(6),
          )}
        >
          {/* footer lockup: shared BrandWordmark (footer variant keeps the
              per-page brand-wordmark e2e contract header-scoped) */}
          <BrandWordmark as="span" size="sm" footer />
          <nav
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', wrap: 'wrap' }),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.gap(6),
            )}
            aria-label={t('landing.footerNav', {}, { defaultValue: 'Footer' })}
          >
            <Link
              to="/about"
              data-mol-id="landing-footer-about"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.footer.about', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/privacy"
              data-mol-id="landing-footer-privacy"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.footer.privacy', {}, { defaultValue: 'Privacy Policy' })}
            </Link>
            <Link
              to="/terms"
              data-mol-id="landing-footer-terms"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.footer.terms', {}, { defaultValue: 'Terms of Service' })}
            </Link>
          </nav>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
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
