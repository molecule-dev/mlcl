import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, BRAND_COLOR } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import type { PipelineRowData } from '../components/PipelineRow.js'
import { PipelineRow } from '../components/PipelineRow.js'

const NAV_BG = 'color-mix(in srgb, var(--color-surface) 85%, transparent)'
const SURFACE_DARK = 'var(--color-background)'
const SURFACE_PANEL = 'var(--color-surface)'

const FEATURES = [
  {
    key: 'parallel',
    defaultTitle: 'Parallel pipelines',
    defaultBody: 'Fan out tests across runners and merge results without flakiness.',
    icon: 'merge_type',
    tint: 'var(--color-pill-success-dot)',
  },
  {
    key: 'realtime',
    defaultTitle: 'Live build telemetry',
    defaultBody: 'Stream logs in real time with structured stage timing and ANSI colour.',
    icon: 'graphic_eq',
    tint: 'var(--color-pill-running-dot)',
  },
  {
    key: 'environments',
    defaultTitle: 'First-class environments',
    defaultBody: 'Promote builds across staging, preview, and prod with one click.',
    icon: 'cloud',
    tint: 'var(--color-pill-queued-dot)',
  },
  {
    key: 'insights',
    defaultTitle: 'DORA insights',
    defaultBody: 'Lead time, deploy frequency, MTTR, change failure rate — daily.',
    icon: 'bar_chart',
    tint: 'var(--color-pill-degraded-dot)',
  },
] as const

/* Decorative build log for the hero terminal window. Tag tones map to the
   design's log colours: [info] emerald, [step] indigo-blue, [warn] amber. */
const BUILD_LOG = [
  {
    key: 'fetch',
    tag: '[info]',
    get tagTone() {
      return getClassMap().textColor('primary')
    },
    get tone() {
      return getClassMap().textColor('on-surface-variant')
    },
    text: 'Fetching dependencies...',
  },
  {
    key: 'copy',
    tag: '[step]',
    get tagTone() {
      return getClassMap().textColor('tertiary')
    },
    get tone() {
      return getClassMap().textColor('on-surface-variant')
    },
    text: 'COPY . /app',
  },
  {
    key: 'run',
    tag: null,
    tagTone: '',
    // Same token as sibling lines, never opacity-* — 0.7 alpha blended the
    // muted tone down to ~3.9:1 on the dark terminal panel (axe color-contrast).
    get tone() {
      return getClassMap().textColor('on-surface-variant')
    },
    text: '=> [2/4] RUN npm ci',
  },
  {
    key: 'warn',
    tag: '[warn]',
    get tagTone() {
      return getClassMap().textColor('warning')
    },
    get tone() {
      return getClassMap().textColor('warning')
    },
    text: 'deprecated packages found',
  },
  {
    key: 'done',
    tag: '[info]',
    get tagTone() {
      return getClassMap().textColor('primary')
    },
    get tone() {
      return getClassMap().textColor('on-surface-variant')
    },
    text: 'Build complete in 12.4s',
  },
] as const

/* Mirrors the real tier ladder in api/src/tiers.ts (Free / Pro $15 / Team $49)
   so the marketing section never contradicts the live /pricing page. */
const PRICING = [
  {
    tier: 'free',
    price: '$0',
    defaultLabel: 'Free',
    defaultDesc: 'For solo and side projects',
    features: ['5 pipelines', '1,000 build min/mo', '90-day retention', 'Community support'],
  },
  {
    tier: 'pro',
    price: '$15',
    defaultLabel: 'Pro',
    defaultDesc: 'For small teams shipping daily',
    features: ['500 pipelines', 'Data export', '1-year retention', 'Priority support'],
  },
  {
    tier: 'team',
    price: '$49',
    defaultLabel: 'Team',
    defaultDesc: 'For platform teams',
    features: ['Unlimited pipelines', 'Unlimited retention', 'Data export', '99.95% SLA'],
  },
] as const

