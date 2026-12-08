import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, BRAND_COLOR } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { type LogLine, LogLineRow } from '../components/LogLineRow.js'

const FEATURES = [
  {
    key: 'search',
    defaultTitle: 'Sub-second search',
    defaultBody:
      'Run regex, structured filters, and free-text in one query bar across petabytes of logs.',
    icon: 'manage_search',
    tint: 'var(--color-primary)',
  },
  {
    key: 'tracing',
    defaultTitle: 'Distributed tracing',
    defaultBody: 'Pivot from any log line to the full trace waterfall in one click.',
    icon: 'timeline',
    tint: 'var(--color-accent)',
  },
  {
    key: 'realtime',
    defaultTitle: 'Live tail without lag',
    defaultBody: 'Stream logs from every cluster in real time with structured severity colours.',
    icon: 'graphic_eq',
    tint: 'var(--color-success)',
  },
  {
    key: 'alerts',
    defaultTitle: 'Pattern-based alerts',
    defaultBody: 'Trigger pages when a stack trace, threshold, or rate condition fires.',
    icon: 'notifications_active',
    tint: 'var(--color-severity-error)',
  },
] as const

/** Static mono demo pinned to the bottom of each landing feature card. */
function FeatureDemo({ kind }: { kind: 'search' | 'tracing' | 'realtime' | 'alerts' }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  if (kind === 'search') {
    return (
      <div
        className={cm.cn(
          cm.sp('mt', 'auto'),
          cm.cornerRadius('default'),
          cm.sp('p', 4),
          cm.fontFamily('mono'),
          cm.textSize('xs'),
          cm.overflow('hidden'),
          cm.borderWidth(),
        )}
        style={{
          backgroundColor: 'var(--color-background)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className={cm.cn(cm.sp('mb', 1))} style={{ color: 'var(--color-accent)' }}>
          {t('landing.demoQuerySelect', {}, { defaultValue: 'SELECT * FROM logs' })}
        </div>
        <div className={cm.cn(cm.sp('mb', 1))} style={{ color: 'var(--color-primary)' }}>
          {t(
            'landing.demoQueryWhere',
            {},
            { defaultValue: "WHERE severity IN ('ERROR', 'FATAL')" },
          )}
        </div>
        <div className={cm.cn(cm.textColor('on-surface-variant'))}>
          {t('landing.demoQuerySince', {}, { defaultValue: 'AND timestamp >= NOW() - 1h' })}
        </div>
      </div>
    )
  }
  if (kind === 'tracing') {
    return (
      <div
        className={cm.cn(
          cm.sp('mt', 'auto'),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.gap(2),
        )}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(3),
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.sp('p', 2),
          )}
          style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)' }}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            api
          </span>
          <div
            className={cm.cn(cm.h(1), cm.cornerRadius('default'), cm.w('1/3'))}
            style={{ backgroundColor: 'var(--color-primary)' }}
          />
          <span
            className={cm.cn(
              cm.sp('ml', 'auto'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
            )}
          >
            12ms
          </span>
        </div>
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(3),
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.sp('p', 2),
            cm.sp('ml', 4),
          )}
          style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)' }}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            database
          </span>
          <div
            className={cm.cn(cm.h(1), cm.cornerRadius('default'), cm.w('1/4'))}
            style={{ backgroundColor: 'var(--color-accent)' }}
          />
          <span
            className={cm.cn(
              cm.sp('ml', 'auto'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
            )}
          >
            8ms
          </span>
        </div>
      </div>
    )
  }
  if (kind === 'realtime') {
    return (
      <div
        className={cm.cn(
          cm.sp('mt', 'auto'),
          cm.cornerRadius('default'),
          cm.borderWidth(),
          cm.sp('p', 4),
          cm.fontFamily('mono'),
          cm.textSize('xs'),
        )}
        style={{
          backgroundColor: 'var(--color-background)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
          <span
            className={cm.cn(
              cm.display('inline-block'),
              cm.h(2),
              cm.w(2),
              cm.cornerRadius('full'),
              cm.animation('pulse'),
            )}
            style={{ backgroundColor: 'var(--color-success)' }}
            aria-hidden="true"
          />
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('success'),
            )}
          >
            {t('landing.demoLiveBadge', {}, { defaultValue: 'live' })}
          </span>
          <span className={cm.cn(cm.sp('ml', 'auto'), cm.textColor('on-surface-variant'))}>
            {t('landing.demoTailRate', {}, { defaultValue: '2.4k lines/s' })}
          </span>
        </div>
      </div>
    )
  }
  return (
    <div
      className={cm.cn(
        cm.sp('mt', 'auto'),
        cm.cornerRadius('default'),
        cm.borderWidth(),
        cm.sp('p', 4),
        cm.fontFamily('mono'),
        cm.textSize('xs'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
      style={{
        backgroundColor: 'var(--color-background)',
        borderColor: 'color-mix(in srgb, var(--color-severity-error) 30%, transparent)',
      }}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', 0),
          cm.offset('top', 0),
          cm.offset('bottom', 0),
          cm.w(1),
        )}
        style={{ backgroundColor: 'var(--color-severity-error)' }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.justifyContent('between'),
          cm.alignItems('center'),
          cm.sp('mb', 2),
        )}
      >
        <span
          className={cm.cn(cm.fontWeight('bold'))}
          style={{ color: 'var(--color-severity-error)' }}
        >
          {t('landing.demoAlertTitle', {}, { defaultValue: 'ALERT: Spike in 500s' })}
        </span>
        <span className={cm.cn(cm.textColor('on-surface-variant'))}>
          {t('landing.demoAlertAge', {}, { defaultValue: '1m ago' })}
        </span>
      </div>
      <div className={cm.cn(cm.textColor('on-surface-variant'))}>
        {t('landing.demoAlertThreshold', {}, { defaultValue: 'Threshold: > 5% error rate' })}
      </div>
      <div className={cm.cn(cm.textColor('on-surface-variant'))}>
        {t('landing.demoAlertCurrent', {}, { defaultValue: 'Current: ' })}
        <span className={cm.cn(cm.textColor('on-surface'))}>12.4%</span>
      </div>
    </div>
  )
}

