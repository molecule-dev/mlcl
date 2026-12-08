import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'records',
    icon: 'badge',
    defaultTitle: 'Employee records',
    defaultBody:
      'A single canonical profile per person — contact, role, manager, employment type. Mono employee IDs, tenure, status pills.',
  },
  {
    key: 'pto',
    icon: 'calendar_month',
    defaultTitle: 'PTO calendar + approvals',
    defaultBody:
      'Vacation, sick, personal, bereavement — all on one calendar. Approve or deny in one click; teams see who’s out at a glance.',
  },
  {
    key: 'org',
    icon: 'account_tree',
    defaultTitle: 'Living org chart',
    defaultBody:
      'Reporting lines that always match reality. Drag-edit, dotted-line relationships, and auto-roll-ups for headcount.',
  },
  {
    key: 'docs',
    icon: 'folder_shared',
    defaultTitle: 'Documents that don’t leak',
    defaultBody:
      'Handbook, contracts, comp bands. Audit-logged, scoped per role, signed-link previews. No more "where’s the offer letter?"',
  },
] as const

const HEADCOUNT = [
  { name: 'Engineering', count: 48, color: 'var(--color-chart-cat-1)' },
  { name: 'Customer Success', count: 26, color: 'var(--color-chart-cat-2)' },
  { name: 'Sales', count: 22, color: 'var(--color-chart-cat-3)' },
  { name: 'Marketing', count: 14, color: 'var(--color-chart-cat-4)' },
  { name: 'Design', count: 12, color: 'var(--color-chart-cat-5)' },
]

// Mirrors the live tier ladder in api/src/tiers.ts (names, prices, limits).
const PRICING = [
  {
    key: 'free',
    title: 'Free',
    price: '$0',
    blurb: 'For founding teams getting started.',
    bullets: [
      '25 employee records',
      '25 departments, documents & PTO requests',
      '90-day data retention',
      'PTO calendar + org chart',
    ],
    cta: 'Start free',
  },
  {
    key: 'pro',
    title: 'Pro',
    price: '$15',
    period: '/mo · $150/yr',
    blurb: 'For growing teams that need room and reporting.',
    bullets: [
      'Up to 500 employees, departments & documents',
      'Advanced features — reviews, onboarding, reports',
      'Data export (CSV)',
      '1-year data retention',
    ],
    cta: 'Upgrade to Pro',
    featured: true,
  },
  {
    key: 'team',
    title: 'Team',
    price: '$49',
    period: '/mo · $490/yr',
    blurb: 'For people orgs that never want to hit a limit.',
    bullets: [
      'Everything in Pro',
      'Unlimited employees, departments & documents',
      'Unlimited data retention',
      'Data export (CSV)',
    ],
    cta: 'Go Team',
  },
] as const

