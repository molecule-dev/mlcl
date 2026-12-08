import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { SafeLink } from '../components/SafeLink.js'
import { loadContent } from '../config.js'

const FEATURES = [
  {
    key: 'pipeline',
    icon: 'view_kanban',
    defaultTitle: 'Visual hiring pipeline',
    defaultBody:
      'Drag candidates between stages — Sourced → Screening → Interview → Offer → Hired. Stage colors keep the board readable at a glance.',
  },
  {
    key: 'screening',
    icon: 'psychology',
    defaultTitle: 'AI-assisted screening',
    defaultBody:
      'Resumes parsed and scored against job requirements. Top matches surface in seconds — explainable breakdowns by criterion.',
  },
  {
    key: 'interviews',
    icon: 'event',
    defaultTitle: 'Interview scheduling',
    defaultBody:
      'Calendar invites, scorecards, and consolidated panel feedback in one thread. Time-zone aware. Conflict-checked.',
  },
  {
    key: 'fairness',
    icon: 'balance',
    defaultTitle: 'Fairness pulse',
    defaultBody:
      'Anonymous demographic tracking surfaces stage-by-stage equity gaps before they become patterns.',
  },
] as const

/* Decorative kanban columns for the hero board graphic (mirrors the Stitch
   design: two populated columns + one faded). Avatars are initials — no
   external images so the page renders offline. */
const BOARD_COLUMNS = [
  {
    key: 'sourced',
    name: 'Sourced',
    dotColor: 'var(--color-stage-sourced)',
    faded: false,
    candidate: {
      initials: 'ER',
      nameKey: 'landing.board.candidate1Name',
      defaultName: 'Elena R.',
      roleKey: 'landing.board.candidate1Role',
      defaultRole: 'UX Designer',
      score: '92%',
      get scoreClass() {
        return getClassMap().textColor('tertiary')
      },
    },
  },
  {
    key: 'screening',
    name: 'Screening',
    dotColor: 'var(--color-stage-screening)',
    faded: false,
    candidate: {
      initials: 'MT',
      nameKey: 'landing.board.candidate2Name',
      defaultName: 'Marcus T.',
      roleKey: 'landing.board.candidate2Role',
      defaultRole: 'Frontend Eng',
      score: '88%',
      get scoreClass() {
        return getClassMap().textColor('primary')
      },
    },
  },
  {
    key: 'interview',
    name: 'Interview',
    dotColor: 'var(--color-stage-interview)',
    faded: true,
    candidate: null,
  },
] as const

const METRICS = [
  { key: 'timeToHire', value: '4.8x', defaultLabel: 'faster time-to-hire' },
  { key: 'candidates', value: '2.3M', defaultLabel: 'candidates tracked' },
  { key: 'satisfaction', value: '96%', defaultLabel: 'recruiter satisfaction' },
] as const

const PRICING = [
  {
    key: 'free',
    title: 'Free',
    price: 'Free',
    blurb: 'For small teams hiring up to 5 roles at a time.',
    bullets: ['5 active jobs', 'Pipeline kanban', 'Basic AI screening', 'Email support'],
    cta: 'Start free',
  },
  {
    key: 'pro',
    title: 'Pro',
    price: '$15',
    period: '/seat / mo',
    blurb: 'For growing teams running multiple pipelines.',
    bullets: [
      'Up to 500 jobs and candidates',
      'AI screening with explainability',
      'Interview scorecards + panel feedback',
      'Fairness pulse analytics',
    ],
    cta: 'Start 30-day trial',
    featured: true,
  },
  {
    key: 'team',
    title: 'Team',
    price: '$49',
    period: '/seat / mo',
    blurb: 'For talent orgs that need governance + integrations.',
    bullets: [
      'Everything in Pro',
      'Unlimited jobs and candidates',
      'Unlimited data retention',
      'LinkedIn / job-board integrations',
    ],
    cta: 'Start with Team',
  },
] as const

