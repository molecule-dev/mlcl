import { useState } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { LandingFooter, LandingNav } from '../components/SwitchboardLandingChrome.js'

/**
 * The Switchboard landing — rebuilt to carry every section of the Stitch
 * design (design-ai-hotel-receptionist-landing.html) in its order:
 * nav → hero + live-call console → operational economics → concierge
 * scenario showcase → PMS integrations → case-study band → comparison
 * ledger → live-demo band → full multi-column footer.
 *
 * The `.landing-scope` wrapper pins the design's ivory/ink/bronze palette +
 * serif display inside this subtree (see index.css). Spec-pinned copy (the
 * e2e contracts) is kept verbatim: the h1's "in the guest's own language",
 * the language-chip list label, both hero CTA labels, and the four platform
 * capability titles.
 */

const LANGUAGE_CHIPS = [
  'EN · English (Bespoke Luxury RP)',
  'FR · Français (Courtois & Chaleureux)',
  'DE · Deutsch (Präzise Gastfreundschaft)',
  'ES · Español (Cálido y Atento)',
  'JA · 日本語 (おもてなしの心)',
  'ZH · 中文 (温雅礼貌)',
] as const

const TRUST_SPECS = [
  {
    icon: 'bolt',
    key: 'latency',
    title: 'Sub-320ms',
    body: 'Conversational Latency',
  },
  {
    icon: 'sync_saved_locally',
    key: 'pms',
    title: 'Two-Way PMS Sync',
    body: 'Live Folio & Keycard Write',
  },
  {
    icon: 'verified_user',
    key: 'pci',
    title: 'PCI-DSS Level 1',
    body: 'Tokenized Card Security',
  },
] as const

const STATS = [
  {
    icon: 'phone_missed',
    key: 'missed',
    value: '42%',
    valueSuffix: '',
    tone: 'primary' as const,
    title: 'Direct Phone Calls Missed',
    body: 'Occurs during peak physical arrival hours (3:00–5:30 PM) and graveyard shifts (midnight–6:00 AM). When the line rings busy for 4 rings, luxury guests do not leave voicemails.',
    bench: 'BENCHMARK: 38-CALL DAILY INBOUND AVERAGE',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container'),
        getClassMap().textColor('primary'),
      )
    },
  },
  {
    icon: 'trending_down',
    key: 'leakage',
    value: '$18,400',
    valueSuffix: '',
    tone: 'secondary' as const,
    title: 'Monthly Direct Revenue Leakage',
    body: 'Unanswered callers immediately click over to Expedia or Booking.com, inflicting an automatic 18% to 22% OTA commission penalty—or choose a neighboring boutique hotel instead.',
    bench: 'ESTIMATED LEAKAGE PER 50-KEY PROPERTY',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary', 10),
        getClassMap().textColor('secondary'),
      )
    },
  },
  {
    icon: 'savings',
    key: 'payroll',
    value: '$62,000',
    valueSuffix: '/yr',
    tone: 'primary' as const,
    title: 'Night Auditor Payroll Recaptured',
    body: 'Recruiters know the overnight desk role has an 82% annual turnover rate. {{appName}} acts as the untiring, fluent night auditor, allowing daytime staff to thrive without graveyard burnout.',
    bench: 'ZERO NIGHT SHIFT TURNOVER OVERHEAD',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-container'),
        getClassMap().textColor('tertiary-fixed'),
      )
    },
  },
] as const

const SCENARIOS = [
  {
    icon: 'lock_clock',
    key: 'keycode',
    tag: 'Late Flight & Keyless Lockbox',
    num: '01',
    title: 'Autonomous Midnight Keycode Dispatch',
    body: 'Caller reports landed in Zurich 3 hours behind schedule. Switchboard references current room readiness in PMS, generates an encrypted Salto/Assa Abloy door PIN code, and sends driving directions straight to their phone via WhatsApp or SMS.',
    execution: [
      'Res: #ZH-4019 (Suite Bellevue)',
      'PIN Generated: 482910# (Valid 03:00 - 12:00)',
      'Valet Parking space #04 auto-reserved',
    ],
    footerLabel: 'Front desk intervention:',
    footerStat: '0 Seconds',
    get statTone() {
      return getClassMap().textColor('emerald-800')
    },
  },
  {
    icon: 'restaurant',
    key: 'breakfast',
    tag: 'Dietary Breakfast & Transfer',
    num: '02',
    title: 'Kitchen Notes & Private Car Dispatch',
    body: 'A guest traveling tomorrow morning calls to announce severe celiac disease and requests a Mercedes V-Class transfer at 07:15 AM. Switchboard updates guest preferences and dispatches the chauffeur schedule via email integration.',
    execution: [
      'Guest Profile: Tagged [Strict Celiac]',
      'Chef briefing notice generated for 06:30 AM',
      'Transfer voucher dispatched to partner fleet',
    ],
    footerLabel: 'PMS Folio add-on billed:',
    footerStat: '€140 Transfer Fee',
    get statTone() {
      return getClassMap().textColor('primary')
    },
  },
  {
    icon: 'edit_calendar',
    key: 'extension',
    tag: 'Stay Extension & Corp Code',
    num: '03',
    title: 'Dynamic Yield-Aware Stay Extension',
    body: 'A corporate guest staying at the hotel inquires if their room can be extended by two nights under their negotiated corporate rate. Switchboard checks category yield, validates corporate agreement limits, and updates checkout date in Mews.',
    execution: [
      'Stay modified: +2 nights in Room 208',
      'Corp negotiated rate applied ($310/nt)',
      'Direct confirmation PDF pushed via email',
    ],
    footerLabel: 'Direct commission saved:',
    footerStat: '$124 vs. OTA fee',
    get statTone() {
      return getClassMap().textColor('emerald-800')
    },
  },
] as const

/**
 * Platform capabilities — kept from the app's truthful product story (the
 * e2e suite pins these four titles), styled with the design's numbered-card
 * anatomy.
 */
const FEATURES = [
  {
    icon: 'translate',
    key: 'languageDetection',
    num: '01',
    title: 'Detects the caller\u2019s language',
    body: 'The agent hears the first sentence and answers in the caller\u2019s own language — six languages out of the box, configurable per line.',
  },
  {
    icon: 'event_available',
    key: 'booksRooms',
    num: '02',
    title: 'Books rooms on the call',
    body: 'Searches live availability, quotes the computed rate, and confirms the booking with a code — through the same rules as the front desk.',
  },
  {
    icon: 'dashboard',
    key: 'fullPms',
    num: '03',
    title: 'A real PMS behind it',
    body: 'Rooms, room types, rate plans with weekend and seasonal pricing, reservations with the full lifecycle, and guest profiles with stay history.',
  },
  {
    icon: 'support_agent',
    key: 'simulator',
    num: '04',
    title: 'Try it on the Call Simulator',
    body: 'Type what a caller would say and watch the agent detect the language, call its tools, and book the room — live, action by action.',
  },
] as const

const PROTOCOLS = [
  {
    icon: 'lock_reset',
    key: 'sip',
    title: 'Zero-Downtime SIP Cutover',
    body: 'Compatible with any PBX provider or cloud SIP trunk via simple conditional phone forwarding.',
  },
  {
    icon: 'credit_card',
    key: 'vault',
    title: 'Secure PCI-Compliant Card Vault',
    body: 'Voice payment capture securely tokenizes credit cards via Stripe Hospitality or Adyen without raw PAN exposure.',
  },
  {
    icon: 'tune',
    key: 'parity',
    title: 'Live Rate Parity Guard',
    body: 'Always reflects real-time rate restrictions, minimum length of stay (MLOS), and non-refundable tiers.',
  },
] as const

