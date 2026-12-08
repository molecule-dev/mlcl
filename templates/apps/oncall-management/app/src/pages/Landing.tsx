import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE, BRAND_COLOR } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { Footer } from '../components/Footer.js'
import { IncidentRow, type IncidentRowData } from '../components/IncidentRow.js'

const NAV_BG = 'color-mix(in srgb, var(--color-background) 88%, transparent)'

const FEATURES = [
  {
    key: 'rotations',
    get span() {
      return getClassMap().when({ from: 'md' }).columnSpan(7)
    },
    defaultTitle: 'Zero-latency multichannel paging',
    defaultBody:
      'Weekly or daily rotations hand off on time, and pages reach phone, SMS, push, and Slack concurrently until someone acknowledges — no channel is a single point of failure.',
    icon: 'ring_volume',
    tint: 'var(--color-primary)',
    statLabel: 'delivery channels',
    statValue: '4 concurrent',
  },
  {
    key: 'escalation',
    get span() {
      return getClassMap().when({ from: 'md' }).columnSpan(5)
    },
    defaultTitle: 'Deterministic Escalation Chains',
    defaultBody:
      "If an engineer doesn't acknowledge within 3 minutes, Klaxon triggers Tier 2 standbys, dials team leads, and automatically pulls in designated incident commanders.",
    icon: 'moving',
    tint: 'var(--color-severity-error)',
    statLabel: 'unack trigger',
    statValue: 'Tier 2 in 3m',
  },
  {
    key: 'ackResolve',
    get span() {
      return getClassMap().when({ from: 'md' }).columnSpan(5)
    },
    defaultTitle: 'Intelligent Alert Grouping',
    defaultBody:
      'Stop 80 cascading downstream microservice alerts from exploding your phone during a network blip. Klaxon groups correlated alerts into a single cohesive root-cause thread.',
    icon: 'hub',
    tint: 'var(--color-severity-warning)',
    statLabel: 'noise reduction',
    statValue: '84 → 1',
  },
  {
    key: 'postmortems',
    get span() {
      return getClassMap().when({ from: 'md' }).columnSpan(7)
    },
    defaultTitle: 'Automated Post-Mortem Generator',
    defaultBody:
      'When an outage is declared resolved, Klaxon pulls Datadog charts, Prometheus breach metrics, and Slack incident channel timelines directly into a structured Markdown post-mortem document.',
    icon: 'history_edu',
    tint: 'var(--color-severity-resolved)',
    statLabel: 'generated',
    statValue: 'post-mortem.md',
  },
] as const

const METRICS = [
  {
    value: '< 850ms',
    labelKey: 'metricLatency',
    labelDefault: 'average page-to-phone latency',
    color: 'var(--color-primary)',
  },
  {
    value: '99.999%',
    labelKey: 'metricUptime',
    labelDefault: 'uptime SLA guaranteed',
    color: 'var(--color-severity-resolved)',
  },
  {
    value: '4.2M+',
    labelKey: 'metricIncidents',
    labelDefault: 'incidents handled, zero drops',
    color: 'var(--color-tertiary)',
  },
  {
    value: '140+',
    labelKey: 'metricIntegrations',
    labelDefault: 'turnkey integrations',
    color: 'var(--color-text)',
  },
] as const

const ROSTER = [
  { name: 'Sarah Chen', role: 'Tier 1 Primary · Phone 1/3', badge: 'Ringing', active: true },
  { name: 'David Vance', role: 'Tier 2 Standby · Slack + Push', badge: 'Standby', active: false },
  { name: 'Marcus Ray', role: 'Sev-1 Incident Commander', badge: 'Escalation lock', active: false },
] as const

const SPARKLINE = [
  {
    get h() {
      return getClassMap().h({ percent: 22 })
    },
    tint: 'var(--color-severity-resolved)',
  },
  {
    get h() {
      return getClassMap().h({ percent: 26 })
    },
    tint: 'var(--color-severity-resolved)',
  },
  {
    get h() {
      return getClassMap().h({ percent: 24 })
    },
    tint: 'var(--color-severity-resolved)',
  },
  {
    get h() {
      return getClassMap().h({ percent: 29 })
    },
    tint: 'var(--color-severity-resolved)',
  },
  {
    get h() {
      return getClassMap().h({ percent: 25 })
    },
    tint: 'var(--color-severity-resolved)',
  },
  {
    get h() {
      return getClassMap().h({ percent: 48 })
    },
    tint: 'var(--color-severity-warning)',
  },
  {
    get h() {
      return getClassMap().h({ percent: 58 })
    },
    tint: 'var(--color-severity-warning)',
  },
  {
    get h() {
      return getClassMap().h({ percent: 88 })
    },
    tint: 'var(--color-severity-critical)',
  },
  {
    get h() {
      return getClassMap().h({ percent: 96 })
    },
    tint: 'var(--color-severity-critical)',
  },
  {
    get h() {
      return getClassMap().h({ percent: 92 })
    },
    tint: 'var(--color-severity-critical)',
  },
  {
    get h() {
      return getClassMap().h({ percent: 84 })
    },
    tint: 'var(--color-severity-critical)',
  },
] as const