const SOCIAL_PROOF = [
  { defaultLabel: 'Acuity Talent · 38 hires last quarter', key: 'acuity' },
  { defaultLabel: 'Northwind People Ops', key: 'northwind' },
  { defaultLabel: 'Polaris Recruiting Studio', key: 'polaris' },
  { defaultLabel: 'Foundry Hiring Co.', key: 'foundry' },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const footerLinkClass = cm.cn(
    cm.textSize('sm'),
    cm.textColor('on-surface-variant'),
    cm.when({ on: 'hover' }).textColor('primary'),
    cm.transition('colors'),
  )

  return (
    <div
      data-mol-id="page-landing"
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      {/* Top nav */}
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface', 80),
          cm.backdropBlur('xl'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 8),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
          )}
        >
          <SafeLink
            to="/"
            data-mol-id="landing-logo"
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('black'),
              cm.letterSpacing('tighter'),
              cm.textColor('on-surface'),
            )}
          >
            <BrandWordmark as="span" />
          </SafeLink>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="landing-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('sm'),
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
                  data-mol-id="landing-signin"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.transition('colors'),
                    cm.sp('py', 2),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="landing-signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                  )}
                >
                  {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — split panel: copy + kanban board preview */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 8),
            cm.sp('py', 20),
            cm.display('grid'),
            cm.gap(16),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.when({ from: 'lg' }).alignItems('center'),
            cm.when({ from: 'lg' }).sp('py', 32),
          )}
        >
          <div>
            <h1
              className={cm.cn(
                cm.sp('mb', 6),
                cm.textSize('5xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.fontWeight('black'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
                cm.textColor('on-background'),
              )}
            >
              {t('landing.heroTitleLeading', {}, { defaultValue: 'Hire with' })}
              <br />
              <span className={cm.textColor('primary')}>
                {t(
                  'landing.heroTitleAccent',
                  { tagline: APP_TAGLINE },
                  { defaultValue: 'clarity' },
                )}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.sp('mb', 10),
                cm.lineHeight('relaxed'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.heroSubtitle',
                {},
                {
                  defaultValue:
                    'A clean kanban pipeline, AI screening that explains itself, and fairness analytics by stage. Built for recruiters and hiring managers who want signal — not noise.',
                },
              )}
            </p>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }))}>
              <Link
                to="/signup"
                data-mol-id="landing-cta-primary"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('lg'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.textColor('on-primary'),
                  cm.shadow('md'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                )}
              >
                {t('landing.heroCta', {}, { defaultValue: 'Start free for 30 days' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
              <Link
                to="/pricing"
                data-mol-id="landing-cta-secondary"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.transition('colors'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                  play_circle
                </span>
                {t('landing.heroSecondary', {}, { defaultValue: 'See pricing' })}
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
                { defaultValue: 'No credit card. Cancel anytime. SSO available on Pro.' },
              )}
            </p>
          </div>

          {/* Kanban board graphic with glass AI-insight overlay */}
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.w('full'),
              cm.aspectRatio([4, 3]),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('xl'),
              cm.overflow('hidden'),
            )}
            style={{
              boxShadow:
                '0 12px 32px -4px color-mix(in srgb, var(--color-on-surface) 8%, transparent)',
            }}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset0,
                cm.sp('p', 6),
                cm.flex({ gap: 'md' }),
                cm.overflow('hidden'),
              )}
            >
              {BOARD_COLUMNS.map((col) => (
                <div
                  key={col.key}
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'md' }),
                    cm.w(56),
                    cm.flexShrink(0),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.sp('mb', 2))}>
                    <span
                      className={cm.cn(cm.h(3), cm.w(3), cm.cornerRadius('full'))}
                      style={{ backgroundColor: col.dotColor }}
                      aria-hidden="true"
                    />
                    {/* Faded column: dimmed via a muted token, never opacity-* —
                        opacity on text axe-fails color-contrast on its effective
                        background (a 0.5-alpha slate read 3.34:1 on #f5f5f5). */}
                    <span
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textSize('sm'),
                        col.faded ? cm.textColor('on-surface-variant') : '',
                      )}
                    >
                      {t(`landing.board.col.${col.key}`, {}, { defaultValue: col.name })}
                    </span>
                  </div>
                  {col.candidate ? (
                    <div
                      className={cm.cn(
                        cm.sp('p', 4),
                        cm.bgColor('surface-container-lowest'),
                        cm.cornerRadius('lg'),
                        cm.shadow('sm'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 15),
                      )}
                    >
                      <div
                        className={cm.cn(cm.flex({ gap: 'sm', align: 'center' }), cm.sp('mb', 3))}
                      >
                        <span
                          className={cm.cn(
                            cm.h(10),
                            cm.w(10),
                            cm.cornerRadius('full'),
                            cm.bgColor('surface-variant'),
                            cm.display('grid'),
                            cm.placeItems('center'),
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.textColor('on-surface-variant'),
                          )}
                          aria-hidden="true"
                        >
                          {col.candidate.initials}
                        </span>
                        <div>
                          <div className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>
                            {t(
                              col.candidate.nameKey,
                              {},
                              { defaultValue: col.candidate.defaultName },
                            )}
                          </div>
                          <div
                            className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                          >
                            {t(
                              col.candidate.roleKey,
                              {},
                              { defaultValue: col.candidate.defaultRole },
                            )}
                          </div>
                        </div>
                      </div>
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'between' }),
                          cm.sp('mt', 4),
                          cm.sp('pt', 3),
                          cm.borderWidth(undefined, 'top'),
                          cm.borderColor('surface-container-high'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('medium'),
                            col.candidate.scoreClass,
                          )}
                        >
                          {t('landing.board.matchScore', {}, { defaultValue: 'Match Score' })}
                        </span>
                        <span
                          className={cm.cn(
                            cm.fontWeight('bold'),
                            cm.tabularNumbers,
                            col.candidate.scoreClass,
                          )}
                        >
                          {col.candidate.score}
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>

            {/* Glass AI insight overlay */}
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', 8),
                cm.offset('right', 8),
                cm.bgColor('surface-container-lowest', 80),
                cm.backdropBlur('md'),
                cm.sp('p', 5),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 20),
                cm.maxW('xs'),
              )}
              style={{
                boxShadow:
                  '0 12px 32px -4px color-mix(in srgb, var(--color-on-surface) 8%, transparent)',
              }}
            >
              <div className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }))}>
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('secondary'), cm.sp('mt', 0.5))}
                  aria-hidden="true"
                >
                  auto_awesome
                </span>
                <div>
                  <div
                    className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'), cm.sp('mb', 1))}
                  >
                    {t('landing.board.insightTitle', {}, { defaultValue: 'AI Insight' })}
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(
                      'landing.board.insightBody',
                      {},
                      {
                        defaultValue:
                          'Elena R. shows strong alignment with your required design system experience. Recommend advancing to interview.',
                      },
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Metrics strip */}
        <section
          className={cm.cn(
            cm.bgColor('surface-container'),
            cm.sp('py', 12),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 10),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 8),
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.textAlign('center'),
              cm.when({ from: 'md' }).divider('x'),
              cm.dividerColor('outline-variant', 20),
            )}
          >
            {METRICS.map((m) => (
              <div
                key={m.key}
                className={cm.cn(cm.sp('py', 4), cm.when({ from: 'md' }).sp('px', 8))}
              >
                <div
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('black'),
                    cm.textColor('primary'),
                    cm.tabularNumbers,
                    cm.sp('mb', 2),
                  )}
                >
                  {m.value}
                </div>
                <div
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                >
                  {t(`landing.metric.${m.key}`, {}, { defaultValue: m.defaultLabel })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Social proof strip */}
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
            {t('landing.socialEyebrow', {}, { defaultValue: 'Used by hiring teams at' })}
          </p>
          <div
            className={cm.cn(
              cm.sp('mt', 4),
              cm.flex({ align: 'center', justify: 'center', gap: 'lg', wrap: 'wrap' }),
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

        {/* Features */}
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
                cm.fontWeight('black'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.featuresHeading', {}, { defaultValue: 'Signal — not spreadsheets.' })}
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
                    'Four pillars that take a hiring loop from messy threads to one clean board.',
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
                  cm.cornerRadius('xl'),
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
                    cm.sp('p', 2),
                    cm.display('inline-flex'),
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
                    cm.fontWeight('bold'),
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

        {/* Pricing */}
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
                cm.fontWeight('black'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.pricingHeading', {}, { defaultValue: 'Plans for every team size.' })}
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
                    cm.cornerRadius('xl'),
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
                        cm.fontWeight('black'),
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
                      cm.cornerRadius('lg'),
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

      {/* Footer — brand column + link columns */}
      <footer
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('py', 12),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 15),
          cm.bgColor('surface-container-low'),
          cm.sp('mt', 20),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.grid({ cols: 1, gap: 'lg' }),
            cm.when({ from: 'md' }).gridColumns(4),
          )}
        >
          <div className={cm.when({ from: 'md' }).columnSpan(2)}>
            <div className={cm.cn(cm.sp('mb', 4))}>
              <BrandWordmark as="span" footer />
            </div>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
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
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            <Link to="/about" data-mol-id="footer-about" className={footerLinkClass}>
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            <Link to="/pricing" data-mol-id="footer-pricing" className={footerLinkClass}>
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            <LegalModalLinks
              linkClassName={footerLinkClass}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
            />
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