const DEMO_PIPELINES: PipelineRowData[] = [
  {
    id: 'demo-1',
    name: 'build-and-test',
    repository: 'acme-platform/api',
    branch: 'main',
    commit_sha: '8a7f3d2c1e9b04a5',
    commit_message: 'feat: idempotency keys on /checkout',
    author: 'riley@acme',
    status: 'running',
    started_at: new Date(Date.now() - 4 * 60_000).toISOString(),
    duration_seconds: null,
  },
  {
    id: 'demo-2',
    name: 'deploy-prod',
    repository: 'acme-platform/web',
    branch: 'main',
    commit_sha: 'deadbeef12345678',
    commit_message: 'feat: ship pricing page redesign',
    author: 'jordan@acme',
    status: 'success',
    started_at: new Date(Date.now() - 38 * 60_000).toISOString(),
    duration_seconds: 89,
  },
  {
    id: 'demo-3',
    name: 'deploy-staging',
    repository: 'acme-platform/api',
    branch: 'main',
    commit_sha: 'f01e2d3c4b5a6978',
    commit_message: 'chore: bump migrations runner v3.2',
    author: 'sasha@acme',
    status: 'failed',
    started_at: new Date(Date.now() - 95 * 60_000).toISOString(),
    duration_seconds: 38,
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(cm.minH('screen'), cm.antialiased, cm.fontFamily('body'))}
      style={{ backgroundColor: SURFACE_DARK, color: 'var(--color-on-surface)' }}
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
          <Link
            to="/"
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.flexShrink(0),
            )}
            aria-label={APP_NAME}
          >
            <BrandWordmark as="span" size="md" />
          </Link>
          <div
            className={cm.flex({ align: 'center', gap: 'lg' })}
            aria-label={t('landing.nav', {}, { defaultValue: 'Marketing navigation' })}
          >
            <a
              href="#features"
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('primary'),
                cm.borderWidth(2, 'bottom'),
                cm.borderColor('primary'),
                cm.sp('pb', 1),
                cm.opacity(80),
                cm.when({ on: 'hover' }).opacity(100),
                cm.transition('opacity'),
              )}
            >
              {t('nav.features', {}, { defaultValue: 'Features' })}
            </a>
            <Link
              to="/pipelines"
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.nav.pipelines', {}, { defaultValue: 'Pipelines' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/pipelines"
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
                  boxShadow: '0 8px 24px -8px rgba(16, 185, 129, 0.4)',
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
                    boxShadow: '0 8px 24px -8px rgba(16, 185, 129, 0.4)',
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
        {/* Hero — centered stage, emerald glow, floating terminal windows */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', '1/2'),
              cm.offset('left', '1/2'),
              cm.translateX('-1/2'),
              cm.translateY('-1/2'),
              cm.w({ px: 600 }),
              cm.h({ px: 600 }),
              cm.cornerRadius('full'),
              cm.pointerEvents('none'),
            )}
            style={{ backgroundColor: `${BRAND_COLOR}1a`, filter: 'blur(120px)' }}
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
                cm.textAlign('center'),
                cm.spaceBetween(8, 'vertical'),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              <div className={cm.spaceBetween(4, 'vertical')}>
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
                  {t('landing.kicker', {}, { defaultValue: '$ ./conduit deploy --safely' })}
                </p>
                <h1
                  className={cm.cn(
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize('7xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.lineHeight('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('landing.heroTitle.pre', {}, { defaultValue: 'Ship with ' })}
                  <span className={cm.textColor('primary')}>
                    {t('landing.heroTitle.accent', {}, { defaultValue: 'certainty' })}
                  </span>
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.textColor('on-surface-variant'),
                    cm.maxW('2xl'),
                    cm.sp('mx', 'auto'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    {},
                    {
                      defaultValue:
                        'Pipelines that finish in seconds. Logs you can read. Deploys you can trust.',
                    },
                  )}
                </p>
              </div>
              <div
                className={cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' })}
              >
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
                    boxShadow: '0 0 15px rgba(16, 185, 129, 0.3)',
                  }}
                >
                  {t('common.startFree', {}, { defaultValue: 'Start free' })}
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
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
                    cm.textColor('on-surface'),
                  )}
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
              </div>

              {/* Social proof row */}
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.flexWrap('wrap'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.columnGap(8),
                  cm.rowGap(3),
                  cm.sp('pt', 2),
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
                  {t('landing.socialProof', {}, { defaultValue: 'Trusted by platform teams at' })}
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

            {/* Floating terminal windows — live pipeline / build log / status */}
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.sp('mt', 16),
                cm.position('relative'),
                cm.zIndex(10),
                cm.textAlign('left'),
              )}
            >
              {/* Live pipeline window (reuses the demo rows from the auth'd hero) */}
              <div
                className={cm.cn(
                  cm.cornerRadius('lg'),
                  cm.shadow('lg'),
                  cm.overflow('hidden'),
                  cm.borderWidth(),
                )}
                style={{
                  backgroundColor: SURFACE_PANEL,
                  borderColor: 'var(--color-border)',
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
                  style={{ borderColor: 'var(--color-border)' }}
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
                      cm.sp('ml', 2),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 11 }),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    conduit · live pipelines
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
                  {DEMO_PIPELINES.map((pl) => (
                    <PipelineRow key={pl.id} pipeline={pl} linked={false} dense />
                  ))}
                </div>
              </div>

              {/* Build log window */}
              <div
                className={cm.cn(
                  cm.cornerRadius('lg'),
                  cm.shadow('lg'),
                  cm.overflow('hidden'),
                  cm.borderWidth(),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                )}
                style={{
                  backgroundColor: 'var(--color-surface-container-low)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <div
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2.5),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.textColor('on-surface-variant'),
                  )}
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  build.log
                </div>
                <div className={cm.cn(cm.sp('p', 4), cm.spaceBetween(1.5, 'vertical'))}>
                  {BUILD_LOG.map((line) => (
                    <p key={line.text} className={line.tone}>
                      {line.tag ? (
                        <>
                          <span className={line.tagTone}>{line.tag}</span>{' '}
                        </>
                      ) : null}
                      {t(`landing.buildLog.${line.key}`, {}, { defaultValue: line.text })}
                    </p>
                  ))}
                </div>
              </div>

              {/* Status indicator window */}
              <div
                className={cm.cn(
                  cm.cornerRadius('lg'),
                  cm.shadow('lg'),
                  cm.borderWidth(),
                  cm.sp('p', 6),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.gap(4),
                )}
                style={{
                  backgroundColor: SURFACE_PANEL,
                  borderColor: 'var(--color-border)',
                }}
              >
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.w(16),
                    cm.h(16),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.inset(0),
                      cm.cornerRadius('full'),
                      cm.borderWidth(4),
                    )}
                    style={{ borderColor: `${BRAND_COLOR}33` }}
                    aria-hidden="true"
                  />
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.inset(2),
                      cm.cornerRadius('full'),
                      cm.animation('pulse'),
                    )}
                    style={{ backgroundColor: `${BRAND_COLOR}33` }}
                    aria-hidden="true"
                  />
                  <div
                    className={cm.cn(cm.w(8), cm.h(8), cm.cornerRadius('full'))}
                    style={{
                      backgroundColor: BRAND_COLOR,
                      boxShadow: '0 0 20px rgba(16, 185, 129, 0.5)',
                    }}
                    aria-hidden="true"
                  />
                </div>
                <div className={cm.textAlign('center')}>
                  <h3 className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-surface'))}>
                    {t('landing.status.title', {}, { defaultValue: 'System Operational' })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 1),
                    )}
                  >
                    {t('landing.status.latency', {}, { defaultValue: 'latency: 12ms' })}
                  </p>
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
              cm.textColor('on-surface'),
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
                  border: '1px solid rgba(30, 41, 59, 0.9)',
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
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section
          className={cm.cn(cm.sp('py', 20), cm.borderWidth(undefined, 'top'))}
          style={{
            borderColor: 'rgba(30, 41, 59, 0.8)',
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
              {t('landing.pricingEyebrow', {}, { defaultValue: '// $ pricing --plain' })}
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
                      border: featured
                        ? `2px solid ${BRAND_COLOR}`
                        : '1px solid rgba(30, 41, 59, 0.9)',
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
                      {p.features.map((f, fi) => (
                        <li
                          key={f}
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
                            {t(`landing.pricing.${p.tier}.feature${fi}`, {}, { defaultValue: f })}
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
                        cm.cornerRadius('md'),
                        cm.fontFamily('mono'),
                        cm.fontWeight('semibold'),
                        cm.transition('colors'),
                      )}
                      style={
                        featured
                          ? { backgroundColor: BRAND_COLOR, color: 'var(--color-on-primary)' }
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
          className={cm.borderWidth(undefined, 'top')}
          style={{ borderColor: 'rgba(30, 41, 59, 0.8)' }}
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
              {t('landing.ctaHeading', {}, { defaultValue: 'Ship with certainty.' })}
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
                    'No credit card. No platform engineer required. Get the first pipeline green in five minutes.',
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
                boxShadow: '0 12px 32px -10px rgba(16, 185, 129, 0.45)',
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
          cm.w('full'),
          cm.sp('py', 12),
          cm.borderWidth(undefined, 'top'),
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
        )}
        style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-background)' }}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(4),
          )}
        >
          <div className={cm.cn(cm.columnSpan(1), cm.when({ from: 'md' }).columnSpan(2))}>
            <div className={cm.cn(cm.sp('mb', 4), cm.display('block'))}>
              <BrandWordmark as="span" size="sm" footer />
            </div>
            <p>
              {t(
                'landing.copyright',
                { year: new Date().getFullYear(), app: APP_NAME },
                { defaultValue: '© {{year}} {{app}}. Built for platform engineers.' },
              )}
            </p>
          </div>
          <div>
            <ul className={cm.spaceBetween(2, 'vertical')}>
              <li>
                <Link
                  to="/privacy"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.transition('colors'),
                  )}
                >
                  {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.transition('colors'),
                  )}
                >
                  {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <ul className={cm.spaceBetween(2, 'vertical')}>
              <li>
                <Link
                  to="/about"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.transition('colors'),
                  )}
                >
                  {t('footer.security', {}, { defaultValue: 'Security' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.status.title', {}, { defaultValue: 'System Operational' })}
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  )
}
