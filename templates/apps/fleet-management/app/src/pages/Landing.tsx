import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'live_map',
    defaultTitle: 'Live fleet map',
    defaultBody: 'Every vehicle, every status, every minute. Auto-refresh keeps the view current.',
    icon: 'map',
  },
  {
    key: 'alerts',
    defaultTitle: 'Smart alerts',
    defaultBody: 'Low-fuel, idle-too-long, geofence breaches — escalated by severity, never noise.',
    icon: 'notifications_active',
  },
  {
    key: 'maintenance',
    defaultTitle: 'Maintenance ahead',
    defaultBody: 'Predictive scheduling by mileage and engine hours. No more surprise breakdowns.',
    icon: 'build',
  },
  {
    key: 'driver_score',
    defaultTitle: 'Driver scores',
    defaultBody:
      'Per-driver safety scoring with trip-by-trip event history and certification tracking.',
    icon: 'shield_person',
  },
] as const

/* Hero stat band (design: mono numerals over a hairline rule on navy). */
const HERO_STATS = [
  { key: 'milesTracked', value: '12M+', label: 'Miles tracked', accent: true },
  { key: 'uptime', value: '99.9%', label: 'Uptime', accent: false },
  { key: 'integrations', value: '15+', label: 'Integrations', accent: false },
] as const

