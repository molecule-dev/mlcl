import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'telemetry',
    defaultTitle: 'Live telemetry',
    defaultBody:
      'Every signal, every device, every minute. MQTT ingest and 5-second auto-refresh keep the fleet in view.',
    icon: 'sensors',
    get tint() {
      return getClassMap().textColor('info')
    },
  },
  {
    key: 'commands',
    defaultTitle: 'Remote commands',
    defaultBody:
      'One-shot commands or scheduled campaigns. Acknowledge tracking and timeout retries are built in.',
    icon: 'terminal',
    get tint() {
      return getClassMap().textColor('secondary')
    },
  },
  {
    key: 'firmware',
    defaultTitle: 'Firmware orchestration',
    defaultBody:
      'Stable, beta, canary channels with phased rollouts and per-cohort failure cutoffs that auto-rollback.',
    icon: 'system_update',
    get tint() {
      return getClassMap().textColor('success')
    },
  },
  {
    key: 'alerts',
    defaultTitle: 'Smart alerts',
    defaultBody:
      'Threshold breaches, signal drift, geofence and battery — escalated by severity, never noise.',
    icon: 'notifications_active',
    get tint() {
      return getClassMap().textColor('error')
    },
  },
] as const

/**
 * Public marketing landing — Catalog §14.1 nav + §1.2 editorial hero +
 * embedded sample of the auth'd FleetTelemetryHero so logged-out
 * visitors see the inside of the app.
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
            cm.flexWrap('wrap'),
            cm.columnGap(4),
            cm.rowGap(2),
            cm.mxAuto,
          )}
        >
          <BrandWordmark />
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.minW(0),
              cm.flexWrap('wrap'),
              cm.rowGap(2),
            )}
          >
            <Link
              to="/pricing"
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
                cm.whiteSpace('nowrap'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/about"
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
                cm.whiteSpace('nowrap'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              {t('about.eyebrow', {}, { defaultValue: 'About' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.whiteSpace('nowrap'),
                  cm.flexShrink(0),
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textColor('white'),
                  cm.cornerRadius('full'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
                style={{
                  background:
                    'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
                }}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.whiteSpace('nowrap'),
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
                    cm.whiteSpace('nowrap'),
                    cm.flexShrink(0),
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textColor('white'),
                    cm.cornerRadius('full'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                  )}
                  style={{
                    background:
                      'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
                  }}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Get a demo' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
            style={{
              backgroundImage:
                'radial-gradient(circle at 30% 30%, rgba(8, 145, 178, 0.18), transparent 50%),' +
                'radial-gradient(circle at 75% 60%, rgba(99, 102, 241, 0.12), transparent 45%)',
            }}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.position('relative'),
              cm.sp('py', 20),
              cm.when({ from: 'md' }).sp('py', 28),
              cm.when({ from: 'lg' }).sp('py', 32),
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
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('primary'),
                    cm.sp('mb', 4),
                  )}
                >
                  {t('landing.eyebrow', {}, { defaultValue: 'IoT command center' })}
                </p>
                <h1
                  className={cm.cn(
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize('6xl'),
                    cm.when({ from: 'lg' }).textSize('7xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.lineHeight({ ratio: 0.95 }),
                    cm.sp('mb', 6),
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
                    cm.textColor('on-surface-variant'),
                    cm.maxW('xl'),
                    cm.lineHeight('relaxed'),
                    cm.sp('mb', 10),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    {},
                    {
                      defaultValue:
                        'Live device telemetry, remote commands, firmware campaigns, and smart alerts — built for ops teams orchestrating fleets of thousands.',
                    },
                  )}
                </p>
                <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
                  <Link
                    to="/signup"
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('semibold'),
                      cm.textColor('white'),
                      cm.cornerRadius('full'),
                      cm.when({ on: 'hover' }).opacity(90),
                      cm.transition('opacity'),
                    )}
                    style={{
                      background:
                        'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
                    }}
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
                    {
                      value: '1.2M+',
                      label: t('landing.metric.devices', {}, { defaultValue: 'Devices online' }),
                    },
                    {
                      value: '99.99%',
                      label: t('landing.metric.uptime', {}, { defaultValue: 'Ingest uptime' }),
                    },
                    {
                      value: '< 200ms',
                      label: t('landing.metric.latency', {}, { defaultValue: 'Command latency' }),
                    },
                  ].map((stat) => (
                    <div key={stat.label}>
                      <p
                        className={cm.cn(
                          cm.textSize('2xl'),
                          cm.fontWeight('extrabold'),
                          cm.letterSpacing('tight'),
                          cm.fontFamily('mono'),
                          cm.tabularNumbers,
                        )}
                      >
                        {stat.value}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('on-surface-variant'),
                          cm.fontWeight('semibold'),
                          cm.sp('mt', 1),
                        )}
                      >
                        {stat.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5))}>
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.overflow('hidden'),
                    cm.cornerRadius({ rem: 2 }),
                    cm.textColor('white'),
                    cm.shadow('2xl'),
                    cm.shadowColor('primary', 20),
                  )}
                  style={{ backgroundColor: '#0c1222', minHeight: '340px' }}
                >
                  <div
                    className={cm.cn(cm.position('absolute'), cm.inset(0))}
                    style={{
                      backgroundImage:
                        'radial-gradient(circle at 25% 50%, rgba(6, 182, 212, 0.45) 0%, transparent 40%),' +
                        'radial-gradient(circle at 70% 30%, rgba(99, 102, 241, 0.35) 0%, transparent 35%),' +
                        // Console-navy per DESIGN.md — fixed (NOT var(--color-text), which
                        // flips light in dark mode and would put white text on white).
                        'linear-gradient(135deg, #0c1222 0%, #1a2332 100%)',
                    }}
                    aria-hidden="true"
                  />
                  {[
                    { x: 18, y: 30, color: '#06b6d4' },
                    { x: 32, y: 56, color: '#10b981' },
                    { x: 46, y: 32, color: '#06b6d4' },
                    { x: 60, y: 60, color: '#f59e0b' },
                    { x: 74, y: 28, color: '#ef4444' },
                    { x: 86, y: 56, color: '#06b6d4' },
                  ].map((pin, i) => (
                    <span
                      key={i}
                      className={cm.cn(cm.position('absolute'))}
                      style={{
                        left: `${pin.x}%`,
                        top: `${pin.y}%`,
                        width: '12px',
                        height: '12px',
                        borderRadius: '50%',
                        backgroundColor: pin.color,
                        boxShadow: `0 0 0 6px ${pin.color}33, 0 0 0 12px ${pin.color}1a`,
                      }}
                      aria-hidden="true"
                    />
                  ))}
                  <div
                    className={cm.cn(
                      cm.position('relative'),
                      cm.zIndex(10),
                      cm.sp('p', 7),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.justifyContent('between'),
                      cm.minH({ px: 340 }),
                    )}
                  >
                    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <span
                        className={cm.cn(
                          cm.position('relative'),
                          cm.display('flex'),
                          cm.h(3),
                          cm.w(3),
                        )}
                        aria-hidden="true"
                      >
                        <span
                          className={cm.cn(
                            cm.position('absolute'),
                            cm.display('inline-flex'),
                            cm.h('full'),
                            cm.w('full'),
                            cm.cornerRadius('full'),
                            cm.bgColor('emerald-400'),
                            cm.opacity(75),
                            cm.animation('ping'),
                          )}
                        />
                        <span
                          className={cm.cn(
                            cm.position('relative'),
                            cm.display('inline-flex'),
                            cm.cornerRadius('full'),
                            cm.h(3),
                            cm.w(3),
                            cm.bgColor('emerald-400'),
                          )}
                        />
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 11 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('emerald-300'),
                        )}
                      >
                        {t('landing.mock.liveLabel', {}, { defaultValue: 'Live · MQTT' })}
                      </span>
                    </div>
                    <div>
                      <p
                        className={cm.cn(
                          cm.textSize({ px: 11 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('cyan-300', 80),
                          cm.sp('mb', 2),
                        )}
                      >
                        {t(
                          'landing.mock.deviceCount',
                          {},
                          { defaultValue: '1,248 devices · 6 fleets' },
                        )}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('3xl'),
                          cm.fontWeight('extrabold'),
                          cm.letterSpacing('tight'),
                          cm.lineHeight('tight'),
                          cm.fontFamily('mono'),
                        )}
                      >
                        {t('landing.mock.throughput', {}, { defaultValue: '4,218 msg/min' })}
                      </p>
                    </div>
                  </div>
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('right', -16),
                      cm.offset('bottom', -16),
                      cm.w(48),
                      cm.h(48),
                      cm.cornerRadius('full'),
                      cm.bgColor('cyan-500', 20),
                      cm.blur('3xl'),
                      cm.pointerEvents('none'),
                    )}
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
          <h2
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textAlign('center'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t(
              'landing.featuresHeading',
              {},
              { defaultValue: "Built for ops teams that can't miss a signal" },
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
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.sp('p', 6),
                  cm.when({ on: 'hover' }).shadow('2xl'),
                  cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
                  cm.transition('all'),
                  'group',
                )}
              >
                <div
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.sp('p', 3),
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
                    cm.fontWeight('bold'),
                    cm.sp('mt', 5),
                    cm.sp('mb', 2),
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
              {t(
                'landing.ctaHeading',
                {},
                { defaultValue: 'Watch the whole fleet from one screen' },
              )}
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
                {
                  defaultValue:
                    'Connect any MQTT broker or HTTP endpoint in minutes. No agent, no rebuilding firmware.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.fontWeight('semibold'),
                cm.textColor('white'),
                cm.cornerRadius('full'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
              style={{
                background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
              }}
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
          cm.sp('py', 8),
          cm.textAlign('center'),
          cm.textSize('sm'),
          cm.bgColor('surface'),
          cm.textColor('on-surface-variant'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
        )}
      >
        <p>
          {t(
            'common.copyrightBuiltWithMolecule',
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
      </footer>
    </div>
  )
}
