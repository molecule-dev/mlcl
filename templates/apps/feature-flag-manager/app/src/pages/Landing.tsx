import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { FlagRow, type FlagRowData } from '../components/FlagRow.js'

const SURFACE_DARK = 'var(--color-background)'
const SURFACE_PANEL = 'var(--color-surface)'
const NAV_BG = 'var(--color-overlay, rgba(12, 18, 34, 0.85))'
const HAIRLINE = 'var(--color-outline-variant)'
const PRIMARY_GLOW = 'color-mix(in srgb, var(--color-primary) 45%, transparent)'

const FEATURES = [
  {
    key: 'targeting',
    defaultTitle: 'Surgical targeting',
    defaultBody: 'Roll out by user, segment, plan tier, or country with attribute rules.',
    icon: 'gps_fixed',
    tint: 'var(--color-success)',
  },
  {
    key: 'rollouts',
    defaultTitle: 'Gradual rollouts',
    defaultBody: 'Move from 0 → 100% on a slider with sticky bucketing and instant kill.',
    icon: 'tune',
    tint: 'var(--color-accent)',
  },
  {
    key: 'environments',
    defaultTitle: 'First-class envs',
    defaultBody: 'Promote flag config across development → staging → production safely.',
    icon: 'cloud',
    tint: 'var(--color-warning)',
  },
  {
    key: 'audit',
    defaultTitle: 'Full audit trail',
    defaultBody: 'Every toggle, rule change, and rollout tweak — who, what, when, why.',
    icon: 'history',
    tint: 'var(--color-info)',
  },
] as const

// Mirror api/src/tiers.ts so the marketing copy matches what users actually
// pay. Editing prices/limits here without updating tiers.ts (or vice-versa)
// is a contract violation — the public landing must agree with the live
// /api/billing/tiers response.
const PRICING = [
  {
    tier: 'free',
    price: '$0',
    defaultLabel: 'Free',
    defaultDesc: 'For solo builders kicking the tires',
    features: ['5 flags', '5 environments', '90-day audit retention', 'Community support'],
  },
  {
    tier: 'pro',
    price: '$15/mo',
    defaultLabel: 'Pro',
    defaultDesc: 'For small teams shipping daily',
    features: [
      '500 flags',
      '500 environments',
      '1-year audit retention',
      'Advanced targeting',
      'Data export',
    ],
  },
  {
    tier: 'team',
    price: '$49/mo',
    defaultLabel: 'Team',
    defaultDesc: 'For platform teams running production',
    features: [
      'Unlimited flags',
      'Unlimited environments',
      'Unlimited audit retention',
      'Advanced targeting',
      'Data export',
    ],
  },
] as const