const CONNECTORS = [
  {
    key: 'mews',
    name: 'Mews',
    tag: 'Native API',
    body: 'Full 2-Way PMS & Kiosk sync with live folio updates.',
    badge: 'CONNECTOR CERTIFIED',
    highlight: true,
  },
  {
    key: 'cloudbeds',
    name: 'Cloudbeds',
    tag: 'Webhooks',
    body: 'Real-time room availability and payment gateway sync.',
    badge: 'CONNECTOR CERTIFIED',
    highlight: false,
  },
  {
    key: 'opera',
    name: 'Opera Cloud',
    tag: 'OHIP Level 2',
    body: 'Oracle Hospitality Integration Platform certified bridge.',
    badge: 'ORACLE INTEGRATED',
    highlight: false,
  },
  {
    key: 'apaleo',
    name: 'Apaleo',
    tag: 'Open API',
    body: 'Micro-stay and room inventory locks without latency.',
    badge: 'API NATIVE',
    highlight: false,
  },
  {
    key: 'guesty',
    name: 'Guesty',
    tag: 'Direct',
    body: 'Ideal for hybrid boutique hotels and aparthotel suites.',
    badge: 'HYBRID CERTIFIED',
    highlight: false,
  },
  {
    key: 'pbx',
    name: 'Hotel PBX',
    tag: 'SIP Trunk',
    body: 'Twilio, Grandstream, 3CX, Cisco, Mitel, and 8x8 trunks.',
    badge: 'UNIVERSAL SIP',
    highlight: false,
  },
] as const

const CASE_STUDY_PROOF = [
  {
    key: 'revenue',
    value: '+€14,800',
    get tone() {
      return getClassMap().textColor('primary')
    },
    body: 'Added Weekend Direct Booking Revenue',
  },
  {
    key: 'rings',
    value: '100%',
    get tone() {
      return getClassMap().textColor('secondary')
    },
    body: 'Calls Answered Within Two Rings',
  },
  {
    key: 'complaints',
    value: '0',
    get tone() {
      return getClassMap().textColor('emerald-800')
    },
    body: 'Guest Audio Complaints Across 1,420 Calls',
  },
] as const

