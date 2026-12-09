import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'rooms',
    defaultTitle: 'Every room, one glance',
    defaultBody: 'Lights, climate, and ambience grouped by where they actually live in your home.',
    icon: 'home',
    get tint() {
      return getClassMap().textColor('lm-glow')
    },
  },
  {
    key: 'scenes',
    defaultTitle: 'Scenes that feel like you',
    defaultBody:
      'Set the mood with a tap — Movie Night, Morning, Away — or chain them into routines.',
    icon: 'auto_awesome',
    get tint() {
      return getClassMap().textColor('primary')
    },
  },
  {
    key: 'automations',
    defaultTitle: 'Automations without the YAML',
    defaultBody:
      'When this happens, do that. A visual builder that handles motion, time, and people.',
    icon: 'bolt',
    get tint() {
      return getClassMap().textColor('secondary')
    },
  },
  {
    key: 'energy',
    defaultTitle: 'Energy you can read',
    defaultBody: 'Live wattage, daily kWh, and monthly cost — color-coded so the spikes find you.',
    icon: 'eco',
    get tint() {
      return getClassMap().textColor('success')
    },
  },
] as const

/* Room tiles inside the hero dashboard mockup (design product shot). */
const MOCKUP_TILES = [
  {
    key: 'living',
    icon: 'lightbulb',
    get iconCls() {
      return getClassMap().textColor('amber-400')
    },
    title: 'landing.mockup.livingRoom',
    titleDefault: 'Living Room',
    sub: 'landing.mockup.livingSub',
    subDefault: '4 Lights On',
    get subCls() {
      return getClassMap().textColor('slate-400')
    },
    online: true,
  },
  {
    key: 'door',
    icon: 'lock_open',
    get iconCls() {
      return getClassMap().textColor('slate-400')
    },
    title: 'landing.mockup.frontDoor',
    titleDefault: 'Front Door',
    sub: 'landing.mockup.doorSub',
    subDefault: 'Unlocked',
    get subCls() {
      return getClassMap().cn(
        getClassMap().textColor('red-400'),
        getClassMap().fontWeight('medium'),
      )
    },
    online: false,
  },
  {
    key: 'audio',
    icon: 'music_note',
    get iconCls() {
      return getClassMap().textColor('cyan-300')
    },
    title: 'landing.mockup.officeAudio',
    titleDefault: 'Office Audio',
    sub: 'landing.mockup.audioSub',
    subDefault: 'Playing',
    get subCls() {
      return getClassMap().textColor('cyan-300')
    },
    online: true,
  },
  {
    key: 'network',
    icon: 'router',
    get iconCls() {
      return getClassMap().textColor('slate-500')
    },
    title: 'landing.mockup.network',
    titleDefault: 'Network',
    sub: 'landing.mockup.networkSub',
    subDefault: 'Stable',
    get subCls() {
      return getClassMap().textColor('slate-500')
    },
    online: false,
  },
]

