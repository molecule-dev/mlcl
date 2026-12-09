import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'live-draw',
    defaultTitle: 'Live whole-home draw',
    defaultBody: 'Watt-by-watt readings refresh every 5 seconds — circuit, room, or device.',
    icon: 'electric_meter',
    get tint() {
      return getClassMap().textColor('primary')
    },
  },
  {
    key: 'solar',
    defaultTitle: 'Solar + battery flow',
    defaultBody: 'Track production, self-consumption, and grid export — every flow at a glance.',
    icon: 'solar_power',
    get tint() {
      return getClassMap().textColor('warning')
    },
  },
  {
    key: 'cost',
    defaultTitle: 'Cost forecasting',
    defaultBody:
      'Time-of-use rate plans with peak / off-peak split — know what today will cost before it ends.',
    icon: 'savings',
    get tint() {
      return getClassMap().textColor('success')
    },
  },
  {
    key: 'alerts',
    defaultTitle: 'Alerts that catch spikes',
    defaultBody:
      'High-usage, low-production, peak-demand — push, email, or both, with thresholds you set.',
    icon: 'notifications_active',
    get tint() {
      return getClassMap().textColor('error')
    },
  },
] as const

/**
 * Marketing landing page for Voltrace.
 *
 * Catalog §1.2 + §14.x — sticky branded nav, gradient hero (§14.1) with
 * sample auth'd hero card mirror (PowerHeroCard treatment), feature quad
 * (§14.2), CTA band, brand footer.
 *
 * Pattern source: smart-home-dashboard's Landing.tsx.
 */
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
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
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
          <Link
            to="/"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.textSize('xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
            )}
          >
            <BrandWordmark as="span" />
          </Link>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('full'),
                  cm.when({ on: 'hover' }).bgColor('primary', 90),
                  cm.transition('colors'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/pricing"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  )}
                >
                  {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
                </Link>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('full'),
                    cm.when({ on: 'hover' }).bgColor('primary', 90),
                    cm.transition('colors'),
                  )}
                >
                  {t(
                    'landing.getStarted',
                    { appName: APP_NAME },
                    { defaultValue: 'Plug in {{appName}}' },
                  )}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary-container'),
              cm.gradientVia('surface'),
              cm.gradientTo('surface'),
              cm.pointerEvents('none'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.when({ from: 'md' }).sp('py', 28),
              cm.when({ from: 'lg' }).sp('py', 32),
              cm.position('relative'),
            )}
          >
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(12),
                cm.gap(12),
                cm.alignItems('center'),
              )}
            >
              <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}>
                <p
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.cornerRadius('full'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 60),
                    cm.bgColor('surface', 70),
                    cm.backdropBlur(),
                    cm.sp('px', 4),
                    cm.sp('py', 1.5),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('primary'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    bolt
                  </span>
                  {t('landing.eyebrow', {}, { defaultValue: 'Realtime energy intelligence' })}
                </p>
                <h1
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize('6xl'),
                    cm.when({ from: 'lg' }).textSize('7xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.lineHeight({ ratio: 0.95 }),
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
                    cm.sp('mb', 10),
                    cm.textColor('on-surface-variant'),
                    cm.maxW('xl'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    {},
                    {
                      defaultValue:
                        'Live wattage, solar production, time-of-use cost, and high-usage alerts in a control-room shell built for solar homes and facility teams.',
                    },
                  )}
                </p>
                <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
                  <Link
                    to="/signup"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('semibold'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.cornerRadius('full'),
                      cm.when({ on: 'hover' }).bgColor('primary', 90),
                      cm.transition('colors'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                    )}
                  >
                    {t(
                      'landing.heroCta',
                      { appName: APP_NAME },
                      { defaultValue: 'Plug in {{appName}}' },
                    )}
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      arrow_forward
                    </span>
                  </Link>
                  <Link
                    to="/login"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('full'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                  </Link>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
                    cm.sp('mt', 12),
                  )}
                >
                  {[
                    { icon: 'verified', key: 'utility', defaultLabel: 'Utility-grade meters' },
                    { icon: 'solar_power', key: 'solar', defaultLabel: 'Solar + battery' },
                    { icon: 'lock', key: 'private', defaultLabel: 'Private by default' },
                  ].map((b) => (
                    <div
                      key={b.key}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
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

              <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5))}>
                <div
                  className={cm.cn(
                    cm.flex({ direction: 'col', justify: 'between' }),
                    cm.sp('p', 8),
                    cm.minH({ px: 300 }),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-container'),
                    cm.cornerRadius({ rem: 2 }),
                    cm.textColor('white'),
                    cm.position('relative'),
                    cm.overflow('hidden'),
                    cm.shadow('2xl'),
                    cm.shadowColor('primary', 30),
                  )}
                >
                  <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
                    <p
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('primary-fixed', 80),
                        cm.sp('mb', 2),
                      )}
                    >
                      {t('landing.sampleCardLabel', {}, { defaultValue: 'Whole-home draw' })}
                    </p>
                    <div className={cm.flex({ align: 'baseline', gap: 'sm' })}>
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize('5xl'),
                          cm.fontWeight('extrabold'),
                          cm.letterSpacing('tighter'),
                          cm.tabularNumbers,
                        )}
                      >
                        {t('landing.sampleWatts', {}, { defaultValue: '2,140 W' })}
                      </span>
                      <span
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 11 }),
                          cm.fontWeight('bold'),
                          cm.bgColor('surface', 20),
                          cm.backdropBlur('md'),
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.gap(1),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                          aria-hidden="true"
                        >
                          solar_power
                        </span>
                        {t('landing.sampleSolar', {}, { defaultValue: '+3,820 W solar' })}
                      </span>
                    </div>
                    <p
                      className={cm.cn(
                        cm.sp('mt', 3),
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.textColor('white', 90),
                        cm.tabularNumbers,
                      )}
                    >
                      {t(
                        'landing.sampleSummary',
                        {},
                        { defaultValue: 'Exporting 1,680 W to grid · 18.4 kWh today' },
                      )}
                    </p>
                  </div>
                  <div
                    className={cm.cn(
                      cm.position('relative'),
                      cm.zIndex(10),
                      cm.sp('mt', 8),
                      cm.h(20),
                    )}
                  >
                    <svg
                      className={cm.cn(cm.w('full'), cm.h('full'))}
                      viewBox="0 0 400 100"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M0,80 Q40,60 80,55 T160,40 T240,60 T320,30 T400,45 L400,100 L0,100 Z"
                        fill="white"
                        opacity="0.3"
                      />
                      <path
                        d="M0,80 Q40,60 80,55 T160,40 T240,60 T320,30 T400,45"
                        fill="none"
                        stroke="white"
                        strokeWidth="3"
                      />
                    </svg>
                  </div>
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('right', -16),
                      cm.offset('bottom', -16),
                      cm.w(64),
                      cm.h(64),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface', 10),
                      cm.blur('3xl'),
                    )}
                    aria-hidden="true"
                  />
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('right', 8),
                      cm.offset('top', 8),
                      cm.w(16),
                      cm.h(16),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary-fixed', 20),
                      cm.blur('xl'),
                    )}
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Social-proof band — works-with integrations */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface'),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 10),
              cm.textCenter,
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant', 80),
                cm.sp('mb', 6),
              )}
            >
              {t(
                'landing.integrationsLabel',
                {},
                { defaultValue: 'Works with the gear you already own' },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'lg', wrap: 'wrap' }),
              )}
            >
              {[
                { icon: 'electric_meter', key: 'meters', defaultLabel: 'Utility meters' },
                { icon: 'solar_power', key: 'inverters', defaultLabel: 'Solar inverters' },
                { icon: 'battery_charging_full', key: 'batteries', defaultLabel: 'Battery stacks' },
                { icon: 'ev_station', key: 'ev', defaultLabel: 'EV chargers' },
                { icon: 'developer_board', key: 'panels', defaultLabel: 'Smart panels' },
              ].map((b) => (
                <div
                  key={b.key}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                    {b.icon}
                  </span>
                  {t(`landing.integration.${b.key}`, {}, { defaultValue: b.defaultLabel })}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
          <h2
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textCenter,
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t(
              'landing.featuresHeading',
              {},
              { defaultValue: 'Every watt, every minute, in one shell' },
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
                  cm.sp('p', 6),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.when({ on: 'hover' }).shadow('2xl'),
                  cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
                  cm.transition('all'),
                  'group',
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.display('inline-flex'),
                    cm.bgColor('surface'),
                    cm.cornerRadius('xl'),
                    cm.shadow('sm'),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                    f.tint,
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))} aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.sp('mt', 5),
                    cm.sp('mb', 2),
                    cm.fontWeight('bold'),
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

        {/* Why-choose-us — reason cards with icon tiles */}
        <section
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
            <h2
              className={cm.cn(
                cm.sp('mb', 3),
                cm.textCenter,
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.why.heading',
                { appName: APP_NAME },
                { defaultValue: 'Why homes and facility teams choose {{appName}}' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mb', 12),
                cm.textCenter,
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.why.sub',
                {},
                {
                  defaultValue:
                    'Control-room accuracy without the control-room complexity — set it up once and let the watts explain themselves.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {[
                {
                  icon: 'speed',
                  key: 'accuracy',
                  defaultTitle: 'Utility-grade accuracy',
                  defaultBody:
                    'Readings refresh every 5 seconds at circuit level — no estimates, no last-month surprises.',
                  tint: cm.cn(cm.textColor('primary'), cm.bgColor('surface-container')),
                },
                {
                  icon: 'lock',
                  key: 'privacy',
                  defaultTitle: 'Private by default',
                  defaultBody:
                    'Your energy data stays yours — stored locally first, shared with nothing unless you say so.',
                  tint: cm.cn(cm.textColor('secondary'), cm.bgColor('secondary-container')),
                },
                {
                  icon: 'savings',
                  key: 'savings',
                  defaultTitle: 'It pays for itself',
                  defaultBody:
                    'Homes on time-of-use plans typically find double-digit bill savings in the first quarter.',
                  tint: cm.cn(cm.textColor('tertiary'), cm.bgColor('tertiary-container')),
                },
              ].map((r) => (
                <div
                  key={r.key}
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.bgColor('surface'),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).shadow('xl'),
                    cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
                    cm.when({ on: 'hover' }).translateY(-1),
                    cm.transition('all'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.sp('p', 3),
                      cm.display('inline-flex'),
                      cm.cornerRadius('xl'),
                      r.tint,
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
                      aria-hidden="true"
                    >
                      {r.icon}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.sp('mt', 5),
                      cm.sp('mb', 2),
                      cm.fontWeight('bold'),
                    )}
                  >
                    {t(`landing.why.${r.key}.title`, {}, { defaultValue: r.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(`landing.why.${r.key}.body`, {}, { defaultValue: r.defaultBody })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          className={cm.cn(cm.bgColor('inverse-surface'), cm.textColor('inverse-on-surface'))}
        >
          <div
            className={cm.cn(
              cm.maxW('4xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.textAlign('center'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.sp('mb', 4),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.ctaHeading',
                {},
                { defaultValue: 'Pair your meter, see the watts in minutes' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.sp('mb', 8),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
                cm.opacity(80),
              )}
            >
              {t(
                'landing.ctaBody',
                { appName: APP_NAME },
                {
                  defaultValue:
                    '{{appName}} talks to most utility-grade meters, solar inverters, and battery stacks — wired or over WiFi.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.fontWeight('semibold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('full'),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
                cm.transition('colors'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.shadow('lg'),
                cm.shadowColor('black', 20),
              )}
            >
              {t('landing.heroCta', { appName: APP_NAME }, { defaultValue: 'Plug in {{appName}}' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
            <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 6), cm.opacity(70))}>
              {t(
                'landing.ctaNote',
                {},
                { defaultValue: 'Free for one home. No credit card required.' },
              )}
            </p>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.sp('py', 8),
          cm.textCenter,
          cm.textSize('sm'),
          cm.bgColor('surface'),
          cm.textColor('on-surface-variant'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
        )}
      >
        <p>
          {t(
            'landing.copyright',
            { year: new Date().getFullYear(), app: APP_NAME, tagline: APP_TAGLINE },
            { defaultValue: '© {{year}} {{app}}. {{tagline}}.' },
          )}
        </p>
      </footer>
    </div>
  )
}
