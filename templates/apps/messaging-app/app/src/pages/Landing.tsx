import { Link, Navigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'e2ee',
    defaultTitle: 'End-to-end encryption',
    defaultBody:
      'Your messages, your keys. Nothing readable on our servers — ever. Open source, audited, defaults on.',
    icon: 'lock',
  },
  {
    key: 'disappearing',
    defaultTitle: 'Disappearing messages',
    defaultBody:
      "Set timers per chat: 30 seconds to 4 weeks. Once it fades, it's gone — even from our database.",
    icon: 'timer',
  },
  {
    key: 'verified',
    defaultTitle: 'Verify your contacts',
    defaultBody:
      'Compare safety numbers in person or over a trusted channel. Once verified, never silently rotated.',
    icon: 'gpp_good',
  },
  {
    key: 'open',
    defaultTitle: 'Open source. Donate-funded.',
    defaultBody:
      'No ads, no tracking, no investor pressure. Reproducible builds. Audited every year.',
    icon: 'sync',
  },
] as const

const TRUST_METRICS = [
  { key: 'people', icon: null, defaultValue: '2.1M people' },
  { key: 'countries', icon: null, defaultValue: '180 countries' },
  { key: 'breaches', icon: 'verified_user', defaultValue: '0 data breaches in 8 years' },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { isAuthenticated, state } = useAuth()

  // Already signed in? Skip the marketing page and go straight to the inbox.
  // Wait for auth to initialize so we don't flash the marketing page on
  // refresh while the JWT is being restored from storage.
  if (state.initialized && isAuthenticated) {
    return <Navigate to="/inbox" replace />
  }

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
          cm.backdropBlur('xl'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.shadow({ x: 0, y: 12, blur: 32, color: 'on-surface', alpha: 6 }),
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
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
            <Link to="/" className={cm.flexShrink(0)} aria-label={APP_NAME}>
              <BrandWordmark as="span" size="lg" />
            </Link>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'lg' }),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('flex'),
                cm.letterSpacing('tight'),
              )}
            >
              <a
                href="#features"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.features', {}, { defaultValue: 'Features' })}
              </a>
              <Link
                to="/about"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.about', {}, { defaultValue: 'About' })}
              </Link>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </Link>
            </div>
          </div>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <Link
              to="/login"
              data-mol-id="landing-nav-signin"
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textColor('primary', 80),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
            <Link
              to="/signup"
              data-mol-id="landing-nav-signup"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('full'),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
                cm.transition('colors'),
                cm.shadow('sm'),
              )}
            >
              {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
            </Link>
          </div>
        </div>
      </nav>

      <main className={cm.overflow('hidden')}>
        {/* Hero — 2-col with the light phone-frame chat mockup (Stitch). */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('pt', 16),
            cm.sp('pb', 20),
            cm.when({ from: 'md' }).sp('pt', 24),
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
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'lg' }),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t('landing.eyebrow', {}, { defaultValue: 'Encrypted messaging · open source' })}
              </p>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('6xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight({ ratio: 1.1 }),
                )}
              >
                {t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}.' })}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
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
                      'A messaging app for people who want privacy without compromise. End-to-end encrypted by default. No ads, no tracking, no compromises.',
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
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('xl'),
                    cm.shadow('xl'),
                    cm.shadowColor('primary', 20),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-dark'),
                  )}
                >
                  {t('auth.signup.createYourAccount', {}, { defaultValue: 'Create your account' })}
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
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
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface'),
                    cm.ring(1),
                    cm.ringColor('outline-variant', 30),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    forum
                  </span>
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.flexWrap('wrap'),
                  cm.sp('pt', 2),
                )}
              >
                <span>{t('landing.availableOn', {}, { defaultValue: 'Available on' })}</span>
                {['phone_iphone', 'android', 'laptop_mac', 'desktop_windows', 'language'].map(
                  (icon) => (
                    <span
                      key={icon}
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                      aria-hidden="true"
                    >
                      {icon}
                    </span>
                  ),
                )}
              </div>
            </div>

            {/* Phone-frame chat mockup (Stitch). Static sample thread. */}
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.h({ px: 560 }),
                cm.when({ from: 'md' }).h({ px: 640 }),
                cm.display('flex'),
                cm.justifyContent('center'),
                cm.alignItems('center'),
              )}
            >
              <div
                aria-hidden="true"
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.cornerRadius({ px: 40 }),
                  cm.gradientDirection('tr'),
                  cm.gradientFrom('surface-container-low'),
                  cm.gradientTo('surface-container-lowest'),
                )}
              />
              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.w({ px: 300 }),
                  cm.when({ from: 'md' }).w({ px: 320 }),
                  cm.h('full'),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius({ px: 48 }),
                  cm.shadow('2xl'),
                  cm.shadowColor('on-surface', 10),
                  cm.ring(1),
                  cm.ringColor('outline-variant', 20),
                  cm.overflow('hidden'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.zIndex(0),
                )}
              >
                {/* Chat header */}
                <div
                  className={cm.cn(
                    cm.bgColor('surface-container-lowest', 80),
                    cm.backdropBlur('md'),
                    cm.sp('px', 6),
                    cm.sp('py', 4),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(3),
                    cm.zIndex(10),
                  )}
                >
                  <div className={cm.position('relative')}>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(10),
                        cm.h(10),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary-light'),
                        cm.textColor('primary'),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                      )}
                    >
                      HP
                    </div>
                    <div
                      aria-hidden="true"
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('bottom', 0),
                        cm.offset('right', 0),
                        cm.w(3),
                        cm.h(3),
                        cm.cornerRadius('full'),
                        cm.bgColor('success'),
                        cm.ring(2),
                        cm.ringColor('surface-container-lowest'),
                      )}
                    />
                  </div>
                  <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                    <h3 className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                      {t('landing.phone.contact', {}, { defaultValue: 'Henry Park' })}
                    </h3>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t('landing.phone.status', {}, { defaultValue: 'Online' })}
                    </p>
                  </div>
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
                    aria-hidden="true"
                  >
                    more_horiz
                  </span>
                </div>
                {/* Chat feed */}
                <div
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'lg' }),
                    cm.flexGrow(),
                    cm.bgColor('surface-container'),
                    cm.sp('p', 5),
                    cm.overflow('hidden'),
                  )}
                >
                  <div className={cm.flex({ justify: 'center' })}>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.sp('px', 4),
                        cm.sp('py', 1),
                        cm.textSize('xs'),
                        cm.fontWeight('medium'),
                        cm.cornerRadius('full'),
                        cm.bgColor('success-light'),
                        'text-success-dark',
                        cm.letterSpacing('wide'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                        aria-hidden="true"
                      >
                        lock
                      </span>
                      {t('common.endToEndEncrypted', {}, { defaultValue: 'End-to-end encrypted' })}
                    </div>
                  </div>
                  {/* Sent */}
                  <div
                    className={cm.cn(
                      cm.alignSelf('end'),
                      cm.maxW({ percent: 85 }),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.gap(1),
                      cm.alignItems('end'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 3),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.textSize({ px: 15 }),
                        cm.lineHeight('normal'),
                        cm.cornerRadius({ px: 18 }),
                        cm.cornerRadius('sm', 'bottom-right'),
                        cm.shadow('lg'),
                        cm.shadowColor('primary', 15),
                      )}
                    >
                      {t(
                        'landing.phone.sent1',
                        {},
                        { defaultValue: 'Are we still on for the security review tomorrow?' },
                      )}
                    </div>
                    <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.opacity(70))}>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        10:42 AM
                      </span>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize({ px: 12 }),
                          cm.textColor('success'),
                        )}
                        aria-hidden="true"
                      >
                        lock
                      </span>
                    </div>
                  </div>
                  {/* Sent 2 */}
                  <div
                    className={cm.cn(
                      cm.alignSelf('end'),
                      cm.maxW({ percent: 85 }),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.gap(1),
                      cm.alignItems('end'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 3),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.textSize({ px: 15 }),
                        cm.lineHeight('normal'),
                        cm.cornerRadius({ px: 18 }),
                        cm.cornerRadius('sm', 'top-right'),
                        cm.cornerRadius('sm', 'bottom-right'),
                        cm.shadow('lg'),
                        cm.shadowColor('primary', 15),
                      )}
                    >
                      {t(
                        'landing.phone.sent2',
                        {},
                        { defaultValue: 'I have the new protocol specs ready.' },
                      )}
                    </div>
                    <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.opacity(70))}>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        10:43 AM
                      </span>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize({ px: 12 }),
                          cm.textColor('success'),
                        )}
                        aria-hidden="true"
                      >
                        lock
                      </span>
                    </div>
                  </div>
                  {/* Received */}
                  <div
                    className={cm.cn(
                      cm.alignSelf('start'),
                      cm.maxW({ percent: 85 }),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.gap(1),
                      cm.alignItems('start'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 3),
                        cm.bgColor('surface-container-highest'),
                        cm.textColor('on-surface'),
                        cm.textSize({ px: 15 }),
                        cm.lineHeight('normal'),
                        cm.cornerRadius({ px: 18 }),
                        cm.cornerRadius('sm', 'bottom-left'),
                        cm.shadow('sm'),
                      )}
                    >
                      {t(
                        'landing.phone.received',
                        {},
                        {
                          defaultValue:
                            "Yes, perfect. The connection is secure here. Send them over when you're ready.",
                        },
                      )}
                    </div>
                    <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.opacity(70))}>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize({ px: 12 }),
                          cm.textColor('success'),
                        )}
                        aria-hidden="true"
                      >
                        lock
                      </span>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        10:45 AM
                      </span>
                    </div>
                  </div>
                </div>
                {/* Input area */}
                <div
                  className={cm.cn(
                    cm.bgColor('surface-container-lowest'),
                    cm.sp('px', 4),
                    cm.sp('py', 4),
                    cm.zIndex(10),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.bgColor('surface-container-low'),
                      cm.cornerRadius('xl'),
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
                      aria-hidden="true"
                    >
                      add_circle
                    </span>
                    <div
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.flexFactor(1),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(
                        'landing.phone.placeholder',
                        { app: APP_NAME },
                        { defaultValue: 'Message…' },
                      )}
                    </div>
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                      aria-hidden="true"
                    >
                      mic
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Trust metric band (Stitch). */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'lg' }),
              cm.bgColor('surface-container-lowest'),
              cm.sp('py', 8),
              cm.sp('px', 12),
              cm.cornerRadius('3xl'),
              cm.shadow('sm'),
              cm.ring(1),
              cm.ringColor('outline-variant', 15),
              cm.textAlign('center'),
              cm.when({ from: 'md' }).textAlign('left'),
            )}
          >
            {TRUST_METRICS.map((m) => (
              <div
                key={m.key}
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('medium'),
                  cm.letterSpacing('tight'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                )}
              >
                {m.icon ? (
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                    aria-hidden="true"
                  >
                    {m.icon}
                  </span>
                ) : null}
                {t(`landing.trust.${m.key}`, {}, { defaultValue: m.defaultValue })}
              </div>
            ))}
          </div>
        </section>

        {/* Feature grid — 2x2 bento cards (Stitch). */}
        <section
          id="features"
          className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}
        >
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
            )}
          >
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 10),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('3xl'),
                  cm.shadow('sm'),
                  cm.ring(1),
                  cm.ringColor('outline-variant', 10),
                  cm.when({ on: 'hover' }).translateY(-1),
                  cm.transition('transform'),
                  cm.duration(300),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(14),
                    cm.h(14),
                    cm.bgColor('primary-fixed'),
                    cm.cornerRadius('2xl'),
                    cm.sp('mb', 6),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('primary'),
                      cm.textSize({ px: 28 }),
                    )}
                    aria-hidden="true"
                  >
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 3),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}>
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
              {t('landing.ctaHeading', {}, { defaultValue: 'Quiet, secure, intimate' })}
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
                    'Free forever for personal use. Take 60 seconds to register and you’re done.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-cta-signup"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.fontWeight('semibold'),
                cm.textColor('on-primary'),
                cm.cornerRadius('xl'),
                cm.shadow('xl'),
                cm.shadowColor('primary', 20),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-dark'),
              )}
            >
              {t('auth.signup.createYourAccount', {}, { defaultValue: 'Create your account' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(cm.sp('py', 10), cm.sp('px', 6), cm.bgColor('surface-container-low'))}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.flex({ direction: 'col', justify: 'between', align: 'center', gap: 'md' }),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }),
              cm.justifyContent('center'),
            )}
          >
            <BrandWordmark as="span" size="sm" footer />
            <span
              className={cm.cn(
                cm.textColor('outline-variant'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
              )}
              aria-hidden="true"
            >
              |
            </span>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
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
          </div>
          <nav
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' }),
              cm.textSize('sm'),
            )}
            aria-label={t('footer.navLabel', {}, { defaultValue: 'Footer navigation' })}
          >
            <Link
              to="/pricing"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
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
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}

export default Landing