/* Live-map markers (design: glowing dots with mono unit callsigns). */
const MAP_UNITS = [
  {
    id: 'UNIT-A12',
    get pos() {
      return getClassMap().cn(
        getClassMap().offset('top', '1/4'),
        getClassMap().offset('left', '1/4'),
      )
    },
    get dot() {
      return getClassMap().bgColor({ var: '--color-ops-live' })
    },
    get glow() {
      return getClassMap().shadow({ x: 0, y: 0, blur: 10, color: { var: '--color-ops-live' } })
    },
  },
  {
    id: 'UNIT-B04',
    get pos() {
      return getClassMap().cn(
        getClassMap().offset('top', '1/2'),
        getClassMap().offset('left', '2/3'),
      )
    },
    get dot() {
      return getClassMap().bgColor({ var: '--color-brand-cyan-bright' })
    },
    get glow() {
      return getClassMap().shadow({
        x: 0,
        y: 0,
        blur: 10,
        color: { var: '--color-brand-cyan-bright' },
      })
    },
  },
  {
    id: 'UNIT-C88',
    get pos() {
      return getClassMap().cn(
        getClassMap().offset('bottom', '1/3'),
        getClassMap().offset('left', '1/2'),
      )
    },
    get dot() {
      return getClassMap().bgColor({ var: '--color-ops-marker-amber' })
    },
    get glow() {
      return getClassMap().shadow({
        x: 0,
        y: 0,
        blur: 10,
        color: { var: '--color-ops-marker-amber' },
      })
    },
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
          cm.bgColor({ var: '--color-ops-navy' }),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor({ var: '--color-ops-line' }),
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
                to="/dashboard"
                data-mol-id="landing-nav-dashboard"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.bgColor({ var: '--color-brand-cyan' }),
                  cm.when({ on: 'hover' }).bgColor({ var: '--color-brand-cyan-strong' }),
                  cm.textColor('white'),
                  cm.cornerRadius({ rem: 0.5 }),
                  cm.transition('colors'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/pricing"
                  data-mol-id="landing-nav-pricing"
                  className={cm.cn(
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('block'),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor({ var: '--color-ops-navlink' }),
                    cm.when({ on: 'hover' }).textColor('white'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.pricingLink', {}, { defaultValue: 'Pricing' })}
                </Link>
                <Link
                  to="/login"
                  data-mol-id="landing-nav-sign-in"
                  className={cm.cn(
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('block'),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor({ var: '--color-ops-navlink' }),
                    cm.when({ on: 'hover' }).textColor('white'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="landing-nav-get-started"
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.bgColor({ var: '--color-brand-cyan' }),
                    cm.when({ on: 'hover' }).bgColor({ var: '--color-brand-cyan-strong' }),
                    cm.textColor('white'),
                    cm.cornerRadius({ rem: 0.5 }),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Get a demo' })}
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — navy operations console with a live-map product panel */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.bgColor({ var: '--color-ops-navy' }),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.position('relative'),
              cm.zIndex(10),
              cm.sp('py', 20),
              cm.when({ from: 'md' }).sp('py', 24),
            )}
          >
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(2),
                cm.gap(16),
                cm.alignItems('center'),
              )}
            >
              <div className={cm.spaceBetween(8, 'vertical')}>
                <h1
                  className={cm.cn(
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize('6xl'),
                    cm.fontWeight('black'),
                    cm.lineHeight('tight'),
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
                    cm.textColor({ var: '--color-ops-muted' }),
                    cm.maxW('xl'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    {},
                    {
                      defaultValue:
                        "Live vehicle telemetry, smart alerts, and driver scoring — built for dispatchers who can't miss a beat.",
                    },
                  )}
                </p>
                <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
                  <Link
                    to="/signup"
                    data-mol-id="landing-hero-cta"
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.sp('px', 6),
                      cm.sp('py', 3),
                      cm.fontWeight('medium'),
                      cm.bgColor({ var: '--color-brand-cyan' }),
                      cm.when({ on: 'hover' }).bgColor({ var: '--color-brand-cyan-strong' }),
                      cm.textColor('white'),
                      cm.cornerRadius({ rem: 0.5 }),
                      cm.transition('colors'),
                    )}
                  >
                    {t('landing.heroCta', {}, { defaultValue: 'Get a demo' })}
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      arrow_forward
                    </span>
                  </Link>
                  <Link
                    to="/login"
                    data-mol-id="landing-hero-sign-in"
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 3),
                      cm.fontWeight('medium'),
                      cm.borderWidth(),
                      cm.borderColor({ var: '--color-ops-line' }),
                      cm.bgColor('white', 5),
                      cm.when({ on: 'hover' }).bgColor('white', 10),
                      cm.textColor('white'),
                      cm.cornerRadius({ rem: 0.5 }),
                      cm.transition('colors'),
                    )}
                  >
                    {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                  </Link>
                </div>
                <div
                  className={cm.cn(
                    cm.sp('pt', 8),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor({ var: '--color-ops-line' }),
                    cm.display('grid'),
                    cm.gridColumns(3),
                    cm.gap(6),
                  )}
                >
                  {HERO_STATS.map((s) => (
                    <div key={s.key}>
                      <div
                        className={
                          cm.cn(
                            cm.textSize('2xl'),
                            cm.fontWeight('medium'),
                            cm.tabularNumbers,
                            '[font-family:var(--font-data)]',
                          ) +
                          ' ' +
                          (s.accent
                            ? cm.textColor({ var: '--color-brand-cyan-bright' })
                            : cm.textColor('white'))
                        }
                      >
                        {s.value}
                      </div>
                      <div
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor({ var: '--color-ops-faint' }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                          cm.sp('mt', 1),
                        )}
                      >
                        {t(`landing.stat.${s.key}`, {}, { defaultValue: s.label })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live-map product panel */}
              <div className={cm.position('relative')}>
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.bgColor({ var: '--color-brand-cyan-bright' }, 20),
                    cm.blur('3xl'),
                    cm.cornerRadius('full'),
                  )}
                  aria-hidden="true"
                />
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.overflow('hidden'),
                    cm.cornerRadius({ rem: 0.5 }),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--color-ops-line' }),
                    cm.shadow('2xl'),
                    cm.bgColor({ var: '--color-ops-panel' }),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.h({ px: 420 }),
                    cm.when({ from: 'md' }).h({ px: 500 }),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.bgColor({ var: '--color-ops-navy-deep' }),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor({ var: '--color-ops-line' }),
                      cm.sp('p', 4),
                      cm.display('flex'),
                      cm.justifyContent('between'),
                      cm.alignItems('center'),
                    )}
                  >
                    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <span
                        className={cm.cn(
                          cm.position('relative'),
                          cm.display('flex'),
                          cm.h(2),
                          cm.w(2),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.position('absolute'),
                            cm.display('inline-flex'),
                            cm.h('full'),
                            cm.w('full'),
                            cm.cornerRadius('full'),
                            cm.bgColor({ var: '--color-ops-live' }),
                            cm.opacity(75),
                            cm.animation('ping'),
                          )}
                        />
                        <span
                          className={cm.cn(
                            cm.position('relative'),
                            cm.display('inline-flex'),
                            cm.cornerRadius('full'),
                            cm.h(2),
                            cm.w(2),
                            cm.bgColor({ var: '--color-ops-live' }),
                          )}
                        />
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor({ var: '--color-ops-live' }),
                          cm.fontFamily('data'),
                        )}
                      >
                        {t('landing.mockLiveOperations', {}, { defaultValue: 'Live operations' })}
                      </span>
                    </div>
                    <div className={cm.cn(cm.display('flex'), cm.gap(2))} aria-hidden="true">
                      <span
                        className={cm.cn(
                          cm.w(2.5),
                          cm.h(2.5),
                          cm.cornerRadius('full'),
                          cm.bgColor('white', 10),
                        )}
                      />
                      <span
                        className={cm.cn(
                          cm.w(2.5),
                          cm.h(2.5),
                          cm.cornerRadius('full'),
                          cm.bgColor('white', 10),
                        )}
                      />
                      <span
                        className={cm.cn(
                          cm.w(2.5),
                          cm.h(2.5),
                          cm.cornerRadius('full'),
                          cm.bgColor('white', 10),
                        )}
                      />
                    </div>
                  </div>
                  <div
                    className={cm.cn(
                      cm.flexFactor(1),
                      cm.position('relative'),
                      cm.bgColor({ var: '--color-ops-panel' }),
                    )}
                  >
                    <div
                      className={cm.cn(
                        'landing-dot-grid',
                        cm.position('absolute'),
                        cm.inset(0),
                        cm.opacity(30),
                      )}
                      aria-hidden="true"
                    />
                    {MAP_UNITS.map((u) => (
                      <div
                        key={u.id}
                        className={[
                          cm.position('absolute'),
                          u.pos,
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                        ].join(' ')}
                      >
                        <div
                          className={[
                            cm.w(3),
                            cm.h(3),
                            cm.cornerRadius('full'),
                            cm.borderWidth(2),
                            cm.borderColor({ var: '--color-ops-navy' }),
                            cm.zIndex(10),
                            u.dot,
                            u.glow,
                          ].join(' ')}
                        />
                        <div
                          className={cm.cn(
                            cm.position('absolute'),
                            cm.offset('top', 'full'),
                            cm.sp('mt', 1),
                            cm.bgColor('white', 5),
                            cm.borderWidth(),
                            cm.borderColor({ var: '--color-ops-line' }),
                            cm.cornerRadius('default'),
                            cm.sp('px', 2),
                            cm.sp('py', 1),
                            cm.textSize({ px: 10 }),
                            cm.textColor('white'),
                            cm.whiteSpace('nowrap'),
                            cm.fontFamily('data'),
                          )}
                        >
                          {u.id}
                        </div>
                      </div>
                    ))}
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('top', 4),
                        cm.offset('right', 4),
                        cm.w(40),
                        cm.bgColor({ var: '--color-ops-navy' }, 90),
                        cm.backdropBlur(),
                        cm.borderWidth(),
                        cm.borderColor({ var: '--color-ops-line' }),
                        cm.cornerRadius({ rem: 0.5 }),
                        cm.sp('p', 3),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.textColor({ var: '--color-ops-muted' }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                          cm.sp('mb', 1),
                        )}
                      >
                        {t('landing.mockActiveFleet', {}, { defaultValue: 'Active fleet' })}
                      </div>
                      <div
                        className={cm.cn(
                          cm.textSize('xl'),
                          cm.textColor('white'),
                          cm.fontFamily('data'),
                        )}
                      >
                        {t('landing.mockActiveFleetValue', {}, { defaultValue: '42/45' })}
                      </div>
                      <div
                        className={cm.cn(
                          cm.w('full'),
                          cm.bgColor('white', 10),
                          cm.h(1),
                          cm.sp('mt', 2),
                          cm.cornerRadius({ rem: 0.25 }),
                          cm.overflow('hidden'),
                        )}
                      >
                        <div
                          className={cm.cn(
                            cm.bgColor({ var: '--color-brand-cyan-bright' }),
                            cm.h('full'),
                            cm.w({ percent: 93 }),
                          )}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section
          className={cm.cn(
            cm.bgColor({ var: '--color-features-bg' }),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor({ var: '--color-features-card-border' }),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 24))}>
            <div className={cm.cn(cm.textAlign('center'), cm.sp('mb', 16))}>
              <h2
                className={cm.cn(
                  cm.sp('mb', 4),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor({ var: '--color-features-heading' }),
                  cm.fontFamily('headline'),
                )}
              >
                {t(
                  'landing.featuresHeading',
                  {},
                  { defaultValue: "Built for dispatchers who can't miss a thing" },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textColor({ var: '--color-features-body' }),
                  cm.maxW('2xl'),
                  cm.sp('mx', 'auto'),
                )}
              >
                {t(
                  'landing.featuresSubheading',
                  {},
                  {
                    defaultValue:
                      'Everything you need to monitor, optimize, and secure your fleet operations in real-time.',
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
              )}
            >
              {FEATURES.map((f) => (
                <div
                  key={f.key}
                  className={cm.cn(
                    cm.bgColor({ var: '--color-features-card' }),
                    cm.sp('p', 8),
                    cm.cornerRadius({ rem: 0.5 }),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--color-features-card-border' }),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.transition('shadow'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(12),
                      cm.h(12),
                      cm.bgColor({ var: '--color-features-icon-bg' }),
                      cm.textColor({ var: '--color-features-icon' }),
                      cm.cornerRadius({ rem: 0.5 }),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.sp('mb', 6),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
                      aria-hidden="true"
                    >
                      {f.icon}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('semibold'),
                      cm.sp('mb', 3),
                      cm.textColor({ var: '--color-features-heading' }),
                    )}
                  >
                    {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.lineHeight('relaxed'),
                      cm.textColor({ var: '--color-features-body' }),
                    )}
                  >
                    {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Closing CTA — kept from the app (not in the design), restyled on navy */}
        <section
          className={cm.cn(
            cm.bgColor({ var: '--color-ops-navy' }),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor({ var: '--color-ops-line' }),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.textAlign('center'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 4),
                cm.textColor('white'),
                cm.fontFamily('headline'),
              )}
            >
              {t(
                'landing.ctaHeading',
                {},
                { defaultValue: 'Watch your whole fleet from one screen' },
              )}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor({ var: '--color-ops-muted' }),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 8),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Connect your existing telematics provider in minutes. No new hardware required.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-footer-cta"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.fontWeight('medium'),
                cm.bgColor({ var: '--color-brand-cyan' }),
                cm.when({ on: 'hover' }).bgColor({ var: '--color-brand-cyan-strong' }),
                cm.textColor('white'),
                cm.cornerRadius({ rem: 0.5 }),
                cm.transition('colors'),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Get a demo' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.bgColor({ var: '--color-ops-navy' }),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor({ var: '--color-ops-line' }),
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
          <BrandWordmark as="span" size="sm" footer />
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.justifyContent('center'),
              cm.gap(6),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor({ var: '--color-ops-faint' }),
              cm.fontFamily('data'),
            )}
          >
            <Link
              to="/privacy"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('white'),
                cm.opacity(80),
                cm.when({ on: 'hover' }).opacity(100),
                cm.transition('opacity'),
              )}
            >
              {t('landing.footerPrivacy', {}, { defaultValue: 'Privacy Policy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('white'),
                cm.opacity(80),
                cm.when({ on: 'hover' }).opacity(100),
                cm.transition('opacity'),
              )}
            >
              {t('landing.footerTerms', {}, { defaultValue: 'Terms of Service' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('white'),
                cm.opacity(80),
                cm.when({ on: 'hover' }).opacity(100),
                cm.transition('opacity'),
              )}
            >
              {t('landing.pricingLink', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor({ var: '--color-ops-faint' }),
              cm.fontFamily('data'),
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