const DEMO_FLAGS: FlagRowData[] = [
  {
    key: 'onboarding-revamp-v3',
    name: 'Onboarding revamp v3',
    description: 'New 3-step welcome flow with personalised checklist',
    flag_type: 'boolean',
    state: 'on',
    rollout_percentage: 75,
    environments: ['production', 'staging'],
    updated_at: new Date(Date.now() - 12 * 60_000).toISOString(),
  },
  {
    key: 'pricing-test-q4',
    name: 'Q4 pricing experiment',
    description: 'A/B/C variant test on /pricing — 3 layouts',
    flag_type: 'multivariate',
    state: 'on',
    rollout_percentage: 50,
    environments: ['production'],
    updated_at: new Date(Date.now() - 4 * 3600_000).toISOString(),
  },
  {
    key: 'killswitch-checkout',
    name: 'Checkout killswitch',
    description: 'Emergency disable for the v2 checkout funnel',
    flag_type: 'boolean',
    state: 'killed',
    rollout_percentage: 0,
    environments: ['production'],
    updated_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    stale_days: 0,
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(cm.minH('screen'), cm.antialiased, cm.fontFamily('body'))}
      style={{ backgroundColor: SURFACE_DARK, color: 'var(--color-text-code)' }}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
        )}
        style={{ backgroundColor: NAV_BG, borderColor: HAIRLINE }}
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
            <Link
              to="/pricing"
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('white', 70),
                cm.when({ on: 'hover' }).textColor('white'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontFamily('mono'),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('md'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.shadow('lg'),
                )}
                style={{
                  backgroundColor: 'var(--color-primary)',
                  color: 'var(--color-on-primary-cta)',
                  boxShadow: `0 8px 24px -8px ${PRIMARY_GLOW}`,
                }}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.minH({ px: 28 }),
                    cm.alignItems('center'),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('white', 70),
                    cm.when({ on: 'hover' }).textColor('white'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontFamily('mono'),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('md'),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.shadow('lg'),
                  )}
                  style={{
                    backgroundColor: 'var(--color-primary)',
                    color: 'var(--color-on-primary-cta)',
                    boxShadow: `0 8px 24px -8px ${PRIMARY_GLOW}`,
                  }}
                >
                  {t('common.startFree', {}, { defaultValue: 'Start free' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — terminal aesthetic with embedded sample flag list */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 25%, color-mix(in srgb, var(--color-primary) 22%, transparent), transparent 50%),' +
                'radial-gradient(circle at 80% 60%, var(--color-accent-chip-bg), transparent 45%)',
            }}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.opacity(7),
              cm.pointerEvents('none'),
            )}
            style={{
              backgroundImage:
                'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
              backgroundSize: '32px 32px',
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
              cm.when({ from: 'md' }).sp('py', 24),
              cm.when({ from: 'lg' }).sp('py', 28),
            )}
          >
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(12),
                cm.gap(10),
                cm.when({ from: 'lg' }).gap(12),
                cm.alignItems('center'),
              )}
            >
              <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}>
                <p
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.sp('mb', 5),
                  )}
                  style={{ color: 'var(--color-text-link)' }}
                >
                  {t(
                    'landing.kicker',
                    { appName: APP_NAME },
                    { defaultValue: '$ {{appName}} flag toggle --safely' },
                  )}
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
                    cm.textColor('white'),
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
                    cm.textColor('white', 75),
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
                        'Toggle, target, and audit feature flags across every environment — without redeploying.',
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
                      cm.fontFamily('mono'),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('md'),
                      cm.transition('all'),
                      cm.when({ on: 'hover' }).opacity(90),
                      cm.shadow('xl'),
                    )}
                    style={{
                      backgroundColor: 'var(--color-primary)',
                      color: 'var(--color-on-primary-cta)',
                      boxShadow: `0 12px 32px -10px ${PRIMARY_GLOW}`,
                    }}
                  >
                    {t('common.startFree', {}, { defaultValue: 'Start free' })}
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
                      cm.fontFamily('mono'),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('md'),
                      cm.borderWidth(),
                      cm.transition('colors'),
                      cm.when({ on: 'hover' }).bgColor('surface', 5),
                      cm.textColor('white'),
                    )}
                    style={{
                      borderColor: 'color-mix(in srgb, var(--color-on-surface) 18%, transparent)',
                    }}
                  >
                    {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                  </Link>
                </div>

                {/* Social proof */}
                <div
                  className={cm.cn(
                    cm.sp('mt', 10),
                    cm.display('flex'),
                    cm.flexWrap('wrap'),
                    cm.alignItems('center'),
                    cm.columnGap(8),
                    cm.rowGap(3),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('white', 40),
                    )}
                  >
                    {t('landing.socialProof', {}, { defaultValue: 'Trusted by platform teams at' })}
                  </p>
                  {['Atlas', 'Northwind', 'Stratafy', 'Helix'].map((brand) => (
                    <span
                      key={brand}
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('white', 55),
                      )}
                    >
                      {brand}
                    </span>
                  ))}
                </div>
              </div>

              {/* Embedded sample — mirrors the auth'd Flags page */}
              <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5))}>
                <div
                  className={cm.cn(cm.cornerRadius('2xl'), cm.overflow('hidden'), cm.borderWidth())}
                  style={{
                    backgroundColor: SURFACE_PANEL,
                    borderColor: HAIRLINE,
                    boxShadow: 'var(--shadow-lg, 0 30px 80px -30px rgba(0, 0, 0, 0.7))',
                  }}
                >
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.sp('px', 4),
                      cm.sp('py', 2.5),
                      cm.borderWidth(undefined, 'bottom'),
                    )}
                    style={{
                      borderColor: HAIRLINE,
                      backgroundColor: 'var(--color-code-block)',
                    }}
                  >
                    <span
                      className={cm.cn(
                        cm.w(3),
                        cm.h(3),
                        cm.cornerRadius('full'),
                        cm.bgColor('red-400', 70),
                      )}
                      aria-hidden="true"
                    />
                    <span
                      className={cm.cn(
                        cm.w(3),
                        cm.h(3),
                        cm.cornerRadius('full'),
                        cm.bgColor('amber-400', 70),
                      )}
                      aria-hidden="true"
                    />
                    <span
                      className={cm.cn(
                        cm.w(3),
                        cm.h(3),
                        cm.cornerRadius('full'),
                        cm.bgColor('emerald-400', 70),
                      )}
                      aria-hidden="true"
                    />
                    <span
                      className={cm.cn(
                        cm.sp('ml', 3),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        cm.fontWeight('medium'),
                        cm.textColor('white', 60),
                      )}
                    >
                      {t(
                        'landing.terminalTitle',
                        { appName: APP_NAME.toLowerCase() },
                        { defaultValue: '{{appName}} · production' },
                      )}
                    </span>
                    <span
                      className={cm.cn(
                        cm.sp('ml', 'auto'),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1.5),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.display('inline-block'),
                          cm.h(2),
                          cm.w(2),
                          cm.cornerRadius('full'),
                          cm.animation('pulse'),
                        )}
                        style={{
                          backgroundColor: 'var(--color-primary)',
                          boxShadow: `0 0 0 3px color-mix(in srgb, var(--color-primary) 25%, transparent)`,
                        }}
                        aria-hidden="true"
                      />
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                        style={{ color: 'var(--color-text-link)' }}
                      >
                        live
                      </span>
                    </span>
                  </div>
                  <div className={cm.cn(cm.sp('p', 4), cm.spaceBetween(3, 'vertical'))}>
                    {DEMO_FLAGS.map((f) => (
                      <FlagRow key={f.key} flag={f} linked={false} compact />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
          <p
            className={cm.cn(
              cm.textAlign('center'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 3),
            )}
            style={{ color: 'var(--color-text-link)' }}
          >
            {t('landing.featuresEyebrow', {}, { defaultValue: '// platform features' })}
          </p>
          <h2
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textAlign('center'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('white'),
            )}
          >
            {t('landing.featuresHeading', {}, { defaultValue: 'Built for shippers, by shippers' })}
          </h2>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(6),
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
                  cm.cornerRadius('2xl'),
                  cm.sp('p', 6),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'hover' }).shadow('xl'),
                )}
                style={{
                  backgroundColor: SURFACE_PANEL,
                  border: `1px solid ${HAIRLINE}`,
                }}
              >
                <div
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.sp('p', 3),
                    cm.cornerRadius('xl'),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                  )}
                  style={{
                    backgroundColor: `color-mix(in srgb, ${f.tint} 15%, transparent)`,
                    color: f.tint,
                  }}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))} aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.sp('mt', 5),
                    cm.sp('mb', 2),
                    cm.textColor('white'),
                  )}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('white', 70),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section
          className={cm.cn(cm.sp('py', 20), cm.borderWidth(undefined, 'top'))}
          style={{
            borderColor: HAIRLINE,
            backgroundColor: 'var(--color-code-block)',
          }}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.mxAuto)}>
            <p
              className={cm.cn(
                cm.textAlign('center'),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 3),
              )}
              style={{ color: 'var(--color-text-link)' }}
            >
              {t('landing.pricingEyebrow', {}, { defaultValue: '// $ pricing --plain' })}
            </p>
            <h2
              className={cm.cn(
                cm.textAlign('center'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('white'),
                cm.sp('mb', 12),
              )}
            >
              {t('landing.pricingHeading', {}, { defaultValue: 'Simple, predictable pricing' })}
            </h2>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(6),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {PRICING.map((p, i) => {
                const featured = i === 1
                return (
                  <div
                    key={p.tier}
                    className={cm.cn(
                      cm.position('relative'),
                      cm.cornerRadius('2xl'),
                      cm.sp('p', 7),
                      cm.transition('all'),
                      cm.when({ on: 'hover' }).translateY(-1),
                    )}
                    style={{
                      backgroundColor: SURFACE_PANEL,
                      border: featured ? `2px solid var(--color-primary)` : `1px solid ${HAIRLINE}`,
                      boxShadow: featured
                        ? `0 18px 50px -20px color-mix(in srgb, var(--color-primary) 50%, transparent)`
                        : undefined,
                    }}
                  >
                    {featured ? (
                      <span
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('top', -3),
                          cm.offset('left', '1/2'),
                          cm.translateX('-1/2'),
                          cm.display('inline-flex'),
                          cm.sp('px', 3),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                        style={{
                          backgroundColor: 'var(--color-primary)',
                          color: 'var(--color-on-primary-cta)',
                        }}
                      >
                        {t('status.mostPopular', {}, { defaultValue: 'Most popular' })}
                      </span>
                    ) : null}
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('white', 55),
                      )}
                    >
                      {t(`landing.pricing.${p.tier}.label`, {}, { defaultValue: p.defaultLabel })}
                    </p>
                    <p className={cm.cn(cm.sp('mt', 3), cm.fontFamily('mono'))}>
                      <span
                        className={cm.cn(
                          cm.textSize('5xl'),
                          cm.fontWeight('extrabold'),
                          cm.letterSpacing('tighter'),
                          cm.textColor('white'),
                        )}
                      >
                        {p.price}
                      </span>
                    </p>
                    <p
                      className={cm.cn(
                        cm.sp('mt', 2),
                        cm.textSize('sm'),
                        cm.textColor('white', 65),
                      )}
                    >
                      {t(`landing.pricing.${p.tier}.desc`, {}, { defaultValue: p.defaultDesc })}
                    </p>
                    <ul className={cm.cn(cm.sp('mt', 5), cm.spaceBetween(2.5, 'vertical'))}>
                      {p.features.map((f) => (
                        <li
                          key={f}
                          className={cm.cn(
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.gap(2.5),
                            cm.textSize('sm'),
                            cm.textColor('white', 85),
                          )}
                        >
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textSize('base'),
                              cm.flexShrink(0),
                            )}
                            style={{ color: 'var(--color-text-link)' }}
                            aria-hidden="true"
                          >
                            check_circle
                          </span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                    <Link
                      to="/signup"
                      className={cm.cn(
                        cm.sp('mt', 6),
                        cm.display('block'),
                        cm.w('full'),
                        cm.textAlign('center'),
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.cornerRadius('md'),
                        cm.fontFamily('mono'),
                        cm.fontWeight('semibold'),
                        cm.transition('colors'),
                      )}
                      style={
                        featured
                          ? {
                              backgroundColor: 'var(--color-primary)',
                              color: 'var(--color-on-primary-cta)',
                            }
                          : {
                              border:
                                '1px solid color-mix(in srgb, var(--color-on-surface) 18%, transparent)',
                              color: 'var(--color-foreground)',
                            }
                      }
                    >
                      {t('landing.choosePlan', {}, { defaultValue: 'Choose plan' })}
                    </Link>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section
          className={cm.cn(cm.borderWidth(undefined, 'top'))}
          style={{ borderColor: HAIRLINE }}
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
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 4),
                cm.textColor('white'),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Ship fearlessly.' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('white', 70),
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
                    'No credit card. No platform engineer required. Toggle your first flag in under a minute.',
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
                cm.fontFamily('mono'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('md'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.shadow('xl'),
              )}
              style={{
                backgroundColor: 'var(--color-primary)',
                color: 'var(--color-on-primary-cta)',
                boxShadow: `0 12px 32px -10px ${PRIMARY_GLOW}`,
              }}
            >
              {t('common.startFree', {}, { defaultValue: 'Start free' })}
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
          cm.borderWidth(undefined, 'top'),
        )}
        style={{ borderColor: HAIRLINE, color: 'var(--color-text-secondary)' }}
      >
        <p>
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
      </footer>
    </div>
  )
}
