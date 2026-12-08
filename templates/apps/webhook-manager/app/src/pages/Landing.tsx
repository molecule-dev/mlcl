import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { DeliveryRow } from '../components/DeliveryRow.js'
import { LandingFooter } from '../components/LandingFooter.js'
import { LandingTopNavBar } from '../components/LandingTopNavBar.js'
import { MethodBadge } from '../components/MethodBadge.js'
import { StatusPill } from '../components/StatusPill.js'

const FEATURES = [
  {
    key: 'observability',
    defaultTitle: 'Live delivery observability',
    defaultBody:
      'Watch every payload land in real time. Filter by endpoint, event, status, latency — drill into headers, body, and response in two clicks.',
    icon: 'monitoring',
    get tint() {
      return getClassMap().cn(
        getClassMap().bgColor('primary', 15),
        getClassMap().textColor('primary'),
      )
    },
  },
  {
    key: 'retries',
    defaultTitle: 'Smart retries with backoff',
    defaultBody:
      'Configurable exponential backoff per endpoint. Replay any failed delivery with one click, or pause a flapping endpoint without losing the queue.',
    icon: 'autorenew',
    get tint() {
      return getClassMap().cn(
        getClassMap().bgColor('accent', 15),
        getClassMap().textColor('accent'),
      )
    },
  },
  {
    key: 'inspector',
    defaultTitle: 'Pretty payload inspector',
    defaultBody:
      'Syntax-highlighted JSON, collapsible nesting, copy-as-curl, and request signing checks. Diff payloads across retries to debug faster.',
    icon: 'data_object',
    get tint() {
      return getClassMap().cn(
        getClassMap().bgColor('primary', 15),
        getClassMap().textColor('primary'),
      )
    },
  },
  {
    key: 'security',
    defaultTitle: 'Signed, rotated, audited',
    defaultBody:
      'HMAC signing on every outbound payload. Rotate secrets with zero downtime. Every config change lands in a signed, immutable audit log.',
    icon: 'verified_user',
    get tint() {
      return getClassMap().cn(
        getClassMap().bgColor('accent', 15),
        getClassMap().textColor('accent'),
      )
    },
  },
  {
    key: 'events',
    defaultTitle: 'First-class event catalog',
    defaultBody:
      'Document every event your platform emits. Browse JSON schemas, sample payloads, and the endpoints subscribed — all from one console.',
    icon: 'menu_book',
    get tint() {
      return getClassMap().cn(
        getClassMap().bgColor('primary', 15),
        getClassMap().textColor('primary'),
      )
    },
  },
  {
    key: 'cli',
    defaultTitle: 'CLI + Terraform native',
    defaultBody:
      '{{app}} endpoints are config — version them in git, ship via Terraform, automate replay drills from your CI. The dashboard is just one view.',
    icon: 'terminal',
    get tint() {
      return getClassMap().cn(
        getClassMap().bgColor('accent', 15),
        getClassMap().textColor('accent'),
      )
    },
  },
] as const

// Mirrors api/src/tiers.ts (Free / Pro / Team) so the landing page, the
// /settings/billing plan cards, and the enforced limits never disagree.
const PRICING = [
  {
    tier: 'free',
    price: '$0',
    defaultLabel: 'Free',
    defaultDesc: 'For solo developers and side projects',
    features: ['5 endpoints', '5 deliveries / mo', '90-day retention'],
  },
  {
    tier: 'pro',
    price: '$15',
    defaultLabel: 'Pro',
    defaultDesc: 'For shipping teams that need headroom',
    features: [
      '500 endpoints',
      '500 deliveries / mo',
      '365-day retention + replay',
      'Audit log export',
    ],
  },
  {
    tier: 'team',
    price: '$49',
    defaultLabel: 'Team',
    defaultDesc: 'For platforms running at scale',
    features: [
      'Unlimited endpoints',
      'Unlimited deliveries',
      'Unlimited retention',
      'Audit log export',
    ],
  },
] as const

