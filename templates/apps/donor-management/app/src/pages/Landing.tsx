import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'donors',
    defaultTitle: 'Intelligent Donor CRM',
    defaultBody:
      'Complete giving histories, touchpoint timelines, pledge schedules, and wealth screening. Never misplace notes from coffee meetings or board member introductions.',
    icon: 'group_add',
  },
  {
    key: 'gifts',
    defaultTitle: 'Automated Year-End Receipts',
    defaultBody:
      'Zero manual paperwork in January. Batch generate IRS-compliant PDFs with your signature, custom letterhead disclaimers, and 1-click bulk email delivery.',
    icon: 'mark_email_read',
  },
  {
    key: 'campaigns',
    defaultTitle: 'Real-Time Gift & Pledge Tracking',
    defaultBody:
      'Automatic bank reconciliation, smart card updater for expiring recurring gifts, and instant ACH clearing without surprise 5-day settlement delays.',
    icon: 'sync_saved_locally',
  },
  {
    key: 'receipts',
    defaultTitle: 'Campaign & Goal Analytics',
    defaultBody:
      'Visual progress tracking, amber goal meters, donor retention cohort analysis, and life-cycle tags that equip executive boards with clear financial answers.',
    icon: 'trending_up',
  },
] as const

const STEPS = [
  {
    key: 'connect',
    defaultTitle: 'Connect Your Data',
    defaultBody:
      'Sync your Stripe account, import your checks CSV, or sync bank transactions. Givingly merges identical donors across multiple addresses automatically.',
    icon: 'link',
    defaultNote: 'Zero-error deduplication engine',
  },
  {
    key: 'customize',
    defaultTitle: 'Customize Receipt PDF',
    defaultBody:
      "Upload your organization's logo, insert an authentic board signature, and draft a heartfelt donor thank-you paragraph for the header.",
    icon: 'verified_user',
    defaultNote: 'Pre-audited 501(c)(3) legal text defaults',
  },
  {
    key: 'deliver',
    defaultTitle: 'Click “Deliver 2024 Receipts”',
    defaultBody:
      'One tap sends personalized cumulative statements to thousands of supporters simultaneously, complete with download tracking and email open alerts.',
    icon: 'mark_email_read',
    defaultNote: 'Cryptographic delivery audit log',
  },
] as const

const TESTIMONIALS = [
  {
    key: 'elena',
    initials: 'ER',
    quoteKey: 'landing.testimonials.elena',
    defaultQuote:
      '“We used to spend all of January printing, folding, and mailing 2,000 tax statements. Givingly delivered them digitally in under four minutes. It saved our small team over 110 work hours.”',
    nameKey: 'landing.testimonials.elenaName',
    defaultName: 'Elena Rostova',
    titleKey: 'landing.testimonials.elenaTitle',
    defaultTitle: 'Executive Director, Clean Oceans Alliance',
  },
  {
    key: 'marcus',
    initials: 'MV',
    quoteKey: 'landing.testimonials.marcus',
    defaultQuote:
      '“The recurring gift updater alone recovered $28,000 in lapsed sustainer pledges that would have slipped away. For an arts nonprofit of our size, that pays for Givingly 30 times over.”',
    nameKey: 'landing.testimonials.marcusName',
    defaultName: 'Marcus Vance',
    titleKey: 'landing.testimonials.marcusTitle',
    defaultTitle: 'VP of Development, Urban Arts Foundation',
  },
  {
    key: 'sarah',
    initials: 'SJ',
    quoteKey: 'landing.testimonials.sarah',
    defaultQuote:
      '“Donors love the self-service tax portal. Instead of emailing us in April when they can’t find their receipt, they log in, click download, and get back to their day. Remarkable software.”',
    nameKey: 'landing.testimonials.sarahName',
    defaultName: 'Sarah Jenkins, CPA',
    titleKey: 'landing.testimonials.sarahTitle',
    defaultTitle: 'Treasurer, Evergreen Conservation Trust',
  },
] as const

const TIERS = [
  {
    key: 'seed',
    defaultName: 'Seed',
    defaultAudience: 'For small charities & grassroots initiatives',
    price: '$49',
    defaultFeatures: [
      'Up to 500 active donors',
      'Automated IRS 170(f)(8) PDF receipts',
      'Stripe & credit card processing sync',
      'Standard email support',
    ],
  },
  {
    key: 'growth',
    defaultName: 'Growth',
    defaultAudience: 'For established nonprofits expanding recurring giving',
    price: '$119',
    defaultFeatures: [
      'Up to 2,500 active donors',
      '1-Click January batch email dispatch',
      'Smart credit card churn recovery',
      'Self-service donor tax portal',
    ],
  },
  {
    key: 'scale',
    defaultName: 'Scale',
    defaultAudience: 'For institutions, universities & foundations',
    price: '$249',
    defaultFeatures: [
      'Unlimited donors & contacts',
      'Automated donor wealth screening',
      'Custom CRM API & webhook connectors',
      'Dedicated account manager & phone SLA',
    ],
  },
] as const

