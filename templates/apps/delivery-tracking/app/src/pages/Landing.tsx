import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'realtime',
    defaultTitle: 'Real-time across 200+ carriers',
    defaultBody:
      'One unified API. UPS, FedEx, USPS, DHL, regional carriers — same payload shape, no per-carrier code.',
    icon: 'public',
    get tint() {
      return getClassMap().textColor('info')
    },
  },
  {
    key: 'alerts',
    defaultTitle: 'Exception alerts that fire',
    defaultBody:
      'Customs holds, weather delays, address issues, attempted-but-not-delivered — all flagged before customers ask.',
    icon: 'warning',
    get tint() {
      return getClassMap().textColor('error')
    },
  },
  {
    key: 'webhooks',
    defaultTitle: 'Webhooks with replay',
    defaultBody:
      'Every shipment status event posted to your endpoint. Failed deliveries replay-able for 30 days.',
    icon: 'webhook',
    get tint() {
      return getClassMap().textColor('warning')
    },
  },
  {
    key: 'analytics',
    defaultTitle: 'Performance you can act on',
    defaultBody:
      'On-time rate, average dwell time, exception rate per carrier per route. Spot the problem; fix it.',
    icon: 'insights',
    get tint() {
      return getClassMap().textColor('success')
    },
  },
] as const

