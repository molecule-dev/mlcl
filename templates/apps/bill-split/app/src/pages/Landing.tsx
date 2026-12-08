import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

/* Stitch's four value cards — titles match the design verbatim. The mini
 * visuals below are keyed by index and pair 1:1 with these cards. */
const FEATURES = [
  {
    key: 'minimizer',
    icon: 'insights',
    get tileClass() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--color-secondary-container' }, 40),
        getClassMap().textColor('primary'),
      )
    },
    defaultTitle: 'Smart Debt Minimizer',
    defaultBody:
      'Equal, exact amounts, or weighted shares — {{app}} collapses every messy cross-debt into the fewest transfers, computed to the cent.',
  },
  {
    key: 'receipt',
    icon: 'document_scanner',
    get tileClass() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--color-primary' }, 10),
        getClassMap().textColor('primary'),
      )
    },
    defaultTitle: 'Receipt Scan & Auto-Split',
    defaultBody:
      'Snap the receipt and {{app}} reads the line items, pro-rates tax and tip, and splits each share automatically.',
  },
  {
    key: 'nudges',
    icon: 'notifications',
    get tileClass() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--color-tertiary' }, 10),
        getClassMap().textColor('tertiary'),
      )
    },
    defaultTitle: 'Zero Awkward Conversations',
    defaultBody:
      'Polite automated nudges chase the balance for you — warm, low-pressure reminders instead of group-text standoffs.',
  },
  {
    key: 'currency',
    icon: 'currency_exchange',
    get tileClass() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--color-secondary-fixed-dim' }, 30),
        getClassMap().textColor('on-secondary-fixed'),
      )
    },
    defaultTitle: 'Multi-Currency & Offline Ready',
    defaultBody:
      'Log expenses in any currency and settle in your own — 0% FX markup, and everything works offline until you reconnect.',
  },
] as const

/* Stitch "How Evenly Works" — the three-step onboarding strip. */
const HOW_IT_WORKS = [
  {
    icon: 'group_add',
    title: 'Create your circle',
    body: 'Spin up a group for the cabin trip, the flat share, or the weekly dinner club — invites take one tap.',
  },
  {
    icon: 'receipt_long',
    title: 'Drop in expenses as you go',
    body: 'Add what was paid the moment it happens — equal, exact, or weighted splits, in any currency.',
  },
  {
    icon: 'handshake',
    title: 'Settle in a single tap',
    body: 'The Smart Debt Minimizer reduces everyone’s IOUs to the fewest direct transfers and settles them in one tap.',
  },
] as const

/* Stitch "Dinner splits without the awkward side-eye." mockup — an
 * itemized restaurant receipt the Smart Debt Minimizer has already divided. */
const DINNER_ITEMS = [
  { label: 'Truffle pasta', amount: '$32.00' },
  { label: 'Share plates · 4 kinds', amount: '$58.00' },
  { label: 'Wine (2 bottles)', amount: '$76.00' },
  { label: 'Tax (8.875%) & tip (20%)', amount: '$29.53' },
] as const

/* Stitch hero mockup — "Lake Tahoe Weekend Cabin" expense stream. */
const MOCK_EXPENSES = [
  {
    icon: 'cottage',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--color-tertiary-fixed' }, 50),
        getClassMap().textColor('tertiary'),
      )
    },
    name: 'Airbnb 3 Nights',
    pill: 'Receipt verified',
    paidBy: 'Sam',
    note: 'Split equally across 5',
    amount: '$1,200.00',
    perShare: '$240.00 / person',
  },
  {
    icon: 'shopping_basket',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--color-secondary-container' }, 50),
        getClassMap().textColor('secondary'),
      )
    },
    name: 'Costco Groceries & BBQ',
    pill: 'Itemized split',
    paidBy: 'Maya',
    note: 'Maya, Leo, Sam, Dev',
    amount: '$410.00',
    perShare: 'Custom shares',
  },
  {
    icon: 'local_gas_station',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container-high'),
        getClassMap().textColor('on-surface-variant'),
      )
    },
    name: 'Gas & Bay Bridge Tolls',
    pill: null,
    paidBy: 'Sam',
    note: 'Split by carpool riders (4)',
    amount: '$230.00',
    perShare: '$57.50 / rider',
  },
] as const

/* Stitch "Smart Debt Minimizer" settlement rows. */
const MOCK_SETTLEMENTS = [
  { from: 'CK', fromName: 'Clara', to: 'Sam', amount: '$184.00', rail: 'Venmo' },
  { from: 'DP', fromName: 'Dev', to: 'Sam', amount: '$184.00', rail: 'Cash App' },
  { from: 'DP', fromName: 'Dev', to: 'Maya', amount: '$92.00', rail: 'Zelle' },
] as const

/* Stitch social-proof scenario chips. */
const SCENARIOS = [
  { icon: 'home', label: 'Rent & Flatmate Utilities' },
  { icon: 'flight_takeoff', label: 'Road Trips & Flights' },
  { icon: 'favorite', label: 'Couples & Date Nights' },
  { icon: 'celebration', label: 'Bachelor & Bachelorette Parties' },
  { icon: 'restaurant', label: 'Weekly Dinner Clubs' },
] as const

