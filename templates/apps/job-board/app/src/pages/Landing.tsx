import { type FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

// Mirrors api/src/tiers.ts (Free / Pro / Team) — keep names, prices, and
// limits in sync with getPricingTiers() and the /pricing page.
const PRICING = [
  {
    key: 'free',
    title: 'Free',
    price: '$0',
    period: '/mo',
    blurb: 'Search every public role, track applications, and post your first jobs.',
    bullets: [
      'Unlimited job search',
      'Track up to 5 applications',
      'Post up to 5 jobs',
      '90 days of history',
    ],
    cta: 'Start for free',
  },
  {
    key: 'pro',
    title: 'Pro',
    price: '$15',
    period: '/mo',
    blurb: 'For employers and busy seekers who need more room to work.',
    bullets: [
      'Up to 500 job postings',
      'Up to 500 tracked applications',
      'Advanced features + data export',
      '1 year of history',
    ],
    cta: 'Upgrade to Pro',
    featured: true,
  },
  {
    key: 'team',
    title: 'Team',
    price: '$49',
    period: '/mo',
    blurb: 'For talent teams that hire at scale.',
    bullets: [
      'Everything in Pro',
      'Unlimited jobs + applications',
      'Unlimited companies',
      'Unlimited history',
    ],
    cta: 'Choose Team',
  },
] as const

const STATS = [
  { key: 'roles', icon: 'work', value: '48K+', defaultLabel: 'Open roles' },
  { key: 'companies', icon: 'business', value: '12K+', defaultLabel: 'Companies' },
  { key: 'candidates', icon: 'group', value: '2.4M', defaultLabel: 'Candidates' },
  { key: 'salary', icon: 'payments', value: '$115K', defaultLabel: 'Avg salary' },
] as const

const FEATURED_JOBS = [
  {
    key: 'frontend',
    companyInitial: 'T',
    badge: 'New',
    defaultTitle: 'Senior Frontend Engineer',
    defaultCompany: 'TechFlow Inc.',
    defaultLocation: 'Remote',
    defaultType: 'Full-time',
    tags: ['React', 'TypeScript', 'Tailwind'],
    defaultSalary: '$140k - $180k',
  },
  {
    key: 'designer',
    companyInitial: 'N',
    badge: null,
    defaultTitle: 'Product Designer',
    defaultCompany: 'Nexus Systems',
    defaultLocation: 'New York, NY',
    defaultType: 'Hybrid',
    tags: ['Figma', 'UI/UX'],
    defaultSalary: '$120k - $150k',
  },
  {
    key: 'backend',
    companyInitial: 'D',
    badge: null,
    defaultTitle: 'Backend Engineer',
    defaultCompany: 'DataCore',
    defaultLocation: 'San Francisco, CA',
    defaultType: 'Full-time',
    tags: ['Python', 'Django', 'AWS'],
    defaultSalary: '$150k - $190k',
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const navigate = useNavigate()
  const [searchTitle, setSearchTitle] = useState('')
  const [searchLocation, setSearchLocation] = useState('')

  function onHeroSearch(e: FormEvent) {
    e.preventDefault()
    const params = new URLSearchParams()
    if (searchTitle.trim()) params.set('q', searchTitle.trim())
    if (searchLocation.trim()) params.set('location', searchLocation.trim())
    const qs = params.toString()
    navigate(qs ? `/jobs?${qs}` : '/jobs')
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
      {/* Top nav — solid surface bar with hairline divider (design: white h-20 bar) */}
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.display('flex'),
            cm.h(16),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.when({ from: 'md' }).h(20),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
            <BrandWordmark />
            <div
              className={cm.cn(
                cm.display('hidden'),
                cm.gap(6),
                cm.when({ from: 'md' }).display('flex'),
              )}
            >
              <Link
                to="/jobs"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                )}
              >
                {t('landing.navFindJobs', {}, { defaultValue: 'Find Jobs' })}
              </Link>
              <Link
                to="/companies"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                )}
              >
                {t('landing.navCompanies', {}, { defaultValue: 'Companies' })}
              </Link>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                )}
              >
                {t('landing.pricingEyebrow', {}, { defaultValue: 'Pricing' })}
              </Link>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.display('hidden'),
              cm.alignItems('center'),
              cm.gap(4),
              cm.when({ from: 'md' }).display('flex'),
            )}
          >
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('primary'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).textColor('primary-dark'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <Link
                to="/login"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('primary'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).textColor('primary-dark'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            )}
            <Link
              to="/post-job"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('landing.navPostJob', {}, { defaultValue: 'Post a Job' })}
            </Link>
            <Link
              to="/signup"
              data-mol-id="nav-get-started"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.cornerRadius('lg'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.shadow('sm'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.when({ on: 'active' }).scale(95),
              )}
            >
              {t('common.getStarted', {}, { defaultValue: 'Get started' })}
            </Link>
          </div>
          {/* Mobile: single compact CTA keeps the bar to one row */}
          <div className={cm.cn(cm.hiddenFrom('md'))}>
            <Link
              to="/signup"
              data-mol-id="nav-get-started-mobile"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.cornerRadius('lg'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
              )}
            >
              {t('common.getStarted', {}, { defaultValue: 'Get started' })}
            </Link>
          </div>
        </div>
      </nav>

      <main>
        {/* Search hero — navy gradient band, centered headline + dual-field search card */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.sp('px', 6),
            cm.sp('pb', 32),
            cm.sp('pt', 20),
            cm.bgGradient({
              to: 'bottom-right',
              stops: [
                { color: { var: '--color-hero-from' } },
                { color: { var: '--color-hero-to' } },
              ],
            }),
          )}
        >
          <div
            className={cm.cn(
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.offset('top', -20),
              cm.offset('right', -20),
              cm.h(96),
              cm.w(96),
              cm.cornerRadius('full'),
              cm.bgColor('primary', 10),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.offset('bottom', -20),
              cm.offset('left', -20),
              cm.h(96),
              cm.w(96),
              cm.cornerRadius('full'),
              cm.bgColor('success', 10),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.maxW('4xl'),
              cm.mxAuto,
              cm.position('relative'),
              cm.zIndex(10),
              cm.textCenter,
            )}
          >
            <h1
              className={cm.cn(
                cm.sp('mb', 6),
                cm.textSize('4xl'),
                cm.fontWeight('black'),
                cm.letterSpacing('tight'),
                cm.textColor('white'),
                cm.when({ from: 'md' }).textSize('6xl'),
              )}
            >
              {t('landing.heroTitle', {}, { defaultValue: 'Where talent meets momentum.' })}
            </h1>
            <p
              className={cm.cn(
                cm.sp('mb', 10),
                cm.mxAuto,
                cm.maxW('2xl'),
                cm.textSize('lg'),
                cm.fontWeight('medium'),
                cm.textColor({ var: '--color-hero-subtle' }),
                cm.when({ from: 'md' }).textSize('xl'),
              )}
            >
              {t(
                'landing.heroSubtitle',
                { tagline: APP_TAGLINE },
                {
                  defaultValue:
                    'Discover modern, opportunity-forward roles curated for ambitious professionals.',
                },
              )}
            </p>
            <form
              onSubmit={onHeroSearch}
              className={cm.cn(
                cm.mxAuto,
                cm.maxW('3xl'),
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.cornerRadius('lg'),
                cm.bgColor('surface'),
                cm.sp('p', 2),
                cm.shadow('xl'),
                cm.when({ from: 'md' }).flexDirection('row'),
              )}
            >
              <label
                className={cm.cn(
                  cm.flex({ align: 'center' }),
                  cm.flexFactor(1),
                  cm.sp('px', 4),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('background'),
                  cm.transition('colors'),
                  cm.when({ on: 'focus-within' }).borderColor('primary'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.sp('mr', 2),
                    cm.textColor('on-surface-variant'),
                  )}
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  type="text"
                  value={searchTitle}
                  onChange={(e) => setSearchTitle(e.target.value)}
                  aria-label={t(
                    'landing.searchTitleLabel',
                    {},
                    { defaultValue: 'Job title, keyword, or company' },
                  )}
                  placeholder={t(
                    'landing.searchTitleLabel',
                    {},
                    { defaultValue: 'Job title, keyword, or company' },
                  )}
                  className={cm.cn(
                    cm.w('full'),
                    cm.borderStyle('none'),
                    cm.bgColor('transparent'),
                    cm.sp('py', 4),
                    cm.textColor('on-surface'),
                    cm.outline('none'),
                    cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                  )}
                />
              </label>
              <label
                className={cm.cn(
                  cm.flex({ align: 'center' }),
                  cm.flexFactor(1),
                  cm.sp('px', 4),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('background'),
                  cm.transition('colors'),
                  cm.when({ on: 'focus-within' }).borderColor('primary'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.sp('mr', 2),
                    cm.textColor('on-surface-variant'),
                  )}
                  aria-hidden="true"
                >
                  location_on
                </span>
                <input
                  type="text"
                  value={searchLocation}
                  onChange={(e) => setSearchLocation(e.target.value)}
                  aria-label={t(
                    'landing.searchLocationLabel',
                    {},
                    { defaultValue: 'City, state, or Remote' },
                  )}
                  placeholder={t(
                    'landing.searchLocationLabel',
                    {},
                    { defaultValue: 'City, state, or Remote' },
                  )}
                  className={cm.cn(
                    cm.w('full'),
                    cm.borderStyle('none'),
                    cm.bgColor('transparent'),
                    cm.sp('py', 4),
                    cm.textColor('on-surface'),
                    cm.outline('none'),
                    cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                  )}
                />
              </label>
              <button
                type="submit"
                data-mol-id="hero-search-jobs"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('default'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('md'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                )}
              >
                {t('landing.searchCta', {}, { defaultValue: 'Search' })}
              </button>
            </form>
          </div>
        </section>

        {/* Stat strip — white card overlapping the hero (-mt-12), mono numerals */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.position('relative'),
            cm.zIndex(20),
            cm.sp('mt', -12),
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.gap(8),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface'),
              cm.sp('p', 8),
              cm.shadow('lg'),
              cm.when({ from: 'md' }).gridColumns(4),
              cm.when({ from: 'md' }).divider('x'),
              cm.when({ from: 'md' }).dividerColor('outline-variant', 30),
            )}
          >
            {STATS.map((s) => (
              <div key={s.key} className={cm.cn(cm.sp('px', 4), cm.textCenter)}>
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.sp('mb', 2),
                    cm.textSize({ px: 30 }),
                    cm.textColor('primary'),
                  )}
                  aria-hidden="true"
                >
                  {s.icon}
                </span>
                <div
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize('3xl'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {s.value}
                </div>
                <div
                  className={cm.cn(
                    cm.sp('mt', 1),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(`landing.stat.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Featured jobs — three cards with logo tile, meta, tags, mono salary */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 24))}>
          <div className={cm.cn(cm.sp('mb', 10), cm.flex({ justify: 'between', align: 'end' }))}>
            <div>
              <h2
                className={cm.cn(
                  cm.sp('mb', 2),
                  cm.textSize('3xl'),
                  cm.fontWeight('black'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.featuredHeading', {}, { defaultValue: 'Hot Opportunities' })}
              </h2>
              <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
                {t(
                  'landing.featuredSubheading',
                  {},
                  { defaultValue: 'Curated roles from top tech companies.' },
                )}
              </p>
            </div>
            <Link
              to="/jobs"
              className={cm.cn(
                cm.display('hidden'),
                cm.alignItems('center'),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary-dark'),
                cm.when({ from: 'md' }).display('flex'),
              )}
            >
              {t('landing.featuredViewAll', {}, { defaultValue: 'View all jobs' })}
              <span
                className={cm.cn(cm.iconGlyphFont, cm.sp('ml', 1), cm.textSize('sm'))}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </Link>
          </div>
          <div className={cm.grid({ cols: 3, gap: 'md' })}>
            {FEATURED_JOBS.map((job) => (
              <div
                key={job.key}
                className={cm.cn(
                  'group',
                  cm.position('relative'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 60),
                  cm.bgColor('surface'),
                  cm.sp('p', 6),
                  cm.shadow('sm'),
                  cm.transition('all'),
                  cm.duration(200),
                  cm.when({ on: 'hover' }).borderColor('primary'),
                  cm.when({ on: 'hover' }).shadow('md'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', 0),
                    cm.offset('left', 0),
                    cm.h(1),
                    cm.w('full'),
                    cm.cornerRadius('xl', 'top'),
                    cm.bgColor('primary'),
                    cm.opacity(0),
                    cm.transition('opacity'),
                    cm.when({ group: 'hover' }).opacity(100),
                  )}
                  aria-hidden="true"
                />
                <div
                  className={cm.cn(cm.sp('mb', 4), cm.flex({ justify: 'between', align: 'start' }))}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(12),
                      cm.w(12),
                      cm.overflow('hidden'),
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 60),
                      cm.bgColor('surface-container-lowest'),
                    )}
                  >
                    {/* Deliberate non-replication: the design hotlinks stock logo
                        imagery; we render a monogram tile instead. */}
                    <span
                      className={cm.cn(
                        cm.textSize('xl'),
                        cm.fontWeight('black'),
                        cm.textColor('primary'),
                      )}
                      aria-hidden="true"
                    >
                      {job.companyInitial}
                    </span>
                  </div>
                  {'badge' in job && job.badge ? (
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.cornerRadius('default'),
                        cm.bgColor('primary-container'),
                        cm.textColor('on-primary-container'),
                      )}
                    >
                      {t('landing.jobBadgeNew', {}, { defaultValue: 'New' })}
                    </span>
                  ) : null}
                </div>
                <h3
                  className={cm.cn(
                    cm.sp('mb', 1),
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                    cm.transition('colors'),
                    cm.when({ group: 'hover' }).textColor('primary'),
                  )}
                >
                  {t(
                    `landing.featuredJob.${job.key}.title`,
                    {},
                    { defaultValue: job.defaultTitle },
                  )}
                </h3>
                <p
                  className={cm.cn(
                    cm.sp('mb', 4),
                    cm.fontWeight('semibold'),
                    cm.textColor('primary'),
                  )}
                >
                  {t(
                    `landing.featuredJob.${job.key}.company`,
                    {},
                    { defaultValue: job.defaultCompany },
                  )}
                </p>
                <div
                  className={cm.cn(
                    cm.sp('mb', 4),
                    cm.flex({ wrap: 'wrap', gap: 'sm' }),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                      aria-hidden="true"
                    >
                      location_on
                    </span>
                    {t(
                      `landing.featuredJob.${job.key}.location`,
                      {},
                      { defaultValue: job.defaultLocation },
                    )}
                  </span>
                  <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                      aria-hidden="true"
                    >
                      schedule
                    </span>
                    {t(
                      `landing.featuredJob.${job.key}.type`,
                      {},
                      { defaultValue: job.defaultType },
                    )}
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.sp('mb', 5),
                    cm.display('flex'),
                    cm.flexWrap('wrap'),
                    cm.gap(2),
                  )}
                >
                  {job.tags.map((tag) => (
                    <span
                      key={tag}
                      className={cm.cn(
                        cm.sp('px', 2.5),
                        cm.sp('py', 1),
                        cm.textSize('xs'),
                        cm.fontWeight('medium'),
                        cm.cornerRadius('full'),
                        cm.bgColor('surface-container'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <div
                  className={cm.cn(
                    cm.sp('pt', 4),
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 40),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.fontWeight('bold'),
                      cm.textColor('success'),
                    )}
                  >
                    {t(
                      `landing.featuredJob.${job.key}.salary`,
                      {},
                      { defaultValue: job.defaultSalary },
                    )}
                  </span>
                  {/* Deliberate non-replication: the design's bookmark toggle is a
                      dead control on a marketing surface — rendered inert. */}
                  <span className={cm.cn(cm.textColor('on-surface-variant'))} aria-hidden="true">
                    <span className={cm.cn('material-symbols-outlined')}>bookmark_border</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
          <div className={cm.cn(cm.sp('mt', 8), cm.textCenter, cm.hiddenFrom('md'))}>
            <Link
              to="/jobs"
              className={cm.cn(
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.display('inline-flex'),
                cm.w('full'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.cornerRadius('lg'),
                cm.bgColor('surface-container'),
                cm.textColor('on-surface'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              )}
            >
              {t('landing.featuredViewAll', {}, { defaultValue: 'View all jobs' })}
            </Link>
          </div>
        </section>

        {/* Pricing — kept from the app surface (the design omits it); card
            language aligned to the design (rounded-xl, hairline borders). */}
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
              {t(
                'landing.pricingHeading',
                {},
                { defaultValue: 'Simple plans for every team size.' },
              )}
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
                          cm.borderColor('primary'),
                          cm.gradientDirection('br'),
                          cm.gradientFrom('primary'),
                          cm.gradientTo('secondary'),
                          cm.textColor('on-primary'),
                          cm.shadow('md'),
                          cm.shadowColor('primary', 20),
                        )
                      : cm.cn(
                          cm.borderColor('outline-variant', undefined, 40),
                          cm.bgColor('surface'),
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
                      featured ? cm.textColor('white', 80) : cm.textColor('on-surface-variant'),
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
                          featured ? cm.textColor('white', 80) : cm.textColor('on-surface-variant'),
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
                      featured ? cm.textColor('white', 80) : cm.textColor('on-surface-variant'),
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
                            cm.sp('mt', 0.5),
                            cm.textSize({ px: 18 }),
                            featured ? cm.textColor('white', 80) : cm.textColor('primary'),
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

        {/* Final CTA band — navy panel, dual buttons */}
        <section className={cm.cn(cm.bgColor('secondary'), cm.sp('px', 6), cm.sp('py', 20))}>
          <div className={cm.cn(cm.maxW('4xl'), cm.mxAuto, cm.textCenter)}>
            <h2
              className={cm.cn(
                cm.sp('mb', 6),
                cm.textSize('3xl'),
                cm.fontWeight('black'),
                cm.textColor('white'),
                cm.when({ from: 'md' }).textSize('4xl'),
              )}
            >
              {t(
                'landing.ctaHeading',
                {},
                { defaultValue: 'Ready to find your next great opportunity?' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.sp('mb', 10),
                cm.mxAuto,
                cm.maxW('2xl'),
                cm.textSize('lg'),
                cm.textColor({ var: '--color-hero-subtle' }),
              )}
            >
              {t(
                'landing.ctaSubheading',
                { app: APP_NAME },
                {
                  defaultValue:
                    'Join thousands of professionals finding their momentum on {{app}}.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.justifyContent('center'),
                cm.gap(4),
                cm.when({ from: 'sm' }).flexDirection('row'),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="cta-create-profile"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('lg'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                )}
              >
                {t('landing.ctaPrimary', {}, { defaultValue: 'Create a Profile' })}
              </Link>
              <Link
                to="/post-job"
                data-mol-id="cta-post-job"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('white', undefined, 20),
                  cm.bgColor('white', 10),
                  cm.textColor('white'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor('white', 20),
                )}
              >
                {t('landing.navPostJob', {}, { defaultValue: 'Post a Job' })}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-low'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('py', 12),
            cm.sp('px', 6),
            cm.flex({ direction: 'col', gap: 'lg' }),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <div className={cm.cn(cm.textCenter, cm.when({ from: 'md' }).textAlign('left'))}>
            <BrandWordmark as="span" size="sm" footer />
            <p className={cm.cn(cm.textSize('sm'))}>
              {t(
                'landing.copyright',
                { year: new Date().getFullYear(), app: APP_NAME },
                { defaultValue: '\u00a9 {{year}} {{app}}' },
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
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.justifyContent('center'),
              cm.gap(6),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
            )}
          >
            <Link
              to="/about"
              className={cm.cn(
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('success'),
              )}
            >
              {t('landing.footerAbout', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('success'),
              )}
            >
              {t('landing.footerPrivacy', {}, { defaultValue: 'Privacy Policy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('success'),
              )}
            >
              {t('landing.footerTerms', {}, { defaultValue: 'Terms of Service' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('success'),
              )}
            >
              {t('landing.pricingEyebrow', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