// Mirrors the real tier ladder in api/src/tiers.ts (names, prices, limits) —
// the /pricing page renders the same tiers from GET /api/billing/tiers.
const PRICING = [
  {
    tier: 'free',
    price: '$0',
    defaultLabel: 'Free',
    defaultDesc: 'For solo and side projects',
    features: [
      { key: 'logs', defaultText: '10,000 log lines' },
      { key: 'streams', defaultText: '12 streams' },
      { key: 'saved', defaultText: '10 saved searches' },
      { key: 'retention', defaultText: '90-day retention' },
    ],
  },
  {
    tier: 'pro',
    price: '$15',
    defaultLabel: 'Pro',
    defaultDesc: 'For shipping teams',
    features: [
      { key: 'logs', defaultText: '100,000 log lines' },
      { key: 'streams', defaultText: '500 streams' },
      { key: 'saved', defaultText: '500 saved searches' },
      { key: 'retention', defaultText: '365-day retention' },
      { key: 'advanced', defaultText: 'Advanced features + data export' },
    ],
  },
  {
    tier: 'team',
    price: '$49',
    defaultLabel: 'Team',
    defaultDesc: 'For platform reliability teams',
    features: [
      { key: 'logs', defaultText: 'Unlimited log lines' },
      { key: 'streams', defaultText: 'Unlimited streams & saved searches' },
      { key: 'retention', defaultText: 'Unlimited retention' },
      { key: 'advanced', defaultText: 'Advanced features + data export' },
    ],
  },
] as const