/* Stitch testimonials — "Loved by roommates, couples & trip organizers". */
const TESTIMONIALS = [
  {
    name: 'Elena Rostova',
    initials: 'ER',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-fixed'),
        getClassMap().textColor('on-primary-fixed'),
      )
    },
    role: 'Flatmates of 4 · Chicago',
    quote:
      'Our rent-and-utilities group text went from 40 messages a month to zero. The nudges are so polite nobody minds them.',
  },
  {
    name: 'Marcus Vance',
    initials: 'MV',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary-fixed'),
        getClassMap().textColor('on-secondary-fixed'),
      )
    },
    role: 'Trip organizer · Lake Tahoe',
    quote:
      'Ten of us, one ski cabin, fourteen expenses. The minimizer turned it into three transfers. I will never build a spreadsheet again.',
  },
  {
    name: 'Chloe & Jordan',
    initials: 'CJ',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-fixed'),
        getClassMap().textColor('on-tertiary-fixed'),
      )
    },
    role: 'Couple · 12 shared trips',
    quote:
      'We split everything with weighted shares so Jordan covers the ski passes and I cover dinners. It just… always adds up.',
  },
] as const

const REASSURANCES = [
  { icon: 'check', label: 'Free forever for friends' },
  { icon: 'credit_card_off', label: 'No credit card required' },
  { icon: 'lock', label: 'Bank-level 256-bit encryption' },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      data-mol-id="page-landing"
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.bgColor('surface-container-lowest', 90),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('[1200px]'),
            cm.sp('px', 6),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.h(20),
            cm.sp('mx', 'auto'),
            cm.w('full'),
          )}
        >
          <BrandWordmark size="lg" />
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor({ var: '--color-primary-hover' }),
                  cm.shadow('sm'),
                  cm.transition('colors'),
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
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor({ var: '--color-primary-hover' }),
                    cm.shadow('sm'),
                    cm.transition('colors'),
                  )}
                >
                  {t('common.startFree', {}, { defaultValue: 'Get Started Free' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — Stitch centers everything over the subtle grid + glows */}
        <section
          className={cm.cn(cm.position('relative'), cm.overflow('hidden'), 'bg-grid-subtle')}
        >
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 0),
              cm.offset('left', '1/2'),
              cm.translateX('-1/2'),
              cm.w({ px: 700 }),
              cm.h({ px: 320 }),
              cm.bgColor({ var: '--color-secondary-container' }, 20),
              cm.blur({ px: 100 }),
              cm.cornerRadius('full'),
              cm.pointerEvents('none'),
            )}
          />
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 36),
              cm.offset('right', 10),
              cm.w({ px: 380 }),
              cm.h({ px: 380 }),
              cm.bgColor({ var: '--color-tertiary-fixed' }, 30),
              cm.blur({ px: 90 }),
              cm.cornerRadius('full'),
              cm.pointerEvents('none'),
            )}
          />
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.maxW('[1200px]'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center' }),
                cm.textAlign('center'),
                cm.maxW('3xl'),
                cm.sp('mx', 'auto'),
                cm.sp('pt', 12),
                cm.sp('pb', 16),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 4),
                  cm.sp('py', 1.5),
                  cm.sp('mb', 6),
                  cm.alignSelf('center'),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 50),
                  cm.textColor('primary'),
                  cm.shadow('sm'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  auto_awesome
                </span>
                <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}>
                  {t(
                    'landing.badge',
                    {},
                    { defaultValue: 'Smarter group expenses · Zero math required' },
                  )}
                </span>
              </div>
              <h1
                className={cm.cn(
                  cm.display('hidden'),
                  cm.when({ from: 'md' }).display('block'),
                  cm.textSize('5xl'),
                  cm.when({ from: 'lg' }).textSize('6xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-background'),
                  cm.sp('mb', 6),
                  cm.lineHeight({ ratio: 1.1 }),
                )}
              >
                {t('landing.heroTitle', {}, { defaultValue: 'Shared costs, settled simply.' })}
              </h1>
              <h1
                className={cm.cn(
                  cm.display('block'),
                  cm.hiddenFrom('md'),
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-background'),
                  cm.sp('mb', 6),
                  cm.lineHeight({ ratio: 1.15 }),
                )}
              >
                {t('landing.heroTitle', {}, { defaultValue: 'Shared costs, settled simply.' })}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('2xl'),
                  cm.sp('mb', 8),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.heroSubtitle',
                  { app: APP_NAME },
                  {
                    defaultValue:
                      'Tired of chaotic spreadsheets and awkward "who owes what" group texts? {{app}} tracks shared expenses for roommates, trips, and dinners — minimizing transactions so everyone settles up in one tap.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 4, wrap: 'wrap' }),
                  cm.sp('mb', 8),
                  cm.justifyContent('center'),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                )}
              >
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontWeight('semibold'),
                    cm.flex({ align: 'center', gap: 2 }),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('lg'),
                    cm.shadowColor('primary', 20),
                    cm.when({ on: 'hover' }).bgColor({ var: '--color-primary-hover' }),
                    cm.transition('colors'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
                    bolt
                  </span>
                  {t('landing.ctaPrimary', {}, { defaultValue: 'Start Splitting Free' })}
                </Link>
                <a
                  href="#demo"
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 4),
                    cm.fontWeight('semibold'),
                    cm.flex({ align: 'center', gap: 2 }),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 60),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).borderColor('outline'),
                    cm.shadow('sm'),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'), cm.textColor('primary'))}
                    aria-hidden="true"
                  >
                    play_circle
                  </span>
                  {t('landing.ctaSecondary', {}, { defaultValue: 'Explore Live Demo' })}
                </a>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2, wrap: 'wrap' }),
                  cm.justifyContent('center'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span className={cm.flex({ gap: 0.5 })} aria-hidden="true">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span
                      key={i}
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('base'),
                        cm.textColor('amber-500'),
                      )}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      star
                    </span>
                  ))}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  4.9/5
                </span>
                <span className={cm.textSize('xs')}>
                  {t(
                    'landing.trustRating',
                    {},
                    { defaultValue: 'from 140,000+ flatmates and travelers' },
                  )}
                </span>
                <span
                  className={cm.cn(
                    cm.textColor('outline-variant'),
                    cm.display('hidden'),
                    cm.when({ from: 'sm' }).display('inline'),
                  )}
                  aria-hidden="true"
                >
                  •
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('primary'),
                  )}
                >
                  {t('landing.trustFree', {}, { defaultValue: 'Free forever for personal groups' })}
                </span>
              </div>
            </div>

            {/* Hero interactive preview card */}
            <HeroPreviewCard cm={cm} t={t} />
          </div>
        </section>

        {/* Social proof — Stitch's scenario strip */}
        <section
          className={cm.cn(
            cm.sp('py', 8),
            cm.bgColor('surface-container-low'),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 30),
          )}
        >
          <div className={cm.cn(cm.maxW('[1200px]'), cm.sp('mx', 'auto'), cm.sp('px', 6))}>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', wrap: 'wrap' }),
                cm.flexDirection('col'),
                cm.when({ from: 'md' }).flexDirection('row'),
                cm.gap(6),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface-variant'),
                  cm.textAlign('center'),
                  cm.when({ from: 'md' }).textAlign('left'),
                )}
              >
                {t(
                  'landing.scenariosLabel',
                  {},
                  { defaultValue: 'Trusted daily for every shared life scenario' },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', wrap: 'wrap', gap: 2.5 }),
                  cm.justifyContent('center'),
                  cm.when({ from: 'md' }).justifyContent('end'),
                )}
              >
                {SCENARIOS.map((s) => (
                  <span
                    key={s.icon}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 1.5 }),
                      cm.sp('px', 4),
                      cm.sp('py', 1.5),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-container-lowest'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.textColor('on-surface'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('lg'),
                        cm.textColor('primary'),
                      )}
                      aria-hidden="true"
                    >
                      {s.icon}
                    </span>
                    {t(`landing.scenario.${s.icon}`, {}, { defaultValue: s.label })}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.bgColor('surface'),
            cm.maxW('[1200px]'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.sp('py', 24),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
              cm.textAlign('center'),
              cm.sp('mb', 16),
              cm.flex({ direction: 'col', gap: 3 }),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('primary'),
              )}
            >
              {t(
                'landing.featuresEyebrow',
                {},
                { defaultValue: 'Fintech precision with zero friction' },
              )}
            </span>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'landing.featuresHeading',
                { app: APP_NAME },
                { defaultValue: 'Why groups prefer {{app}} over spreadsheets' },
              )}
            </h2>
            <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
              {t(
                'landing.featuresSubheading',
                {},
                {
                  defaultValue:
                    'Built specifically for humans sharing life together. No complex ledger jargon, no endless back-and-forth messaging.',
                },
              )}
            </p>
          </div>
          {/* Bento grid — Stitch's 2×2 value cards */}
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.gap(8),
            )}
          >
            {FEATURES.map((f, i) => (
              <article
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.flex({ direction: 'col', justify: 'between' }),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('shadow'),
                )}
              >
                <div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(12),
                      cm.h(12),
                      cm.cornerRadius('xl'),
                      cm.sp('mb', 6),
                      f.tileClass,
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
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                      cm.sp('mb', 3),
                    )}
                  >
                    {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mb', 6),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(
                      `landing.feature.${f.key}.body`,
                      { app: APP_NAME },
                      { defaultValue: f.defaultBody },
                    )}
                  </p>
                </div>
                {/* Mini visual — Stitch pairs every card with a small diagram */}
                <div
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    i === 0 ? '' : cm.flex({ align: 'center', justify: 'between', gap: 2 }),
                  )}
                  aria-hidden="true"
                >
                  {i === 0 && (
                    <>
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'between' }),
                          cm.textSize('xs'),
                          cm.sp('mb', 2),
                        )}
                      >
                        <span className={cm.cn(cm.textColor('error'), cm.fontWeight('medium'))}>
                          {t(
                            'landing.mini.standard',
                            {},
                            { defaultValue: 'Standard App (12 Transfers)' },
                          )}
                        </span>
                        <span className={cm.cn(cm.textColor('primary'), cm.fontWeight('bold'))}>
                          {t(
                            'landing.mini.app',
                            { app: APP_NAME },
                            { defaultValue: '{{app}} (2 Transfers)' },
                          )}
                        </span>
                      </div>
                      <div
                        className={cm.cn(
                          cm.w('full'),
                          cm.bgColor('surface-container-highest'),
                          cm.cornerRadius('full'),
                          cm.h(3),
                          cm.display('flex'),
                          cm.overflow('hidden'),
                        )}
                      >
                        <div
                          className={cm.cn(
                            cm.bgColor('error', 70),
                            cm.h('full'),
                            cm.w({ percent: 85 }),
                          )}
                        />
                        <div
                          className={cm.cn(
                            cm.bgColor('primary'),
                            cm.h('full'),
                            cm.w({ percent: 15 }),
                          )}
                        />
                      </div>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('outline-variant'),
                          cm.sp('mt', 2),
                          cm.textAlign('right'),
                        )}
                      >
                        {t(
                          'landing.mini.reduction',
                          {},
                          { defaultValue: '83% reduction in payment notifications' },
                        )}
                      </p>
                    </>
                  )}
                  {i === 1 && (
                    <>
                      <span className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                          aria-hidden="true"
                        >
                          document_scanner
                        </span>
                        <span>
                          <span
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.fontWeight('semibold'),
                              cm.textColor('on-surface'),
                              cm.display('block'),
                            )}
                          >
                            {t(
                              'landing.mini.receipt',
                              {},
                              { defaultValue: 'Truffle Pasta & Cocktails' },
                            )}
                          </span>
                          <span className={cm.cn(cm.textSize('xs'), cm.textColor('outline'))}>
                            {t(
                              'landing.mini.receiptNote',
                              {},
                              { defaultValue: 'Tax (8.875%) & Tip (20%) auto-pro-rated' },
                            )}
                          </span>
                        </span>
                      </span>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2.5),
                          cm.sp('py', 1),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.cornerRadius('full'),
                          cm.bgColor({ var: '--color-secondary-container' }, 50),
                          cm.textColor('primary'),
                        )}
                      >
                        {t('landing.mini.scanned', {}, { defaultValue: 'Scanned' })}
                      </span>
                    </>
                  )}
                  {i === 2 && (
                    <>
                      <span className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
                        <span
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.h(8),
                            cm.w(8),
                            cm.cornerRadius('full'),
                            cm.bgColor('surface'),
                            cm.textColor('primary'),
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                          )}
                          aria-hidden="true"
                        >
                          🔔
                        </span>
                        <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface'))}>
                          {t(
                            'landing.mini.reminder',
                            {},
                            {
                              defaultValue:
                                '"Hey! Sam settled the WiFi bill ($45). Settle when free ✨"',
                            },
                          )}
                        </span>
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.textColor('primary'),
                          cm.whiteSpace('nowrap'),
                        )}
                      >
                        {t('landing.mini.oneTap', {}, { defaultValue: '1-Tap Settle' })}
                      </span>
                    </>
                  )}
                  {i === 3 && (
                    <>
                      <span
                        className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.textSize('xs'))}
                      >
                        <span
                          className={cm.cn(
                            cm.sp('px', 2),
                            cm.sp('py', 0.5),
                            cm.bgColor('surface-container-lowest'),
                            cm.cornerRadius('default'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant', undefined, 30),
                            cm.textColor('on-surface'),
                          )}
                        >
                          ¥18,400 JPY
                        </span>
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textColor('primary'),
                            cm.textSize('sm'),
                          )}
                          aria-hidden="true"
                        >
                          sync_alt
                        </span>
                        <span
                          className={cm.cn(
                            cm.sp('px', 2),
                            cm.sp('py', 0.5),
                            cm.bgColor('surface-container-lowest'),
                            cm.cornerRadius('default'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant', undefined, 30),
                            cm.textColor('on-surface'),
                          )}
                        >
                          $121.50 USD
                        </span>
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.textColor('primary'),
                        )}
                      >
                        {t('landing.mini.fx', {}, { defaultValue: '0% FX Markup' })}
                      </span>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* How it works — Stitch's three-step strip */}
        <section
          id="how-it-works"
          data-mol-id="landing-how-it-works"
          className={cm.cn(
            cm.bgColor('surface-container-low'),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 30),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('[1200px]'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.sp('py', 24),
            )}
          >
            <div
              className={cm.cn(
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.textAlign('center'),
                cm.sp('mb', 16),
                cm.flex({ direction: 'col', gap: 3 }),
              )}
            >
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('primary'),
                )}
              >
                {t(
                  'landing.howEyebrow',
                  {},
                  { defaultValue: 'From the bill to settled in three steps' },
                )}
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.howHeading', { app: APP_NAME }, { defaultValue: 'How {{app}} Works' })}
              </h2>
            </div>
            <ol
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(8),
              )}
            >
              {HOW_IT_WORKS.map((step, i) => (
                <li
                  key={step.title}
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.flex({ direction: 'col', gap: 4 }),
                    cm.position('relative'),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.shadow('sm'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(12),
                      cm.h(12),
                      cm.cornerRadius('xl'),
                      cm.bgColor({ var: '--color-primary' }, 10),
                      cm.textColor('primary'),
                    )}
                    aria-hidden="true"
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>{step.icon}</span>
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textColor('outline-variant'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    aria-hidden="true"
                  >
                    {t('landing.howStepLabel', { step: i + 1 }, { defaultValue: 'Step {{step}}' })}
                  </span>
                  <h3
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(`landing.howStep.${i + 1}.title`, {}, { defaultValue: step.title })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(`landing.howStep.${i + 1}.body`, {}, { defaultValue: step.body })}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Dinner scenario — Stitch's itemized-receipt mockup */}
        <section
          data-mol-id="landing-dinner"
          className={cm.cn(
            cm.bgColor('surface'),
            cm.maxW('[1200px]'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.sp('py', 24),
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.gap(12),
              cm.alignItems('center'),
            )}
          >
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 4 }))}>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 4),
                  cm.sp('py', 1.5),
                  cm.alignSelf('start'),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 50),
                  cm.textColor('primary'),
                  cm.shadow('sm'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  restaurant
                </span>
                <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}>
                  {t('landing.dinner.pill', {}, { defaultValue: 'The Friday-night scenario' })}
                </span>
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'landing.dinner.heading',
                  {},
                  { defaultValue: 'Dinner splits without the awkward side-eye.' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.dinner.body',
                  { app: APP_NAME },
                  {
                    defaultValue:
                      'One person pays, everyone else opens the app. {{app}} itemizes the receipt, prorates the tax and tip, and hands back exactly what each person owes — no mental math, no "just round it" losses.',
                  },
                )}
              </p>
              <ul className={cm.cn(cm.stack(2), cm.sp('mt', 2))}>
                {['itemizedReceipt', 'fairTipSplit', 'oneTapRail'].map((row, i) => (
                  <li key={row} className={cm.flex({ align: 'center', gap: 2 })}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('lg'),
                        cm.textColor('primary'),
                      )}
                      aria-hidden="true"
                    >
                      check_circle
                    </span>
                    <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
                      {t(
                        `landing.dinner.point.${row}`,
                        {},
                        {
                          defaultValue: [
                            'Every line item visible to the whole table',
                            'Tip split fairly across whoever dined',
                            'Payback links for Venmo, Cash App & Zelle',
                          ][i],
                        },
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            {/* Itemized receipt mockup card */}
            <div
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.shadow('xl'),
              )}
              aria-hidden="true"
            >
              <div className={cm.flex({ align: 'center', justify: 'between', gap: 2 })}>
                <h3
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('landing.dinner.receiptTitle', {}, { defaultValue: 'Osteria Morini Dinner' })}
                </h3>
                <span
                  className={cm.cn(
                    cm.sp('px', 2.5),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('full'),
                    cm.bgColor({ var: '--color-secondary-container' }, 50),
                    cm.textColor('primary'),
                  )}
                >
                  {t('landing.dinner.autoSplit', {}, { defaultValue: 'Auto-split' })}
                </span>
              </div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mt', 1),
                )}
              >
                {t(
                  'landing.dinner.receiptMeta',
                  {},
                  { defaultValue: '6 people · Friday 8:12 PM · Scanned receipt' },
                )}
              </p>
              <ul
                className={cm.cn(
                  cm.stack(2),
                  cm.sp('mt', 4),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.sp('pt', 4),
                )}
              >
                {DINNER_ITEMS.map((item) => (
                  <li
                    key={item.label}
                    className={cm.flex({ align: 'center', justify: 'between', gap: 2 })}
                  >
                    <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {t(`landing.dinner.item.${item.label}`, {}, { defaultValue: item.label })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface'),
                        cm.tabularNumbers,
                      )}
                    >
                      {item.amount}
                    </span>
                  </li>
                ))}
              </ul>
              <div
                className={cm.flex({ align: 'center', justify: 'between' })}
                data-mol-id="landing-dinner-total"
              >
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('landing.dinner.perPerson', {}, { defaultValue: '$32.59 / person' })}
                </span>
                <span
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('sm'),
                  )}
                >
                  {t('landing.dinner.settled', {}, { defaultValue: 'Settled in one tap' })}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Testimonials — Stitch's social-proof cards */}
        <section
          data-mol-id="landing-testimonials"
          className={cm.cn(
            cm.bgColor('surface-container-low'),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 30),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('[1200px]'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.sp('py', 24),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.textAlign('center'),
                cm.maxW('3xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.testimonials.heading',
                {},
                { defaultValue: 'Loved by roommates, couples & trip organizers' },
              )}
            </h2>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(8),
                cm.sp('mt', 16),
              )}
            >
              {TESTIMONIALS.map((review) => (
                <figure
                  key={review.name}
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.flex({ direction: 'col', gap: 4 }),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.shadow('sm'),
                  )}
                >
                  <span className={cm.flex({ gap: 0.5 })} aria-hidden="true">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <span
                        key={i}
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('base'),
                          cm.textColor('amber-500'),
                        )}
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        star
                      </span>
                    ))}
                  </span>
                  <blockquote
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.textColor('on-surface'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    “
                    {t(
                      `landing.testimonial.${review.name}.quote`,
                      {},
                      { defaultValue: review.quote },
                    )}
                    ”
                  </blockquote>
                  <figcaption
                    className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.sp('mt', 2))}
                  >
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.h(10),
                        cm.w(10),
                        cm.cornerRadius('full'),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        review.tile,
                      )}
                      aria-hidden="true"
                    >
                      {review.initials}
                    </span>
                    <span>
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.textColor('on-surface'),
                          cm.display('block'),
                        )}
                      >
                        {t(
                          `landing.testimonial.${review.name}.name`,
                          {},
                          { defaultValue: review.name },
                        )}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {t(
                          `landing.testimonial.${review.name}.role`,
                          {},
                          { defaultValue: review.role },
                        )}
                      </span>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* High-conversion CTA banner — Stitch's gradient rounded-3xl block */}
        <section
          className={cm.cn(
            cm.bgColor('surface'),
            cm.maxW('[1200px]'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.sp('py', 20),
          )}
        >
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.cornerRadius('3xl'),
              cm.overflow('hidden'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo({ var: '--color-surface-tint' }),
              cm.textColor('on-primary'),
              cm.shadow('2xl'),
              cm.textAlign('center'),
              cm.sp('p', 8),
              cm.when({ from: 'md' }).sp('p', 16),
            )}
          >
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', -20),
                cm.offset('bottom', -20),
                cm.w(80),
                cm.h(80),
                cm.bgColor({ var: '--color-secondary-container' }, 20),
                cm.cornerRadius('full'),
                cm.blur('3xl'),
                cm.pointerEvents('none'),
              )}
            />
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', -20),
                cm.offset('top', -20),
                cm.w(80),
                cm.h(80),
                cm.bgColor('white', 10),
                cm.cornerRadius('full'),
                cm.blur('3xl'),
                cm.pointerEvents('none'),
              )}
            />
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.alignItems('center'),
              )}
            >
              <span
                className={cm.cn(
                  cm.display('inline-block'),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.bgColor('secondary-container'),
                  cm.textColor('on-secondary-container'),
                  cm.cornerRadius('full'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 6),
                )}
              >
                {t('landing.ctaPill', {}, { defaultValue: 'Zero Fees for Personal Groups' })}
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.sp('mb', 4),
                )}
              >
                {t(
                  'landing.ctaHeading',
                  {},
                  { defaultValue: 'Never argue about the dinner bill again.' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.textColor('on-primary-container'),
                  cm.sp('mb', 8),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.ctaBody',
                  { app: APP_NAME },
                  {
                    defaultValue:
                      'Join over 140,000 roommates, vacationers, and friends who have simplified group expenses with {{app}}.',
                  },
                )}
              </p>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('on-primary'),
                  cm.textColor('primary'),
                  cm.shadow('lg'),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                  cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                  cm.transition('transform'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                )}
              >
                {t('common.startFree', {}, { defaultValue: 'Get Started Free' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
              <div
                className={cm.cn(
                  cm.flex({ wrap: 'wrap', justify: 'center', gap: 6 }),
                  cm.textColor('on-primary-container'),
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                  cm.sp('mt', 8),
                )}
              >
                {REASSURANCES.map((r) => (
                  <span key={r.icon} className={cm.flex({ align: 'center', gap: 1.5 })}>
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                      {r.icon}
                    </span>
                    {t(`landing.reassurance.${r.icon}`, {}, { defaultValue: r.label })}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.bgColor('surface-container-low'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('[1200px]'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.flex({ direction: 'col', gap: 12 }),
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(12),
              cm.gap(10),
            )}
          >
            <div className={cm.cn(cm.when({ from: 'md' }).columnSpan(5), cm.stack(4))}>
              <BrandWordmark as="span" size="sm" footer />
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('sm'),
                )}
              >
                {t(
                  'landing.footerTagline',
                  { tagline: APP_TAGLINE, appName: APP_NAME },
                  {
                    defaultValue:
                      'Shared costs, settled simply. The modern social expense tracker built for roommates, travel groups, and dinners.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.textSize('xs'),
                  cm.textColor('primary'),
                  cm.fontWeight('medium'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.h(2),
                    cm.w(2),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.animation('pulse'),
                  )}
                  aria-hidden="true"
                />
                {t('landing.footerStatus', {}, { defaultValue: 'All systems operational' })}
              </div>
            </div>
            <div className={cm.cn(cm.when({ from: 'md' }).columnSpan(4), cm.stack(3))}>
              <h4
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.footerProduct', {}, { defaultValue: 'Product' })}
              </h4>
              <ul className={cm.cn(cm.stack(2.5), cm.textSize('sm'))}>
                <li>
                  <a
                    href="#demo"
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('landing.ctaSecondary', {}, { defaultValue: 'Explore Live Demo' })}
                  </a>
                </li>
                <li>
                  <Link
                    to="/signup"
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('common.startFree', {}, { defaultValue: 'Get Started Free' })}
                  </Link>
                </li>
              </ul>
            </div>
            <div className={cm.cn(cm.when({ from: 'md' }).columnSpan(3), cm.stack(3))}>
              <h4
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.footerLegal', {}, { defaultValue: 'Legal' })}
              </h4>
              <ul className={cm.cn(cm.stack(2.5), cm.textSize('sm'))}>
                <li>
                  <Link
                    to="/about"
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('nav.about', {}, { defaultValue: 'About' })}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/privacy"
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('nav.privacy', {}, { defaultValue: 'Privacy Policy' })}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/terms"
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('nav.terms', {}, { defaultValue: 'Terms of Service' })}
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.sp('pt', 8),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 30),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'sm' }).flexDirection('row'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
              cm.gap(4),
            )}
          >
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'landing.copyright',
                { year: new Date().getFullYear(), app: APP_NAME },
                { defaultValue: '© {{year}} {{app}}. All rights reserved.' },
              )}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('outline'))}>
              {t(
                'landing.footerCrafted',
                {},
                { defaultValue: 'Crafted with precision for frictionless sharing' },
              )}
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}