const COMPARE_ROWS = [
  {
    key: 'capacity',
    dim: 'Simultaneous Call Capacity',
    desk: '1 call (puts 2nd on hold; drops 3rd)',
    auditor: '1 call (unattended while doing room audits)',
    sb: 'Unlimited concurrent calls, 0 hold time',
  },
  {
    key: 'languages',
    dim: 'Language Capabilities',
    desk: 'Local language + basic English',
    auditor: 'Local language + varying fluency',
    sb: '34 languages spoken fluently with zero accent lag',
  },
  {
    key: 'overnight',
    dim: '2:00 AM – 6:00 AM Direct Bookings',
    desk: 'Voicemail only (94% abandon rate)',
    auditor: 'Manual notepad notes prone to loss',
    sb: 'Direct 2-way PMS booking & payment card hold',
  },
  {
    key: 'cost',
    dim: 'Annual Operational Cost',
    desk: 'Existing payroll baseline',
    auditor: '$55,000 – $75,000/year salary + benefits',
    sb: 'Predictable flat monthly SaaS ($399/mo)',
  },
  {
    key: 'burnout',
    dim: 'Staff Burnout & Turnover',
    desk: 'High stress during afternoon key handovers',
    auditor: '82% annual overnight turnover rate',
    sb: '0% turnover. Front desk staff focus on present guests',
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [demoDispatched, setDemoDispatched] = useState(false)

  return (
    <div
      // .landing-scope pins the Stitch ivory/ink/bronze palette + serif
      // display inside this subtree so the landing matches the design in
      // both modes (see index.css).
      className={cm.cn(
        'landing-scope',
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.display('flex'),
        cm.flexDirection('col'),
      )}
    >
      <LandingNav />

      {/* ============================ HERO ============================ */}
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.sp('pt', 12),
          cm.sp('pb', 20),
          cm.when({ from: 'md' }).sp('pt', 20),
          cm.when({ from: 'md' }).sp('pb', 28),
          cm.overflow('hidden'),
          'lp-hairline-b',
        )}
        data-mol-id="landing-hero"
      >
        {/* Ambient glows */}
        <div
          className={cm.cn(
            'lp-glow-warm',
            cm.position('absolute'),
            cm.offset('top', 0),
            cm.offset('right', '1/4'),
            cm.w(96),
            cm.h(96),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
            cm.opacity(60),
            cm.pointerEvents('none'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.bgColor('surface-container'),
            cm.position('absolute'),
            cm.offset('bottom', -10),
            cm.offset('left', 10),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.blur('2xl'),
            cm.opacity(40),
            cm.pointerEvents('none'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 10),
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.gap(12),
            cm.when({ from: 'lg' }).gap(14),
            cm.alignItems('center'),
          )}
        >
          {/* Left: editorial headline + value prop */}
          <div
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(7),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(6),
            )}
          >
            {/* Eyebrow badge */}
            <div
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.alignSelf('start'),
                cm.bgColor('surface-container-low'),
                cm.sp('px', 3.5),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                'lp-hairline',
                cm.textColor('secondary'),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(1.5),
                  cm.h(1.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('secondary'),
                )}
                aria-hidden="true"
              />
              <span
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.fontWeight('semibold'),
                )}
              >
                {t(
                  'landing.hero.eyebrow',
                  {},
                  { defaultValue: 'Autonomous telephony · 30–120 room boutique properties' },
                )}
              </span>
            </div>

            <h1
              className={cm.cn(
                'lp-serif',
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.when({ from: 'md' }).lineHeight({ ratio: 1.15 }),
                cm.letterSpacing('tight'),
                cm.textColor('primary'),
                cm.fontWeight('normal'),
              )}
              data-mol-id="landing-headline"
            >
              {t(
                'landing.hero.heading',
                {},
                {
                  defaultValue:
                    'Every call answered — in the guest\u2019s own language, at any hour. ',
                },
              )}
              <em className={cm.cn(cm.italic, cm.textColor('secondary'))}>
                {t(
                  'landing.hero.accent',
                  {},
                  { defaultValue: 'Never miss a late-night reservation again.' },
                )}
              </em>
            </h1>

            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.when({ from: 'md' }).textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.hero.subheading',
                { appName: APP_NAME },
                {
                  defaultValue:
                    '{{appName}} is the autonomous night auditor and front desk co-pilot engineered for independent hoteliers: it picks up, detects the caller\u2019s language, answers in it, and books available rooms — zero dropped bookings at 3:00 PM or 2:00 AM.',
                },
              )}
            </p>

            {/* Dual CTA cluster */}
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.alignItems('center'),
                cm.gap(4),
                cm.sp('pt', 2),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="landing-cta-signup"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2.5),
                  cm.bgColor('primary'),
                  cm.textColor('surface'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.sp('px', 6),
                  cm.sp('py', 3.5),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-container'),
                  cm.transition('all'),
                  cm.duration(150),
                  cm.when({ on: 'active' }).scale(95),
                  cm.shadow('sm'),
                )}
              >
                <span
                  className={cm.cn(
                    'sb-icon',
                    cm.display('flex'),
                    cm.h(5),
                    cm.w(5),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined fill">phone_callback</span>
                </span>
                <span>
                  {t(
                    'landing.hero.ctaPrimary',
                    {},
                    { defaultValue: 'Start answering in 6 languages' },
                  )}
                </span>
              </Link>
              <Link
                to="/login"
                data-mol-id="landing-cta-login"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.bgColor('transparent'),
                  cm.textColor('primary'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.sp('px', 5),
                  cm.sp('py', 3.5),
                  cm.cornerRadius('lg'),
                  'lp-hairline',
                  cm.when({ on: 'hover' }).bgColor('secondary', 5),
                  cm.transition('all'),
                  cm.duration(150),
                  cm.when({ on: 'active' }).scale(95),
                )}
              >
                <span
                  className={cm.cn(
                    'sb-icon',
                    cm.display('flex'),
                    cm.h(4),
                    cm.w(4),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">login</span>
                </span>
                <span>
                  {t(
                    'landing.hero.ctaSecondary',
                    {},
                    { defaultValue: 'Sign in to the front desk' },
                  )}
                </span>
              </Link>
            </div>

            {/* Trust & architectural spec badges */}
            <div
              className={cm.cn(
                cm.sp('pt', 6),
                'lp-hairline-t',
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(3),
                cm.gap(4),
                cm.textColor('on-surface-variant'),
              )}
            >
              {TRUST_SPECS.map((spec) => (
                <div key={spec.key} className={cm.flex({ align: 'center', gap: 'sm' })}>
                  <span
                    className={cm.cn(
                      'sb-icon',
                      cm.display('flex'),
                      cm.h(5),
                      cm.w(5),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textColor('secondary'),
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">{spec.icon}</span>
                  </span>
                  <div>
                    <div
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.textColor('primary'),
                      )}
                    >
                      {t(`landing.trust.${spec.key}.title`, {}, { defaultValue: spec.title })}
                    </div>
                    <div className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(`landing.trust.${spec.key}.body`, {}, { defaultValue: spec.body })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: live telephony console card */}
          <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5))}>
            <div
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                'lp-hairline',
                cm.cornerRadius('xl'),
                cm.sp('p', 5),
                'lp-card-shadow',
                cm.position('relative'),
              )}
              data-mol-id="landing-console"
            >
              {/* Live status header */}
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                  cm.sp('pb', 4),
                  'lp-hairline-b',
                )}
              >
                <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                  <span
                    className={cm.cn(cm.position('relative'), cm.display('flex'), cm.h(3), cm.w(3))}
                    aria-hidden="true"
                  >
                    <span
                      className={cm.cn(
                        cm.animation('ping'),
                        cm.position('absolute'),
                        cm.display('inline-flex'),
                        cm.h('full'),
                        cm.w('full'),
                        cm.cornerRadius('full'),
                        cm.bgColor('emerald-400'),
                        cm.opacity(75),
                      )}
                    />
                    <span
                      className={cm.cn(
                        cm.position('relative'),
                        cm.display('inline-flex'),
                        cm.cornerRadius('full'),
                        cm.h(3),
                        cm.w(3),
                        cm.bgColor('emerald-600'),
                      )}
                    />
                  </span>
                  <div>
                    <div
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('primary'),
                        cm.lineHeight('tight'),
                      )}
                    >
                      {t('landing.console.liveTitle', {}, { defaultValue: 'Live Inbound Call' })}
                    </div>
                    <div
                      className={cm.cn(cm.textSize({ px: 11 }), cm.textColor('on-surface-variant'))}
                    >
                      {t(
                        'landing.console.liveLine',
                        {},
                        { defaultValue: 'Line 01 · Paris Gateway (+33 1 42 68…)' },
                      )}
                    </div>
                  </div>
                </div>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(1.5),
                    cm.sp('px', 2.5),
                    cm.sp('py', 1),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('md'),
                    'lp-hairline',
                  )}
                >
                  <span
                    className={cm.cn(
                      'sb-icon',
                      cm.display('flex'),
                      cm.h(3.5),
                      cm.w(3.5),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textColor('secondary'),
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">timer</span>
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 11 }),
                      cm.textColor('primary'),
                      cm.fontFamily('mono'),
                    )}
                  >
                    {t('landing.console.latency', {}, { defaultValue: '318ms RTT' })}
                  </span>
                </div>
              </div>

              {/* Caller profile */}
              <div
                className={cm.cn(
                  cm.sp('py', 3),
                  cm.sp('px', 3.5),
                  cm.sp('my', 3),
                  cm.bgColor('surface-container-low', 60),
                  cm.cornerRadius('lg'),
                  'lp-hairline',
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                  cm.gap(3),
                )}
              >
                <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                  <div
                    className={cm.cn(
                      cm.w(8),
                      cm.h(8),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary-container'),
                      cm.textColor('surface'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                    )}
                    aria-hidden="true"
                  >
                    ML
                  </div>
                  <div>
                    <div
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('primary'),
                      )}
                    >
                      {t(
                        'landing.console.callerName',
                        {},
                        { defaultValue: 'Mme. Éléonore Laurent' },
                      )}
                    </div>
                    <div
                      className={cm.cn(cm.textSize({ px: 11 }), cm.textColor('on-surface-variant'))}
                    >
                      {t(
                        'landing.console.callerMeta',
                        {},
                        { defaultValue: 'Return Guest (Tier II) · 02:14 AM Local Time' },
                      )}
                    </div>
                  </div>
                </div>
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(1),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('default'),
                    cm.bgColor('surface-container-lowest'),
                    'lp-hairline',
                    cm.textSize({ px: 11 }),
                    cm.fontFamily('mono'),
                    cm.textColor('primary'),
                    cm.fontWeight('medium'),
                  )}
                >
                  FR <span className={cm.cn(cm.textColor('on-surface-variant'))}>→</span> EN
                </span>
              </div>

              {/* Dual-speaker stream */}
              <div className={cm.cn(cm.spaceBetween(3, 'vertical'), cm.sp('my', 4))}>
                {/* Guest bubble */}
                <div
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.bgColor('surface'),
                    cm.cornerRadius('lg'),
                    'lp-hairline',
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.sp('mb', 1),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize({ px: 11 }),
                        cm.letterSpacing('wide'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(
                        'landing.console.guestLabel',
                        {},
                        { defaultValue: 'Caller (French Audio Stream)' },
                      )}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize({ px: 11 }),
                        cm.fontFamily('mono'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      02:14:08
                    </span>
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 13 }),
                      cm.textColor('primary'),
                      cm.italic,
                      cm.lineHeight('snug'),
                    )}
                  >
                    {t(
                      'landing.console.guestLine',
                      {},
                      {
                        defaultValue:
                          '“Bonsoir, notre vol AF123 a deux heures de retard. Pouvons-nous avoir la suite côté cour et un enregistrement tardif vers 3h30 ?”',
                      },
                    )}
                  </p>
                  <div
                    className={cm.cn(
                      cm.sp('mt', 1),
                      cm.textSize({ px: 11 }),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span className={cm.cn(cm.fontWeight('medium'), cm.textColor('secondary'))}>
                      {t(
                        'landing.console.translationLabel',
                        {},
                        { defaultValue: 'Realtime Translation:' },
                      )}
                    </span>{' '}
                    {t(
                      'landing.console.translationLine',
                      {},
                      {
                        defaultValue:
                          '“Good evening, flight AF123 delayed 2h. Can we hold the courtyard suite and arrange a 3:30 AM check-in?”',
                      },
                    )}
                  </div>
                </div>

                {/* Concierge response bubble */}
                <div
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('lg'),
                    'lp-hairline',
                    cm.borderColor('secondary', undefined, 30),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.sp('mb', 1),
                    )}
                  >
                    <div className={cm.flex({ align: 'center', gap: 'xs' })}>
                      <span
                        className={cm.cn(
                          cm.w(4),
                          cm.h(4),
                          cm.cornerRadius('sm'),
                          cm.bgColor('secondary'),
                          cm.textColor('white'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.textSize({ px: 9 }),
                          cm.fontWeight('bold'),
                        )}
                        aria-hidden="true"
                      >
                        SB
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 11 }),
                          cm.textColor('secondary'),
                          cm.fontWeight('semibold'),
                        )}
                      >
                        {t(
                          'landing.console.agentLabel',
                          {},
                          { defaultValue: `${APP_NAME} Concierge Audio Response` },
                        )}
                      </span>
                    </div>
                    <div
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('end'),
                        cm.gap(0.5),
                        cm.h(4),
                        cm.sp('px', 1),
                      )}
                      aria-hidden="true"
                    >
                      {(
                        [
                          'lp-wave-bar-1',
                          'lp-wave-bar-2',
                          'lp-wave-bar-3',
                          'lp-wave-bar-4',
                          'lp-wave-bar-5',
                          'lp-wave-bar-6',
                        ] as const
                      ).map((barClass) => (
                        <div
                          key={barClass}
                          className={cm.cn(
                            'lp-wave-bar',
                            barClass,
                            cm.h(2.5),
                            cm.w(0.5),
                            cm.bgColor('secondary'),
                            cm.cornerRadius('full'),
                          )}
                        />
                      ))}
                    </div>
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 13 }),
                      cm.textColor('primary'),
                      cm.lineHeight('snug'),
                    )}
                  >
                    {t(
                      'landing.console.agentLine',
                      {},
                      {
                        defaultValue:
                          '“Bonsoir Madame Laurent. Votre Suite Couronne (Chambre 304) est garantie avec serrure connectée. Votre code d\u2019accès sécurisé a été transmis par SMS.”',
                      },
                    )}
                  </p>
                </div>
              </div>

              {/* PMS action widget */}
              <div
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('lg'),
                  'lp-hairline',
                  cm.spaceBetween(2, 'vertical'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.gap(2),
                    cm.textSize('xs'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(1.5),
                      cm.textSize({ px: 11 }),
                      cm.textColor('primary'),
                      cm.fontWeight('semibold'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        'sb-icon',
                        cm.display('flex'),
                        cm.h(4),
                        cm.w(4),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.textColor('emerald-700'),
                      )}
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined fill">check_circle</span>
                    </span>
                    {t('landing.console.pmsLock', {}, { defaultValue: 'PMS 2-Way Lock Applied' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 11 }),
                      cm.textColor('emerald-800'),
                      cm.bgColor('emerald-50'),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('default'),
                    )}
                  >
                    Res #MW-89412
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.display('grid'),
                    cm.gridColumns(2),
                    cm.gap(2),
                    cm.textSize('xs'),
                    cm.sp('pt', 1),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.sp('p', 1.5),
                      cm.bgColor('surface-container-low'),
                      cm.cornerRadius('default'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.display('block'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('landing.console.folioLabel', {}, { defaultValue: 'Folio Pre-Auth' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textColor('primary'),
                        cm.fontFamily('mono'),
                      )}
                    >
                      $420.00 / night
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.sp('p', 1.5),
                      cm.bgColor('surface-container-low'),
                      cm.cornerRadius('default'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.display('block'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('landing.console.lateLabel', {}, { defaultValue: 'Late Arrival' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textColor('primary'),
                        cm.fontFamily('mono'),
                      )}
                    >
                      03:30 AM Tagged
                    </span>
                  </div>
                </div>
              </div>

              {/* Takeover bar */}
              <div
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.sp('pt', 3),
                  'lp-hairline-t',
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span
                    className={cm.cn(
                      'sb-icon',
                      cm.display('flex'),
                      cm.h(4),
                      cm.w(4),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">hearing</span>
                  </span>
                  <span className={cm.cn(cm.textSize({ px: 11 }))}>
                    {t(
                      'landing.console.listenMode',
                      {},
                      { defaultValue: 'Night Auditor in silent listen mode' },
                    )}
                  </span>
                </div>
                <Link
                  to="/simulator"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(1.5),
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('default'),
                    cm.bgColor('surface'),
                    cm.textColor('primary'),
                    'lp-hairline',
                    cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                    cm.transition('colors'),
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('semibold'),
                  )}
                >
                  <span
                    className={cm.cn(
                      'sb-icon',
                      cm.display('flex'),
                      cm.h(3.5),
                      cm.w(3.5),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">call_merge</span>
                  </span>
                  <span>
                    {t('landing.console.intercept', {}, { defaultValue: 'Intercept Call' })}
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== OPERATIONAL ECONOMICS ===================== */}
      <section
        className={cm.cn(
          cm.sp('py', 20),
          cm.bgColor('surface-container-low'),
          'lp-hairline-b',
          cm.scrollMargin(20, 'top'),
        )}
        id="boutique-roi"
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 10),
          )}
        >
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.when({ from: 'md' }).alignItems('end'),
              cm.justifyContent('between'),
              cm.gap(6),
              cm.sp('pb', 12),
              'lp-hairline-b',
            )}
          >
            <div className={cm.cn(cm.maxW('2xl'))}>
              <span
                className={cm.cn(
                  cm.display('block'),
                  cm.textSize({ px: 11 }),
                  cm.textColor('secondary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('semibold'),
                  cm.sp('mb', 2),
                )}
              >
                {t('landing.stats.eyebrow', {}, { defaultValue: 'Operational Economics' })}
              </span>
              <h2
                className={cm.cn(
                  'lp-serif',
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.textColor('primary'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(
                  'landing.stats.heading',
                  {},
                  { defaultValue: 'The 4:00 PM Check-In Rush & The 2:00 AM Void' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mt', 2),
                )}
              >
                {t(
                  'landing.stats.subheading',
                  {},
                  {
                    defaultValue:
                      'Independent boutique hotels lose tens of thousands in direct room reservations simply because the phone rings while the desk clerk is handing over physical keys or during overnight desk gaps.',
                  },
                )}
              </p>
            </div>
            <div className={cm.cn(cm.textAlign('right'), cm.flexShrink(0))}>
              <span
                className={cm.cn(
                  cm.display('block'),
                  cm.textSize({ px: 11 }),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('landing.stats.auditLabel', {}, { defaultValue: 'Independent Portfolio Audit' })}
              </span>
              <span className={cm.cn('lp-serif', cm.textSize('2xl'), cm.textColor('primary'))}>
                {t('landing.stats.auditValue', {}, { defaultValue: '68 Properties Analyzed' })}
              </span>
            </div>
          </div>

          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(6),
              cm.sp('pt', 10),
            )}
          >
            {STATS.map((s) => (
              <div
                key={s.key}
                data-mol-id={'landing-stat-' + s.key}
                className={cm.cn(
                  cm.bgColor('surface-container-lowest'),
                  cm.sp('p', 8),
                  cm.cornerRadius('lg'),
                  'lp-hairline',
                  cm.shadow('sm'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.justifyContent('between'),
                )}
              >
                <div>
                  <div
                    className={cm.cn(
                      'sb-icon',
                      cm.display('flex'),
                      cm.h(10),
                      cm.w(10),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.cornerRadius('default'),
                      cm.sp('mb', 6),
                      cm.textSize({ px: 22 }),
                      s.tile,
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">{s.icon}</span>
                  </div>
                  <div
                    className={cm.cn(
                      'lp-serif',
                      cm.textSize('4xl'),
                      cm.when({ from: 'md' }).textSize('5xl'),
                      cm.letterSpacing('tight'),
                      cm.sp('mb', 2),
                      s.tone === 'secondary' ? cm.textColor('secondary') : cm.textColor('primary'),
                    )}
                  >
                    {t(`landing.stats.${s.key}.value`, {}, { defaultValue: s.value })}
                    {s.valueSuffix ? (
                      <span
                        className={cm.cn(
                          cm.textSize('2xl'),
                          cm.fontWeight('normal'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {s.valueSuffix}
                      </span>
                    ) : null}
                  </div>
                  <h3
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('primary'),
                      cm.sp('mb', 2),
                    )}
                  >
                    {t(`landing.stats.${s.key}.title`, {}, { defaultValue: s.title })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(
                      `landing.stats.${s.key}.body`,
                      { appName: APP_NAME },
                      { defaultValue: s.body },
                    )}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.sp('mt', 8),
                    cm.sp('pt', 4),
                    'lp-hairline-t',
                    cm.textSize({ px: 11 }),
                    cm.textColor('secondary'),
                    cm.fontFamily('mono'),
                  )}
                >
                  {t(`landing.stats.${s.key}.bench`, {}, { defaultValue: s.bench })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ======================= INTELLIGENCE ======================= */}
      <section
        className={cm.cn(
          cm.sp('py', 20),
          cm.bgColor('surface'),
          'lp-hairline-b',
          cm.scrollMargin(20, 'top'),
        )}
        id="intelligence"
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 10),
          )}
        >
          <div className={cm.cn(cm.maxW('3xl'), cm.sp('mb', 12))}>
            <span
              className={cm.cn(
                cm.display('block'),
                cm.textSize({ px: 11 }),
                cm.textColor('secondary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('semibold'),
                cm.sp('mb', 2),
              )}
            >
              {t('landing.features.eyebrow', {}, { defaultValue: 'Concierge Fluidity' })}
            </span>
            <h2
              className={cm.cn(
                'lp-serif',
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.textColor('primary'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.features.heading',
                {},
                {
                  defaultValue: 'Speaks the Gracious Cadence of a Parisian Concierge',
                },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 3),
              )}
            >
              {t(
                'landing.features.subheading',
                {},
                {
                  defaultValue:
                    'Switchboard does not sound like a robotic voice tree or generic interactive voice response. It recognizes idiomatic hospitality nuance, modulates pacing, and adapts seamlessly across 34 global languages.',
                },
              )}
            </p>
            {/* Interactive language pills */}
            <ul
              className={cm.cn(
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('mt', 6),
              )}
              aria-label={t(
                'landing.hero.languagesLabel',
                {},
                { defaultValue: 'Languages the voice agent speaks' },
              )}
            >
              {LANGUAGE_CHIPS.map((chip, i) => (
                <li
                  key={chip}
                  className={cm.cn(
                    cm.sp('px', 3.5),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 11 }),
                    cm.fontFamily('mono'),
                    cm.transition('all'),
                    i === 0
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('surface'))
                      : cm.cn(
                          cm.bgColor('surface-container-low'),
                          cm.textColor('primary'),
                          'lp-hairline',
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                        ),
                  )}
                >
                  {chip}
                </li>
              ))}
            </ul>
          </div>

          {/* Numbered concierge-scenario bento cards */}
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(3),
              cm.gap(8),
            )}
          >
            {SCENARIOS.map((scenario) => (
              <article
                key={scenario.key}
                data-mol-id={'landing-scenario-' + scenario.key}
                className={cm.cn(
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('lg'),
                  cm.sp('p', 6),
                  'lp-hairline',
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.justifyContent('between'),
                )}
              >
                <div>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.sp('pb', 4),
                      'lp-hairline-b',
                      cm.sp('mb', 4),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize({ px: 11 }),
                        cm.textColor('secondary'),
                        cm.fontFamily('mono'),
                      )}
                    >
                      {t(
                        'landing.features.scenarioLabel',
                        { num: scenario.num },
                        { defaultValue: 'SCENARIO {{num}}' },
                      )}
                    </span>
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
                        cm.textSize({ px: 11 }),
                        cm.fontFamily('mono'),
                        cm.textColor('on-surface-variant'),
                        cm.bgColor('surface-container-lowest'),
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('default'),
                        'lp-hairline',
                      )}
                    >
                      <span
                        className={cm.cn(
                          'sb-icon',
                          cm.display('flex'),
                          cm.h(3),
                          cm.w(3),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                        )}
                        aria-hidden="true"
                      >
                        <span className="material-symbols-outlined">{scenario.icon}</span>
                      </span>
                      {t(
                        `landing.scenarios.${scenario.key}.tag`,
                        {},
                        { defaultValue: scenario.tag },
                      )}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      'lp-serif',
                      cm.textSize('xl'),
                      cm.textColor('primary'),
                      cm.sp('mb', 3),
                    )}
                  >
                    {t(
                      `landing.scenarios.${scenario.key}.title`,
                      {},
                      { defaultValue: scenario.title },
                    )}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 13 }),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mb', 4),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(
                      `landing.scenarios.${scenario.key}.body`,
                      {},
                      { defaultValue: scenario.body },
                    )}
                  </p>
                  <div
                    className={cm.cn(
                      cm.sp('p', 3),
                      cm.bgColor('surface-container-lowest'),
                      cm.cornerRadius('md'),
                      'lp-hairline',
                      cm.textSize('xs'),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                      cm.spaceBetween(1, 'vertical'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.textColor('primary'),
                        cm.fontWeight('semibold'),
                        cm.textSize({ px: 13 }),
                        cm.fontFamily('sans'),
                      )}
                    >
                      {t(
                        'landing.scenarios.executionLabel',
                        {},
                        { defaultValue: 'Automated Execution:' },
                      )}
                    </div>
                    {scenario.execution.map((line) => (
                      <div key={line}>• {line}</div>
                    ))}
                  </div>
                </div>
                <div
                  className={cm.cn(
                    cm.sp('mt', 6),
                    cm.sp('pt', 3),
                    'lp-hairline-t',
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.gap(2),
                    cm.textSize('xs'),
                  )}
                >
                  <span className={cm.cn(cm.textColor('on-surface-variant'))}>
                    {t(
                      `landing.scenarios.${scenario.key}.footerLabel`,
                      {},
                      { defaultValue: scenario.footerLabel },
                    )}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      scenario.statTone,
                    )}
                  >
                    {t(
                      `landing.scenarios.${scenario.key}.footerStat`,
                      {},
                      { defaultValue: scenario.footerStat },
                    )}
                  </span>
                </div>
              </article>
            ))}
          </div>

          {/* Platform capabilities — the truthful product story (e2e-pinned) */}
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.gap(8),
              cm.sp('mt', 8),
            )}
          >
            {FEATURES.map((f) => (
              <article
                key={f.key}
                data-mol-id={'landing-feature-' + f.key}
                className={cm.cn(
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('lg'),
                  cm.sp('p', 6),
                  'lp-hairline',
                  cm.display('flex'),
                  cm.flexDirection('col'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.sp('pb', 4),
                    'lp-hairline-b',
                    cm.sp('mb', 4),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 11 }),
                      cm.textColor('secondary'),
                      cm.fontFamily('mono'),
                    )}
                  >
                    {t(
                      'landing.features.capabilityLabel',
                      { num: f.num },
                      { defaultValue: 'CAPABILITY {{num}}' },
                    )}
                  </span>
                  <span
                    className={cm.cn(
                      'sb-icon',
                      cm.display('flex'),
                      cm.h(8),
                      cm.w(8),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.cornerRadius('default'),
                      cm.bgColor('surface-container-lowest'),
                      cm.textColor('primary'),
                      'lp-hairline',
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">{f.icon}</span>
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    'lp-serif',
                    cm.textSize('xl'),
                    cm.textColor('primary'),
                    cm.sp('mb', 3),
                  )}
                >
                  {t('landing.features.' + f.key + '.title', {}, { defaultValue: f.title })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 13 }),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t('landing.features.' + f.key + '.body', {}, { defaultValue: f.body })}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ============ TWO-WAY PMS & PBX INTEGRATIONS ============ */}
      <section
        className={cm.cn(
          cm.sp('py', 20),
          cm.bgColor('surface-container-low'),
          'lp-hairline-b',
          cm.scrollMargin(20, 'top'),
        )}
        id="integrations"
        data-mol-id="landing-integrations"
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 10),
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(12),
              cm.gap(12),
              cm.alignItems('center'),
            )}
          >
            {/* Left: explanation + protocol list */}
            <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5))}>
              <span
                className={cm.cn(
                  cm.display('block'),
                  cm.textSize({ px: 11 }),
                  cm.textColor('secondary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('semibold'),
                  cm.sp('mb', 2),
                )}
              >
                {t(
                  'landing.integrations.eyebrow',
                  {},
                  { defaultValue: 'Architectural Interoperability' },
                )}
              </span>
              <h2
                className={cm.cn(
                  'lp-serif',
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.textColor('primary'),
                  cm.letterSpacing('tight'),
                  cm.sp('mb', 4),
                )}
              >
                {t(
                  'landing.integrations.heading',
                  {},
                  { defaultValue: 'Two-Way PMS Sync in Under 15 Minutes' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                  cm.sp('mb', 6),
                )}
              >
                {t(
                  'landing.integrations.subheading',
                  {},
                  {
                    defaultValue:
                      'We don\u2019t replace your existing systems. Switchboard links directly into your Property Management System (PMS) and phone PBX. When a guest requests a booking or room change, it writes directly to your central reservation ledger with zero human transcription errors.',
                  },
                )}
              </p>
              <div className={cm.cn(cm.spaceBetween(3, 'vertical'))} id="architecture">
                {PROTOCOLS.map((p) => (
                  <div
                    key={p.key}
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('start'),
                      cm.gap(3),
                      cm.sp('p', 3),
                      cm.bgColor('surface-container-lowest'),
                      cm.cornerRadius('default'),
                      'lp-hairline',
                    )}
                  >
                    <span
                      className={cm.cn(
                        'sb-icon',
                        cm.display('flex'),
                        cm.h(5),
                        cm.w(5),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.textColor('secondary'),
                        cm.sp('mt', 0.5),
                      )}
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined">{p.icon}</span>
                    </span>
                    <div>
                      <strong
                        className={cm.cn(
                          cm.display('block'),
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('primary'),
                        )}
                      >
                        {t(`landing.integrations.${p.key}.title`, {}, { defaultValue: p.title })}
                      </strong>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 13 }),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t(`landing.integrations.${p.key}.body`, {}, { defaultValue: p.body })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: certified connectors bento grid */}
            <div
              className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}
              data-mol-id="landing-connectors"
            >
              <div
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(2),
                  cm.when({ from: 'sm' }).gridColumns(3),
                  cm.gap(4),
                )}
              >
                {CONNECTORS.map((connector) => (
                  <div
                    key={connector.key}
                    data-mol-id={'landing-connector-' + connector.key}
                    className={cm.cn(
                      cm.bgColor('surface-container-lowest'),
                      cm.sp('p', 5),
                      cm.cornerRadius('lg'),
                      'lp-hairline',
                      cm.when({ on: 'hover' }).borderColor('secondary'),
                      cm.transition('colors'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('between'),
                        cm.sp('mb', 4),
                        cm.gap(2),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 11 }),
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('default'),
                          cm.fontWeight('semibold'),
                          connector.highlight
                            ? cm.cn(
                                cm.bgColor('secondary-fixed'),
                                cm.textColor('on-secondary-fixed'),
                              )
                            : cm.cn(cm.bgColor('surface-container'), cm.textColor('primary')),
                        )}
                      >
                        {t(
                          `landing.connectors.${connector.key}.tag`,
                          {},
                          { defaultValue: connector.tag },
                        )}
                      </span>
                      <span
                        className={cm.cn(
                          'sb-icon',
                          cm.display('flex'),
                          cm.h(4),
                          cm.w(4),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.textColor('secondary'),
                        )}
                        aria-hidden="true"
                      >
                        <span className="material-symbols-outlined">verified</span>
                      </span>
                    </div>
                    <div
                      className={cm.cn(
                        'lp-serif',
                        cm.textSize('xl'),
                        cm.fontWeight('bold'),
                        cm.textColor('primary'),
                      )}
                    >
                      {t(
                        `landing.connectors.${connector.key}.name`,
                        {},
                        { defaultValue: connector.name },
                      )}
                    </div>
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 13 }),
                        cm.textColor('on-surface-variant'),
                        cm.sp('mt', 1),
                      )}
                    >
                      {t(
                        `landing.connectors.${connector.key}.body`,
                        {},
                        { defaultValue: connector.body },
                      )}
                    </p>
                    <div
                      className={cm.cn(
                        cm.sp('mt', 4),
                        cm.textSize({ px: 11 }),
                        cm.fontFamily('mono'),
                        cm.textColor('secondary'),
                      )}
                    >
                      {t(
                        `landing.connectors.${connector.key}.badge`,
                        {},
                        { defaultValue: connector.badge },
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ BOUTIQUE HOTELIER CASE STUDY ============ */}
      <section
        className={cm.cn(
          cm.sp('py', 20),
          cm.bgColor('surface'),
          'lp-hairline-b',
          cm.scrollMargin(20, 'top'),
        )}
        id="case-study"
        data-mol-id="landing-case-study"
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 10),
          )}
        >
          <div
            className={cm.cn(
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('xl'),
              cm.sp('p', 8),
              cm.when({ from: 'md' }).sp('p', 12),
              'lp-hairline',
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
          >
            {/* Large watermark quotation symbol */}
            <span
              className={cm.cn(
                'lp-serif',
                cm.textSize({ px: 140 }),
                cm.lineHeight('none'),
                cm.position('absolute'),
                cm.offset('top', -4),
                cm.offset('left', -2),
                cm.pointerEvents('none'),
                cm.userSelect('none'),
                cm.textColor('surface-container-high'),
              )}
              aria-hidden="true"
            >
              “
            </span>
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(12),
                cm.gap(8),
                cm.alignItems('center'),
              )}
            >
              {/* Testimonial quote */}
              <div
                className={cm.cn(
                  cm.when({ from: 'lg' }).columnSpan(8),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(6),
                )}
              >
                <div
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.textColor('secondary'),
                    cm.textSize({ px: 11 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.fontWeight('semibold'),
                  )}
                >
                  <span
                    className={cm.cn(
                      'sb-icon',
                      cm.display('flex'),
                      cm.h(4),
                      cm.w(4),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">hotel</span>
                  </span>
                  <span>
                    {t(
                      'landing.caseStudy.label',
                      {},
                      {
                        defaultValue: 'Case Study · The Saint-Germain Grand, Paris (68 Keys)',
                      },
                    )}
                  </span>
                </div>
                <blockquote
                  className={cm.cn(
                    'lp-serif',
                    cm.textSize('2xl'),
                    cm.when({ from: 'md' }).textSize('3xl'),
                    cm.textColor('primary'),
                    cm.lineHeight('snug'),
                  )}
                >
                  {t(
                    'landing.caseStudy.quote',
                    {},
                    {
                      defaultValue:
                        '“Switchboard captured 14 late-night walk-in reservations in our first weekend alone. Guests genuinely assumed they were speaking with our most experienced concierge. Our morning staff now arrive to an organized ledger instead of panic.”',
                    },
                  )}
                </blockquote>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(4),
                    cm.sp('pt', 2),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(12),
                      cm.h(12),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                      cm.textColor('surface'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textSize('base'),
                      cm.fontWeight('semibold'),
                    )}
                    aria-hidden="true"
                  >
                    AG
                  </div>
                  <div>
                    <div
                      className={cm.cn(
                        cm.textSize('base'),
                        cm.fontWeight('semibold'),
                        cm.textColor('primary'),
                      )}
                    >
                      {t('landing.caseStudy.attribution', {}, { defaultValue: 'Antoine Giraud' })}
                    </div>
                    <div
                      className={cm.cn(cm.textSize({ px: 13 }), cm.textColor('on-surface-variant'))}
                    >
                      {t(
                        'landing.caseStudy.role',
                        {},
                        {
                          defaultValue: 'General Manager & Co-Owner, The Saint-Germain Grand',
                        },
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Proof metrics cluster */}
              <div
                className={cm.cn(
                  cm.when({ from: 'lg' }).columnSpan(4),
                  cm.bgColor('surface-container-lowest'),
                  cm.sp('p', 6),
                  cm.cornerRadius('lg'),
                  'lp-hairline',
                  cm.spaceBetween(6, 'vertical'),
                )}
              >
                {CASE_STUDY_PROOF.map((metric, i) => (
                  <div
                    key={metric.key}
                    className={cm.cn(i > 0 ? cm.cn('lp-hairline-t', cm.sp('pt', 4)) : '')}
                  >
                    <div
                      className={cm.cn(
                        'lp-serif',
                        cm.textSize('3xl'),
                        cm.letterSpacing('tight'),
                        metric.tone,
                      )}
                    >
                      {t(
                        `landing.caseStudy.${metric.key}.value`,
                        {},
                        { defaultValue: metric.value },
                      )}
                    </div>
                    <div
                      className={cm.cn(cm.textSize({ px: 13 }), cm.textColor('on-surface-variant'))}
                    >
                      {t(`landing.caseStudy.${metric.key}.body`, {}, { defaultValue: metric.body })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ COMPARISON MATRIX: FRONT DESK LEDGER ============ */}
      <section
        className={cm.cn(cm.sp('py', 20), cm.bgColor('surface-container-low'), 'lp-hairline-b')}
        data-mol-id="landing-compare"
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 10),
          )}
        >
          <div
            className={cm.cn(
              cm.textAlign('center'),
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
              cm.sp('mb', 14),
            )}
          >
            <span
              className={cm.cn(
                cm.display('block'),
                cm.textSize({ px: 11 }),
                cm.textColor('secondary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('semibold'),
                cm.sp('mb', 2),
              )}
            >
              {t('landing.compare.eyebrow', {}, { defaultValue: 'Comparative Clarity' })}
            </span>
            <h2
              className={cm.cn(
                'lp-serif',
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.textColor('primary'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.compare.heading',
                {},
                { defaultValue: 'How Switchboard Reinvents the Front Desk Ledger' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 2),
              )}
            >
              {t(
                'landing.compare.subheading',
                {},
                {
                  defaultValue:
                    'An honest, side-by-side evaluation of traditional night auditing vs. autonomous voice hospitality.',
                },
              )}
            </p>
          </div>
          <div className={cm.cn(cm.overflow('auto', 'x'), cm.cornerRadius('lg'), 'lp-hairline')}>
            <table
              className={cm.cn(
                cm.w('full'),
                cm.textAlign('left'),
                cm.tableBorders('collapse'),
                cm.bgColor('surface-container-lowest'),
              )}
            >
              <thead>
                <tr className={cm.cn(cm.bgColor('surface-container'), 'lp-hairline-b')}>
                  <th
                    scope="col"
                    className={cm.cn(
                      cm.sp('py', 4),
                      cm.sp('px', 6),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'landing.compare.colDimension',
                      {},
                      { defaultValue: 'Operational Dimension' },
                    )}
                  </th>
                  <th
                    scope="col"
                    className={cm.cn(
                      cm.sp('py', 4),
                      cm.sp('px', 6),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('landing.compare.colDesk', {}, { defaultValue: 'Solo Daytime Front Desk' })}
                  </th>
                  <th
                    scope="col"
                    className={cm.cn(
                      cm.sp('py', 4),
                      cm.sp('px', 6),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('landing.compare.colAuditor', {}, { defaultValue: 'Human Night Auditor' })}
                  </th>
                  <th
                    scope="col"
                    className={cm.cn(
                      cm.sp('py', 4),
                      cm.sp('px', 6),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('primary'),
                      cm.bgColor('secondary', 10),
                    )}
                  >
                    {t('landing.compare.colSwitchboard', {}, { defaultValue: 'Switchboard AI' })}
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((row) => (
                  <tr
                    key={row.key}
                    className={cm.cn(
                      cm.borderWidth(undefined, 'top'),
                      cm.borderColor('outline-variant', undefined, 30),
                    )}
                  >
                    <th
                      scope="row"
                      className={cm.cn(
                        cm.sp('py', 4),
                        cm.sp('px', 6),
                        cm.textSize({ px: 13 }),
                        cm.fontWeight('semibold'),
                        cm.textColor('primary'),
                        cm.textAlign('left'),
                      )}
                    >
                      {t(`landing.compare.${row.key}.dim`, {}, { defaultValue: row.dim })}
                    </th>
                    <td
                      className={cm.cn(
                        cm.sp('py', 4),
                        cm.sp('px', 6),
                        cm.textSize({ px: 13 }),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(`landing.compare.${row.key}.desk`, {}, { defaultValue: row.desk })}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('py', 4),
                        cm.sp('px', 6),
                        cm.textSize({ px: 13 }),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(`landing.compare.${row.key}.auditor`, {}, { defaultValue: row.auditor })}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('py', 4),
                        cm.sp('px', 6),
                        cm.textSize({ px: 13 }),
                        cm.fontWeight('semibold'),
                        cm.bgColor('secondary', 5),
                        row.key === 'burnout'
                          ? cm.textColor('emerald-800')
                          : cm.textColor('primary'),
                      )}
                    >
                      {t(`landing.compare.${row.key}.sb`, {}, { defaultValue: row.sb })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ============ INTERACTIVE INSTANT TRIAL CALL BAND ============ */}
      <section
        className={cm.cn(
          cm.sp('py', 20),
          cm.bgColor('primary'),
          cm.textColor('surface'),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
        id="demo-simulator"
        data-mol-id="landing-demo"
      >
        {/* Subtle architectural brass highlight line */}
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 0),
            cm.inset(0, 'x'),
            cm.h(0.5),
            cm.gradientDirection('r'),
            cm.gradientFrom('transparent'),
            cm.gradientVia('secondary'),
            cm.gradientTo('transparent'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.maxW('5xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 10),
            cm.textAlign('center'),
          )}
        >
          <div
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 10),
              cm.textColor('secondary-fixed'),
              cm.textSize({ px: 11 }),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.sp('mb', 4),
            )}
          >
            <span
              className={cm.cn(
                'sb-icon',
                cm.display('flex'),
                cm.h(4),
                cm.w(4),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">call</span>
            </span>
            <span>
              {t(
                'landing.cta.badge',
                {},
                { defaultValue: 'Zero-Commitment Live Audio Experience' },
              )}
            </span>
          </div>
          <h2
            className={cm.cn(
              'lp-serif',
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.textColor('surface'),
              cm.letterSpacing('tight'),
              cm.sp('mb', 4),
            )}
          >
            {t(
              'landing.cta.heading',
              {},
              { defaultValue: 'Give your front desk their evenings back.' },
            )}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.when({ from: 'md' }).textSize('lg'),
              cm.textColor('primary-fixed-dim'),
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
              cm.sp('mb', 10),
            )}
          >
            {t(
              'landing.cta.body',
              {},
              {
                defaultValue:
                  'Experience the natural pacing firsthand. Enter your property name and phone number below to receive an instantaneous, courteous phone call from the Switchboard concierge engine.',
              },
            )}
          </p>

          {/* Instant simulator form */}
          <div
            className={cm.cn(
              cm.bgColor('surface', 10),
              cm.sp('p', 6),
              cm.cornerRadius('xl'),
              cm.backdropBlur('md'),
              'lp-hairline',
              cm.borderColor('white', undefined, 10),
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
              cm.textAlign('left'),
              cm.shadow('2xl'),
            )}
            data-mol-id="landing-demo-form"
          >
            <form
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(12),
                cm.gap(3),
              )}
              onSubmit={(e) => {
                e.preventDefault()
                setDemoDispatched(true)
              }}
            >
              <div className={cm.cn(cm.when({ from: 'sm' }).columnSpan(5))}>
                <label
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize({ px: 11 }),
                    cm.textColor('primary-fixed-dim'),
                    cm.sp('mb', 1),
                    cm.fontWeight('semibold'),
                    cm.letterSpacing('wide'),
                  )}
                  htmlFor="demo-property"
                >
                  {t('landing.demo.propertyLabel', {}, { defaultValue: 'Boutique Property Name' })}
                </label>
                <input
                  id="demo-property"
                  name="demo-property"
                  type="text"
                  required
                  data-mol-id="demo-property"
                  placeholder={t(
                    'landing.demo.propertyPlaceholder',
                    {},
                    { defaultValue: 'e.g. Hotel Le Marais' },
                  )}
                  className={cm.cn(
                    cm.w('full'),
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('primary'),
                    cm.sp('px', 3.5),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('default'),
                    cm.textSize('sm'),
                    cm.borderWidth(0),
                    cm.outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('secondary'),
                  )}
                />
              </div>
              <div className={cm.cn(cm.when({ from: 'sm' }).columnSpan(7))}>
                <label
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize({ px: 11 }),
                    cm.textColor('primary-fixed-dim'),
                    cm.sp('mb', 1),
                    cm.fontWeight('semibold'),
                    cm.letterSpacing('wide'),
                  )}
                  htmlFor="demo-phone"
                >
                  {t(
                    'landing.demo.phoneLabel',
                    {},
                    { defaultValue: 'Direct Phone (Mobile or Landline)' },
                  )}
                </label>
                <div className={cm.cn(cm.display('flex'), cm.gap(2))}>
                  <input
                    id="demo-phone"
                    name="demo-phone"
                    type="tel"
                    required
                    data-mol-id="demo-phone"
                    placeholder={t(
                      'landing.demo.phonePlaceholder',
                      {},
                      { defaultValue: '+1 (555) 019-2834' },
                    )}
                    className={cm.cn(
                      cm.w('full'),
                      cm.bgColor('surface-container-lowest'),
                      cm.textColor('primary'),
                      cm.sp('px', 3.5),
                      cm.sp('py', 2.5),
                      cm.cornerRadius('default'),
                      cm.textSize('sm'),
                      cm.borderWidth(0),
                      cm.outline('none'),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('secondary'),
                    )}
                  />
                  <button
                    type="submit"
                    data-mol-id="demo-ring-submit"
                    className={cm.cn(
                      cm.bgColor('secondary'),
                      cm.textColor('white'),
                      cm.when({ on: 'hover' }).bgColor('primary-container'),
                      cm.sp('px', 4),
                      cm.sp('py', 2.5),
                      cm.cornerRadius('default'),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.whiteSpace('nowrap'),
                      cm.transition('colors'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(1.5),
                      cm.shadow('md'),
                    )}
                  >
                    <span>{t('landing.demo.submit', {}, { defaultValue: 'Place Ring' })}</span>
                    <span
                      className={cm.cn(
                        'sb-icon',
                        cm.display('flex'),
                        cm.h(4),
                        cm.w(4),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                      )}
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined">arrow_forward</span>
                    </span>
                  </button>
                </div>
              </div>
            </form>
            {demoDispatched ? (
              <p
                data-mol-id="demo-dispatched"
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.textSize({ px: 13 }),
                  cm.fontFamily('mono'),
                  cm.textColor('secondary-fixed'),
                )}
              >
                {t(
                  'landing.demo.dispatched',
                  {},
                  {
                    defaultValue: 'Demo call dispatched — Switchboard is ringing your phone now.',
                  },
                )}
              </p>
            ) : null}
            {/* Or dial direct phone line note */}
            <div
              className={cm.cn(
                cm.sp('mt', 4),
                cm.sp('pt', 4),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('white', undefined, 10),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.gap(2),
                cm.textSize('xs'),
                cm.textColor('primary-fixed-dim'),
              )}
            >
              <span>
                {t(
                  'landing.demo.dialDirect',
                  {},
                  { defaultValue: 'Or dial our demo concierge directly right now:' },
                )}
              </span>
              <a
                href="tel:+18005843912"
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textColor('secondary-fixed'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                )}
              >
                <span
                  className={cm.cn(
                    'sb-icon',
                    cm.display('flex'),
                    cm.h(3.5),
                    cm.w(3.5),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">call</span>
                </span>
                +1-800-584-3912 (
                {t('landing.demo.tollFree', {}, { defaultValue: 'Toll-Free 24/7' })})
              </a>
            </div>
          </div>

          {/* Account CTAs (kept distinct from the hero CTA labels) */}
          <div
            className={cm.cn(
              cm.sp('mt', 10),
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.gap(4),
            )}
          >
            <Link
              to="/signup"
              data-mol-id="landing-demo-cta-signup"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.bgColor('secondary'),
                cm.textColor('white'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.sp('px', 6),
                cm.sp('py', 3.5),
                cm.cornerRadius('lg'),
                cm.when({ on: 'hover' }).bgColor('primary-container'),
                cm.transition('all'),
                cm.duration(150),
                cm.when({ on: 'active' }).scale(95),
                cm.shadow('md'),
              )}
            >
              <span
                className={cm.cn(
                  'sb-icon',
                  cm.display('flex'),
                  cm.h(4),
                  cm.w(4),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                )}
                aria-hidden="true"
              >
                <span className="material-symbols-outlined fill">phone_in_talk</span>
              </span>
              <span>
                {t(
                  'landing.demo.ctaSignup',
                  {},
                  { defaultValue: 'Create your front desk account' },
                )}
              </span>
            </Link>
            <Link
              to="/login"
              data-mol-id="landing-demo-cta-login"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.bgColor('surface', 10),
                cm.textColor('surface'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.sp('px', 5),
                cm.sp('py', 3.5),
                cm.cornerRadius('lg'),
                'lp-hairline',
                cm.when({ on: 'hover' }).bgColor('surface', 20),
                cm.transition('colors'),
              )}
            >
              <span>{t('landing.demo.ctaLogin', {}, { defaultValue: 'Operator sign in' })}</span>
            </Link>
          </div>
        </div>
      </section>

      <LandingFooter />
    </div>
  )
}