const STATS = [
  {
    key: 'shipments',
    defaultLabel: 'Shipments tracked',
    value: '12.4M',
    get tone() {
      return getClassMap().textColor('surface')
    },
  },
  {
    key: 'uptime',
    defaultLabel: 'Uptime API SLA',
    value: '99.97%',
    get tone() {
      return getClassMap().textColor('success')
    },
  },
  {
    key: 'carriers',
    defaultLabel: 'Carrier networks',
    value: '180+',
    get tone() {
      return getClassMap().textColor('surface')
    },
  },
  {
    key: 'latency',
    defaultLabel: 'Webhook latency',
    value: '<2s',
    get tone() {
      return getClassMap().textColor('primary')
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
          <Link to="/" className={cm.cn(cm.minW(0), cm.whiteSpace('nowrap'), cm.flexShrink(0))}>
            <BrandWordmark as="span" />
          </Link>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.minW(0),
              cm.flexWrap('wrap'),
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
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/carriers"
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
                cm.whiteSpace('nowrap'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.carriers', {}, { defaultValue: 'Carriers' })}
            </Link>
            <Link
              to="/about"
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
                cm.whiteSpace('nowrap'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.docs', {}, { defaultValue: 'Docs' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.whiteSpace('nowrap'),
                  cm.flexShrink(0),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('xl'),
                  cm.when({ on: 'hover' }).bgColor({ var: '--mol-color-primary-dark' }),
                  cm.transition('colors'),
                )}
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
                    cm.sp('py', 2.5),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('xl'),
                    cm.when({ on: 'hover' }).bgColor({ var: '--mol-color-primary-dark' }),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Get a demo' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — crisp surface per the design; the map card carries the color */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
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
              <div className={cm.when({ from: 'lg' }).columnSpan(7)}>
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
                        'Realtime shipment visibility. Track across 180+ carriers instantly.',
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
                      cm.textSize('base'),
                      cm.fontWeight('bold'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.cornerRadius('xl'),
                      cm.when({ on: 'hover' }).translateY(-0.5),
                      cm.when({ on: 'hover' }).bgColor({ var: '--mol-color-primary-dark' }),
                      cm.when({ on: 'hover' }).shadow('lg'),
                      cm.when({ on: 'hover' }).shadowColor('primary', 30),
                      cm.transition('all'),
                    )}
                  >
                    {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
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
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.textSize('base'),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('xl'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.bgColor('surface'),
                      cm.textColor('navy'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                      aria-hidden="true"
                    >
                      play_circle
                    </span>
                    {t('landing.watchDemo', {}, { defaultValue: 'Watch demo' })}
                  </Link>
                </div>
              </div>

              {/* Sample tracking map card */}
              <div className={cm.when({ from: 'lg' }).columnSpan(5)}>
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.overflow('hidden'),
                    cm.cornerRadius({ rem: 2 }),
                    cm.textColor('white'),
                    cm.shadow('2xl'),
                    cm.shadowColor('primary', 20),
                  )}
                  style={{ backgroundColor: 'var(--color-navy)', minHeight: '380px' }}
                >
                  <div
                    className={cm.cn(cm.position('absolute'), cm.inset(0))}
                    style={{
                      backgroundImage:
                        'radial-gradient(circle at 25% 50%, color-mix(in srgb, var(--mol-color-info) 50%, transparent) 0%, transparent 40%),' +
                        'radial-gradient(circle at 70% 30%, color-mix(in srgb, var(--mol-color-success) 35%, transparent) 0%, transparent 35%),' +
                        'linear-gradient(135deg, var(--color-navy) 0%, var(--color-map-bg) 100%)',
                    }}
                    aria-hidden="true"
                  />
                  <svg
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.inset(0),
                      cm.w('full'),
                      cm.h('full'),
                      cm.opacity(40),
                    )}
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M14,58 Q24,45 34,32 T54,52 Q66,32 76,28"
                      fill="none"
                      stroke="white"
                      strokeWidth="0.5"
                      strokeDasharray="2,1.5"
                    />
                  </svg>
                  {[
                    { x: 14, y: 58, colorVar: 'var(--color-status-in-transit)' },
                    { x: 34, y: 32, colorVar: 'var(--color-status-out-delivery)' },
                    { x: 54, y: 52, colorVar: 'var(--color-status-delivered)' },
                    { x: 76, y: 28, colorVar: 'var(--color-status-exception)' },
                  ].map((pin, i) => (
                    <span
                      key={i}
                      className={cm.position('absolute')}
                      style={{
                        left: `${pin.x}%`,
                        top: `${pin.y}%`,
                        width: '12px',
                        height: '12px',
                        borderRadius: '50%',
                        backgroundColor: pin.colorVar,
                        boxShadow: `0 0 0 6px color-mix(in srgb, ${pin.colorVar} 33%, transparent), 0 0 0 12px color-mix(in srgb, ${pin.colorVar} 10%, transparent)`,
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
                      cm.minH({ px: 380 }),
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
                        Live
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
                        4,218 packages on the move
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('3xl'),
                          cm.fontWeight('extrabold'),
                          cm.letterSpacing('tight'),
                          cm.lineHeight('tight'),
                        )}
                      >
                        94% on time
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          cm.textColor('white', 60),
                          cm.tabularNumbers,
                          cm.sp('mt', 2),
                        )}
                      >
                        1Z999AA10123456784 · ETA Tomorrow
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
                    )}
                  />
                  {/* Floating status chips — design overlay UI */}
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('left', 6),
                      cm.offset('top', 6),
                      cm.zIndex(20),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface', 95),
                      cm.backdropBlur('sm'),
                      cm.sp('p', 3),
                      cm.shadow('lg'),
                      cm.ring(1),
                      cm.ringColor('black', 5),
                    )}
                  >
                    <div className={cm.flex({ align: 'center', gap: 3 })}>
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.h(10),
                          cm.w(10),
                          cm.cornerRadius('lg'),
                          cm.bgColor('primary', 10),
                          cm.textColor('primary'),
                        )}
                      >
                        <span
                          className="material-symbols-outlined"
                          style={{ fontSize: 20, fontVariationSettings: "'FILL' 1" }}
                        >
                          package_2
                        </span>
                      </div>
                      <div>
                        <div
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t('landing.chip.inTransit', {}, { defaultValue: 'In Transit' })}
                        </div>
                        <div
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                            cm.textColor('navy'),
                            cm.when({ dark: true }).textColor('surface'),
                            cm.fontFamily('mono'),
                          )}
                        >
                          TRK-8924A
                        </div>
                      </div>
                    </div>
                  </div>
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('right', 6),
                      cm.offset('bottom', 6),
                      cm.zIndex(20),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface', 95),
                      cm.backdropBlur('sm'),
                      cm.sp('p', 3),
                      cm.shadow('lg'),
                      cm.ring(1),
                      cm.ringColor('black', 5),
                    )}
                  >
                    <div className={cm.flex({ align: 'center', gap: 3 })}>
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.h(10),
                          cm.w(10),
                          cm.cornerRadius('lg'),
                          cm.bgColor('success', 10),
                          cm.textColor('success'),
                        )}
                      >
                        <span
                          className="material-symbols-outlined"
                          style={{ fontSize: 20, fontVariationSettings: "'FILL' 1" }}
                        >
                          check_circle
                        </span>
                      </div>
                      <div>
                        <div
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t('landing.chip.delivered', {}, { defaultValue: 'Delivered' })}
                        </div>
                        <div
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                            cm.textColor('navy'),
                            cm.when({ dark: true }).textColor('surface'),
                            cm.fontFamily('mono'),
                          )}
                        >
                          TRK-3319B
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Stats — full-bleed navy strip (design) */}
        <section className={cm.cn(cm.bgColor('navy'), cm.sp('py', 12))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <div
              className={cm.cn(
                cm.grid({ gap: 8 }),
                cm.gridColumns(2),
                cm.when({ from: 'md' }).gridColumns(4),
                cm.when({ from: 'md' }).gap(4),
                cm.when({ from: 'lg' }).gap(8),
                cm.when({ from: 'md' }).divider('x'),
                cm.dividerColor('navy-light'),
              )}
            >
              {STATS.map((s) => (
                <div
                  key={s.key}
                  className={cm.cn(cm.flex({ direction: 'col', gap: 2 }), cm.sp('px', 4))}
                >
                  <p
                    className={
                      cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('3xl'),
                        cm.when({ from: 'lg' }).textSize('4xl'),
                        cm.fontWeight('bold'),
                        cm.letterSpacing('tight'),
                        cm.tabularNumbers,
                      ) +
                      ' ' +
                      s.tone
                    }
                  >
                    {s.value}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textColor('surface', 70),
                    )}
                  >
                    {t(`landing.stat.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature grid */}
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
              { defaultValue: "Built for ops teams who can't miss a beat" },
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
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('2xl'),
                  cm.sp('p', 6),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('xl'),
                  cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
                  cm.when({ on: 'hover' }).translateY(-0.5),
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

        <section className={cm.bgColor('navy')}>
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
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 4),
                cm.textColor('surface'),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Track every mile' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('surface', 70),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 8),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue: 'Wire up your existing carriers in minutes. No new APIs to learn.',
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
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('xl'),
                cm.when({ on: 'hover' }).bgColor({ var: '--mol-color-primary-dark' }),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.when({ on: 'hover' }).shadow('lg'),
                cm.when({ on: 'hover' }).shadowColor('primary', 30),
                cm.transition('all'),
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