const DEMO_LINES: LogLine[] = [
  {
    id: 'demo-1',
    timestamp: '2026-04-30T13:42:01.182Z',
    service: 'api-gateway',
    severity: 'fatal',
    message: 'panic: nil pointer dereference in handlers/checkout.go:142',
    trace_id: 'trc-b8d4f1a3',
  },
  {
    id: 'demo-2',
    timestamp: '2026-04-30T13:42:00.901Z',
    service: 'checkout',
    severity: 'error',
    message: 'stripe: charge failed — card_declined',
    trace_id: 'trc-b8d4f1a3',
  },
  {
    id: 'demo-3',
    timestamp: '2026-04-30T13:41:59.553Z',
    service: 'checkout',
    severity: 'warn',
    message: 'retrying upstream charge after backoff (attempt 3/5)',
    trace_id: 'trc-b8d4f1a3',
  },
  {
    id: 'demo-4',
    timestamp: '2026-04-30T13:41:58.214Z',
    service: 'auth-service',
    severity: 'info',
    message: 'session refreshed for user_id=usr_4f2e91a iat=1714485518',
    trace_id: 'trc-19e2c7da',
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(cm.minH('screen'), cm.antialiased, cm.fontFamily('body'))}
      style={{
        backgroundColor: 'var(--color-background)',
        color: 'var(--color-severity-debug-light)',
      }}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
        )}
        style={{
          backgroundColor: 'color-mix(in srgb, var(--color-background) 85%, transparent)',
          borderColor: 'var(--color-border)',
        }}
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
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            <BrandWordmark as="span" />
          </Link>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <Link
              to="/pricing"
              data-mol-id="landing-nav-pricing"
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/about"
              data-mol-id="landing-nav-about"
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="landing-nav-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('default'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.shadow('lg'),
                )}
                style={{
                  backgroundColor: BRAND_COLOR,
                  color: 'var(--color-background)',
                  boxShadow:
                    '0 8px 24px -8px color-mix(in srgb, var(--color-primary) 45%, transparent)',
                }}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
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
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('default'),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.shadow('lg'),
                  )}
                  style={{
                    backgroundColor: BRAND_COLOR,
                    color: 'var(--color-background)',
                    boxShadow:
                      '0 8px 24px -8px color-mix(in srgb, var(--color-primary) 45%, transparent)',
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
        {/* Hero */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 25%, color-mix(in srgb, var(--color-primary) 20%, transparent), transparent 50%),' +
                'radial-gradient(circle at 80% 60%, color-mix(in srgb, var(--color-accent) 18%, transparent), transparent 45%)',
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
                {/* Release-note pill — mono tag + muted note */}
                <div
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.w('fit'),
                    cm.sp('mb', 5),
                  )}
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  <span
                    className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
                    style={{ color: BRAND_COLOR }}
                  >
                    {t('landing.kicker', {}, { defaultValue: '$ tail -f /var/log/everything' })}
                  </span>
                  <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {t('landing.kickerNote', {}, { defaultValue: 'Improved query performance' })}
                  </span>
                </div>
                <h1
                  className={cm.cn(
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize('6xl'),
                    cm.when({ from: 'lg' }).textSize('7xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.lineHeight({ ratio: 0.95 }),
                    cm.sp('mb', 6),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('landing.heroTitle', {}, { defaultValue: 'Every signal, instantly' })}{' '}
                  <span
                    className={cm.cn(
                      cm.textColor('transparent'),
                      cm.bgClip('text'),
                      cm.gradientDirection('r'),
                      cm.gradientFrom({ var: '--color-primary' }),
                      cm.gradientTo({ var: '--color-hero-gradient-to' }),
                    )}
                  >
                    {t('landing.heroTitleAccent', {}, { defaultValue: 'traced.' })}
                  </span>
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
                        'Search billions of structured log lines, pivot to traces, and ship the fix before the page even goes out.',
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
                      cm.sp('px', 6),
                      cm.sp('py', 3),
                      cm.fontWeight('semibold'),
                      cm.textSize('lg'),
                      cm.cornerRadius('default'),
                      cm.transition('all'),
                      cm.when({ on: 'hover' }).opacity(90),
                      cm.shadow('xl'),
                    )}
                    style={{
                      backgroundColor: BRAND_COLOR,
                      color: 'var(--color-background)',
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
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.sp('px', 6),
                      cm.sp('py', 3),
                      cm.fontWeight('semibold'),
                      cm.textSize('lg'),
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.transition('colors'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                      cm.textColor('on-surface'),
                    )}
                    style={{ borderColor: 'var(--color-outline)' }}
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
                      cm.textColor('on-surface-variant'),
                      cm.opacity(60),
                    )}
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
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {brand}
                    </span>
                  ))}
                </div>
              </div>

              {/* Embedded sample — mirrors the auth'd live tail */}
              <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5))}>
                <div
                  className={cm.cn(
                    cm.cornerRadius('default'),
                    cm.shadow('2xl'),
                    cm.overflow('hidden'),
                    cm.borderWidth(),
                  )}
                  style={{
                    backgroundColor: 'var(--color-surface)',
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
                      backgroundColor: 'var(--color-background)',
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
                        cm.textColor('on-surface-variant'),
                        cm.opacity(60),
                      )}
                    >
                      {t(
                        'landing.demoWindowTitle',
                        {},
                        { defaultValue: 'signalink · live tail · prod-app' },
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
                          backgroundColor: 'var(--color-live-tail-active)',
                          boxShadow:
                            '0 0 0 3px color-mix(in srgb, var(--color-success) 30%, transparent)',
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
                          cm.textColor('success'),
                        )}
                      >
                        {t('landing.demoLiveBadge', {}, { defaultValue: 'live' })}
                      </span>
                    </span>
                  </div>
                  <div className={cm.cn(cm.sp('py', 1))}>
                    {DEMO_LINES.map((line) => (
                      <LogLineRow key={line.id} line={line} />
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
            {t('landing.featuresEyebrow', {}, { defaultValue: '// observability primitives' })}
          </p>
          <h2
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textAlign('center'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('landing.featuresHeading', {}, { defaultValue: 'Built for incident command' })}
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
                  cm.cornerRadius('default'),
                  cm.sp('p', 6),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(6),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'hover' }).shadow('xl'),
                  cm.borderWidth(),
                )}
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <div
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.sp('p', 3),
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                    cm.w('fit'),
                  )}
                  style={{
                    backgroundColor: `color-mix(in srgb, ${f.tint} 13%, transparent)`,
                    color: f.tint,
                  }}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <div>
                  <h3
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 2),
                      cm.textColor('on-surface'),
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
                <FeatureDemo kind={f.key} />
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section
          className={cm.cn(cm.sp('py', 20), cm.borderWidth(undefined, 'top'))}
          style={{
            borderColor: 'var(--color-border)',
            backgroundColor: 'var(--color-background)',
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
              {t('landing.pricingEyebrow', {}, { defaultValue: '// pricing' })}
            </p>
            <h2
              className={cm.cn(
                cm.textAlign('center'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.sp('mb', 12),
              )}
            >
              {t(
                'landing.pricingHeading',
                {},
                { defaultValue: 'Predictable pricing, no log rotation surprises' },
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
                    className={cm.cn(
                      cm.position('relative'),
                      cm.cornerRadius('default'),
                      cm.sp('p', 7),
                      cm.transition('all'),
                      cm.when({ on: 'hover' }).translateY(-1),
                    )}
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      border: featured
                        ? '2px solid var(--color-primary)'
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
                          cm.cornerRadius('full'),
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                        style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-background)' }}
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
                        cm.opacity(60),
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
                          cm.textColor('on-surface'),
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
                          cm.opacity(60),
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
                      {p.features.map((f) => (
                        <li
                          key={f.key}
                          className={cm.cn(
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.gap(2.5),
                            cm.textSize('sm'),
                            cm.textColor('on-surface'),
                          )}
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
                          <span>
                            {t(
                              `landing.pricing.${p.tier}.feature.${f.key}`,
                              {},
                              { defaultValue: f.defaultText },
                            )}
                          </span>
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
                        cm.cornerRadius('default'),
                        cm.fontWeight('semibold'),
                        cm.transition('colors'),
                      )}
                      style={
                        featured
                          ? {
                              backgroundColor: 'var(--color-primary)',
                              color: 'var(--color-background)',
                            }
                          : {
                              border: '1px solid var(--color-border)',
                              color: 'var(--color-on-surface)',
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
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Trace it. Fix it. Move on.' })}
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
                    'No agents to install. No retention tiers to puzzle over. Point your fluent-bit at us and start querying in five minutes.',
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
                cm.cornerRadius('default'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.shadow('xl'),
              )}
              style={{
                backgroundColor: BRAND_COLOR,
                color: 'var(--color-background)',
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
        {/* Metrics band — "Trusted by platform teams" stat tiles */}
        <section
          className={cm.cn(cm.borderWidth(undefined, 'top'), cm.sp('py', 20))}
          style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-background)' }}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <h3
              className={cm.cn(
                cm.textAlign('center'),
                cm.fontWeight('medium'),
                cm.sp('mb', 12),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('landing.metricsHeading', {}, { defaultValue: 'Trusted by platform teams' })}
            </h3>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(2),
                cm.when({ from: 'md' }).gridColumns(4),
                cm.gap(4),
                cm.when({ from: 'md' }).gap(8),
              )}
            >
              {(
                [
                  { value: '99.995%', key: 'uptime', defaultLabel: 'Uptime', accent: false },
                  {
                    value: '12ms',
                    key: 'latency',
                    defaultLabel: 'p99 Query Latency',
                    accent: true,
                  },
                  { value: '14PB+', key: 'indexed', defaultLabel: 'Indexed Daily', accent: false },
                  { value: '48s', key: 'mttr', defaultLabel: 'Average MTTR', accent: true },
                ] as const
              ).map((m) => (
                <div
                  key={m.key}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.sp('p', 6),
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                  )}
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--color-surface) 50%, transparent)',
                    borderColor: 'color-mix(in srgb, var(--color-border) 50%, transparent)',
                  }}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.when({ from: 'md' }).textSize('4xl'),
                      cm.fontWeight('bold'),
                      cm.fontFamily('mono'),
                      cm.sp('mb', 2),
                    )}
                    style={{ color: m.accent ? 'var(--color-primary)' : undefined }}
                  >
                    {m.value}
                  </span>
                  <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(`landing.metric.${m.key}`, {}, { defaultValue: m.defaultLabel })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(cm.sp('py', 12), cm.borderWidth(undefined, 'top'))}
        style={{
          borderColor: 'var(--color-border)',
          backgroundColor: 'var(--color-footer-bg, var(--color-background))',
          color: 'var(--color-text-tertiary)',
        }}
      >
        <div
          className={cm.cn(
            cm.maxW('5xl'),
            cm.mxAuto,
            cm.sp('px', 8),
            cm.flex({ direction: 'col', justify: 'between', align: 'center', gap: 'md' }),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.gap(6),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xs' }),
              cm.alignItems('center'),
              cm.when({ from: 'md' }).alignItems('start'),
            )}
          >
            <BrandWordmark footer as="span" size="sm" />
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.copyright',
                { year: new Date().getFullYear(), app: APP_NAME },
                { defaultValue: '\u00a9 {{year}} {{app}} \u2014 Precise Clinical Observability' },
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
            </span>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.flexWrap('wrap'),
              cm.justifyContent('center'),
            )}
          >
            <Link
              to="/about"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('nav.terms', {}, { defaultValue: 'Terms' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