const DEMO_DELIVERIES = [
  {
    id: 'demo-1',
    method: 'POST' as const,
    url: 'https://api.acme.dev/webhooks/orders',
    status_code: 200,
    status_text: 'OK',
    duration_ms: 142,
    event_type: 'order.completed',
    delivered_at: new Date(Date.now() - 4 * 60_000).toISOString(),
  },
  {
    id: 'demo-2',
    method: 'POST' as const,
    url: 'https://payments.northwind.io/notify',
    status_code: 502,
    status_text: 'Bad Gateway',
    duration_ms: 8200,
    event_type: 'payment.refunded',
    retry_count: 2,
    delivered_at: new Date(Date.now() - 12 * 60_000).toISOString(),
  },
  {
    id: 'demo-3',
    method: 'POST' as const,
    url: 'https://hooks.stratafy.app/billing',
    status_code: 201,
    status_text: 'Created',
    duration_ms: 318,
    event_type: 'invoice.paid',
    delivered_at: new Date(Date.now() - 36 * 60_000).toISOString(),
  },
] as const

/* The design's terminal block, tokenized. Each fragment carries a tone that
   maps to a token class — cmd/flag → primary, quoted value → primary, JSON
   key → muted, number → accent (the design's indigo). */
const TERMINAL_LINES = [
  [
    {
      key: 'curl',
      defaultText: 'curl',
      get tone() {
        return getClassMap().textColor('primary')
      },
    },
    {
      key: 'method',
      defaultText: ' -X POST ',
      get tone() {
        return getClassMap().textColor('on-surface')
      },
    },
    {
      key: 'url',
      defaultText: 'https://api.relay.dev/v1/endpoints \\\n',
      get tone() {
        return getClassMap().textColor('primary')
      },
    },
  ],
  [
    {
      key: 'flagH1',
      defaultText: '  -H ',
      get tone() {
        return getClassMap().textColor('on-surface')
      },
    },
    {
      key: 'auth',
      defaultText: '"Authorization: Bearer sk_live_..." \\\n',
      get tone() {
        return getClassMap().textColor('primary')
      },
    },
  ],
  [
    {
      key: 'flagH2',
      defaultText: '  -H ',
      get tone() {
        return getClassMap().textColor('on-surface')
      },
    },
    {
      key: 'contentType',
      defaultText: '"Content-Type: application/json" \\\n',
      get tone() {
        return getClassMap().textColor('primary')
      },
    },
  ],
  [
    {
      key: 'flagD',
      defaultText: '  -d ',
      get tone() {
        return getClassMap().textColor('on-surface')
      },
    },
    {
      key: 'quoteOpen',
      defaultText: "'{\n",
      get tone() {
        return getClassMap().textColor('primary')
      },
    },
  ],
  [
    {
      key: 'urlKey',
      defaultText: '    "url"',
      get tone() {
        return getClassMap().textColor('on-surface-variant')
      },
    },
    {
      key: 'colon1',
      defaultText: ': ',
      get tone() {
        return getClassMap().textColor('on-surface')
      },
    },
    {
      key: 'urlValue',
      defaultText: '"https://yourapp.com/webhooks"',
      get tone() {
        return getClassMap().textColor('primary')
      },
    },
    {
      key: 'comma1',
      defaultText: ',\n',
      get tone() {
        return getClassMap().textColor('on-surface')
      },
    },
  ],
  [
    {
      key: 'eventsKey',
      defaultText: '    "events"',
      get tone() {
        return getClassMap().textColor('on-surface-variant')
      },
    },
    {
      key: 'colon2',
      defaultText: ': ',
      get tone() {
        return getClassMap().textColor('on-surface')
      },
    },
    {
      key: 'eventsValue',
      defaultText: '["payment.succeeded", "invoice.paid"]',
      get tone() {
        return getClassMap().textColor('primary')
      },
    },
    {
      key: 'comma2',
      defaultText: ',\n',
      get tone() {
        return getClassMap().textColor('on-surface')
      },
    },
  ],
  [
    {
      key: 'rateKey',
      defaultText: '    "rate_limit"',
      get tone() {
        return getClassMap().textColor('on-surface-variant')
      },
    },
    {
      key: 'colon3',
      defaultText: ': ',
      get tone() {
        return getClassMap().textColor('on-surface')
      },
    },
    {
      key: 'rateValue',
      defaultText: '100',
      get tone() {
        return getClassMap().textColor('accent')
      },
    },
    {
      key: 'newline',
      defaultText: '\n',
      get tone() {
        return getClassMap().textColor('on-surface')
      },
    },
  ],
  [
    {
      key: 'quoteClose',
      defaultText: "  '",
      get tone() {
        return getClassMap().textColor('primary')
      },
    },
  ],
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.antialiased,
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.fontFamily('body'),
      )}
    >
      <LandingTopNavBar />

      <main>
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(
              'hero-glow',
              cm.position('absolute'),
              cm.inset(0),
              cm.pointerEvents('none'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              'grid-overlay',
              cm.position('absolute'),
              cm.inset(0),
              cm.opacity(6),
              cm.pointerEvents('none'),
            )}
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
              <div
                className={cm.cn(
                  cm.when({ from: 'lg' }).columnSpan(7),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(6),
                )}
              >
                <p
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 1),
                  )}
                >
                  {'> '}
                  {t(
                    'landing.kicker',
                    { app: APP_NAME.toLowerCase() },
                    { defaultValue: 'webhook infrastructure' },
                  )}
                </p>
                <h1
                  className={cm.cn(
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize('6xl'),
                    cm.when({ from: 'lg' }).textSize('7xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.lineHeight('tight'),
                  )}
                >
                  {t('landing.heroTitleHead', {}, { defaultValue: 'Every payload,' })}
                  <br />
                  {t('landing.heroTitleTail', {}, { defaultValue: 'delivered' })}
                  <span className={cm.textColor('primary')}>.</span>
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.maxW('xl'),
                    cm.lineHeight('relaxed'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    { tagline: APP_TAGLINE },
                    {
                      defaultValue:
                        'The webhook control plane built for backend engineers — live delivery observability, smart retries, signed audit, and a payload inspector that actually shows you the JSON.',
                    },
                  )}
                </p>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                    cm.gap(4),
                    cm.sp('pt', 4),
                  )}
                >
                  <Link
                    to="/signup"
                    data-mol-id="landing-hero-signup"
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.sp('px', 6),
                      cm.sp('py', 3),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('lg'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.when({ on: 'hover' }).bgColor('primary-light'),
                      cm.transition('colors'),
                      cm.shadow('lg'),
                      cm.shadowColor('primary', 25),
                    )}
                  >
                    {t('landing.heroCta', {}, { defaultValue: 'Start free — no card' })}
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      arrow_forward
                    </span>
                  </Link>
                  <a
                    href="https://github.com/molecule-dev"
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.sp('px', 6),
                      cm.sp('py', 3),
                      cm.fontWeight('medium'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface'),
                      cm.when({ on: 'hover' }).borderColor('primary'),
                      cm.transition('all'),
                    )}
                  >
                    {t('landing.viewDocs', {}, { defaultValue: 'Read the docs' })}
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                      arrow_forward
                    </span>
                  </a>
                </div>

                {/* Terminal block (design signature under the hero CTAs) */}
                <div
                  className={cm.cn(
                    'code-block',
                    cm.sp('p', 4),
                    cm.sp('mt', 6),
                    cm.w('full'),
                    cm.overflow('auto', 'x'),
                  )}
                  role="img"
                  aria-label={t(
                    'landing.terminalLabel',
                    { app: APP_NAME },
                    { defaultValue: 'Example {{app}} API request' },
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.sp('mb', 3),
                      cm.textColor('on-surface-variant'),
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.w(3),
                        cm.h(3),
                        cm.cornerRadius('full'),
                        cm.bgColor('on-surface', 15),
                      )}
                      aria-hidden="true"
                    />
                    <span
                      className={cm.cn(
                        cm.w(3),
                        cm.h(3),
                        cm.cornerRadius('full'),
                        cm.bgColor('on-surface', 15),
                      )}
                      aria-hidden="true"
                    />
                    <span
                      className={cm.cn(
                        cm.w(3),
                        cm.h(3),
                        cm.cornerRadius('full'),
                        cm.bgColor('on-surface', 15),
                      )}
                      aria-hidden="true"
                    />
                    <span className={cm.sp('ml', 2)}>
                      {t('landing.terminalShell', {}, { defaultValue: 'bash' })}
                    </span>
                  </div>
                  <pre
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                      cm.lineHeight('relaxed'),
                      cm.whiteSpace('pre'),
                    )}
                  >
                    <code>
                      {TERMINAL_LINES.map((line, li) => (
                        <span key={li}>
                          {line.map((tok) => (
                            <span key={tok.key} className={tok.tone}>
                              {t(
                                `landing.terminal.${tok.key}`,
                                {},
                                { defaultValue: tok.defaultText },
                              )}
                            </span>
                          ))}
                        </span>
                      ))}
                    </code>
                  </pre>
                </div>

                <div
                  className={cm.cn(
                    cm.sp('mt', 6),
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
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('landing.socialProof', {}, { defaultValue: 'Trusted by platforms at' })}
                  </p>
                  {['Northwind', 'Stratafy', 'Helix', 'Kepler'].map((brand) => (
                    <span
                      key={brand}
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {brand}
                    </span>
                  ))}
                </div>
              </div>

              <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5), cm.w('full'))}>
                <div
                  className={cm.cn(
                    cm.cornerRadius('lg'),
                    cm.shadow('2xl'),
                    cm.overflow('hidden'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.bgColor('surface'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.sp('px', 4),
                      cm.sp('py', 2.5),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('outline-variant'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.w(3),
                        cm.h(3),
                        cm.cornerRadius('full'),
                        cm.bgColor('on-surface', 15),
                      )}
                      aria-hidden="true"
                    />
                    <span
                      className={cm.cn(
                        cm.w(3),
                        cm.h(3),
                        cm.cornerRadius('full'),
                        cm.bgColor('on-surface', 15),
                      )}
                      aria-hidden="true"
                    />
                    <span
                      className={cm.cn(
                        cm.w(3),
                        cm.h(3),
                        cm.cornerRadius('full'),
                        cm.bgColor('on-surface', 15),
                      )}
                      aria-hidden="true"
                    />
                    <span
                      className={cm.cn(
                        cm.sp('ml', 3),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        cm.fontWeight('medium'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {APP_NAME.toLowerCase()} · production
                    </span>
                    <span
                      className={cm.cn(
                        cm.sp('ml', 'auto'),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                      )}
                    >
                      <StatusPill status="live" pulse label="LIVE" />
                    </span>
                  </div>
                  <div className={cm.cn(cm.sp('p', 4), cm.spaceBetween(3, 'vertical'))}>
                    {DEMO_DELIVERIES.map((delivery) => (
                      <DeliveryRow key={delivery.id} delivery={delivery} interactive={false} />
                    ))}
                  </div>
                  <div
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.borderWidth(undefined, 'top'),
                      cm.borderColor('outline-variant'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.bgColor('background', 40),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(3),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.fontWeight('extrabold'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      <span>
                        {t('landing.feedTabs.headers', {}, { defaultValue: 'Headers (3)' })}
                      </span>
                      <span>{t('landing.feedTabs.body', {}, { defaultValue: 'Body' })}</span>
                      <span>
                        {t('landing.feedTabs.response', {}, { defaultValue: 'Response' })}
                      </span>
                      <span>{t('landing.feedTabs.retries', {}, { defaultValue: 'Retries' })}</span>
                    </div>
                    <MethodBadge method="POST" density="default" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
          <p
            className={cm.cn(
              cm.textAlign('center'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 3),
              cm.textColor('primary'),
            )}
          >
            {t('landing.featuresEyebrow', {}, { defaultValue: '// engineering grade' })}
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
          >
            {t(
              'landing.featuresHeading',
              {},
              { defaultValue: 'Built for teams who depend on webhooks' },
            )}
          </h2>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(6),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  'group',
                  cm.cornerRadius('lg'),
                  cm.sp('p', 6),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).borderColor('primary'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'hover' }).shadow('xl'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.h(12),
                    cm.w(12),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.cornerRadius('lg'),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                    f.tint,
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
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
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.lineHeight('relaxed'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    `landing.feature.${f.key}.body`,
                    { app: APP_NAME },
                    { defaultValue: f.defaultBody },
                  )}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('py', 20),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant'),
            cm.bgColor('background-secondary'),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.mxAuto)}>
            <p
              className={cm.cn(
                cm.textAlign('center'),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 3),
                cm.textColor('primary'),
              )}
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
            >
              {t(
                'landing.pricingHeading',
                {},
                { defaultValue: 'Pricing that scales with your delivery volume' },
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
              {PRICING.map((p, i) => {
                const featured = i === 1
                return (
                  <div
                    key={p.tier}
                    // Stable per-tier hook (fleet convention) so the pricing cards can be
                    // located precisely — a bare text match for /Free|Pro|Team/ lands on the
                    // header "Start free" CTA long before it reaches this section.
                    data-mol-id={`landing-pricing-${p.tier}`}
                    className={cm.cn(
                      cm.position('relative'),
                      cm.cornerRadius('lg'),
                      cm.sp('p', 7),
                      cm.bgColor('surface'),
                      cm.transition('all'),
                      cm.when({ on: 'hover' }).translateY(-1),
                      featured
                        ? cm.cn(
                            cm.borderWidth(2),
                            cm.borderColor('primary'),
                            cm.shadow('xl'),
                            cm.shadowColor('primary', 20),
                          )
                        : cm.cn(cm.borderWidth(), cm.borderColor('outline-variant')),
                    )}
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
                          cm.bgColor('primary'),
                          cm.textColor('on-primary'),
                        )}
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
                        cm.textColor('on-surface-variant'),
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
                        )}
                      >
                        {p.price}
                      </span>
                      <span
                        className={cm.cn(
                          cm.sp('ml', 1),
                          cm.textSize('sm'),
                          cm.fontWeight('medium'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        /mo
                      </span>
                    </p>
                    <p
                      className={cm.cn(
                        cm.sp('mt', 2),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(`landing.pricing.${p.tier}.desc`, {}, { defaultValue: p.defaultDesc })}
                    </p>
                    <ul className={cm.cn(cm.sp('mt', 5), cm.spaceBetween(2.5, 'vertical'))}>
                      {p.features.map((feat) => (
                        <li
                          key={feat}
                          className={cm.cn(
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.gap(2.5),
                            cm.textSize('sm'),
                          )}
                        >
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textSize('base'),
                              cm.flexShrink(0),
                              cm.textColor('primary'),
                            )}
                            aria-hidden="true"
                          >
                            check_circle
                          </span>
                          <span>{feat}</span>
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
                        cm.cornerRadius('lg'),
                        cm.fontFamily('mono'),
                        cm.fontWeight('semibold'),
                        cm.transition('colors'),
                        featured
                          ? cm.cn(
                              cm.bgColor('primary'),
                              cm.textColor('on-primary'),
                              cm.when({ on: 'hover' }).bgColor('primary-light'),
                            )
                          : cm.cn(
                              cm.borderWidth(),
                              cm.borderColor('outline-variant'),
                              cm.textColor('on-surface'),
                              cm.when({ on: 'hover' }).borderColor('primary'),
                            ),
                      )}
                    >
                      {t('landing.choosePlan', {}, { defaultValue: 'Choose plan' })}
                    </Link>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        <section
          className={cm.cn(cm.borderWidth(undefined, 'top'), cm.borderColor('outline-variant'))}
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
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Stop guessing. Start delivering.' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 8),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Wire up your first endpoint in under five minutes. Replay 30 days of history. Sleep through the next 502 storm.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-final-signup"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 8),
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.cornerRadius('lg'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-light'),
                cm.transition('colors'),
                cm.shadow('lg'),
                cm.shadowColor('primary', 25),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Start free — no card' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  )
}
