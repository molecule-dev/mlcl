import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { LiveResultsHero } from '../components/LiveResultsHero.js'

const FEATURES = [
  {
    key: 'live',
    icon: 'sensors',
    defaultTitle: 'Live results, instant tally',
    defaultBody:
      'Watch ballots arrive in real time. Animated bars, tabular percentages, and quorum-met indicators keep the room oriented.',
  },
  {
    key: 'quorum',
    icon: 'how_to_vote',
    defaultTitle: 'Quorum that proves itself',
    defaultBody:
      'Eligibility rolls, weighted votes, and audit logs make every result defensible. Export a signed PDF in one click.',
  },
  {
    key: 'qa',
    icon: 'forum',
    defaultTitle: 'Audience Q&A on stage',
    defaultBody:
      'Crowd-sourced questions sorted by upvotes. Promote one to the projector. Mark answered. Move on.',
  },
  {
    key: 'transparency',
    icon: 'verified',
    defaultTitle: 'Transparent by design',
    defaultBody:
      'Public results pages, immutable timestamps, and per-vote receipts. Trust is in the timeline, not the takeaway.',
  },
] as const

// The design's "Enterprise-grade consensus" trust band: three pillars for
// governance-heavy organizations.
const ENTERPRISE_PILLARS = [
  {
    key: 'liveResults',
    icon: 'bar_chart',
    titleFallback: 'Live Results',
    bodyFallback:
      'Watch consensus build in real-time with responsive, animated charts that update instantly.',
  },
  {
    key: 'quorumControl',
    icon: 'check_circle',
    titleFallback: 'Quorum Control',
    bodyFallback:
      'Automatically enforce attendance and voting thresholds before closing critical motions.',
  },
  {
    key: 'auditable',
    icon: 'shield',
    titleFallback: 'Auditable',
    bodyFallback:
      'Cryptographically secure logs ensure every vote is counted accurately and traceable if contested.',
  },
] as const

const PRICING = [
  {
    key: 'free',
    title: 'Free',
    price: 'Free',
    blurb: 'For small boards, classrooms, and community groups.',
    bullets: ['5 active polls', 'Live results', 'Audience Q&A', 'Community support'],
    cta: 'Start free',
  },
  {
    key: 'pro',
    title: 'Pro',
    price: '$15',
    period: '/mo',
    blurb: 'For event hosts and conference organizers running concurrent polls.',
    bullets: ['500 polls', 'Presenter mode', 'CSV/JSON exports', 'Advanced analytics'],
    cta: 'Start with Pro',
    featured: true,
  },
  {
    key: 'team',
    title: 'Team',
    price: '$49',
    period: '/mo',
    blurb: 'For unions, HOAs, and shareholder meetings that need governance.',
    bullets: [
      'Unlimited polls',
      'Unlimited data retention',
      'Immutable audit log',
      'Priority support',
    ],
    cta: 'Start with Team',
  },
] as const

const SOCIAL_PROOF = [
  { defaultLabel: 'Hartford City Council', key: 'hartford' },
  { defaultLabel: 'Northbridge HOA', key: 'northbridge' },
  { defaultLabel: 'Polaris Tech Conf', key: 'polaris' },
  { defaultLabel: 'Foundry Co-op', key: 'foundry' },
] as const

const STATS_STRIP = [
  { key: 'votes', value: '2M+', defaultLabel: 'Votes Cast' },
  { key: 'orgs', value: '500+', defaultLabel: 'Organizations' },
  { key: 'audit', value: '98%', defaultLabel: 'Audit Rate' },
] as const

const STAGE_RESULTS = [
  { key: 'product', label: 'Product Development', pct: 54, leading: true },
  { key: 'marketing', label: 'Marketing Expansion', pct: 31, leading: false },
] as const

