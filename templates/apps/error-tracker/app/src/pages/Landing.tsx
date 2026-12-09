import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE, BRAND_COLOR } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { Footer } from '../components/Footer.js'
import { IssueRow, type IssueRowData } from '../components/IssueRow.js'

const NAV_BG = 'color-mix(in srgb, var(--color-background) 85%, transparent)'
const SURFACE_DARK = 'var(--color-background)'
const SURFACE_PANEL = 'var(--color-surface)'

const FEATURES = [
  {
    key: 'fingerprint',
    defaultTitle: 'Smart fingerprinting',
    defaultBody: 'Stack-aware grouping rolls a million events into a handful of issues.',
    icon: 'fingerprint',
    tint: 'var(--color-severity-resolved)',
  },
  {
    key: 'context',
    defaultTitle: 'Context that matters',
    defaultBody: 'Breadcrumbs, request body, release SHA, environment — every event.',
    icon: 'feed',
    tint: 'var(--color-severity-info)',
  },
  {
    key: 'releases',
    defaultTitle: 'Release tracking',
    defaultBody: 'See exactly which deploy introduced an issue and revert in one click.',
    icon: 'rocket_launch',
    tint: 'var(--color-severity-new)',
  },
  {
    key: 'alerts',
    defaultTitle: 'Alert rules that fit',
    defaultBody: 'Threshold, regression, and anomaly rules without paging the world.',
    icon: 'notifications_active',
    tint: 'var(--color-severity-error)',
  },
] as const

const PRICING = [
  {
    tier: 'free',
    price: '$0',
    defaultLabel: 'Free',
    defaultDesc: 'For solo and side projects',
    features: ['1 user', '50K events / mo', '7-day retention', 'Email alerts'],
  },
  {
    tier: 'pro',
    price: '$29',
    defaultLabel: 'Pro',
    defaultDesc: 'For teams shipping daily',
    features: ['Up to 10 users', '1M events / mo', '30-day retention', 'Slack + PagerDuty'],
  },
  {
    tier: 'team',
    price: '$99',
    defaultLabel: 'Team',
    defaultDesc: 'For platform teams',
    features: [
      'Unlimited users',
      '10M events / mo',
      '90-day retention',
      'Audit log + SAML SSO',
      '99.95% SLA',
    ],
  },
] as const