/* Mini bar chart heights (%) in the mockup climate card. */
const CLIMATE_BARS = [40, 60, 80, 70, 90]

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
          cm.bgColor('lm-canvas-from', 90),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('lm-card-edge'),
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
            data-mol-id="nav-brand"
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}
          >
            <BrandWordmark as="span" size="md" />
          </Link>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/overview"
                data-mol-id="nav-dashboard-cta"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.bgColor('lm-glow'),
                  cm.textColor('lm-on-glow'),
                  cm.cornerRadius('lg'),
                  'landing-glow',
                  cm.when({ on: 'hover' }).brightness(110),
                  cm.transition('all'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  data-mol-id="nav-signin"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('lm-muted'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="nav-signup-cta"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.bgColor('lm-glow'),
                    cm.textColor('lm-on-glow'),
                    cm.cornerRadius('lg'),
                    'landing-glow',
                    cm.when({ on: 'hover' }).brightness(110),
                    cm.transition('all'),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Set up your home' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — split copy / tilted dashboard mockup over a deep wash */}
        <section
          className={cm.cn('landing-hero-canvas', cm.position('relative'), cm.overflow('hidden'))}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('pt', 16),
              cm.sp('pb', 24),
              cm.when({ from: 'md' }).sp('pt', 24),
              cm.when({ from: 'md' }).sp('pb', 32),
              cm.position('relative'),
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
              <div className={cm.cn(cm.maxW('2xl'))}>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mb', 4),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('primary'),
                    cm.display('block'),
                  )}
                >
                  {t('landing.eyebrow', {}, { defaultValue: 'Home automation, evolved' })}
                </p>
                <h1
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize('6xl'),
                    cm.when({ from: 'lg' }).textSize('7xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.lineHeight({ ratio: 1.1 }),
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
                    cm.textSize('xl'),
                    cm.sp('mb', 10),
                    cm.textColor('lm-muted'),
                    cm.maxW('xl'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    { appName: APP_NAME },
                    {
                      defaultValue:
                        'Intelligence in every glow. {{appName}} transforms your space into an ambient, attentive environment that responds to your presence and preferences before you even ask.',
                    },
                  )}
                </p>
                <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
                  <Link
                    to="/signup"
                    data-mol-id="landing-hero-cta"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('bold'),
                      cm.bgColor('lm-glow'),
                      cm.textColor('lm-on-glow'),
                      cm.cornerRadius('lg'),
                      'landing-glow',
                      cm.when({ on: 'hover' }).brightness(110),
                      cm.transition('all'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                    )}
                  >
                    {t('landing.heroCta', {}, { defaultValue: 'Set up your home' })}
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
                      cm.fontWeight('medium'),
                      cm.cornerRadius('lg'),
                      cm.textColor('lm-muted'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                      cm.borderWidth(),
                      cm.borderColor('lm-card-edge'),
                      cm.when({ on: 'hover' }).borderColor('outline'),
                      cm.transition('all'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      play_circle
                    </span>
                    {t('landing.heroCtaSecondary', {}, { defaultValue: 'See it in action' })}
                  </Link>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
                    cm.sp('mt', 12),
                  )}
                >
                  {[
                    { icon: 'shield', key: 'e2e', defaultLabel: 'End-to-end encrypted' },
                    { icon: 'wifi_off', key: 'offline', defaultLabel: 'Works offline' },
                    { icon: 'home_work', key: 'matter', defaultLabel: 'Matter-ready' },
                  ].map((b) => (
                    <div
                      key={b.key}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('lm-muted'),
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

              {/* Tilted dashboard mockup — browser chrome + climate + room tiles.
                  The screen stays dark in both modes (it's a device shot). */}
              <div className={cm.cn(cm.position('relative'))}>
                <div
                  aria-hidden="true"
                  className={cm.cn(
                    'landing-mockup-bloom',
                    cm.position('absolute'),
                    cm.inset(-4),
                    cm.cornerRadius('2xl'),
                    cm.blur('2xl'),
                  )}
                />
                <div
                  className={cm.cn(
                    'landing-mockup-screen',
                    cm.position('relative'),
                    cm.borderWidth(),
                    cm.borderColor('lm-card-edge'),
                    cm.cornerRadius('2xl'),
                    cm.shadow('2xl'),
                    cm.overflow('hidden'),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.minH({ px: 420 }),
                    cm.when({ from: 'sm' }).minH({ px: 500 }),
                    cm.rotate(-2),
                    cm.when({ on: 'hover' }).rotate(0),
                    cm.transition('transform'),
                    cm.duration(500),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('slate-700', undefined, 50),
                      cm.bgColor('slate-800', 30),
                    )}
                  >
                    <div className={cm.cn(cm.flex({ gap: 'xs' }))} aria-hidden="true">
                      <span
                        className={cm.cn(
                          cm.w(3),
                          cm.h(3),
                          cm.cornerRadius('full'),
                          cm.bgColor('slate-600'),
                        )}
                      />
                      <span
                        className={cm.cn(
                          cm.w(3),
                          cm.h(3),
                          cm.cornerRadius('full'),
                          cm.bgColor('slate-600'),
                        )}
                      />
                      <span
                        className={cm.cn(
                          cm.w(3),
                          cm.h(3),
                          cm.cornerRadius('full'),
                          cm.bgColor('slate-600'),
                        )}
                      />
                    </div>
                    <span
                      className={cm.cn(
                        cm.sp('ml', 4),
                        cm.textSize('xs'),
                        cm.fontWeight('medium'),
                        cm.textColor('slate-400'),
                      )}
                    >
                      {t('landing.mockup.crumb', {}, { defaultValue: 'Dashboard / Overview' })}
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.sp('p', 6),
                      cm.flexFactor(1),
                      cm.display('grid'),
                      cm.gridColumns(2),
                      cm.gap(4),
                    )}
                  >
                    {/* Climate card */}
                    <div
                      className={cm.cn(
                        cm.columnSpan(2),
                        'landing-mockup-tile',
                        cm.cornerRadius('xl'),
                        cm.sp('p', 5),
                        cm.position('relative'),
                        cm.overflow('hidden'),
                      )}
                    >
                      <div
                        aria-hidden="true"
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('top', 0),
                          cm.offset('right', 0),
                          cm.w(32),
                          cm.h(32),
                          cm.bgColor('cyan-400', 10),
                          cm.cornerRadius('full'),
                          cm.blur('xl'),
                          cm.sp('mr', -10),
                          cm.sp('mt', -10),
                        )}
                      />
                      <div
                        className={cm.cn(
                          cm.flex({ justify: 'between', align: 'start' }),
                          cm.sp('mb', 2),
                        )}
                      >
                        <div
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('medium'),
                            cm.textColor('slate-400'),
                          )}
                        >
                          {t('landing.mockup.mainClimate', {}, { defaultValue: 'Main Climate' })}
                        </div>
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textColor('cyan-300'))}
                          aria-hidden="true"
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          thermostat
                        </span>
                      </div>
                      <div
                        className={cm.cn(
                          cm.textSize('5xl'),
                          cm.fontWeight('bold'),
                          cm.tabularNumbers,
                          cm.textColor('white'),
                          cm.sp('mb', 4),
                        )}
                      >
                        {t('landing.sampleTemp', {}, { defaultValue: '22°C' })}
                      </div>
                      <div
                        className={cm.cn(
                          cm.h(8),
                          cm.display('flex'),
                          cm.alignItems('end'),
                          cm.gap(1),
                        )}
                        aria-hidden="true"
                      >
                        <div
                          className={cm.cn(
                            cm.w('full'),
                            cm.h('full'),
                            cm.bgColor('slate-700', 50),
                            cm.cornerRadius('default'),
                            cm.display('flex'),
                            cm.alignItems('end'),
                            cm.overflow('hidden'),
                          )}
                        >
                          {CLIMATE_BARS.map((h, i) => (
                            <div
                              key={i}
                              className={cm.cn(
                                cm.w('full'),
                                i === CLIMATE_BARS.length - 1
                                  ? cm.bgColor('cyan-300')
                                  : i >= 2
                                    ? cm.bgColor('cyan-400', 80)
                                    : cm.bgColor('cyan-400', 40),
                              )}
                              style={{ height: `${h}%` }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                    {/* Room tiles */}
                    {MOCKUP_TILES.map((tile) => (
                      <div
                        key={tile.key}
                        className={cm.cn(
                          'landing-mockup-tile',
                          cm.cornerRadius('xl'),
                          cm.sp('p', 4),
                          cm.display('flex'),
                          cm.flexDirection('col'),
                          cm.justifyContent('between'),
                          cm.h(28),
                          cm.position('relative'),
                        )}
                      >
                        {tile.online && (
                          <span
                            aria-hidden="true"
                            className={cm.cn(
                              cm.position('absolute'),
                              cm.offset('top', 3),
                              cm.offset('right', 3),
                              cm.w(2),
                              cm.h(2),
                              cm.cornerRadius('full'),
                              cm.bgColor('emerald-400'),
                              cm.animation('pulse'),
                            )}
                          />
                        )}
                        <span
                          className={cm.cn('material-symbols-outlined', tile.iconCls)}
                          aria-hidden="true"
                        >
                          {tile.icon}
                        </span>
                        <div>
                          <div
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.fontWeight('medium'),
                              cm.textColor('white'),
                            )}
                          >
                            {t(tile.title, {}, { defaultValue: tile.titleDefault })}
                          </div>
                          <div className={cm.cn(cm.textSize('xs'), tile.subCls)}>
                            {t(tile.sub, {}, { defaultValue: tile.subDefault })}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features — the design has no grid section; kept (app content) and
            restyled to the design's card language. */}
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
              { defaultValue: 'A home that hums in the background' },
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
                  cm.bgColor('lm-card'),
                  cm.borderWidth(),
                  cm.borderColor('lm-card-edge'),
                  cm.cornerRadius('xl'),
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
                    cm.bgColor('lm-canvas-from'),
                    cm.cornerRadius('lg'),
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
                    cm.textColor('lm-muted'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA band — glowing hairline + amber button on a cyan-tinted wash */}
        <section
          className={cm.cn('landing-cta-band', cm.position('relative'), cm.overflow('hidden'))}
        >
          <div
            aria-hidden="true"
            className={cm.cn(
              'landing-cta-line',
              cm.position('absolute'),
              cm.offset('top', 0),
              cm.w('full'),
            )}
          />
          <div
            className={cm.cn(
              cm.maxW('4xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 24),
              cm.textAlign('center'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'sm' }).textSize('5xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 8),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Make your home respond to you.' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.sp('mb', 8),
                cm.textColor('lm-muted'),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.ctaBody',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'Plug in the hub, scan the QR, and {{appName}} discovers every Matter, Zigbee, and Z-Wave device on your network.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-cta-band-button"
              className={cm.cn(
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'hover' }).brightness(110),
                cm.transition('all'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Set up your home' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.sp('py', 12),
          cm.sp('px', 6),
          cm.textSize('sm'),
          cm.bgColor('lm-footer'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('lm-footer-edge'),
          cm.textColor('lm-muted'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.when({ from: 'md' }).justifyContent('between'),
          )}
        >
          {/* footer lockup: shared BrandWordmark (footer variant keeps the
              per-page brand-wordmark e2e contract header-scoped) */}
          <div
            className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
          >
            <BrandWordmark as="span" size="md" footer />
          </div>
          <nav className={cm.cn(cm.flex({ wrap: 'wrap', align: 'center', gap: 'lg' }))}>
            <Link
              to="/about"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.aboutLink', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.privacyLink', {}, { defaultValue: 'Privacy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.termsLink', {}, { defaultValue: 'Terms' })}
            </Link>
          </nav>
          <p className={cm.cn(cm.textSize('xs'))}>
            {t(
              'landing.copyright',
              { year: new Date().getFullYear(), app: APP_NAME },
              { defaultValue: '© {{year}} {{app}}. Intelligence in every glow.' },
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