const SAMPLE_OPTIONS = [
  { id: 'a', label: 'Approve revised charter', votes: 412 },
  { id: 'b', label: 'Send back for amendments', votes: 168 },
  { id: 'c', label: 'Abstain', votes: 47 },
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
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
          )}
        >
          <BrandWordmark size="lg" />
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('landing.pricingEyebrow', {}, { defaultValue: 'Pricing' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 20),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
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
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('md'),
                    cm.shadowColor('primary', 20),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Start a poll' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.when({ from: 'lg' }).sp('py', 24),
          )}
        >
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -32),
              cm.offset('right', -32),
              cm.h(96),
              cm.w(96),
              cm.cornerRadius('full'),
              cm.bgColor('primary', 10),
              cm.blur('3xl'),
            )}
          />
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', -32),
              cm.offset('left', -20),
              cm.h(96),
              cm.w(96),
              cm.cornerRadius('full'),
              cm.bgColor('secondary-fixed', 15),
              cm.blur('3xl'),
            )}
          />
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.display('grid'),
              cm.gap(12),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.when({ from: 'lg' }).alignItems('center'),
            )}
          >
            <div>
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  // text-primary (#0e7490) on primary/10-over-white is 4.40:1 —
                  // the darker primary-dark (#155e75) is 5.97:1 on that tint.
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary-dark'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  aria-hidden="true"
                >
                  campaign
                </span>
                {t('landing.eyebrow', {}, { defaultValue: 'Live polling, audited results' })}
              </span>
              <h1
                className={cm.cn(
                  cm.sp('mt', 5),
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('6xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                  cm.fontWeight('extrabold'),
                  cm.lineHeight({ ratio: 0.95 }),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'landing.heroTitle',
                  { tagline: APP_TAGLINE },
                  { defaultValue: 'Every voice counted.' },
                )}
              </h1>
              <p
                className={cm.cn(
                  cm.sp('mt', 6),
                  cm.textSize('lg'),
                  cm.maxW('xl'),
                  cm.lineHeight('relaxed'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.heroSubtitle',
                  {},
                  {
                    defaultValue:
                      'Live polls, board votes, and audience Q&A in one moderation console. Real-time tallies, defensible quorum, and presenter-ready projection — built for the people who run the room.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.sp('mt', 8),
                  cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                )}
              >
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                    cm.sp('px', 7),
                    cm.sp('py', 3.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('md'),
                    cm.shadowColor('primary', 20),
                    cm.when({ on: 'hover' }).bgColor('primary-dark'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.heroCta', {}, { defaultValue: 'Start a poll free' })}
                </Link>
                <Link
                  to="/dashboard"
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.textSize('lg'),
                    cm.sp('px', 6),
                    cm.sp('py', 3.5),
                    cm.cornerRadius('xl'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.heroSecondary', {}, { defaultValue: 'See live demo →' })}
                </Link>
              </div>
              <p
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.heroProof',
                  {},
                  {
                    defaultValue:
                      'No credit card required. Upgrade any time as your assembly grows.',
                  },
                )}
              </p>
            </div>

            <div className={cm.position('relative')}>
              <LiveResultsHero
                eyebrow={t(
                  'landing.previewEyebrow',
                  {},
                  { defaultValue: 'Hartford · Charter Vote' },
                )}
                title={t(
                  'landing.previewTitle',
                  {},
                  { defaultValue: 'Adopt the revised 2026 charter?' },
                )}
                totalVotes={627}
                state="live"
                options={SAMPLE_OPTIONS}
                caption={t(
                  'landing.previewCaption',
                  {},
                  { defaultValue: 'Quorum 78% met · closes in 6m 14s' },
                )}
              />
            </div>
          </div>
        </section>

        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 6))}>
          <p
            className={cm.cn(
              cm.textCenter,
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('landing.socialEyebrow', {}, { defaultValue: 'Trusted by organizers at' })}
          </p>
          <div
            className={cm.cn(
              cm.sp('mt', 4),
              cm.flex({ align: 'center', justify: 'center', gap: 'lg', wrap: 'wrap' }),
              // No opacity-* here: it composites the muted token down to
              // ~3.5:1 on the card tint (axe color-contrast). The muted look
              // IS text-on-surface-variant (#475569, ≥6.9:1 on these tints).
            )}
          >
            {SOCIAL_PROOF.map((s) => (
              <span
                key={s.key}
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(`landing.social.${s.key}`, {}, { defaultValue: s.defaultLabel })}
              </span>
            ))}
          </div>
        </section>

        <section
          className={cm.cn(cm.bgColor({ var: '--quorum-stats-bg' }))}
          aria-label={t('landing.statsStrip.label', {}, { defaultValue: 'Quorum in numbers' })}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 12),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(8),
              cm.when({ from: 'md' }).divider('x'),
              cm.dividerColor({ var: '--quorum-stats-divide' }),
            )}
          >
            {STATS_STRIP.map((s, i) => (
              <div
                key={s.key}
                className={cm.cn(
                  cm.textAlign('center'),
                  i > 0 && cm.when({ from: 'md' }).sp('pl', 8),
                )}
              >
                <p
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.when({ from: 'lg' }).textSize('5xl'),
                    cm.fontWeight('black'),
                    cm.textColor('white'),
                    cm.tabularNumbers,
                    cm.letterSpacing('tight'),
                    cm.sp('mb', 2),
                  )}
                >
                  {s.value}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('medium'),
                    cm.textColor({ var: '--quorum-stats-label' }),
                  )}
                >
                  {t(`landing.statsStrip.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Enterprise trust — the design's "Enterprise-grade consensus" band */}
        <section
          className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 16))}
          aria-label={t(
            'landing.enterprise.heading',
            {},
            { defaultValue: 'Enterprise-grade consensus' },
          )}
        >
          <div className={cm.cn(cm.maxW('2xl'), cm.mxAuto, cm.textCenter, cm.sp('mb', 10))}>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.enterprise.heading', {}, { defaultValue: 'Enterprise-grade consensus' })}
            </h2>
            <p
              className={cm.cn(
                cm.sp('mt', 3),
                cm.textSize('base'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.enterprise.subheading',
                {},
                {
                  defaultValue:
                    'Built for organizations that require absolute certainty in their decision-making processes.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            {ENTERPRISE_PILLARS.map((p) => (
              <div
                key={p.key}
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'start', gap: 'sm' }),
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 20),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary-container'),
                    cm.textColor('primary'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>{p.icon}</span>
                </span>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(`landing.enterprise.${p.key}Title`, {}, { defaultValue: p.titleFallback })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(`landing.enterprise.${p.key}Body`, {}, { defaultValue: p.bodyFallback })}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 16))}>
          <div className={cm.cn(cm.maxW('2xl'), cm.mxAuto, cm.textCenter, cm.sp('mb', 12))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('landing.featuresEyebrow', {}, { defaultValue: 'How it works' })}
            </p>
            <h2
              className={cm.cn(
                cm.sp('mt', 3),
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'landing.featuresHeading',
                {},
                { defaultValue: 'Defensible decisions in minutes.' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.sp('mt', 3),
                cm.textSize('base'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.featuresSubheading',
                {},
                {
                  defaultValue:
                    'Four pillars take a meeting from "show of hands" to a fully-audited result.',
                },
              )}
            </p>
          </div>
          <div className={cm.grid({ cols: 4, gap: 'md' })}>
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 20),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('all'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.sp('p', 2),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary'),
                    cm.iconGlyphFont,
                    cm.textSize({ px: 28 }),
                  )}
                  aria-hidden="true"
                >
                  {f.icon}
                </span>
                <h3
                  className={cm.cn(
                    cm.sp('mt', 4),
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.textSize('sm'),
                    cm.lineHeight('relaxed'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className={cm.cn(cm.bgColor({ var: '--quorum-stage-bg' }), cm.textColor('white'))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
            <div className={cm.cn(cm.textCenter, cm.sp('mb', 12))}>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--quorum-stage-accent' }),
                )}
              >
                {t('landing.stage.eyebrow', {}, { defaultValue: 'Presenter mode' })}
              </p>
              <h2
                className={cm.cn(
                  cm.sp('mt', 3),
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('landing.stage.title', {}, { defaultValue: 'Command the room.' })}
              </h2>
              <p
                className={cm.cn(
                  cm.sp('mt', 3),
                  cm.textSize('base'),
                  cm.textColor({ var: '--quorum-stage-dim' }),
                )}
              >
                {t(
                  'landing.stage.subtitle',
                  {},
                  {
                    defaultValue:
                      'Projected in 4K with a dedicated presenter toolbar for total control.',
                  },
                )}
              </p>
            </div>
            <div
              data-mol-id="landing-stage-mock"
              className={cm.cn(
                cm.sp('mx', 'auto'),
                cm.maxW('5xl'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('white', undefined, 10),
                cm.bgColor({ var: '--quorum-stage-bg' }),
                cm.shadow('2xl'),
                cm.overflow('hidden'),
              )}
              aria-hidden="true"
            >
              <div className={cm.cn(cm.sp('px', 8), cm.sp('pt', 12), cm.sp('pb', 8))}>
                <h3
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.when({ from: 'md' }).textSize('3xl'),
                    cm.fontWeight('bold'),
                    cm.textAlign('center'),
                    cm.sp('mb', 10),
                  )}
                >
                  {t(
                    'landing.stage.question',
                    {},
                    { defaultValue: 'Which initiative should we prioritize?' },
                  )}
                </h3>
                <div
                  className={cm.cn(
                    cm.spaceBetween(6, 'vertical'),
                    cm.maxW('3xl'),
                    cm.sp('mx', 'auto'),
                  )}
                >
                  {STAGE_RESULTS.map((r) => (
                    <div key={r.key} className={cm.position('relative')}>
                      <div
                        className={cm.cn(
                          cm.display('flex'),
                          cm.justifyContent('between'),
                          cm.alignItems('center'),
                          cm.position('relative'),
                          cm.zIndex(10),
                          cm.sp('px', 4),
                          cm.sp('pt', 2),
                        )}
                      >
                        <span className={cm.cn(cm.fontWeight('medium'), cm.textSize('lg'))}>
                          {t(`landing.stage.option.${r.key}`, {}, { defaultValue: r.label })}
                        </span>
                        <span
                          className={cm.cn(
                            cm.fontWeight('bold'),
                            cm.tabularNumbers,
                            cm.textSize('lg'),
                          )}
                        >
                          {r.pct}%
                        </span>
                      </div>
                      <div
                        className={cm.cn(
                          cm.h(12),
                          cm.cornerRadius('lg'),
                          cm.w('full'),
                          cm.overflow('hidden'),
                          cm.position('absolute'),
                          cm.inset(0),
                          cm.bgColor({ var: '--quorum-stage-surface' }),
                        )}
                      >
                        <div
                          className={cm.cn(
                            cm.h('full'),
                            cm.transition('all'),
                            cm.duration(500),
                            cm.ease('in-out'),
                          )}
                          style={{
                            width: `${r.pct}%`,
                            background: r.leading
                              ? 'var(--quorum-stage-bar1)'
                              : 'var(--quorum-stage-bar2)',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('white', undefined, 10),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.display('flex'),
                  cm.flexWrap('wrap'),
                  cm.justifyContent('between'),
                  cm.alignItems('center'),
                  cm.gap(4),
                )}
              >
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(6),
                    cm.textColor({ var: '--quorum-stage-text' }),
                  )}
                >
                  <span className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>pause</span>
                    {t('landing.stage.pause', {}, { defaultValue: 'Pause' })}
                  </span>
                  <span className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                      visibility_off
                    </span>
                    {t('landing.stage.hide', {}, { defaultValue: 'Hide Results' })}
                  </span>
                </div>
                <span
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('bold'),
                    cm.tabularNumbers,
                    cm.textColor({ var: '--quorum-stage-accent' }),
                  )}
                >
                  01:45
                </span>
                <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(4))}>
                  <span
                    className={cm.cn(
                      cm.fontWeight('medium'),
                      cm.tabularNumbers,
                      cm.textColor({ var: '--quorum-stage-dim' }),
                    )}
                  >
                    {t(
                      'landing.stage.responses',
                      { count: 482 },
                      { defaultValue: '482 responses' },
                    )}
                  </span>
                  <span
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 2),
                      cm.cornerRadius('lg'),
                      cm.fontWeight('medium'),
                      cm.textColor('white'),
                      cm.bgColor({ var: '--quorum-stage-bar2' }),
                    )}
                  >
                    {t('landing.stage.close', {}, { defaultValue: 'Close Poll' })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 16))}>
          <div className={cm.cn(cm.maxW('2xl'), cm.mxAuto, cm.textCenter, cm.sp('mb', 12))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('landing.pricingEyebrow', {}, { defaultValue: 'Pricing' })}
            </p>
            <h2
              className={cm.cn(
                cm.sp('mt', 3),
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.pricingHeading', {}, { defaultValue: 'Plans for every assembly.' })}
            </h2>
          </div>
          <div className={cm.grid({ cols: 3, gap: 'md' })}>
            {PRICING.map((p) => {
              const featured = 'featured' in p && p.featured
              return (
                <div
                  key={p.key}
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.transition('all'),
                    featured
                      ? cm.cn(
                          cm.gradientDirection('br'),
                          cm.gradientFrom('primary'),
                          cm.gradientTo('primary-container'),
                          cm.textColor('on-primary'),
                          cm.borderColor('primary'),
                          cm.shadow('md'),
                          cm.shadowColor('primary', 20),
                        )
                      : cm.cn(
                          cm.bgColor('surface-container-lowest'),
                          cm.borderColor('outline-variant', undefined, 20),
                          cm.when({ on: 'hover' }).translateY(-0.5),
                          cm.when({ on: 'hover' }).shadow('md'),
                        ),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      featured
                        ? cm.textColor('on-primary', 80)
                        : cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(`landing.plan.${p.key}.label`, {}, { defaultValue: p.title })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 3),
                      cm.display('flex'),
                      cm.alignItems('baseline'),
                      cm.gap(2),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('4xl'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tight'),
                        cm.tabularNumbers,
                        featured ? cm.textColor('on-primary') : cm.textColor('on-surface'),
                      )}
                    >
                      {p.price}
                    </span>
                    {'period' in p && p.period ? (
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          featured
                            ? cm.textColor('on-primary', 80)
                            : cm.textColor('on-surface-variant'),
                        )}
                      >
                        {p.period}
                      </span>
                    ) : null}
                  </p>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 2),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      featured
                        ? cm.textColor('on-primary', 80)
                        : cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(`landing.plan.${p.key}.blurb`, {}, { defaultValue: p.blurb })}
                  </p>
                  <ul className={cm.cn(cm.sp('mt', 6), cm.stack(3))}>
                    {p.bullets.map((b, i) => (
                      <li
                        key={i}
                        className={cm.cn(
                          cm.flex({ align: 'start', gap: 'sm' }),
                          cm.textSize('sm'),
                          featured ? cm.textColor('on-primary') : cm.textColor('on-surface'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textSize({ px: 18 }),
                            cm.sp('mt', 0.5),
                            featured ? cm.textColor('on-primary', 80) : cm.textColor('primary'),
                          )}
                          aria-hidden="true"
                        >
                          check_circle
                        </span>
                        <span>
                          {t(`landing.plan.${p.key}.bullet${i}`, {}, { defaultValue: b })}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/signup"
                    className={cm.cn(
                      cm.sp('mt', 8),
                      cm.sp('py', 3),
                      cm.sp('px', 4),
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.textCenter,
                      cm.display('block'),
                      cm.cornerRadius('xl'),
                      cm.transition('all'),
                      featured
                        ? cm.cn(
                            cm.bgColor('surface', 95),
                            cm.textColor('primary'),
                            cm.when({ on: 'hover' }).bgColor('surface'),
                          )
                        : cm.cn(
                            cm.bgColor('primary', 10),
                            cm.textColor('primary'),
                            cm.when({ on: 'hover' }).bgColor('primary', 15),
                          ),
                    )}
                  >
                    {t(`landing.plan.${p.key}.cta`, {}, { defaultValue: p.cta })}
                  </Link>
                </div>
              )
            })}
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.bgColor({ var: '--quorum-footer-bg' }),
          cm.textColor({ var: '--quorum-footer-muted' }),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('white', undefined, 10),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.justifyContent('between'),
            cm.gap(8),
          )}
        >
          <div className={cm.cn(cm.stack(3))}>
            {/* footer lockup: shared BrandWordmark (footer variant keeps the
                per-page brand-wordmark e2e contract header-scoped) */}
            <BrandWordmark as="span" size="md" invert footer />
            <p className={cm.cn(cm.textSize('sm'), cm.letterSpacing('wide'), cm.maxW('md'))}>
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
                  cm.textColor({ var: '--quorum-footer-fg' }),
                )}
              >
                Molecule.dev
              </a>
            </p>
          </div>
          <nav
            className={cm.cn(
              cm.flex({ gap: 'lg', wrap: 'wrap' }),
              cm.textSize('sm'),
              cm.letterSpacing('wide'),
              cm.when({ from: 'md' }).justifyContent('end'),
            )}
          >
            <Link
              to="/about"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor({ var: '--quorum-footer-hover' }),
                cm.transition('colors'),
              )}
            >
              {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor({ var: '--quorum-footer-hover' }),
                cm.transition('colors'),
              )}
            >
              {t('landing.pricingEyebrow', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor({ var: '--quorum-footer-hover' }),
                cm.transition('colors'),
              )}
            >
              {t('landing.footer.privacy', {}, { defaultValue: 'Privacy Policy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor({ var: '--quorum-footer-hover' }),
                cm.transition('colors'),
              )}
            >
              {t('landing.footer.terms', {}, { defaultValue: 'Terms of Service' })}
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