const INTEGRATIONS: { mono: string; name: string; note: string; featured?: boolean }[] = [
  { mono: 'DD', name: 'Datadog', note: 'Real-time webhook' },
  { mono: 'GF', name: 'Grafana', note: 'Unified alerts' },
  { mono: 'CW', name: 'AWS CloudWatch', note: 'SNS event bridge' },
  { mono: 'K8', name: 'Kubernetes', note: 'CRD daemonset' },
  { mono: 'SL', name: 'Slack Bot', note: 'Interactive triage' },
  { mono: 'GH', name: 'GitHub Actions', note: 'Deploy lockout' },
  { mono: 'NR', name: 'New Relic', note: 'APM ingestion' },
  { mono: 'PD', name: 'PagerDuty', note: '1-click live importer', featured: true },
]

const PRICING = [
  {
    tier: 'free',
    price: '$0',
    defaultLabel: 'Free',
    defaultDesc: 'For solo maintainers',
    features: ['1 user', '5 schedules', 'In-app paging', '90-day retention'],
  },
  {
    tier: 'pro',
    price: '$15',
    defaultLabel: 'Pro',
    defaultDesc: 'For teams that ship daily',
    features: [
      'Up to 10 responders',
      '500 schedules + policies',
      'Postmortems + MTTR stats',
      '365-day retention',
    ],
  },
  {
    tier: 'team',
    price: '$49',
    defaultLabel: 'Team',
    defaultDesc: 'For platform orgs',
    features: [
      'Unlimited responders',
      'Unlimited everything',
      'Priority paging support',
      'Data export',
    ],
  },
] as const