type ClassMap = ReturnType<typeof getClassMap>
type Translate = ReturnType<typeof useTranslation>['t']

/**
 * Hero interactive preview card — the Stitch "Lake Tahoe Weekend Cabin"
 * mockup: expense stream on the left, Smart Debt Minimizer on the right.
 * Entirely presentational; anchors the hero the way the design does.
 */
function HeroPreviewCard({ cm, t }: { cm: ClassMap; t: Translate }) {
  return (
    <div
      id="demo"
      className={cm.cn(
        cm.position('relative'),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
        cm.shadow('2xl'),
        cm.backdropBlur('xl'),
        cm.sp('p', 4),
        cm.when({ from: 'md' }).sp('p', 8),
        cm.maxW('5xl'),
        cm.sp('mx', 'auto'),
        cm.sp('mb', 20),
      )}
    >
      {/* Mockup top bar */}
      <div
        className={cm.cn(
          cm.flex({ justify: 'between' }),
          cm.flexDirection('col'),
          cm.when({ from: 'md' }).flexDirection('row'),
          cm.when({ from: 'md' }).alignItems('center'),
          cm.gap(4),
          cm.sp('pb', 6),
          cm.sp('mb', 6),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 20),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 3 })}>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(12),
              cm.w(12),
              cm.cornerRadius('xl'),
              cm.bgColor({ var: '--color-secondary-container' }, 40),
              cm.textColor('secondary'),
              cm.borderWidth(),
              cm.borderColor('secondary-container'),
            )}
            aria-hidden="true"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>cabin</span>
          </span>
          <div className={cm.stack(1)}>
            <div className={cm.flex({ align: 'center', gap: 2 })}>
              <h2 className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                {t('landing.demo.tripName', {}, { defaultValue: 'Lake Tahoe Weekend Cabin' })}
              </h2>
              <span
                className={cm.cn(
                  cm.sp('px', 2.5),
                  cm.sp('py', 0.5),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.bgColor('secondary-container'),
                  cm.textColor('on-secondary-container'),
                )}
              >
                {t('landing.demo.activeTrip', {}, { defaultValue: 'Active Trip' })}
              </span>
            </div>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'landing.demo.tripMeta',
                {},
                { defaultValue: '5 members · Organized by Sam M. · Oct 18–21' },
              )}
            </p>
          </div>
        </div>
        <div className={cm.flex({ align: 'center', gap: 6 })}>
          <div className={cm.textAlign('right')}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('outline'),
                cm.display('block'),
              )}
            >
              {t('landing.demo.totalLabel', {}, { defaultValue: 'Total Group Spend' })}
            </span>
            <span
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.textColor('on-surface'),
              )}
            >
              $1,840.00
            </span>
          </div>
          <span
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('flex'),
              cm.alignItems('center'),
              cm.gap(1.5),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('lg'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.fontWeight('semibold'),
              cm.transition('all'),
              cm.shadow('sm'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              add
            </span>
            {t('landing.demo.addCost', {}, { defaultValue: 'Add Cost' })}
          </span>
        </div>
      </div>

      {/* 2-column mockup grid */}
      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(6),
          cm.alignItems('start'),
        )}
      >
        {/* Expense stream */}
        <div className={cm.when({ from: 'lg' }).columnSpan(7)}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('px', 1),
              cm.sp('mb', 3),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('outline'),
              )}
            >
              {t('landing.demo.activityLabel', {}, { defaultValue: 'Live Expense Activity' })}
            </span>
            <span
              className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'), cm.textColor('primary'))}
            >
              {t('landing.demo.verified', {}, { defaultValue: '3 of 3 verified' })}
            </span>
          </div>
          <div className={cm.stack(3)}>
            {MOCK_EXPENSES.map((e) => (
              <div
                key={e.name}
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.flex({ align: 'center', justify: 'between', gap: 4 }),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                )}
              >
                <div className={cm.flex({ align: 'center', gap: 4 })}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(10),
                      cm.w(10),
                      cm.cornerRadius('lg'),
                      cm.flexShrink(0),
                      e.tile,
                    )}
                    aria-hidden="true"
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>{e.icon}</span>
                  </span>
                  <div>
                    <div
                      className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.flexWrap('wrap'))}
                    >
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {t(`landing.demo.expense.${e.name}`, {}, { defaultValue: e.name })}
                      </span>
                      {e.pill && (
                        <span
                          className={cm.cn(
                            cm.sp('px', 2),
                            cm.sp('py', 0.5),
                            cm.textSize('xs'),
                            cm.fontWeight('medium'),
                            cm.cornerRadius('full'),
                            cm.bgColor('surface-container-high'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {e.pill}
                        </span>
                      )}
                    </div>
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'landing.demo.paidBy',
                        { name: e.paidBy },
                        { defaultValue: 'Paid by {{name}}' },
                      )}{' '}
                      · {e.note}
                    </p>
                  </div>
                </div>
                <div className={cm.cn(cm.textAlign('right'), cm.flexShrink(0))}>
                  <span
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                      cm.display('block'),
                    )}
                  >
                    {e.amount}
                  </span>
                  <span className={cm.cn(cm.textSize('xs'), cm.textColor('outline'))}>
                    {e.perShare}
                  </span>
                </div>
              </div>
            ))}
          </div>
          {/* Avatar cluster */}
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('pt', 2),
              cm.sp('px', 2),
            )}
          >
            <div className={cm.cn(cm.flex({ align: 'center' }), cm.spaceBetween(-2, 'horizontal'))}>
              {['SM', 'ML', 'LT', 'CK', 'DP'].map((initials, i) => (
                <span
                  key={initials}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(8),
                    cm.w(8),
                    cm.cornerRadius('full'),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.ring(2),
                    cm.ringColor('surface-container-lowest'),
                    AVATAR_TILES[i % AVATAR_TILES.length](),
                  )}
                  aria-hidden="true"
                >
                  {initials}
                </span>
              ))}
            </div>
            <span className={cm.cn(cm.textSize('sm'), cm.textColor('outline'))}>
              {t('landing.demo.synced', {}, { defaultValue: '5 balances synced live' })}
            </span>
          </div>
        </div>

        {/* Smart Debt Minimizer */}
        <div
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(5),
            cm.cornerRadius('xl'),
            cm.gradientDirection('b'),
            cm.gradientFrom('surface-container-low'),
            cm.gradientTo('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.sp('p', 5),
            cm.shadow('sm'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.sp('mb', 3))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.h(7),
                cm.w(7),
                cm.cornerRadius('full'),
                cm.bgColor({ var: '--color-primary' }, 10),
                cm.textColor('primary'),
              )}
              aria-hidden="true"
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>insights</span>
            </span>
            <h3 className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
              {t('landing.demo.minimizerTitle', {}, { defaultValue: 'Smart Debt Minimizer' })}
            </h3>
          </div>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mb', 4))}
          >
            {t(
              'landing.demo.minimizerBody',
              {},
              {
                defaultValue: '10 messy transfers condensed into just 3 direct settlements:',
              },
            )}
          </p>
          <div className={cm.stack(2.5)}>
            {MOCK_SETTLEMENTS.map((s) => (
              <div
                key={`${s.from}-${s.to}-${s.amount}`}
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                )}
              >
                <span className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.textSize('xs'))}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(6),
                      cm.w(6),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-container-highest'),
                      cm.textColor('on-surface'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                    )}
                    aria-hidden="true"
                  >
                    {s.from}
                  </span>
                  <span className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('semibold'))}>
                    {s.fromName}
                  </span>
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.textSize('sm'))}
                    aria-hidden="true"
                  >
                    arrow_forward
                  </span>
                  <span className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('semibold'))}>
                    {s.to}
                  </span>
                </span>
                <span className={cm.flex({ align: 'center', gap: 2 })}>
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {s.amount}
                  </span>
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('default'),
                      cm.bgColor({ var: '--color-secondary-container' }, 40),
                      cm.textColor('primary'),
                    )}
                  >
                    {s.rail}
                  </span>
                </span>
              </div>
            ))}
          </div>
          <span
            className={cm.cn(
              cm.sp('py', 3),
              cm.sp('mt', 4),
              cm.flex({ align: 'center', justify: 'center', gap: 2 }),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.w('full'),
              cm.cornerRadius('lg'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.shadow('sm'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
              account_balance_wallet
            </span>
            {t('landing.demo.settleUp', {}, { defaultValue: 'Settle up with Venmo / Cash App' })}
          </span>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('outline'),
              cm.sp('mt', 2),
              cm.textAlign('center'),
            )}
          >
            {t(
              'landing.demo.settleNote',
              {},
              { defaultValue: 'No transaction fee · Direct app deep links' },
            )}
          </p>
        </div>
      </div>
    </div>
  )
}

/* Initials avatar tiles for the mockup avatar cluster. */
const AVATAR_TILES = [
  () =>
    getClassMap().cn(
      getClassMap().bgColor('primary-fixed'),
      getClassMap().textColor('on-primary-fixed'),
    ),
  () =>
    getClassMap().cn(
      getClassMap().bgColor('secondary-fixed'),
      getClassMap().textColor('on-secondary-fixed'),
    ),
  () =>
    getClassMap().cn(
      getClassMap().bgColor('tertiary-fixed'),
      getClassMap().textColor('on-tertiary-fixed'),
    ),
  () =>
    getClassMap().cn(
      getClassMap().bgColor('surface-container-highest'),
      getClassMap().textColor('on-surface'),
    ),
  () =>
    getClassMap().cn(getClassMap().bgColor('surface-dim'), getClassMap().textColor('on-surface')),
] as const

export default Landing