const PROOF = [
  { key: 'hope', icon: 'eco', defaultLabel: 'Hope Horizon' },
  { key: 'evergreen', icon: 'park', defaultLabel: 'Evergreen Trust' },
  { key: 'urbanArts', icon: 'palette', defaultLabel: 'Urban Arts Fdn' },
  { key: 'cleanOceans', icon: 'waves', defaultLabel: 'Clean Oceans' },
  { key: 'beacon', icon: 'school', defaultLabel: 'Beacon Youth' },
]

const LEDGER_ROWS = [
  {
    initials: 'CW',
    nameKey: 'landing.showcase.row1Name',
    defaultName: 'Catherine Wright',
    detailKey: 'landing.showcase.row1Detail',
    defaultDetail: 'Major Gift • Direct ACH • Dec 28, 2024',
    amount: '$5,000.00',
    statusKey: 'landing.showcase.row1Status',
    defaultStatus: 'Receipt Dispatched',
  },
  {
    initials: 'HL',
    nameKey: 'landing.showcase.row2Name',
    defaultName: 'Dr. Harrison Lee',
    detailKey: 'landing.showcase.row2Detail',
    defaultDetail: 'Monthly Sustainer (12/12) • Stripe • Dec 24, 2024',
    amount: '$250.00',
    statusKey: 'landing.showcase.row2Status',
    defaultStatus: 'Annual Statement Sent',
  },
  {
    initials: 'MS',
    nameKey: 'landing.showcase.row3Name',
    defaultName: 'Margaret Sterling',
    detailKey: 'landing.showcase.row3Detail',
    defaultDetail: 'Endowment Memorial • Check #2041 • Dec 19, 2024',
    amount: '$500.00',
    statusKey: 'landing.showcase.row3Status',
    defaultStatus: 'Receipt Dispatched',
  },
  {
    initials: 'AS',
    nameKey: 'landing.showcase.row4Name',
    defaultName: 'Amara & Kaelen Scott',
    detailKey: 'landing.showcase.row4Detail',
    defaultDetail: 'General Operating • Apple Pay • Dec 15, 2024',
    amount: '$125.00',
    statusKey: 'landing.showcase.row4Status',
    defaultStatus: 'Delivered',
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const serif = { fontFamily: 'var(--font-headline)' }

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
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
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
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.transition('colors'),
                  cm.shadow('sm'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/pricing"
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.pricingLink', {}, { defaultValue: 'Pricing' })}
                </Link>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign In' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 2 }),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('lg'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.transition('colors'),
                    cm.shadow('sm'),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Start Free Trial' })}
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
        {/* Hero — centered serif display with trust pill and proof ribbon. */}
        <section
          className={cm.cn(
            cm.sp('pt', 16),
            cm.sp('pb', 20),
            cm.sp('px', 6),
            cm.position('relative'),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.position('relative'),
              cm.textAlign('center'),
            )}
          >
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.sp('mb', 8),
                cm.roundedFull,
                cm.mxAuto,
                cm.display('inline-flex'),
                cm.bgColor('surface-container'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(2),
                  cm.h(2),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.animation('pulse'),
                )}
                aria-hidden="true"
              />
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('primary-dark'),
                )}
              >
                {t(
                  'landing.eyebrow',
                  {},
                  { defaultValue: 'Purpose-built for 501(c)(3) nonprofits & charities' },
                )}
              </span>
            </span>
            <h1
              className={cm.cn(
                cm.sp('mb', 6),
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.fontWeight('medium'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
                cm.textColor('on-surface'),
                cm.maxW('4xl'),
                cm.sp('mx', 'auto'),
              )}
              style={serif}
            >
              {t(
                'landing.heroTitle',
                {},
                {
                  defaultValue:
                    'Cultivate deeper donor relationships. Automate every year-end receipt.',
                },
              )}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mb', 10),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.heroSubtitle',
                { appName: APP_NAME },
                {
                  defaultValue:
                    '{{appName}} unites donor CRM, recurring gift management, and one-click IRS-compliant tax receipting into one calm, delightful platform.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' }),
                cm.sp('mb', 16),
                cm.flexDirection('col'),
                cm.when({ from: 'sm' }).flexDirection('row'),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.sp('px', 6),
                  cm.sp('py', 4),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('md'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.heroCta', {}, { defaultValue: 'Start Free Trial (No credit card)' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  check_circle
                </span>
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.sp('px', 6),
                  cm.sp('py', 4),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 60),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.textColor('primary'))}
                  aria-hidden="true"
                >
                  play_circle
                </span>
                {t('landing.watchDemo', {}, { defaultValue: 'Watch 3-Min Interactive Demo' })}
              </Link>
            </div>
            {/* Trust ribbon */}
            <div
              className={cm.cn(
                cm.sp('pt', 8),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant', undefined, 40),
                cm.maxW('5xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.sp('mb', 6),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.trustLine',
                  {},
                  {
                    defaultValue:
                      'Trusted by 1,800+ mission-driven organizations raising over $140M annually',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.grid({ gap: 'md' }),
                  cm.gridColumns(2),
                  cm.when({ from: 'md' }).gridColumns(5),
                  cm.alignItems('center'),
                  cm.opacity(75),
                  cm.grayscale(),
                )}
              >
                {PROOF.map((p) => (
                  <div
                    key={p.key}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor('primary'),
                        cm.textSize('lg'),
                      )}
                      aria-hidden="true"
                    >
                      {p.icon}
                    </span>
                    {t(`landing.proof.${p.key}`, {}, { defaultValue: p.defaultLabel })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Live app showcase — browser mockup of the year-end ledger. */}
        <section className={cm.cn(cm.sp('px', 6), cm.sp('pb', 24))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto)}>
            <div
              className={cm.cn(
                cm.bgColor('surface'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 60),
                cm.shadow('xl'),
                cm.overflow('hidden'),
              )}
            >
              {/* Browser mockup bar */}
              <div
                className={cm.cn(
                  cm.bgColor('surface-container-low'),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 60),
                  cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.minW(0))}>
                  <span
                    className={cm.cn(
                      cm.w(3),
                      cm.h(3),
                      cm.cornerRadius('full'),
                      cm.bgColor('outline-variant', 60),
                    )}
                    aria-hidden="true"
                  />
                  <span
                    className={cm.cn(
                      cm.w(3),
                      cm.h(3),
                      cm.cornerRadius('full'),
                      cm.bgColor('outline-variant', 60),
                    )}
                    aria-hidden="true"
                  />
                  <span
                    className={cm.cn(
                      cm.w(3),
                      cm.h(3),
                      cm.cornerRadius('full'),
                      cm.bgColor('outline-variant', 60),
                    )}
                    aria-hidden="true"
                  />
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 2 }),
                      cm.textSize('xs'),
                      cm.sp('ml', 2),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.cornerRadius('default'),
                      cm.bgColor('surface'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 60),
                      cm.textColor('on-surface-variant'),
                      cm.textTruncate,
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xs'))} aria-hidden="true">
                      lock
                    </span>
                    <span className={cm.textTruncate}>
                      {t(
                        'landing.showcase.url',
                        { appName: APP_NAME.toLowerCase() },
                        { defaultValue: 'app.{{appName}}.org/dashboard/annual-ledger-2024' },
                      )}
                    </span>
                  </span>
                </div>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('medium'),
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.cornerRadius('default'),
                    cm.bgColor('surface-container'),
                    cm.textColor('primary'),
                    cm.whiteSpace('nowrap'),
                    cm.display('hidden'),
                    cm.when({ from: 'sm' }).display('inline-block'),
                  )}
                >
                  {t('landing.showcase.mode', {}, { defaultValue: 'Annual Tax Season Mode' })}
                </span>
              </div>

              <div className={cm.cn(cm.sp('p', 6), cm.when({ from: 'lg' }).sp('p', 8))}>
                {/* Metric cards */}
                <div
                  className={cm.cn(
                    cm.grid({ gap: 'md' }),
                    cm.gridColumns(1),
                    cm.when({ from: 'sm' }).gridColumns(2),
                    cm.when({ from: 'lg' }).gridColumns(4),
                    cm.sp('mb', 8),
                  )}
                >
                  {[
                    {
                      labelKey: 'landing.showcase.metric1Label',
                      defaultLabel: 'Total Contributions (YTD)',
                      value: '$1,428,950',
                      deltaKey: 'landing.showcase.metric1Delta',
                      defaultDelta: '+18.4%',
                      noteKey: 'landing.showcase.metric1Note',
                      defaultNote: 'vs. previous calendar year',
                      valueTone: cm.textColor('on-surface'),
                      deltaTone: cm.textColor('primary'),
                    },
                    {
                      labelKey: 'landing.showcase.metric2Label',
                      defaultLabel: 'Active Donors',
                      value: '3,842',
                      deltaKey: 'landing.showcase.metric2Delta',
                      defaultDelta: '92% retention',
                      noteKey: 'landing.showcase.metric2Note',
                      defaultNote: '1,120 monthly sustainer pledges',
                      valueTone: cm.textColor('on-surface'),
                      deltaTone: cm.textColor('primary'),
                    },
                    {
                      labelKey: 'landing.showcase.metric3Label',
                      defaultLabel: 'Year-End Receipts Dispatched',
                      value: '3,810',
                      deltaKey: 'landing.showcase.metric3Delta',
                      defaultDelta: '/ 3,842',
                      noteKey: '',
                      defaultNote: '',
                      valueTone: cm.textColor('primary'),
                      deltaTone: cm.textColor('on-surface-variant'),
                    },
                    {
                      labelKey: 'landing.showcase.metric4Label',
                      defaultLabel: 'Average Gift Size',
                      value: '$372.00',
                      deltaKey: 'landing.showcase.metric4Delta',
                      defaultDelta: '+$44.50',
                      noteKey: 'landing.showcase.metric4Note',
                      defaultNote: 'IRS 170(f)(8) sub-totaled',
                      valueTone: cm.textColor('on-surface'),
                      deltaTone: cm.textColor('warning'),
                    },
                  ].map((m) => (
                    <div
                      key={m.labelKey}
                      className={cm.cn(
                        cm.sp('p', 4),
                        cm.cornerRadius('lg'),
                        cm.bgColor('surface'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 60),
                      )}
                    >
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.sp('mb', 1),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t(m.labelKey, {}, { defaultValue: m.defaultLabel })}
                      </p>
                      <div className={cm.cn(cm.flex({ align: 'baseline', gap: 2 }))}>
                        <span
                          className={cm.cn(
                            cm.textSize('2xl'),
                            cm.fontWeight('semibold'),
                            m.valueTone,
                          )}
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {m.value}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            m.deltaTone,
                          )}
                        >
                          {t(m.deltaKey, {}, { defaultValue: m.defaultDelta })}
                        </span>
                      </div>
                      {m.noteKey ? (
                        <p
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.sp('mt', 1),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t(m.noteKey, {}, { defaultValue: m.defaultNote })}
                        </p>
                      ) : (
                        <div
                          className={cm.cn(
                            cm.w('full'),
                            cm.bgColor('surface-container'),
                            cm.h(1.5),
                            cm.cornerRadius('full'),
                            cm.sp('mt', 2),
                            cm.overflow('hidden'),
                          )}
                        >
                          <div
                            className={cm.cn(
                              cm.bgColor('primary'),
                              cm.h('full'),
                              cm.cornerRadius('full'),
                            )}
                            style={{ width: '99.2%' }}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Split view: ledger + receipt sheet */}
                <div
                  className={cm.cn(
                    cm.grid({ gap: 'lg' }),
                    cm.gridColumns(1),
                    cm.when({ from: 'lg' }).gridColumns(12),
                  )}
                >
                  {/* Verified gift ledger */}
                  <div
                    className={cm.cn(
                      cm.when({ from: 'lg' }).columnSpan(7),
                      cm.bgColor('surface'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 60),
                      cm.sp('p', 5),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                        cm.sp('mb', 4),
                        cm.sp('pb', 3),
                        cm.borderWidth(undefined, 'bottom'),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.flexWrap('wrap'),
                      )}
                    >
                      <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textColor('primary'),
                            cm.textSize('xl'),
                          )}
                          aria-hidden="true"
                        >
                          receipt_long
                        </span>
                        <h3
                          className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}
                          style={serif}
                        >
                          {t(
                            'landing.showcase.ledgerTitle',
                            {},
                            { defaultValue: 'Verified Gift Ledger' },
                          )}
                        </h3>
                      </div>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {t(
                          'landing.showcase.ledgerSync',
                          {},
                          { defaultValue: 'Real-Time Bank & Stripe Sync' },
                        )}
                      </span>
                    </div>
                    <div className={cm.cn(cm.stack(3))}>
                      {LEDGER_ROWS.map((row) => (
                        <div
                          key={row.initials}
                          className={cm.cn(
                            cm.sp('p', 3),
                            cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                            cm.cornerRadius('default'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant', undefined, 40),
                            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                            cm.transition('colors'),
                          )}
                        >
                          <div
                            className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}
                          >
                            <span
                              className={cm.cn(
                                cm.flex({ align: 'center', justify: 'center' }),
                                cm.textSize('xs'),
                                cm.fontWeight('bold'),
                                cm.w(9),
                                cm.h(9),
                                cm.cornerRadius('full'),
                                cm.bgColor('surface-container'),
                                cm.textColor('primary'),
                                cm.flexShrink(0),
                              )}
                              aria-hidden="true"
                            >
                              {row.initials}
                            </span>
                            <div className={cm.minW(0)}>
                              <p
                                className={cm.cn(
                                  cm.textSize('sm'),
                                  cm.fontWeight('semibold'),
                                  cm.textTruncate,
                                )}
                              >
                                {t(row.nameKey, {}, { defaultValue: row.defaultName })}
                              </p>
                              <p
                                className={cm.cn(
                                  cm.textSize('xs'),
                                  cm.textColor('on-surface-variant'),
                                  cm.textTruncate,
                                )}
                              >
                                {t(row.detailKey, {}, { defaultValue: row.defaultDetail })}
                              </p>
                            </div>
                          </div>
                          <div className={cm.cn(cm.textAlign('right'), cm.flexShrink(0))}>
                            <p
                              className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}
                              style={{ fontVariantNumeric: 'tabular-nums' }}
                            >
                              {row.amount}
                            </p>
                            <span
                              className={cm.cn(
                                cm.sp('px', 2),
                                cm.sp('py', 1),
                                cm.textSize('xs'),
                                cm.fontWeight('bold'),
                                cm.display('inline-block'),
                                cm.cornerRadius('default'),
                                cm.textTransform('uppercase'),
                                cm.letterSpacing('wider'),
                                cm.bgColor('surface-container-low'),
                                cm.textColor('primary'),
                              )}
                            >
                              {t(row.statusKey, {}, { defaultValue: row.defaultStatus })}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div
                      className={cm.cn(
                        cm.sp('mt', 4),
                        cm.sp('pt', 3),
                        cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                        cm.textSize('xs'),
                        cm.borderWidth(undefined, 'top'),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.flexWrap('wrap'),
                      )}
                    >
                      <span className={cm.textColor('on-surface-variant')}>
                        {t(
                          'landing.showcase.ledgerCount',
                          {},
                          { defaultValue: 'Showing 4 of 3,842 records in active fiscal year' },
                        )}
                      </span>
                      <Link
                        to="/dashboard"
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 2 }),
                          cm.fontWeight('semibold'),
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                        )}
                      >
                        {t(
                          'landing.showcase.openLedger',
                          {},
                          { defaultValue: 'Open Full Master Ledger' },
                        )}
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('xs'))}
                          aria-hidden="true"
                        >
                          chevron_right
                        </span>
                      </Link>
                    </div>
                  </div>

                  {/* Tax receipt sheet */}
                  <div
                    className={cm.cn(
                      cm.when({ from: 'lg' }).columnSpan(5),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.justifyContent('between'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.position('relative'),
                        cm.overflow('hidden'),
                        cm.bgColor('surface'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 60),
                        cm.cornerRadius('lg'),
                        cm.sp('p', 5),
                        cm.shadow('sm'),
                      )}
                    >
                      {/* Watermark emblem */}
                      <span
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('right', -6),
                          cm.offset('bottom', -6),
                          cm.opacity(5),
                          cm.pointerEvents('none'),
                          cm.textColor('primary'),
                        )}
                        aria-hidden="true"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '160px' }}>
                          verified
                        </span>
                      </span>
                      <div
                        className={cm.cn(
                          cm.position('relative'),
                          cm.sp('pb', 3),
                          cm.sp('mb', 4),
                          cm.borderWidth(undefined, 'bottom'),
                          cm.borderColor('primary', undefined, 30),
                        )}
                      >
                        <div
                          className={cm.cn(
                            cm.flex({ align: 'start', justify: 'between', gap: 'sm' }),
                            cm.flexWrap('wrap'),
                          )}
                        >
                          <div>
                            <h4
                              className={cm.cn(
                                cm.textSize('base'),
                                cm.fontWeight('bold'),
                                cm.textColor('primary'),
                              )}
                              style={serif}
                            >
                              {t(
                                'landing.showcase.orgName',
                                { appName: APP_NAME },
                                { defaultValue: '{{appName}} Foundation' },
                              )}
                            </h4>
                            <p
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.textColor('on-surface-variant'),
                              )}
                            >
                              {t(
                                'landing.showcase.ein',
                                {},
                                { defaultValue: 'EIN: 84-1928374 • 501(c)(3) Public Charity' },
                              )}
                            </p>
                          </div>
                          <div className={cm.textAlign('right')}>
                            <span
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.fontWeight('bold'),
                                cm.sp('px', 2),
                                cm.sp('py', 1),
                                cm.display('inline-block'),
                                cm.cornerRadius('default'),
                                cm.textTransform('uppercase'),
                                cm.bgColor('surface-container'),
                                cm.textColor('primary'),
                              )}
                            >
                              {t(
                                'landing.showcase.irsSection',
                                {},
                                { defaultValue: 'IRS Sec. 170(f)(8)' },
                              )}
                            </span>
                            <p
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.sp('mt', 1),
                                cm.textColor('on-surface-variant'),
                              )}
                            >
                              {t(
                                'landing.showcase.docId',
                                {},
                                { defaultValue: 'Doc ID: #REC-2024-8821' },
                              )}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className={cm.cn(cm.sp('mb', 4), cm.position('relative'))}>
                        <p
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('wider'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t(
                            'landing.showcase.statementTo',
                            {},
                            { defaultValue: 'Donor Statement To' },
                          )}
                        </p>
                        <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                          {t(
                            'landing.showcase.donorName',
                            {},
                            { defaultValue: 'Catherine Wright' },
                          )}
                        </p>
                        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                          {t(
                            'landing.showcase.donorAddress',
                            {},
                            { defaultValue: '424 Commonwealth Ave, Boston, MA 02215' },
                          )}
                        </p>
                      </div>
                      <div
                        className={cm.cn(
                          cm.stack(2),
                          cm.sp('py', 3),
                          cm.sp('mb', 4),
                          cm.textSize('xs'),
                          cm.borderWidth(undefined, 'y'),
                          cm.borderColor('outline-variant', undefined, 60),
                        )}
                      >
                        {[
                          {
                            k: 'landing.showcase.line1',
                            dk: '2024 Cumulative Contributions:',
                            v: '$5,000.00',
                            tone: cm.textColor('on-surface'),
                          },
                          {
                            k: 'landing.showcase.line2',
                            dk: 'Value of Goods or Services Provided:',
                            v: '$0.00',
                            tone: cm.textColor('on-surface'),
                          },
                        ].map((line) => (
                          <div
                            key={line.k}
                            className={cm.cn(cm.flex({ justify: 'between', gap: 'sm' }))}
                          >
                            <span className={cm.textColor('on-surface-variant')}>
                              {t(line.k, {}, { defaultValue: line.dk })}
                            </span>
                            <span
                              className={cm.cn(cm.fontWeight('semibold'), line.tone)}
                              style={{ fontVariantNumeric: 'tabular-nums' }}
                            >
                              {line.v}
                            </span>
                          </div>
                        ))}
                        <div
                          className={cm.cn(
                            cm.flex({ justify: 'between', gap: 'sm' }),
                            cm.textColor('primary'),
                            cm.fontWeight('semibold'),
                          )}
                        >
                          <span>
                            {t(
                              'landing.showcase.line3',
                              {},
                              { defaultValue: 'Total Net Eligible Tax Deduction:' },
                            )}
                          </span>
                          <span
                            className={cm.fontWeight('bold')}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            $5,000.00
                          </span>
                        </div>
                      </div>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.lineHeight('relaxed'),
                          cm.textColor('on-surface-variant'),
                          cm.italic,
                          cm.sp('mb', 4),
                        )}
                      >
                        {t(
                          'landing.showcase.disclaimer',
                          {},
                          {
                            defaultValue:
                              '"No goods or services were provided in exchange for this contribution other than intangible religious or charitable benefits."',
                          },
                        )}
                      </p>
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'end', justify: 'between', gap: 'sm' }),
                          cm.sp('pt', 2),
                          cm.borderWidth(undefined, 'top'),
                          cm.borderStyle('dashed'),
                          cm.borderColor('outline-variant', undefined, 60),
                        )}
                      >
                        <div>
                          <div
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.italic,
                              cm.textColor('primary'),
                              cm.fontWeight('semibold'),
                            )}
                            style={serif}
                          >
                            {t(
                              'landing.showcase.signatory',
                              {},
                              { defaultValue: 'Julian Morales' },
                            )}
                          </div>
                          <p
                            className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                          >
                            {t(
                              'landing.showcase.signatoryTitle',
                              {},
                              { defaultValue: 'Treasurer & CFO, Board of Directors' },
                            )}
                          </p>
                        </div>
                        <span
                          className={cm.cn(
                            cm.flex({ align: 'center', gap: 2 }),
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.sp('px', 2),
                            cm.sp('py', 1),
                            cm.textTransform('uppercase'),
                            cm.bgColor('surface-container'),
                            cm.textColor('primary'),
                            cm.cornerRadius('default'),
                          )}
                        >
                          <span
                            className={cm.cn(cm.iconGlyphFont, cm.textSize('xs'))}
                            aria-hidden="true"
                          >
                            done_all
                          </span>
                          {t(
                            'landing.showcase.certified',
                            {},
                            { defaultValue: 'Digitally Certified' },
                          )}
                        </span>
                      </div>
                    </div>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                        cm.sp('mt', 4),
                        cm.flexWrap('wrap'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {t(
                          'landing.showcase.templateNote',
                          {},
                          { defaultValue: 'Dynamic template updates automatically' },
                        )}
                      </span>
                      <span
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 2 }),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.cornerRadius('default'),
                          cm.bgColor('primary'),
                          cm.textColor('on-primary'),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                          aria-hidden="true"
                        >
                          picture_as_pdf
                        </span>
                        {t(
                          'landing.showcase.downloadPdf',
                          {},
                          { defaultValue: 'Download Sample PDF' },
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section
          className={cm.cn(
            cm.bgColor('surface-container-low', 60),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.sp('py', 20),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <div
              className={cm.cn(
                cm.textAlign('center'),
                cm.maxW('3xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 16),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('primary'),
                )}
              >
                {t(
                  'landing.featuresEyebrow',
                  {},
                  { defaultValue: 'Built Specifically For Development Directors' },
                )}
              </p>
              <h2
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.sp('mb', 4),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('medium'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
                style={serif}
              >
                {t(
                  'landing.featuresHeading',
                  {},
                  {
                    defaultValue:
                      'Everything your stewardship workflow needs. Nothing bloated or distracting.',
                  },
                )}
              </h2>
              <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
                {t(
                  'landing.featuresSubtitle',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'Ditch generic small-business accounting and bulky legacy CRMs. {{appName}} provides an integrated suite fine-tuned for modern donors.',
                  },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
              )}
            >
              {FEATURES.map((f) => (
                <div
                  key={f.key}
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.bgColor('surface'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 60),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.transition('shadow'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.sp('mb', 6),
                      cm.w(12),
                      cm.h(12),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container'),
                      cm.textColor('primary'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
                      aria-hidden="true"
                    >
                      {f.icon}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.sp('mb', 3))}
                    style={serif}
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
          </div>
        </section>

        {/* The January Rescue System — 3-step year-end workflow. */}
        <section className={cm.cn(cm.bgColor('surface'), cm.sp('py', 20), cm.sp('px', 6))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto)}>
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
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('primary'),
                )}
              >
                {t('landing.rescueEyebrow', {}, { defaultValue: 'The January Rescue System' })}
              </p>
              <h2
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.sp('mb', 4),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('medium'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
                style={serif}
              >
                {t(
                  'landing.rescueHeading',
                  {},
                  {
                    defaultValue: 'Turn your hardest month of the year into a 15-minute victory.',
                  },
                )}
              </h2>
              <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
                {t(
                  'landing.rescueSubtitle',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'Nonprofit leaders routinely lose weeks each January manually cross-checking spreadsheets, mailing paper receipts, and fielding frantic donor calls. With {{appName}}, year-end receipting is completely automated.',
                  },
                )}
              </p>
            </div>
            <ol
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {STEPS.map((s, i) => (
                <li
                  key={s.key}
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.bgColor('surface-container-low', 60),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 60),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('mb', 5))}>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(10),
                        cm.h(10),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.fontWeight('bold'),
                        cm.flexShrink(0),
                      )}
                      aria-hidden="true"
                    >
                      {i + 1}
                    </span>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(10),
                        cm.h(10),
                        cm.cornerRadius('lg'),
                        cm.bgColor('surface-container'),
                        cm.textColor('primary'),
                        cm.flexShrink(0),
                      )}
                      aria-hidden="true"
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>{s.icon}</span>
                    </span>
                  </div>
                  <h3
                    className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.sp('mb', 3))}
                    style={serif}
                  >
                    {t(`landing.step.${s.key}.title`, {}, { defaultValue: s.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(`landing.step.${s.key}.body`, {}, { defaultValue: s.defaultBody })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 2 }),
                      cm.sp('mt', 4),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textColor('primary'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                      check_circle
                    </span>
                    {t(`landing.step.${s.key}.note`, {}, { defaultValue: s.defaultNote })}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Voices of stewardship — testimonials. */}
        <section
          className={cm.cn(
            cm.bgColor('surface-container-low', 60),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.sp('py', 20),
            cm.sp('px', 6),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto)}>
            <h2
              className={cm.cn(
                cm.sp('mb', 12),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('medium'),
                cm.letterSpacing('tight'),
                cm.textAlign('center'),
                cm.textColor('on-surface'),
              )}
              style={serif}
            >
              {t(
                'landing.testimonialsHeading',
                {},
                { defaultValue: 'Trusted by nonprofit leaders doing life-changing work.' },
              )}
            </h2>
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {TESTIMONIALS.map((q) => (
                <figure
                  key={q.key}
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'md' }),
                    cm.sp('p', 8),
                    cm.bgColor('surface'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 60),
                    cm.shadow('sm'),
                  )}
                >
                  <span
                    className={cm.flex({ gap: 1 })}
                    aria-label={t(
                      'landing.testimonials.fiveStars',
                      {},
                      { defaultValue: 'Rated five out of five stars' },
                    )}
                  >
                    {Array.from({ length: 5 }).map((_, i) => (
                      <span
                        key={i}
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textColor('warning'),
                          cm.textSize('base'),
                        )}
                        style={{ fontVariationSettings: "'FILL' 1" }}
                        aria-hidden="true"
                      >
                        star
                      </span>
                    ))}
                  </span>
                  <blockquote
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.lineHeight('relaxed'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(q.quoteKey, {}, { defaultValue: q.defaultQuote })}
                  </blockquote>
                  <figcaption
                    className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mt', 2))}
                  >
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.w(9),
                        cm.h(9),
                        cm.cornerRadius('full'),
                        cm.bgColor('surface-container'),
                        cm.textColor('primary'),
                        cm.flexShrink(0),
                      )}
                      aria-hidden="true"
                    >
                      {q.initials}
                    </span>
                    <span>
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.display('block'),
                        )}
                      >
                        {t(q.nameKey, {}, { defaultValue: q.defaultName })}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {t(q.titleKey, {}, { defaultValue: q.defaultTitle })}
                      </span>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing teaser — three tiers, one link to the full page. */}
        <section className={cm.cn(cm.bgColor('surface'), cm.sp('py', 20), cm.sp('px', 6))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto)}>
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
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('primary'),
                )}
              >
                {t('landing.pricingEyebrow', {}, { defaultValue: 'Transparent & Predictable' })}
              </p>
              <h2
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.sp('mb', 4),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('medium'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
                style={serif}
              >
                {t(
                  'landing.pricingTeaserHeading',
                  {},
                  { defaultValue: 'Simple pricing designed to scale with your mission.' },
                )}
              </h2>
              <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
                {t(
                  'landing.pricingTeaserSubtitle',
                  {},
                  {
                    defaultValue:
                      'No percentage penalty fees on your hard-earned donations. No surprise contact tiers.',
                  },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {TIERS.map((tier) => (
                <div
                  key={tier.key}
                  className={cm.cn(
                    cm.flex({ direction: 'col' }),
                    cm.sp('p', 8),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 60),
                    cm.bgColor('surface'),
                    cm.shadow('sm'),
                  )}
                >
                  <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))} style={serif}>
                    {t(`landing.tier.${tier.key}.name`, {}, { defaultValue: tier.defaultName })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mb', 4),
                    )}
                  >
                    {t(
                      `landing.tier.${tier.key}.audience`,
                      {},
                      { defaultValue: tier.defaultAudience },
                    )}
                  </p>
                  <p className={cm.cn(cm.sp('mb', 6))}>
                    <span className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
                      {tier.price}
                    </span>
                    <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {' '}
                      {t('landing.tier.perMonth', {}, { defaultValue: '/ month billed annually' })}
                    </span>
                  </p>
                  <ul className={cm.cn(cm.stack(2), cm.flex1, cm.sp('mb', 6))}>
                    {tier.defaultFeatures.map((f) => (
                      <li
                        key={f}
                        className={cm.cn(
                          cm.flex({ align: 'start', gap: 2 }),
                          cm.textSize('sm'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textColor('primary'),
                            cm.textSize('base'),
                          )}
                          aria-hidden="true"
                        >
                          check
                        </span>
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/signup"
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textCenter,
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 60),
                      cm.textColor('primary'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('landing.tier.cta', {}, { defaultValue: 'Start Free 14-Day Trial' })}
                  </Link>
                </div>
              ))}
            </div>
            <p className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t(
                  'landing.pricingTeaserLink',
                  {},
                  { defaultValue: 'Compare every plan feature →' },
                )}
              </Link>
            </p>
          </div>
        </section>

        {/* CTA banner */}
        <section
          className={cm.cn(
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.sp('py', 20),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.textAlign('center'),
              cm.position('relative'),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.sp('mb', 6),
                cm.w(14),
                cm.h(14),
                cm.cornerRadius('xl'),
                cm.bgColor('surface', 15),
                cm.sp('mx', 'auto'),
              )}
              aria-hidden="true"
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                favorite
              </span>
            </div>
            <h2
              className={cm.cn(
                cm.sp('mb', 4),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('medium'),
                cm.letterSpacing('tight'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
              )}
              style={serif}
            >
              {t(
                'landing.ctaHeading',
                {},
                { defaultValue: 'Never spend another January buried in tax spreadsheets.' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mb', 8),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
                cm.opacity(90),
              )}
            >
              {t(
                'landing.ctaBody',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'Join over 1,800 nonprofits building deeper donor trust with {{appName}}. Your first 14 days are completely free.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' }),
                cm.flexDirection('col'),
                cm.when({ from: 'sm' }).flexDirection('row'),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface'),
                  cm.textColor('primary'),
                  cm.shadow('lg'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.ctaPrimary', {}, { defaultValue: 'Start Free Trial' })}
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface', 10),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 30),
                  cm.when({ on: 'hover' }).bgColor('surface', 20),
                  cm.transition('colors'),
                )}
              >
                {t('landing.ctaSecondary', {}, { defaultValue: 'Book a 1-on-1 Walkthrough' })}
              </Link>
            </div>
            <p className={cm.cn(cm.textSize('xs'), cm.sp('mt', 6), cm.opacity(80))}>
              {t(
                'landing.ctaFinePrint',
                {},
                {
                  defaultValue:
                    'No credit card required • Instant setup in under 5 minutes • Export data anytime',
                },
              )}
            </p>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.sp('py', 8),
          cm.textAlign('center'),
          cm.textSize('sm'),
          cm.bgColor('surface'),
          cm.textColor('on-surface-variant'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
        )}
      >
        <p>
          {t(
            'common.copyrightBuiltWithMolecule',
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

export default Landing