const DEMO_INCIDENTS: IncidentRowData[] = [
  {
    id: 'demo-1',
    title: 'Latency Spike p99 > 1850ms (Database connection pool exhaustion)',
    severity: 'critical',
    status: 'triggered',
    service: 'postgres-primary',
    assignee: null,
    escalation_policy_name: 'Platform P1',
    escalation_level: 1,
    triggered_at: new Date(Date.now() - 4 * 60_000).toISOString(),
  },
  {
    id: 'demo-2',
    title: 'Payment authorization latency above 4s',
    severity: 'critical',
    status: 'acknowledged',
    service: 'payments-web',
    assignee: 'Morgan',
    escalation_policy_name: 'Platform P1',
    escalation_level: 1,
    triggered_at: new Date(Date.now() - 75 * 60_000).toISOString(),
    acked_at: new Date(Date.now() - 52 * 60_000).toISOString(),
  },
  {
    id: 'demo-3',
    title: 'Login throttling misconfigured for SSO users',
    severity: 'warning',
    status: 'resolved',
    service: 'auth-api',
    assignee: 'Jordan',
    escalation_policy_name: 'Services P2',
    escalation_level: 0,
    triggered_at: new Date(Date.now() - 26 * 60 * 60_000).toISOString(),
    acked_at: new Date(Date.now() - 25 * 60 * 60_000).toISOString(),
    resolved_at: new Date(Date.now() - 23 * 60 * 60_000).toISOString(),
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  const muted = 'color-mix(in srgb, var(--color-on-background) 60%, transparent)'

  return (
    <div
      className={cm.cn(cm.minH('screen'), cm.antialiased, cm.fontFamily('body'))}
      style={{ backgroundColor: 'var(--color-background)', color: 'var(--color-text)' }}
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
            cm.h(14),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.gap(4),
            cm.mxAuto,
          )}
        >
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <BrandWordmark />
            {/* Live SLA badge (design: nav status chip) */}
            <span
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1.5),
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('semibold'),
                cm.letterSpacing('wider'),
              )}
              style={{
                borderColor: 'color-mix(in srgb, var(--color-severity-resolved) 30%, transparent)',
                backgroundColor:
                  'color-mix(in srgb, var(--color-severity-resolved) 10%, transparent)',
                color: 'var(--color-severity-resolved)',
              }}
            >
              <span
                className={cm.cn(
                  cm.w(1.5),
                  cm.h(1.5),
                  cm.cornerRadius('full'),
                  cm.animation('pulse'),
                )}
                style={{ backgroundColor: 'var(--color-severity-resolved)' }}
                aria-hidden="true"
              />
              99.999% SLA
            </span>
          </div>
          <nav
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.alignItems('center'),
              cm.gap(6),
            )}
          >
            <a
              href="#features"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              style={{ color: muted }}
            >
              {t('nav.features', {}, { defaultValue: 'Features' })}
            </a>
            <a
              href="#pager-demo"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).opacity(80),
                cm.transition('opacity'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                terminal
              </span>
              {t('landing.navPagerDemo', {}, { defaultValue: 'Pager Demo' })}
            </a>
            <a
              href="#integrations"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              style={{ color: muted }}
            >
              {t('landing.navIntegrations', {}, { defaultValue: 'Integrations' })}
            </a>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              style={{ color: muted }}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </nav>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontFamily('mono'),
                  cm.fontWeight('semibold'),
                  cm.textSize('xs'),
                  cm.cornerRadius('default'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).brightness(110),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
                style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-on-primary)' }}
                data-mol-id="nav-go-to-dashboard"
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('default'),
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                    cm.fontWeight('medium'),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).opacity(80),
                    cm.when({ on: 'active' }).scale(95),
                  )}
                  style={{ color: muted }}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(1),
                    cm.sp('px', 3.5),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('default'),
                    cm.fontFamily('mono'),
                    cm.fontWeight('semibold'),
                    cm.textSize('xs'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).brightness(110),
                    cm.when({ on: 'active' }).scale(95),
                    cm.transition('all'),
                  )}
                  style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-on-primary)' }}
                >
                  {t('landing.navTrial', {}, { defaultValue: 'Start 14-day trial' })}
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
        {/* Hero — release pill, mono kicker, console headline (design: hero) */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 25%, color-mix(in srgb, var(--color-primary) 12%, transparent), transparent 50%),' +
                'radial-gradient(circle at 80% 60%, color-mix(in srgb, var(--color-tertiary) 10%, transparent), transparent 45%)',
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
              cm.sp('pt', 20),
              cm.sp('pb', 12),
              cm.textAlign('center'),
            )}
          >
            {/* Release pill */}
            <div
              className={cm.cn(
                cm.display('inline-flex'),
                cm.flexWrap('wrap'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.gap(2),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.sp('mb', 6),
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.shadow('sm'),
              )}
              style={{
                borderColor: 'color-mix(in srgb, var(--color-primary-container) 40%, transparent)',
                backgroundColor:
                  'color-mix(in srgb, var(--color-surface-container-high) 80%, transparent)',
                color: 'var(--color-primary)',
              }}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                bolt
              </span>
              <span className={cm.letterSpacing('wide')}>
                {t(
                  'landing.releasePill',
                  { app: APP_NAME },
                  { defaultValue: '{{app}} v3.2 released — sub-second pager delivery' },
                )}
              </span>
              <Link
                to="/about"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(0.5),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
                style={{ color: muted }}
              >
                {t('landing.changelog', {}, { defaultValue: 'Changelog' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xs'))} aria-hidden="true">
                  chevron_right
                </span>
              </Link>
            </div>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
                cm.sp('mb', 5),
                cm.maxW('4xl'),
                cm.sp('mx', 'auto'),
              )}
              style={{ color: 'var(--color-text)' }}
            >
              {t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}.' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 8),
                cm.lineHeight('relaxed'),
              )}
              style={{
                color: 'color-mix(in srgb, var(--color-on-background) 80%, transparent)',
              }}
            >
              {t(
                'landing.heroSubtitle',
                {},
                {
                  defaultValue:
                    'Built for high-stakes SRE rotations, incident commanders, and engineering teams who need high-density, color-coded access to who holds the pager, what is still burning, and what was learned.',
                },
              )}
            </p>
            <div
              className={
                cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' }) +
                ' ' +
                cm.sp('mb', 10)
              }
            >
              <Link
                to="/signup"
                data-mol-id="landing-hero-primary-cta"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontFamily('mono'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('default'),
                  cm.shadow('lg'),
                  cm.when({ on: 'hover' }).brightness(110),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
                style={{
                  backgroundColor: BRAND_COLOR,
                  color: 'var(--color-on-primary)',
                  boxShadow:
                    '0 12px 32px -10px color-mix(in srgb, var(--color-primary) 45%, transparent)',
                }}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  emergency_home
                </span>
                {t('landing.heroDeploy', {}, { defaultValue: 'Deploy Klaxon' })}
              </Link>
              <a
                href="#pager-demo"
                data-mol-id="landing-hero-secondary-cta"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontFamily('mono'),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.when({ on: 'hover' }).opacity(80),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
                style={{ borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.textColor('primary'))}
                  aria-hidden="true"
                >
                  play_arrow
                </span>
                {t('landing.heroSimulator', {}, { defaultValue: 'Test Pager Simulator' })}
              </a>
            </div>

            {/* Social proof strip */}
            <div className={cnBorderTop()} style={{ borderColor: 'var(--color-border)' }}>
              <p
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.letterSpacing('widest'),
                  cm.sp('mb', 4),
                )}
                style={{ color: muted }}
              >
                {t('landing.socialProof', {}, { defaultValue: 'Trusted by on-call teams at' })}
              </p>
              <div
                className={cm.flex({ align: 'center', justify: 'center', wrap: 'wrap', gap: 'lg' })}
              >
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
          </div>
        </section>

        {/* LIVE PAGER DEMO — the showpiece console (design: pager-demo) */}
        <section
          id="pager-demo"
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('mt', 2),
            cm.sp('mb', 16),
            cm.scrollMargin(20, 'top'),
          )}
        >
          <div
            className={cm.cn(
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.overflow('hidden'),
              cm.shadow('2xl'),
            )}
            style={{
              borderColor: 'var(--color-border)',
              backgroundColor: 'var(--color-surface-container-lowest)',
            }}
          >
            {/* Terminal header strip */}
            <div
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2.5),
                cm.borderWidth(undefined, 'bottom'),
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.gap(3),
              )}
              style={{
                borderColor: 'var(--color-border)',
                backgroundColor: 'var(--color-surface-container-low)',
              }}
            >
              <div className={cm.flex({ align: 'center', gap: 'md' })}>
                <div className={cm.flex({ align: 'center', gap: 'xs' })}>
                  <span
                    className={cm.cn(cm.w(2.5), cm.h(2.5), cm.cornerRadius('full'))}
                    style={{ backgroundColor: 'var(--color-severity-critical)' }}
                    aria-hidden="true"
                  />
                  <span
                    className={cm.cn(cm.w(2.5), cm.h(2.5), cm.cornerRadius('full'))}
                    style={{ backgroundColor: 'var(--color-severity-warning)' }}
                    aria-hidden="true"
                  />
                  <span
                    className={cm.cn(cm.w(2.5), cm.h(2.5), cm.cornerRadius('full'))}
                    style={{ backgroundColor: 'var(--color-severity-resolved)' }}
                    aria-hidden="true"
                  />
                </div>
                <div
                  className={cm.cn(cm.h(3.5), cm.w('px'))}
                  style={{ backgroundColor: 'var(--color-border)' }}
                  aria-hidden="true"
                />
                <div className={cm.flex({ align: 'center', gap: 'xs' })}>
                  <span
                    className={cm.cn(
                      cm.w(2),
                      cm.h(2),
                      cm.cornerRadius('full'),
                      cm.animation('pulse'),
                    )}
                    style={{ backgroundColor: 'var(--color-severity-resolved)' }}
                    aria-hidden="true"
                  />
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('semibold'),
                      cm.letterSpacing('wider'),
                    )}
                    style={{ color: 'var(--color-text)' }}
                  >
                    {t('landing.consoleTitle', {}, { defaultValue: 'LIVE INCIDENT FEED' })}
                  </span>
                </div>
              </div>
              <div
                className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}
                style={{ color: muted }}
              >
                <span
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(1.5),
                  )}
                >
                  {t('landing.consoleOncall', {}, { defaultValue: 'PRIMARY ON-CALL:' })}{' '}
                  <span
                    className={cm.fontWeight('semibold')}
                    style={{ color: 'var(--color-primary)' }}
                  >
                    Sarah Chen
                  </span>
                </span>
                <span
                  className={cm.cn(
                    cm.display('hidden'),
                    cm.when({ from: 'sm' }).display('inline-flex'),
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.alignItems('center'),
                    cm.gap(1.5),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                  )}
                  style={{
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-severity-resolved)',
                  }}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xs'))} aria-hidden="true">
                    network_check
                  </span>
                  14ms sync
                </span>
              </div>
            </div>

            {/* Triage workspace — stream (7) + telemetry/rotation (5) */}
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(12),
                cm.divider('y'),
                cm.when({ from: 'lg' }).divider('y', 0),
                cm.when({ from: 'lg' }).divider('x'),
              )}
              style={{ borderColor: 'var(--color-border)' }}
            >
              <div
                className={cm.cn(
                  cm.when({ from: 'lg' }).columnSpan(7),
                  cm.sp('p', 4),
                  cm.when({ from: 'md' }).sp('p', 6),
                  cm.spaceBetween(3, 'vertical'),
                )}
                style={{
                  backgroundColor:
                    'color-mix(in srgb, var(--color-surface-container-lowest) 60%, transparent)',
                }}
              >
                <div
                  className={
                    cm.flex({ align: 'center', justify: 'between' }) +
                    ' ' +
                    cm.cn(cm.sp('pb', 2), cm.borderWidth(undefined, 'bottom'))
                  }
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.letterSpacing('wide'),
                    )}
                    style={{ color: 'var(--color-text)' }}
                  >
                    {t('landing.activeQueue', {}, { defaultValue: 'ACTIVE QUEUE (2 UNRESOLVED)' })}
                  </span>
                  <span
                    className={cm.cn(cm.fontFamily('mono'), cm.textSize({ px: 10 }))}
                    style={{ color: muted }}
                  >
                    {t('landing.filterAll', {}, { defaultValue: 'Filter: all severities' })}
                  </span>
                </div>
                {DEMO_INCIDENTS.map((incident) => (
                  <IncidentRow key={incident.id} incident={incident} linked={false} />
                ))}
              </div>

              <div
                className={cm.cn(
                  cm.when({ from: 'lg' }).columnSpan(5),
                  cm.sp('p', 4),
                  cm.when({ from: 'md' }).sp('p', 6),
                  cm.spaceBetween(4, 'vertical'),
                )}
                style={{
                  backgroundColor:
                    'color-mix(in srgb, var(--color-surface-container-low) 40%, transparent)',
                }}
              >
                {/* Escalation roster */}
                <div
                  className={cm.cn(cm.cornerRadius('default'), cm.borderWidth(), cm.sp('p', 3.5))}
                  style={{
                    borderColor: 'var(--color-border)',
                    backgroundColor: 'var(--color-surface-container-low)',
                  }}
                >
                  <div
                    className={
                      cm.flex({ align: 'center', justify: 'between' }) +
                      ' ' +
                      cm.cn(cm.sp('mb', 3), cm.gap(2))
                    }
                  >
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(1.5),
                      )}
                      style={{ color: 'var(--color-text)' }}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('sm'),
                          cm.textColor('primary'),
                        )}
                        aria-hidden="true"
                      >
                        contacts
                      </span>
                      {t('landing.rosterTitle', {}, { defaultValue: 'ON-CALL ESCALATION ROSTER' })}
                    </span>
                  </div>
                  <div className={cm.spaceBetween(2, 'vertical')}>
                    {ROSTER.map((m) => (
                      <div
                        key={m.name}
                        className={
                          cm.flex({ align: 'center', justify: 'between' }) +
                          ' ' +
                          cm.cn(
                            cm.sp('p', 2),
                            cm.cornerRadius('default'),
                            cm.borderWidth(),
                            cm.gap(2),
                          )
                        }
                        style={{
                          borderColor: m.active
                            ? 'color-mix(in srgb, var(--color-primary) 30%, transparent)'
                            : 'var(--color-border)',
                          backgroundColor: 'var(--color-surface-container)',
                        }}
                      >
                        <div className={cm.flex({ align: 'center', gap: 'xs' }) + ' ' + cm.minW(0)}>
                          <span
                            className={
                              (m.active ? cm.animation('pulse') + ' ' : '') +
                              cm.cn(cm.w(2), cm.h(2), cm.cornerRadius('full'), cm.flexShrink(0))
                            }
                            style={{
                              backgroundColor: m.active
                                ? 'var(--color-severity-warning)'
                                : 'var(--color-text-tertiary)',
                            }}
                            aria-hidden="true"
                          />
                          <div className={cm.minW(0)}>
                            <span
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.fontWeight('semibold'),
                                cm.display('block'),
                                cm.textTruncate,
                              )}
                              style={{ color: 'var(--color-text)' }}
                            >
                              {m.name}
                            </span>
                            <span
                              className={cm.cn(
                                cm.textSize({ px: 10 }),
                                cm.display('block'),
                                cm.textTruncate,
                              )}
                              style={{ color: muted }}
                            >
                              {m.role}
                            </span>
                          </div>
                        </div>
                        <span
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('bold'),
                            cm.flexShrink(0),
                          )}
                          style={{
                            color: m.active ? 'var(--color-primary)' : muted,
                          }}
                        >
                          {m.badge}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Latency sparkline */}
                <div
                  className={cm.cn(cm.cornerRadius('default'), cm.borderWidth(), cm.sp('p', 3.5))}
                  style={{
                    borderColor: 'var(--color-border)',
                    backgroundColor: 'var(--color-surface-container-lowest)',
                  }}
                >
                  <div
                    className={
                      cm.flex({ align: 'center', justify: 'between' }) + ' ' + cm.sp('mb', 2)
                    }
                  >
                    <div>
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.display('block'),
                        )}
                        style={{ color: 'var(--color-text)' }}
                      >
                        {t('landing.latencyTitle', {}, { defaultValue: 'EDGE LATENCY p99 (15m)' })}
                      </span>
                      <span
                        className={cm.cn(cm.fontFamily('mono'), cm.textSize({ px: 10 }))}
                        style={{ color: 'var(--color-severity-critical)' }}
                      >
                        {t(
                          'landing.latencyBreach',
                          {},
                          { defaultValue: 'Breach: 1,850ms (SLO: 250ms)' },
                        )}
                      </span>
                    </div>
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                      style={{ color: muted }}
                      aria-hidden="true"
                    >
                      show_chart
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.h(24),
                      cm.w('full'),
                      cm.display('flex'),
                      cm.alignItems('end'),
                      cm.gap(1),
                      cm.sp('pt', 4),
                      cm.sp('pb', 1),
                      cm.sp('px', 1),
                      cm.borderWidth(undefined, 'bottom'),
                    )}
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    {SPARKLINE.map((bar, i) => (
                      <div
                        key={i}
                        className={cm.cn(
                          cm.flexFactor(1),
                          cm.cornerRadius('sm', 'top'),
                          cm.transition('all'),
                          bar.h,
                        )}
                        style={{ backgroundColor: bar.tint, opacity: 0.75 }}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <div
                    className={
                      cm.flex({ justify: 'between' }) +
                      ' ' +
                      cm.cn(cm.textSize({ px: 10 }), cm.fontFamily('mono'), cm.sp('pt', 1))
                    }
                    style={{ color: muted }}
                  >
                    <span>-15 min</span>
                    <span>-8 min</span>
                    <span
                      style={{ color: 'var(--color-severity-critical)' }}
                      className={cm.fontWeight('bold')}
                    >
                      {t('landing.now', {}, { defaultValue: 'Now' })}
                    </span>
                  </div>
                </div>

                {/* Hotkey legend */}
                <div
                  className={cm.cn(
                    cm.sp('p', 2.5),
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                  )}
                  style={{ borderColor: 'var(--color-border)', color: muted }}
                >
                  <span>{t('landing.hotkeys', {}, { defaultValue: 'Triage hotkeys:' })}</span>
                  <div className={cm.flex({ align: 'center', gap: 'md' })}>
                    <span>
                      <kbd
                        className={cm.cn(
                          cm.sp('px', 1),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('default'),
                          cm.fontFamily('mono'),
                        )}
                        style={{
                          backgroundColor: 'var(--color-surface-container-highest)',
                          color: 'var(--color-text)',
                        }}
                      >
                        A
                      </kbd>{' '}
                      {t('landing.ack', {}, { defaultValue: 'Ack' })}
                    </span>
                    <span>
                      <kbd
                        className={cm.cn(
                          cm.sp('px', 1),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('default'),
                          cm.fontFamily('mono'),
                        )}
                        style={{
                          backgroundColor: 'var(--color-surface-container-highest)',
                          color: 'var(--color-text)',
                        }}
                      >
                        E
                      </kbd>{' '}
                      {t('landing.escalate', {}, { defaultValue: 'Escalate' })}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Terminal status bar */}
            <div
              className={
                cm.flex({ align: 'center', justify: 'between', wrap: 'wrap' }) +
                ' ' +
                cm.cn(cm.sp('px', 4), cm.sp('py', 2), cm.borderWidth(undefined, 'top'), cm.gap(3))
              }
              style={{ borderColor: 'var(--color-border)', color: muted }}
            >
              <span
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                )}
                style={{ color: 'var(--color-severity-resolved)' }}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xs'))} aria-hidden="true">
                  sync
                </span>
                {t('landing.autoDispatch', {}, { defaultValue: 'Auto-dispatch active' })}
              </span>
              <span
                className={cm.cn(cm.fontFamily('mono'), cm.textSize({ px: 10 }))}
                style={{ color: 'var(--color-primary)' }}
              >
                {t(
                  'landing.daemon',
                  { app: APP_NAME },
                  { defaultValue: '{{app}} daemon 3.2.1 · ready' },
                )}
              </span>
            </div>
          </div>
        </section>

        {/* Metrics strip */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('my', 14))}>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(4),
              cm.gap(4),
              cm.sp('p', 6),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
            )}
            style={{
              borderColor: 'var(--color-border)',
              backgroundColor: 'var(--color-surface-container-lowest)',
            }}
          >
            {METRICS.map((m, i) => (
              <div
                key={m.labelKey}
                className={
                  cm.sp('p', 3) +
                  (i < METRICS.length - 1
                    ? ' ' + cm.when({ from: 'md' }).borderWidth(undefined, 'right')
                    : '')
                }
                style={{ borderColor: 'var(--color-border)' }}
              >
                <div
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.when({ from: 'md' }).textSize('3xl'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 0.5),
                  )}
                  style={{ color: m.color }}
                >
                  {m.value}
                </div>
                <div
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                  style={{ color: muted }}
                >
                  {t(
                    `landing.${m.labelKey}` as 'landing.metricLatency',
                    {},
                    { defaultValue: m.labelDefault },
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Feature bento grid */}
        <section
          id="features"
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 14),
            cm.scrollMargin(20, 'top'),
          )}
        >
          <div
            className={cm.cn(
              cm.textAlign('center'),
              cm.maxW('3xl'),
              cm.sp('mx', 'auto'),
              cm.sp('mb', 12),
            )}
          >
            <p
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 3),
              )}
              style={{ color: 'var(--color-primary)' }}
            >
              {t('landing.featuresEyebrow', {}, { defaultValue: '// engineered for SRE sanity' })}
            </p>
            <h2
              className={cm.cn(
                cm.sp('mb', 4),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
              style={{ color: 'var(--color-text)' }}
            >
              {t(
                'landing.featuresHeading',
                {},
                { defaultValue: 'Zero dropped pages. Maximum cognitive clarity.' },
              )}
            </h2>
            <p
              className={cm.cn(cm.textSize('base'))}
              style={{ color: 'color-mix(in srgb, var(--color-on-background) 70%, transparent)' }}
            >
              {t(
                'landing.featuresBody',
                {},
                {
                  defaultValue:
                    'Every millisecond counts when systems fail. Klaxon removes the alerting noise, delivers guaranteed wake-ups, and auto-compiles post-mortems.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(6),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(12),
            )}
          >
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  'group',
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.sp('p', 6),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.justifyContent('between'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).opacity(90),
                  f.span,
                )}
                style={{
                  backgroundColor: 'var(--color-surface-container-low)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <div>
                  <div
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.sp('p', 3),
                      cm.cornerRadius('default'),
                      cm.when({ group: 'hover' }).scale(110),
                      cm.transition('transform'),
                    )}
                    style={{
                      backgroundColor: `color-mix(in srgb, ${f.tint} 10%, transparent)`,
                      border: `1px solid color-mix(in srgb, ${f.tint} 30%, transparent)`,
                      color: f.tint,
                    }}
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
                      cm.textSize('lg'),
                      cm.fontWeight('extrabold'),
                      cm.sp('mt', 4),
                      cm.sp('mb', 2),
                    )}
                    style={{ color: 'var(--color-text)' }}
                  >
                    {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(cm.textSize('sm'), cm.lineHeight('relaxed'), cm.sp('mb', 4))}
                    style={{
                      color: 'color-mix(in srgb, var(--color-on-background) 70%, transparent)',
                    }}
                  >
                    {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                  </p>
                </div>
                <div
                  className={
                    cm.flex({ align: 'center', justify: 'between' }) +
                    ' ' +
                    cm.cn(
                      cm.sp('p', 3),
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                    )
                  }
                  style={{
                    borderColor: 'var(--color-border)',
                    backgroundColor: 'var(--color-surface-container-lowest)',
                    color: muted,
                  }}
                >
                  <span className={cm.cn(cm.textTransform('uppercase'), cm.letterSpacing('wider'))}>
                    {t(
                      `landing.feature.${f.key}.statLabel` as 'landing.feature.rotations.statLabel',
                      {},
                      { defaultValue: f.statLabel },
                    )}
                  </span>
                  <span className={cm.fontWeight('bold')} style={{ color: 'var(--color-primary)' }}>
                    {f.statValue}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Integration ecosystem */}
        <section
          id="integrations"
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 14),
            cm.scrollMargin(20, 'top'),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.when({ from: 'md' }).sp('p', 8),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
            )}
            style={{
              borderColor: 'var(--color-border)',
              backgroundColor: 'var(--color-surface-container-lowest)',
            }}
          >
            <div
              className={
                cm.flex({ justify: 'between', align: 'center' }) +
                ' ' +
                cm.cn(
                  cm.flexDirection('col'),
                  cm.when({ from: 'md' }).flexDirection('row'),
                  cm.gap(4),
                  cm.sp('mb', 8),
                  cm.alignItems('start'),
                  cm.when({ from: 'md' }).alignItems('center'),
                )
              }
            >
              <div>
                <p
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.sp('mb', 1),
                    cm.fontWeight('semibold'),
                  )}
                  style={{ color: 'var(--color-primary)' }}
                >
                  {t(
                    'landing.integrationsEyebrow',
                    {},
                    { defaultValue: '// plug-and-play connectivity' },
                  )}
                </p>
                <h2
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.when({ from: 'md' }).textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                  style={{ color: 'var(--color-text)' }}
                >
                  {t(
                    'landing.integrationsHeading',
                    {},
                    { defaultValue: 'Seamless integration with your observability stack' },
                  )}
                </h2>
              </div>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(2),
                cm.when({ from: 'sm' }).gridColumns(4),
                cm.gap(4),
              )}
            >
              {INTEGRATIONS.map((intg) => (
                <div
                  key={intg.mono}
                  className={
                    cm.flex({ align: 'center', gap: 'md' }) +
                    ' ' +
                    cm.cn(
                      cm.sp('p', 4),
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.transition('colors'),
                    )
                  }
                  style={{
                    borderColor: intg.featured
                      ? 'color-mix(in srgb, var(--color-primary) 40%, transparent)'
                      : 'var(--color-border)',
                    backgroundColor: 'var(--color-surface-container-low)',
                  }}
                >
                  <div
                    className={cm.cn(
                      cm.w(8),
                      cm.h(8),
                      cm.cornerRadius('default'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.fontWeight('bold'),
                      cm.textSize('xs'),
                      cm.flexShrink(0),
                    )}
                    style={{
                      backgroundColor: `color-mix(in srgb, ${intg.featured ? 'var(--color-primary)' : 'var(--color-tertiary)'} 15%, transparent)`,
                      color: intg.featured ? 'var(--color-primary)' : 'var(--color-tertiary)',
                    }}
                    aria-hidden="true"
                  >
                    {intg.mono}
                  </div>
                  <div className={cm.minW(0)}>
                    <div
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textTruncate,
                      )}
                      style={{ color: 'var(--color-text)' }}
                    >
                      {intg.name}
                    </div>
                    <div
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 10 }),
                        cm.textTruncate,
                      )}
                      style={{
                        color: intg.featured
                          ? 'var(--color-primary)'
                          : 'var(--color-severity-resolved)',
                      }}
                    >
                      {intg.note}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section
          className={cm.cn(cm.sp('py', 16), cm.borderWidth(undefined, 'top'))}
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
              style={{ color: 'var(--color-primary)' }}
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
              {t(
                'landing.pricingHeading',
                {},
                { defaultValue: 'No surprise telecom overages. Ever.' },
              )}
            </h2>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(6),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.alignItems('stretch'),
              )}
            >
              {PRICING.map((p, i) => {
                const featured = i === 1
                return (
                  <div
                    key={p.tier}
                    className={cm.cn(
                      cm.position('relative'),
                      cm.cornerRadius('lg'),
                      cm.sp('p', 7),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                    )}
                    style={{
                      backgroundColor: featured
                        ? 'var(--color-surface-container)'
                        : 'var(--color-surface-container-low)',
                      border: featured
                        ? `2px solid ${BRAND_COLOR}`
                        : '1px solid var(--color-border)',
                      boxShadow: featured
                        ? '0 18px 50px -20px color-mix(in srgb, var(--color-primary) 50%, transparent)'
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
                          cm.cornerRadius('default'),
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.whiteSpace('nowrap'),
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
                        color: featured
                          ? 'var(--color-primary)'
                          : 'color-mix(in srgb, var(--color-on-background) 55%, transparent)',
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
                    <ul
                      className={cm.cn(
                        cm.sp('mt', 5),
                        cm.spaceBetween(2.5, 'vertical'),
                        cm.sp('mb', 6),
                      )}
                    >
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
                            style={{ color: 'var(--color-severity-resolved)' }}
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
                        cm.sp('mt', 'auto'),
                        cm.display('block'),
                        cm.w('full'),
                        cm.textAlign('center'),
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.cornerRadius('default'),
                        cm.fontFamily('mono'),
                        cm.fontWeight('semibold'),
                        cm.transition('all'),
                        cm.when({ on: 'hover' }).brightness(110),
                        cm.when({ on: 'active' }).scale(95),
                      )}
                      style={
                        featured
                          ? { backgroundColor: BRAND_COLOR, color: 'var(--color-on-primary)' }
                          : {
                              border: '1px solid var(--color-border)',
                              color: 'var(--color-text)',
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

        {/* Immediate-activation CTA banner */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('my', 16))}>
          <div
            className={cnBanner()}
            style={{ borderColor: 'color-mix(in srgb, var(--color-primary) 40%, transparent)' }}
          >
            <div
              className={cm.cn(
                cm.maxW('2xl'),
                cm.textAlign('center'),
                cm.when({ from: 'md' }).textAlign('left'),
              )}
            >
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1.5),
                  cm.sp('px', 2),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.sp('mb', 3),
                )}
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-primary) 15%, transparent)',
                  borderColor: 'color-mix(in srgb, var(--color-primary) 40%, transparent)',
                  color: 'var(--color-primary)',
                }}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xs'))} aria-hidden="true">
                  offline_bolt
                </span>
                {t(
                  'landing.trialPill',
                  {},
                  { defaultValue: '14-day fully functional trial · no credit card required' },
                )}
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.sp('mb', 3),
                )}
                style={{ color: 'var(--color-text)' }}
              >
                {t(
                  'landing.ctaHeading',
                  { app: APP_NAME },
                  { defaultValue: 'Stop sleeping through outages. Start paging with {{app}}.' },
                )}
              </h2>
              <p
                className={cm.cn(cm.textSize('base'))}
                style={{
                  color: 'color-mix(in srgb, var(--color-on-background) 70%, transparent)',
                }}
              >
                {t(
                  'landing.ctaBody',
                  {},
                  {
                    defaultValue:
                      'No credit card. First rotation live in under five minutes — and the pager stays in-app while you try it.',
                  },
                )}
              </p>
            </div>
            <div
              className={
                cm.flex({ align: 'center', justify: 'center', gap: 'md' }) +
                ' ' +
                cm.cn(
                  cm.flexDirection('col'),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                  cm.flexShrink(0),
                )
              }
            >
              <Link
                to="/signup"
                data-mol-id="landing-footer-cta"
                className={cm.cn(
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.textAlign('center'),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontFamily('mono'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('default'),
                  cm.shadow('md'),
                  cm.when({ on: 'hover' }).brightness(110),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
                style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-on-primary)' }}
              >
                {t('common.startFree', {}, { defaultValue: 'Start free' })}
              </Link>
              <a
                href="#pager-demo"
                className={cm.cn(
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.textAlign('center'),
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.fontFamily('mono'),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.when({ on: 'hover' }).opacity(80),
                  cm.transition('all'),
                )}
                style={{ borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
              >
                {t('landing.liveSimulator', {}, { defaultValue: 'Live simulator' })}
              </a>
            </div>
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
            { defaultValue: '© {{year}} {{app}}. Never miss a page.' },
          )}
        </p>
      </footer>
    </div>
  )
}

/** Class string for the social-proof top rule (kept out of JSX noise). */
function cnBorderTop(): string {
  const cm = getClassMap()
  return cm.cn(
    cm.sp('pt', 4),
    cm.borderWidth(undefined, 'top'),
    cm.maxW('4xl'),
    cm.sp('mx', 'auto'),
  )
}

/** Class string for the gradient CTA banner panel. */
function cnBanner(): string {
  const cm = getClassMap()
  return cm.cn(
    cm.cornerRadius('lg'),
    cm.borderWidth(),
    cm.sp('p', 8),
    cm.when({ from: 'md' }).sp('p', 12),
    cm.display('flex'),
    cm.flexDirection('col'),
    cm.when({ from: 'md' }).flexDirection('row'),
    cm.alignItems('center'),
    cm.justifyContent('between'),
    cm.gap(8),
    cm.shadow('2xl'),
    cm.bgGradient({
      angle: 90,
      stops: [
        { color: 'surface-container-low' },
        { color: 'surface-container' },
        { color: 'surface-container-low' },
      ],
    }),
  )
}

export default Landing