const DEMO_ISSUES: IssueRowData[] = [
  {
    id: 'demo-1',
    title: "TypeError: Cannot read properties of undefined (reading 'amount')",
    culprit: 'src/checkout/total.ts in computeTotal',
    level: 'critical',
    status: 'unresolved',
    event_count: 1247,
    user_count: 312,
    first_seen: new Date(Date.now() - 4 * 60 * 60_000).toISOString(),
    last_seen: new Date(Date.now() - 3 * 60_000).toISOString(),
    fingerprint: 'a7f3d2c1e9b04a59',
    environment: 'production',
    release: '4.2.1',
    assignee: 'Riley',
    is_regression: true,
    frequency: [3, 4, 6, 8, 12, 9, 14, 22, 28, 31, 27, 35, 42, 51, 47, 39, 44, 58, 71, 82],
  },
  {
    id: 'demo-2',
    title: 'NetworkError: Request timed out after 30000ms',
    culprit: 'src/lib/http.ts in fetchWithRetry',
    level: 'error',
    status: 'unresolved',
    event_count: 482,
    user_count: 138,
    first_seen: new Date(Date.now() - 36 * 60 * 60_000).toISOString(),
    last_seen: new Date(Date.now() - 11 * 60_000).toISOString(),
    fingerprint: '8b2e6f4d913a2c01',
    environment: 'production',
    release: '4.2.1',
    assignee: null,
    frequency: [12, 14, 11, 9, 8, 7, 9, 11, 12, 10, 9, 8, 11, 13, 12, 14, 13, 11, 10, 12],
  },
  {
    id: 'demo-3',
    title: 'NullPointerException: project.owner was null',
    culprit: 'api/handlers/projects.ts:241',
    level: 'warning',
    status: 'resolved',
    event_count: 73,
    user_count: 19,
    first_seen: new Date(Date.now() - 5 * 24 * 60 * 60_000).toISOString(),
    last_seen: new Date(Date.now() - 4 * 60 * 60_000).toISOString(),
    fingerprint: 'c14f9a3b2e80517f',
    environment: 'staging',
    release: '4.2.0',
    assignee: 'Jordan',
    frequency: [8, 6, 5, 4, 3, 4, 5, 6, 5, 4, 3, 2, 1, 1, 0, 0, 0, 0, 0, 0],
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(cm.minH('screen'), cm.antialiased, cm.fontFamily('body'))}
      style={{ backgroundColor: SURFACE_DARK, color: 'var(--color-text)' }}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
        )}
        style={{ backgroundColor: NAV_BG, borderColor: 'var(--color-border)' }}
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
                  backgroundColor: BRAND_COLOR,
                  color: 'var(--color-on-primary)',
                  boxShadow:
                    '0 8px 24px -8px color-mix(in srgb, var(--color-primary) 40%, transparent)',
                }}
                data-mol-id="nav-go-to-dashboard"
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.sp('px', 2),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).opacity(80),
                  )}
                  style={{
                    color: 'color-mix(in srgb, var(--color-on-background) 75%, transparent)',
                  }}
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
                    backgroundColor: BRAND_COLOR,
                    color: 'var(--color-on-primary)',
                    boxShadow:
                      '0 8px 24px -8px color-mix(in srgb, var(--color-primary) 40%, transparent)',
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
        {/* Hero — terminal aesthetic with embedded sample */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 25%, color-mix(in srgb, var(--color-primary) 20%, transparent), transparent 50%),' +
                'radial-gradient(circle at 80% 60%, color-mix(in srgb, var(--color-error) 14%, transparent), transparent 45%)',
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
                'linear-gradient(color-mix(in srgb, var(--color-on-background) 50%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--color-on-background) 50%, transparent) 1px, transparent 1px)',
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
                  style={{ color: BRAND_COLOR }}
                >
                  {t('landing.kicker', {}, { defaultValue: '$ tail -f production.log' })}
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
                  style={{ color: 'var(--color-text)' }}
                >
                  {t(
                    'landing.heroTitle',
                    { tagline: APP_TAGLINE },
                    { defaultValue: '{{tagline}}.' },
                  )}
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.maxW('xl'),
                    cm.lineHeight('relaxed'),
                    cm.sp('mb', 10),
                  )}
                  style={{
                    color: 'color-mix(in srgb, var(--color-on-background) 75%, transparent)',
                  }}
                >
                  {t(
                    'landing.heroSubtitle',
                    {},
                    {
                      defaultValue:
                        'Stack traces you can read. Releases you can blame. Alerts that fire only when it matters.',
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
                      backgroundColor: BRAND_COLOR,
                      color: 'var(--color-on-primary)',
                      boxShadow:
                        '0 12px 32px -10px color-mix(in srgb, var(--color-primary) 45%, transparent)',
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
                    )}
                    style={{ borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
                  >
                    {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                  </Link>
                </div>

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
                    )}
                    style={{
                      color: 'color-mix(in srgb, var(--color-on-background) 40%, transparent)',
                    }}
                  >
                    {t('landing.socialProof', {}, { defaultValue: 'Trusted by SRE teams at' })}
                  </p>
                  {['Atlas', 'Northwind', 'Stratafy', 'Helix'].map((brand) => (
                    <span
                      key={brand}
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                      )}
                      style={{
                        color: 'color-mix(in srgb, var(--color-on-background) 55%, transparent)',
                      }}
                    >
                      {brand}
                    </span>
                  ))}
                </div>
              </div>

              {/* Embedded sample — mirrors the auth'd hero */}
              <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5))}>
                <div
                  className={cm.cn(
                    cm.cornerRadius('2xl'),
                    cm.shadow('2xl'),
                    cm.overflow('hidden'),
                    cm.borderWidth(),
                  )}
                  style={{
                    backgroundColor: SURFACE_PANEL,
                    borderColor: 'var(--color-border)',
                    boxShadow: '0 30px 80px -30px rgba(0,0,0,0.7)',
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
                      borderColor: 'var(--color-border)',
                      backgroundColor: 'var(--color-code-block)',
                    }}
                  >
                    <span
                      className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('full'))}
                      style={{ backgroundColor: 'rgba(239, 68, 68, 0.7)' }}
                      aria-hidden="true"
                    />
                    <span
                      className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('full'))}
                      style={{ backgroundColor: 'rgba(234, 179, 8, 0.7)' }}
                      aria-hidden="true"
                    />
                    <span
                      className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('full'))}
                      style={{
                        backgroundColor:
                          'color-mix(in srgb, var(--color-primary) 70%, transparent)',
                      }}
                      aria-hidden="true"
                    />
                    <span
                      className={cm.cn(
                        cm.sp('ml', 3),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        cm.fontWeight('medium'),
                      )}
                      style={{
                        color: 'color-mix(in srgb, var(--color-on-background) 60%, transparent)',
                      }}
                    >
                      {APP_NAME.toLowerCase()} · live issues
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
                          backgroundColor: BRAND_COLOR,
                          boxShadow: `0 0 0 3px ${BRAND_COLOR}40`,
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
                        style={{ color: BRAND_COLOR }}
                      >
                        live
                      </span>
                    </span>
                  </div>
                  <div className={cm.cn(cm.sp('p', 4), cm.spaceBetween(3, 'vertical'))}>
                    {DEMO_ISSUES.map((issue) => (
                      <IssueRow key={issue.id} issue={issue} linked={false} />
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
            style={{ color: BRAND_COLOR }}
          >
            {t('landing.featuresEyebrow', {}, { defaultValue: '// triage features' })}
          </p>
          <h2
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textAlign('center'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
            style={{ color: 'var(--color-text)' }}
          >
            {t('landing.featuresHeading', {}, { defaultValue: 'Built for engineers on call' })}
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
                  border: '1px solid var(--color-border)',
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
                  style={{ backgroundColor: `${f.tint}22`, color: f.tint }}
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
                  )}
                  style={{ color: 'var(--color-text)' }}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(cm.textSize('sm'), cm.lineHeight('relaxed'))}
                  style={{
                    color: 'color-mix(in srgb, var(--color-on-background) 70%, transparent)',
                  }}
                >
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Why teams stay — reason cards on the terminal grid */}
        <section
          className={cm.cn(cm.borderWidth(undefined, 'top'))}
          style={{ borderColor: 'var(--color-border)' }}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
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
              style={{ color: BRAND_COLOR }}
            >
              {t(
                'landing.why.eyebrow',
                { appName: APP_NAME },
                { defaultValue: '// why {{appName}}' },
              )}
            </p>
            <h2
              className={cm.cn(
                cm.sp('mb', 12),
                cm.textAlign('center'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
              style={{ color: 'var(--color-text)' }}
            >
              {t(
                'landing.why.heading',
                {},
                { defaultValue: 'Noise down. Signal up. On-call stays sane.' },
              )}
            </h2>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(6),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {[
                {
                  icon: 'filter_alt',
                  key: 'noise',
                  stat: '90%',
                  defaultTitle: 'Less alert noise',
                  defaultBody:
                    'Fingerprinting collapses event storms into the handful of issues that actually need a human.',
                },
                {
                  icon: 'bolt',
                  key: 'triage',
                  stat: '<5 min',
                  defaultTitle: 'Median time to triage',
                  defaultBody:
                    'Stack traces you can read, breadcrumbs that matter, and one-click revert to close the loop.',
                },
                {
                  icon: 'shield',
                  key: 'safe',
                  stat: '0',
                  defaultTitle: 'Surprise pages',
                  defaultBody:
                    'Threshold, regression, and anomaly rules with quiet hours — alerts fire when it matters, only then.',
                },
              ].map((r) => (
                <div
                  key={r.key}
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
                    border: '1px solid var(--color-border)',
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
                      backgroundColor: `${BRAND_COLOR}22`,
                      color: BRAND_COLOR,
                    }}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
                      aria-hidden="true"
                    >
                      {r.icon}
                    </span>
                  </div>
                  <p
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.sp('mt', 5),
                      cm.tabularNumbers,
                    )}
                    style={{ color: BRAND_COLOR }}
                  >
                    {t(`landing.why.${r.key}.stat`, {}, { defaultValue: r.stat })}
                  </p>
                  <h3
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('extrabold'),
                      cm.sp('mt', 2),
                      cm.sp('mb', 2),
                    )}
                    style={{ color: 'var(--color-text)' }}
                  >
                    {t(`landing.why.${r.key}.title`, {}, { defaultValue: r.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(cm.textSize('sm'), cm.lineHeight('relaxed'))}
                    style={{
                      color: 'color-mix(in srgb, var(--color-on-background) 70%, transparent)',
                    }}
                  >
                    {t(`landing.why.${r.key}.body`, {}, { defaultValue: r.defaultBody })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section
          className={cm.cn(cm.sp('py', 20), cm.borderWidth(undefined, 'top'))}
          style={{
            borderColor: 'var(--color-border)',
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
              style={{ color: BRAND_COLOR }}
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
                cm.sp('mb', 12),
              )}
              style={{ color: 'var(--color-text)' }}
            >
              {t('landing.pricingHeading', {}, { defaultValue: 'Pay for what you ingest' })}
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
                      border: featured
                        ? `2px solid ${BRAND_COLOR}`
                        : '1px solid var(--color-border)',
                      boxShadow: featured ? `0 18px 50px -20px ${BRAND_COLOR}80` : undefined,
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
                        style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-on-primary)' }}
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
                      )}
                      style={{
                        color: 'color-mix(in srgb, var(--color-on-background) 55%, transparent)',
                      }}
                    >
                      {t(`landing.pricing.${p.tier}.label`, {}, { defaultValue: p.defaultLabel })}
                    </p>
                    <p className={cm.cn(cm.sp('mt', 3), cm.fontFamily('mono'))}>
                      <span
                        className={cm.cn(
                          cm.textSize('5xl'),
                          cm.fontWeight('extrabold'),
                          cm.letterSpacing('tighter'),
                        )}
                        style={{ color: 'var(--color-text)' }}
                      >
                        {p.price}
                      </span>
                      <span
                        className={cm.cn(
                          cm.sp('ml', 1),
                          cm.textSize('sm'),
                          cm.fontWeight('medium'),
                        )}
                        style={{
                          color: 'color-mix(in srgb, var(--color-on-background) 55%, transparent)',
                        }}
                      >
                        /mo
                      </span>
                    </p>
                    <p
                      className={cm.cn(cm.sp('mt', 2), cm.textSize('sm'))}
                      style={{
                        color: 'color-mix(in srgb, var(--color-on-background) 65%, transparent)',
                      }}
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
                          )}
                          style={{
                            color:
                              'color-mix(in srgb, var(--color-on-background) 85%, transparent)',
                          }}
                        >
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textSize('base'),
                              cm.flexShrink(0),
                            )}
                            style={{ color: BRAND_COLOR }}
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
                          ? { backgroundColor: BRAND_COLOR, color: 'var(--color-on-primary)' }
                          : { border: '1px solid var(--color-border)', color: 'var(--color-text)' }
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
          style={{ borderColor: 'var(--color-border)' }}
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
              )}
              style={{ color: 'var(--color-text)' }}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Catch what breaks.' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 8),
              )}
              style={{ color: 'color-mix(in srgb, var(--color-on-background) 70%, transparent)' }}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'No credit card. No on-call rotation required. First stack trace ingested in under five minutes.',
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
                backgroundColor: BRAND_COLOR,
                color: 'var(--color-on-primary)',
                boxShadow:
                  '0 12px 32px -10px color-mix(in srgb, var(--color-primary) 45%, transparent)',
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
        style={{
          borderColor: 'var(--color-border)',
          color: 'color-mix(in srgb, var(--color-on-background) 55%, transparent)',
        }}
      >
        {/* Shared footer — About/Privacy/Terms links, language picker, version. */}
        <Footer />
        <p className={cm.cn(cm.sp('mt', 4))}>
          {t(
            'landing.copyright',
            { year: new Date().getFullYear(), app: APP_NAME },
            { defaultValue: '© {{year}} {{app}}. Catch what breaks.' },
          )}
        </p>
      </footer>
    </div>
  )
}