const SOCIAL_PROOF = [
  { defaultLabel: 'Acuity Studios · 142 employees', key: 'acuity' },
  { defaultLabel: 'Polaris Health', key: 'polaris' },
  { defaultLabel: 'Foundry Hardware', key: 'foundry' },
  { defaultLabel: 'Northwind Logistics', key: 'northwind' },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const max = Math.max(...HEADCOUNT.map((h) => h.count), 1)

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
          <BrandWordmark />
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
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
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
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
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
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('md'),
                    cm.shadowColor('primary', 20),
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
                  forest
                </span>
                {t('landing.eyebrow', {}, { defaultValue: 'HR — without the bloat' })}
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
                {t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}.' })}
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
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      '{{appName}} is a calm HR system for teams of 50 to 500. Employees, PTO, org structure, and documents — one source of truth. No enterprise gloss; just clarity for the people who care for people.',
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
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('md'),
                    cm.shadowColor('primary', 20),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                  )}
                >
                  {t('landing.heroCta', {}, { defaultValue: 'Start free for 30 days' })}
                </Link>
                <Link
                  to="/dashboard"
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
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
                  { defaultValue: 'No credit card. Cancel anytime. SSO & SCIM on Pro.' },
                )}
              </p>
            </div>

            {/* Headcount preview card — mirrors the auth'd HeadcountHeroCard */}
            <div className={cm.cn(cm.position('relative'))}>
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius({ rem: 2 }),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 20),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('right', -16),
                    cm.offset('top', -16),
                    cm.h(48),
                    cm.w(48),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 10),
                    cm.blur('3xl'),
                  )}
                  aria-hidden="true"
                />
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('bottom', -12),
                    cm.offset('left', -12),
                    cm.h(48),
                    cm.w(48),
                    cm.cornerRadius('full'),
                    cm.bgColor('secondary-fixed', 30),
                    cm.blur('3xl'),
                  )}
                  aria-hidden="true"
                />
                <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-primary', 70),
                    )}
                  >
                    {t(
                      'landing.previewLabel',
                      { appName: APP_NAME },
                      { defaultValue: 'People at {{appName}} — preview' },
                    )}
                  </p>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 1),
                      cm.textSize('6xl'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.letterSpacing('tighter'),
                      cm.textColor('on-primary'),
                    )}
                  >
                    142
                  </p>
                  <div
                    className={cm.cn(
                      cm.sp('mt', 3),
                      cm.display('flex'),
                      cm.flexWrap('wrap'),
                      cm.alignItems('baseline'),
                      cm.columnGap(5),
                      cm.rowGap(1),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-primary', 70),
                      )}
                    >
                      {t('landing.preview.active', {}, { defaultValue: '119 active' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-primary', 70),
                      )}
                    >
                      {t('landing.preview.onLeave', {}, { defaultValue: '8 on leave' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-primary', 70),
                      )}
                    >
                      {t('landing.preview.openPto', {}, { defaultValue: '5 PTO requests' })}
                    </span>
                  </div>

                  <ul className={cm.cn(cm.sp('mt', 6), cm.stack(3))}>
                    {HEADCOUNT.map((d) => (
                      <li key={d.name}>
                        <div
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'between' }),
                            cm.textSize('sm'),
                            cm.sp('mb', 1),
                          )}
                        >
                          <span
                            className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-primary'))}
                          >
                            {d.name}
                          </span>
                          <span
                            className={cm.cn(
                              cm.fontWeight('bold'),
                              cm.tabularNumbers,
                              cm.textColor('on-primary'),
                            )}
                          >
                            {d.count}
                          </span>
                        </div>
                        <div
                          className={cm.cn(
                            cm.h(2),
                            cm.overflow('hidden'),
                            cm.cornerRadius('full'),
                            cm.bgColor('surface', 15),
                          )}
                        >
                          <div
                            className={cm.cn(cm.h('full'), cm.cornerRadius('full'))}
                            style={{
                              width: `${(d.count / max) * 100}%`,
                              backgroundColor: d.color,
                            }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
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
            {t('landing.socialEyebrow', {}, { defaultValue: 'Used by people teams at' })}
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

        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 16))}>
          <div className={cm.cn(cm.maxW('2xl'), cm.mxAuto, cm.textCenter, cm.sp('mb', 12))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary-dark'),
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
                { defaultValue: 'Calm. Considerate. Source of truth.' },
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
                    'Four pillars that take a People team from spreadsheets and Slack threads to one place that just works.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(4),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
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
                    cm.sp('p', 2),
                    cm.display('inline-flex'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary-dark'),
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

        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 16))}>
          <div className={cm.cn(cm.maxW('2xl'), cm.mxAuto, cm.textCenter, cm.sp('mb', 12))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary-dark'),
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
              {t('landing.pricingHeading', {}, { defaultValue: 'Plans for every team size.' })}
            </h2>
          </div>
          <div
            className={cm.cn(cm.display('grid'), cm.gap(4), cm.when({ from: 'md' }).gridColumns(3))}
          >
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
                            featured
                              ? cm.textColor('on-primary', 80)
                              : cm.textColor('primary-dark'),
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
                            cm.textColor('primary-dark'),
                            cm.when({ on: 'hover' }).bgColor('surface'),
                          )
                        : cm.cn(
                            cm.bgColor('primary', 10),
                            cm.textColor('primary-dark'),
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
          cm.sp('py', 8),
          cm.textCenter,
          cm.textSize('sm'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-low'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <nav
          className={cm.cn(
            cm.sp('mb', 3),
            cm.flex({ align: 'center', justify: 'center', gap: 'lg', wrap: 'wrap' }),
          )}
          aria-label={t('landing.footerNavLabel', {}, { defaultValue: 'Footer' })}
        >
          <Link
            to="/pricing"
            className={cm.cn(
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          <Link
            to="/about"
            className={cm.cn(
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            {t('nav.about', {}, { defaultValue: 'About' })}
          </Link>
          <Link
            to="/terms"
            className={cm.cn(
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            {t('nav.terms', {}, { defaultValue: 'Terms' })}
          </Link>
          <Link
            to="/privacy"
            className={cm.cn(
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
          </Link>
        </nav>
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
