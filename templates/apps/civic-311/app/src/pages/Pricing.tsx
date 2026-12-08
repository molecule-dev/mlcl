import { useEffect, useState } from 'react'

import { LimitsItem, LimitsList, PricingPage } from '@molecule/app-billing-react'
import { ContentPageShell } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'

/**
 * Public pricing page — Stitch design design-civic-311-pricing.
 * Statutory licensing story: annual/monthly billing toggle, the four
 * municipal tiers (Resident Portal → Regional Consortium), the interactive
 * dispatch-ROI calculator, the compliance feature matrix, the RFP packet
 * band, and the municipal FAQ. The live resident billing ladder (Stripe
 * checkout via /api/billing/tiers) is preserved at the bottom.
 *
 * The limits object comes back from `/api/billing/tiers` typed as
 * `unknown` here — we read fields by name so this app-side page does
 * not have to import across the api/app stack boundary at compile time.
 *
 * @returns The rendered pricing page.
 */

/** Municipal license tier card. */
interface CivicTier {
  id: string
  badge: string
  badgeTone: 'muted' | 'accent' | 'primary'
  icon: string
  title: string
  body: string
  priceAnnual: number | null
  priceMonthly: number | null
  priceNote: string
  featured?: boolean
  cta: string
  ctaHref: string
  features: Array<{ bold?: string; text: string }>
}

const CIVIC_TIERS: CivicTier[] = [
  {
    id: 'resident',
    badge: 'Civic Right',
    badgeTone: 'muted',
    icon: 'public',
    title: 'Resident & Community Portal',
    body: 'Open civic utility for verified residents, community boards, and local ward watch groups.',
    priceAnnual: 0,
    priceMonthly: 0,
    priceNote: 'Guaranteed by Riverton Charter § 4-101',
    cta: 'Access Resident Portal',
    ctaHref: '/signup',
    features: [
      { text: 'Public incident tracking & status logs' },
      { text: 'Self-service 311 incident submission' },
      { text: 'Geofenced neighborhood SMS updates' },
      { text: 'One-click public-records export' },
      { text: 'Council public docket notifications' },
    ],
  },
  {
    id: 'departmental',
    badge: 'Standard Ward',
    badgeTone: 'accent',
    icon: 'local_shipping',
    title: 'Departmental Operations',
    body: 'Built for mid-size public works bureaus, street maintenance, and local park crews.',
    priceAnnual: 1850,
    priceMonthly: 2180,
    priceNote: 'Billed annually ($22,200/yr)',
    cta: 'Request Ward License',
    ctaHref: 'mailto:procurement@rivertonpa.gov?subject=Ward%20License',
    features: [
      { bold: '10 Field Crew', text: ' mobile dispatch seats' },
      { text: 'Automated spatial geocoding & deduplication' },
      { text: 'Configurable SLA escalation routing engine' },
      { text: 'Citizen automated dispatch SMS alerts' },
      { text: 'Standard DPW fleet docket synchronization' },
    ],
  },
  {
    id: 'enterprise',
    badge: 'City-Wide Precinct',
    badgeTone: 'primary',
    icon: 'verified_user',
    title: 'Municipal Enterprise & Council',
    body: 'Unified operational platform across all departmental divisions and Ward Council seats.',
    priceAnnual: 3950,
    priceMonthly: 4650,
    priceNote: 'Billed annually ($47,400/yr)',
    featured: true,
    cta: 'Procure Precinct License',
    ctaHref: 'mailto:procurement@rivertonpa.gov?subject=Precinct%20License',
    features: [
      { bold: 'Unlimited', text: ' DPW, Parks & Traffic crew seats' },
      { bold: 'Council Member Ward Oversight', text: ' dashboard' },
      { text: 'Live spatial GIS cadastre & ESRI connector' },
      { bold: 'SHA-256 Ledger', text: ' cryptographic seal' },
      { text: 'Emergency 15-minute priority hot-patch SLA' },
      { text: '99.99% statutory uptime commitment' },
    ],
  },
  {
    id: 'regional',
    badge: 'County & Regional',
    badgeTone: 'muted',
    icon: 'hub',
    title: 'Regional Authority Consortium',
    body: 'County-level governance, mutual-aid pacts, and multi-jurisdiction shared emergency infrastructure.',
    priceAnnual: null,
    priceMonthly: null,
    priceNote: 'Inter-governmental agreement rate',
    cta: 'Schedule Inter-Agency Demo',
    ctaHref: 'mailto:procurement@rivertonpa.gov?subject=Inter-Agency%20Demo',
    features: [
      { text: 'Inter-agency mutual aid coordination grid' },
      { text: 'Regional county-wide GIS layer federation' },
      { text: 'Dedicated on-call municipal systems engineer' },
      { text: 'Air-gapped data retention & sovereign backup' },
      { text: 'Custom legal FOIA redaction pipeline' },
    ],
  },
]

/** Feature-matrix row: category headers vs capability rows. */
interface MatrixRow {
  category?: string
  capability?: string
  resident?: string
  departmental?: string
  enterprise?: string
  enterpriseStrong?: boolean
}

const FEATURE_MATRIX: MatrixRow[] = [
  { category: '1. Dispatch & Field Telemetry' },
  {
    capability: 'Field Crew Mobile Accounts',
    resident: 'N/A (Citizen only)',
    departmental: '10 Named Seats',
    enterprise: 'Unlimited Seats',
    enterpriseStrong: true,
  },
  {
    capability: 'Real-Time GPS AVL Vehicle Integration',
    resident: '—',
    departmental: 'Batch Sync (15m)',
    enterprise: 'Real-Time Sub-Second',
    enterpriseStrong: true,
  },
  {
    capability: 'Automated Spatial Deduplication',
    resident: '—',
    departmental: '✓',
    enterprise: '✓',
    enterpriseStrong: true,
  },
  {
    capability: 'SLA Dynamic Escalation Workflows',
    resident: '—',
    departmental: 'Standard 3-Tier',
    enterprise: 'Custom Unlimited',
    enterpriseStrong: true,
  },
  { category: '2. Citizen Engagement & Transparency' },
  {
    capability: 'Public Incident Docket Tracker',
    resident: '✓',
    departmental: '✓',
    enterprise: '✓',
    enterpriseStrong: true,
  },
  {
    capability: 'SMS / WhatsApp Status Notifications',
    resident: 'Basic SMS',
    departmental: '5,000 / mo',
    enterprise: 'Unlimited Broadcasts',
    enterpriseStrong: true,
  },
  {
    capability: 'Ward Council Oversight Portal',
    resident: '—',
    departmental: '—',
    enterprise: '✓',
    enterpriseStrong: true,
  },
  { category: '3. GIS & Geospatial Routing' },
  {
    capability: 'ESRI ArcGIS Enterprise Connector',
    resident: '—',
    departmental: 'Read-Only Layer',
    enterprise: 'Bidirectional Sync',
    enterpriseStrong: true,
  },
  {
    capability: 'County Cadastre Parcel Overlay',
    resident: '—',
    departmental: '✓',
    enterprise: '✓',
    enterpriseStrong: true,
  },
  { category: '4. Compliance & Statutory Security' },
  {
    capability: 'Open-Records Audit Logs',
    resident: 'Export only',
    departmental: '1-Year Storage',
    enterprise: '7-Year Statutory Vault',
    enterpriseStrong: true,
  },
  {
    capability: 'Cryptographic SHA-256 Record Tamper Seal',
    resident: '—',
    departmental: '—',
    enterprise: '✓',
    enterpriseStrong: true,
  },
  {
    capability: 'Law-Enforcement Data Boundary',
    resident: '—',
    departmental: '—',
    enterprise: 'Certified Included',
    enterpriseStrong: true,
  },
  {
    capability: 'Uptime SLA Guarantee',
    resident: 'Best Effort',
    departmental: '99.9%',
    enterprise: '99.99% Guaranteed',
    enterpriseStrong: true,
  },
]

/** FAQ accordion entry. */
const FAQS: Array<{ id: string; q: string; a: string }> = [
  {
    id: 'fiscal',
    q: 'How does billing align with municipal fiscal year appropriations?',
    a: 'CivicPulse accommodates statutory municipal budgeting cycles (July 1 or October 1 fiscal year starts). Encumbrance vouchers, split-year purchase orders, and multi-year city council appropriations are standard. Invoices can be issued with Net-45 or Net-60 terms upon certified warrant approval.',
  },
  {
    id: 'freeData',
    q: 'Is resident public data truly free, and how is privacy preserved?',
    a: 'Yes. The Resident & Community Portal is statutorily zero-cost for all residents. To safeguard privacy under state Sunshine guidelines, personal resident identity metadata (caller names, phone numbers, exact apartment addresses) is automatically hashed and redacted from the public docket while preserving precise geographic street coordinates for road repairs.',
  },
  {
    id: 'avl',
    q: 'How does field telemetry integrate with existing DPW fleet AVL systems?',
    a: 'CivicPulse includes bi-directional connectors for Trimble, Samsara, Geotab, and ESRI Fleet telemetry. In-cab tablets receive dispatched 311 work tickets directly onto route itineraries, updating the public status badge to "Crew Dispatched" automatically upon geofence entry.',
  },
  {
    id: 'sla',
    q: 'What is the statutory SLA guarantee for public emergency reroutes?',
    a: 'Critical infrastructure emergencies submitted via 311 (such as live downed wires, gas main breaks, or open sinkholes) trigger automated threshold escalations that route to Riverton 911 dispatch within 90 seconds, satisfying all county Emergency Management Agency standards.',
  },
]

export function Pricing() {
  const { t } = useTranslation()
  const cm = getClassMap()
  const [annual, setAnnual] = useState(true)
  const [tickets, setTickets] = useState(12_500)
  const [crews, setCrews] = useState(24)
  const [rate, setRate] = useState(62)

  useEffect(() => {
    document.title = t(
      'pricing.pageTitle',
      { appName: APP_NAME },
      { defaultValue: 'Pricing — {{appName}}' },
    )
  }, [t])

  // Comptroller model: 12.5% of submitted tickets are redundant duplicates;
  // each avoided duplicate saves ~1.25 hours of truck mobilization.
  const duplicatesAvoided = Math.round(tickets * 0.125)
  const hoursSaved = duplicatesAvoided * 1.25
  const dollarSavings = Math.round(hoursSaved * rate)
  const fmt = (n: number): string => n.toLocaleString('en-US')

  const tr = (key: string, def: string, values?: Record<string, string>): string =>
    t(key, values ?? {}, { defaultValue: def })
  const h2 = cm.cn(cm.textSize('2xl'), cm.fontWeight('semibold'), cm.textColor('on-surface'))
  const eyebrow = cm.cn(
    cm.textSize('xs'),
    cm.fontWeight('bold'),
    cm.textTransform('uppercase'),
    cm.letterSpacing('wider'),
    cm.textColor('primary'),
  )
  const badgeTone: Record<string, string> = {
    muted: cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
    accent: cm.cn(cm.bgColor('secondary-container'), cm.textColor('on-secondary-container')),
    primary: cm.cn(cm.bgColor('primary-fixed'), cm.textColor('on-primary-fixed')),
  }

  return (
    <ContentPageShell
      bare
      containerSize="xl"
      dataMolId="page-pricing"
      header={<Header />}
      footer={<Footer />}
      eyebrow={t(
        'pricing.eyebrow',
        {},
        { defaultValue: 'MUNICIPAL TRANSPARENCY & CIVIC TECHNOLOGY LICENSING' },
      )}
      title={tr(
        'pricing.title',
        'Predictable, statutory pricing for civic accountability & 311 operations.',
      )}
      subtitle={tr(
        'pricing.intro',
        'CivicPulse delivers end-to-end municipal incident dispatch, real-time public telemetry, and Sunshine-Law compliant open records. Designed for departmental efficiency and audit-grade resident trust.',
      )}
    >
      <div className={cm.stack(16)}>
        {/* Billing period toggle */}
        <div className={cm.stack(3)}>
          <div
            className={cm.cn(
              cm.sp('mx', 'auto'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface-container'),
              cm.sp('p', 1),
              cm.shadow('sm'),
            )}
          >
            <button
              data-mol-id="pricing-billing-annual"
              className={cnToggle(cm, annual)}
              onClick={() => setAnnual(true)}
              type="button"
            >
              <span>{tr('pricing.annual', 'Annual Municipal Fiscal Budget')}</span>
              <span
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.bgColor('on-primary-container'),
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-primary-fixed'),
                )}
              >
                {tr('pricing.annualSave', 'Save 15% + GIS Audit')}
              </span>
            </button>
            <button
              data-mol-id="pricing-billing-monthly"
              className={cnToggle(cm, !annual)}
              onClick={() => setAnnual(false)}
              type="button"
            >
              <span>{tr('pricing.monthly', 'Monthly Operational')}</span>
            </button>
          </div>
          <p
            className={cm.cn(cm.textCenter, cm.textSize('xs'), cm.textColor('on-surface-variant'))}
          >
            {tr(
              'pricing.fiscalNote',
              'Fiscal Year 2025/2026 encumbrance vouchers supported via Standard Municipal PO.',
            )}
          </p>
        </div>

        {/* Municipal tier grid */}
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.alignItems('stretch'),
            cm.gap(6),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'xl' }).gridColumns(4),
          )}
        >
          {CIVIC_TIERS.map((tier) => (
            <div
              key={tier.id}
              data-mol-id={`pricing-tier-${tier.id}`}
              className={cm.cn(
                cm.flex({ direction: 'col', justify: 'between' }),
                cm.sp('p', 6),
                cm.position('relative'),
                cm.cornerRadius('xl'),
                tier.featured
                  ? cm.cn(
                      cm.borderWidth(2),
                      cm.borderColor('primary'),
                      cm.bgColor('surface-container-lowest'),
                      cm.shadow('md'),
                    )
                  : cm.cn(
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.bgColor('surface-container-lowest'),
                    ),
              )}
            >
              {tier.featured && (
                <div className={cnFeaturedBadge(cm)}>
                  {tr('pricing.featuredBadge', 'Most Popular Civic Choice')}
                </div>
              )}
              <div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 4),
                    tier.featured ? cm.sp('mt', 2) : '',
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('full'),
                      badgeTone[tier.badgeTone],
                    )}
                  >
                    {tr(`pricing.tier.${tier.id}.badge`, tier.badge)}
                  </span>
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize({ px: 20 }),
                      tier.id === 'regional' ? cm.textColor('tertiary') : cm.textColor('primary'),
                    )}
                  >
                    {tier.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('semibold'),
                    cm.sp('mb', 1),
                    cm.textColor('on-surface'),
                  )}
                >
                  {tr(`pricing.tier.${tier.id}.title`, tier.title)}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mb', 5),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {tr(`pricing.tier.${tier.id}.body`, tier.body)}
                </p>
                <div
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.sp('pb', 6),
                  )}
                >
                  <div className={cm.flex({ align: 'baseline', gap: 1 })}>
                    {tier.priceAnnual === null ? (
                      <span className={cnPrice(cm, 'text-3xl')}>
                        {tr('pricing.customRfp', 'Custom RFP')}
                      </span>
                    ) : (
                      <span className={cnPrice(cm, 'text-4xl', tier.featured)}>
                        ${fmt(annual ? tier.priceAnnual : (tier.priceMonthly ?? tier.priceAnnual))}
                      </span>
                    )}
                    {tier.priceAnnual !== null && (
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {tier.priceAnnual === 0
                          ? tr('pricing.foreverFree', '/ forever free')
                          : tr('pricing.perMonth', '/ month')}
                      </span>
                    )}
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.sp('mt', 1),
                      tier.id === 'resident'
                        ? cm.cn(cm.fontWeight('medium'), cm.textColor('primary'))
                        : cm.textColor('on-surface-variant'),
                    )}
                  >
                    {tr(`pricing.tier.${tier.id}.priceNote`, tier.priceNote)}
                  </p>
                </div>
                <ul
                  className={cm.cn(
                    cm.stack(3),
                    cm.textSize('sm'),
                    cm.sp('mb', 6),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {tier.features.map((f, i) => (
                    <li key={i} className={cm.flex({ align: 'start', gap: 'sm' })}>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.sp('mt', 0.5),
                          cm.flexShrink(0),
                          cm.textSize({ px: 18 }),
                          cm.textColor('primary'),
                        )}
                      >
                        check_circle
                      </span>
                      <span>
                        {f.bold && (
                          <strong className={cm.textColor('on-surface')}>
                            {tr(`pricing.tier.${tier.id}.f${i}Bold`, f.bold)}
                          </strong>
                        )}
                        {tr(`pricing.tier.${tier.id}.f${i}`, f.text)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <a
                data-mol-id={`pricing-tier-${tier.id}-cta`}
                className={cnTierCta(
                  cm,
                  Boolean(tier.featured),
                  tier.id === 'resident',
                  tier.id === 'regional',
                )}
                href={tier.ctaHref}
              >
                {tr(`pricing.tier.${tier.id}.cta`, tier.cta)}
              </a>
            </div>
          ))}
        </div>

        {/* Resident billing ladder (live Stripe tiers) */}
        <section data-mol-id="pricing-resident-ladder">
          <PricingPage
            period={annual ? 'year' : 'month'}
            headlineFontFamily="var(--font-display)"
            headingKey="pricing.heading"
            headingDefault={`Choose your ${APP_NAME} resident plan`}
            renderLimits={(limits) => (
              <LimitsList>
                <LimitsItem>
                  {formatNum(read(limits, 'maxOpenIssues'))}{' '}
                  {t('pricing.openIssues', {}, { defaultValue: 'open reports' })}
                </LimitsItem>
                <LimitsItem>
                  {formatNum(read(limits, 'maxWatchAreas'))}{' '}
                  {t('pricing.watchAreas', {}, { defaultValue: 'watch areas' })}
                </LimitsItem>
                <LimitsItem>
                  {t('pricing.photoAttachments', {}, { defaultValue: 'Photo attachments' })}:{' '}
                  {read(limits, 'photoAttachments') ? '✓' : '—'}
                </LimitsItem>
                <LimitsItem>
                  {t('pricing.duplicateDetection', {}, { defaultValue: 'Duplicate detection' })}:{' '}
                  {read(limits, 'duplicateDetection') ? '✓' : '—'}
                </LimitsItem>
                <LimitsItem>
                  {t('pricing.watchAreaAlerts', {}, { defaultValue: 'Watch-area alerts' })}:{' '}
                  {read(limits, 'watchAreaAlerts') ? '✓' : '—'}
                </LimitsItem>
                <LimitsItem>
                  {t('pricing.exportHistory', {}, { defaultValue: 'Report-history export' })}:{' '}
                  {read(limits, 'exportHistory') ? '✓' : '—'}
                </LimitsItem>
              </LimitsList>
            )}
          />
        </section>

        {/* Interactive ROI calculator */}
        <section
          data-mol-id="pricing-roi"
          className={cnSection(
            cm,
            'border-y border-outline-variant/40 bg-surface-container-low py-16',
          )}
        >
          <div className={cnSectionHead(cm)}>
            <span className={eyebrow}>
              {tr('pricing.roi.eyebrow', 'Riverton Comptroller Financial Model')}
            </span>
            <h2 className={cm.cn(h2, cm.sp('mt', 1), cm.sp('mb', 3))}>
              {tr('pricing.roi.title', 'Interactive Municipal Efficiency & Dispatch ROI')}
            </h2>
            <p className={cnSectionBody(cm)}>
              {tr(
                'pricing.roi.subtitle',
                'Simulate tangible taxpayer savings through spatial dispatch deduplication, automated citizen notifications, and expedited departmental closeouts.',
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.alignItems('start'),
              cm.gap(8),
              cm.when({ from: 'lg' }).gridColumns(12),
            )}
          >
            {/* Ward parameter sliders */}
            <div
              className={cm.cn(
                cm.stack(6),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface-container-lowest'),
                cm.sp('p', 6),
                cm.shadow('sm'),
                cm.when({ from: 'lg' }).columnSpan(5),
              )}
            >
              <h3
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.textSize('lg'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}>tune</span>
                {tr('pricing.roi.params', 'Ward Parameters')}
              </h3>
              <label className={cm.stack(2)}>
                <div className={cm.flex({ align: 'center', justify: 'between' })}>
                  <span className={cnSliderLabel(cm)}>
                    {tr('pricing.roi.tickets', 'Annual 311 Incident Reports')}
                  </span>
                  <span className={cnSliderValue(cm)} data-mol-id="pricing-roi-tickets">
                    {fmt(tickets)}
                  </span>
                </div>
                <input
                  aria-label={tr('pricing.roi.tickets', 'Annual 311 Incident Reports')}
                  className={cm.w('full')}
                  max={60_000}
                  min={2_000}
                  step={500}
                  type="range"
                  value={tickets}
                  onChange={(e) => setTickets(Number(e.target.value))}
                />
                <div
                  className={cm.cn(
                    cm.flex({ justify: 'between' }),
                    cm.textSize('xs'),
                    cm.fontFamily('mono'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span>{tr('pricing.roi.ticketsMin', '2k (Borough)')}</span>
                  <span>{tr('pricing.roi.ticketsMid', '25k (Ward)')}</span>
                  <span>{tr('pricing.roi.ticketsMax', '60k (Metro)')}</span>
                </div>
              </label>
              <label className={cm.stack(2)}>
                <div className={cm.flex({ align: 'center', justify: 'between' })}>
                  <span className={cnSliderLabel(cm)}>
                    {tr('pricing.roi.crews', 'Dispatched Field Units (DPW/Parks)')}
                  </span>
                  <span className={cnSliderValue(cm)}>
                    {fmt(crews)} {tr('pricing.roi.units', 'Units')}
                  </span>
                </div>
                <input
                  aria-label={tr('pricing.roi.crews', 'Dispatched Field Units (DPW/Parks)')}
                  className={cm.w('full')}
                  max={120}
                  min={5}
                  step={1}
                  type="range"
                  value={crews}
                  onChange={(e) => setCrews(Number(e.target.value))}
                />
                <div
                  className={cm.cn(
                    cm.flex({ justify: 'between' }),
                    cm.textSize('xs'),
                    cm.fontFamily('mono'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span>5</span>
                  <span>50</span>
                  <span>120</span>
                </div>
              </label>
              <label className={cm.stack(2)}>
                <div className={cm.flex({ align: 'center', justify: 'between' })}>
                  <span className={cnSliderLabel(cm)}>
                    {tr('pricing.roi.rate', 'Fully Loaded Crew Labor Rate')}
                  </span>
                  <span className={cnSliderValue(cm)}>${rate} / hr</span>
                </div>
                <input
                  aria-label={tr('pricing.roi.rate', 'Fully Loaded Crew Labor Rate')}
                  className={cm.w('full')}
                  max={110}
                  min={40}
                  step={2}
                  type="range"
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                />
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {tr(
                    'pricing.roi.rateNote',
                    'Includes municipal benefits, equipment mobilization, and fuel allowance.',
                  )}
                </p>
              </label>
              <div className={cnWell(cm)}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mb', 2),
                    cm.display('block'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {tr('pricing.roi.presets', 'Riverton Precinct Benchmarks:')}
                </span>
                <div className={cm.flex({ gap: 'sm', wrap: 'wrap' })}>
                  {(
                    [
                      ['ward1', 'Ward 1 (Rural)', 6_200, 12, 58],
                      ['ward2', 'Ward 2 (Commercial)', 18_400, 36, 68],
                      ['ward3', 'Ward 3 (High-Density)', 34_000, 75, 74],
                    ] as const
                  ).map(([id, label, tv, cv, rv]) => (
                    <button
                      key={id}
                      className={cnPreset(cm)}
                      data-mol-id={`pricing-roi-preset-${id}`}
                      type="button"
                      onClick={() => {
                        setTickets(tv)
                        setCrews(cv)
                        setRate(rv)
                      }}
                    >
                      {tr(`pricing.roi.preset.${id}`, label)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {/* ROI metric bentos */}
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.gap(4),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.when({ from: 'lg' }).columnSpan(7),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', justify: 'between' }),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.bgColor('surface-container-lowest'),
                  cm.sp('p', 6),
                  cm.shadow('sm'),
                  cm.when({ from: 'sm' }).columnSpan(2),
                )}
              >
                <div className={cm.flex({ align: 'center', justify: 'between', gap: 'md' })}>
                  <div>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {tr('pricing.roi.savingsLabel', 'Estimated Annual Fiscal Recovery')}
                    </span>
                    <div
                      className={cm.cn(cm.flex({ align: 'baseline', gap: 'sm' }), cm.sp('mt', 1))}
                    >
                      <span
                        className={cm.cn(
                          cm.textSize('4xl'),
                          cm.fontWeight('bold'),
                          cm.textColor('primary'),
                        )}
                        data-mol-id="pricing-roi-savings"
                      >
                        ${fmt(dollarSavings)}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
                      >
                        {tr('pricing.roi.perFiscalYear', '/ municipal fiscal yr')}
                      </span>
                    </div>
                  </div>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.h(12),
                      cm.w(12),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.cornerRadius('xl'),
                      cm.bgColor('primary-container'),
                      cm.textColor('on-primary'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}>
                      savings
                    </span>
                  </div>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.sp('mt', 4),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.sp('pt', 4),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize({ px: 18 }),
                      cm.textColor('primary'),
                    )}
                  >
                    verified
                  </span>
                  <span>
                    {tr(
                      'pricing.roi.savingsNote',
                      'Calculated based on 12.5% duplicate dispatch prevention via AI geocoding.',
                    )}
                  </span>
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', justify: 'between' }),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.bgColor('surface-container-lowest'),
                  cm.sp('p', 5),
                  cm.shadow('sm'),
                )}
              >
                <div>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {tr('pricing.roi.rollsLabel', 'Duplicate Truck Rolls Avoided')}
                  </span>
                  <p
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mt', 1),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {fmt(duplicatesAvoided)} {tr('pricing.roi.rolls', 'rolls')}
                  </p>
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mt', 3),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {tr(
                    'pricing.roi.rollsNote',
                    'Saves ~1,870 staff hours in unnecessary travel and redundant on-site assessments.',
                  )}
                </p>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', justify: 'between' }),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.bgColor('surface-container-lowest'),
                  cm.sp('p', 5),
                  cm.shadow('sm'),
                )}
              >
                <div>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {tr('pricing.roi.turnaroundLabel', 'Turnaround SLA Improvement')}
                  </span>
                  <p
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mt', 1),
                      cm.textColor('primary'),
                    )}
                  >
                    {tr('pricing.roi.turnaround', '-42.4% Faster')}
                  </p>
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mt', 3),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {tr(
                    'pricing.roi.turnaroundNote',
                    'From 6.2 day average down to 3.5 days for Tier-2 road and pothole repairs.',
                  )}
                </p>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.bgColor('surface-container'),
                  cm.sp('p', 5),
                  cm.when({ from: 'sm' }).columnSpan(2),
                )}
              >
                <div className={cm.flex({ align: 'center', gap: 'md' })}>
                  <span
                    className={cm.cn(
                      cm.display('flex'),
                      cm.h(10),
                      cm.w(10),
                      cm.flexShrink(0),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.bgColor('surface-container-lowest'),
                      cm.textColor('primary'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                      description
                    </span>
                  </span>
                  <div>
                    <h4
                      className={cm.cn(
                        cm.textSize('base'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {tr('pricing.roi.sunshine.title', 'Sunshine Act Automation')}
                    </h4>
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {tr(
                        'pricing.roi.sunshine.body',
                        'Averages 340 staff hours saved on public FOIA record redactions per quarter.',
                      )}
                    </p>
                  </div>
                </div>
                <a
                  data-mol-id="pricing-roi-audit-cta"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.flexShrink(0),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('primary'),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('primary'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
                  )}
                  href="mailto:comptroller@rivertonpa.gov?subject=Audit%20Memo"
                >
                  {tr('pricing.roi.sunshine.cta', 'View Audit Memo')}
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Comprehensive feature matrix */}
        <section data-mol-id="pricing-matrix" className={cnSection(cm)}>
          <div className={cnSectionHead(cm)}>
            <span className={eyebrow}>
              {tr('pricing.matrix.eyebrow', 'Statutory Specifications')}
            </span>
            <h2 className={cm.cn(h2, cm.sp('mt', 1), cm.sp('mb', 3))}>
              {tr('pricing.matrix.title', 'Comprehensive Feature Matrix')}
            </h2>
            <p className={cnSectionBody(cm)}>
              {tr(
                'pricing.matrix.subtitle',
                'Detailed functional compliance across municipal tiers. Designed to fulfill public tender requirement rubrics.',
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.overflow('auto', 'x'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
            )}
          >
            <table
              className={cm.cn(cm.w('full'), cm.tableBorders('collapse'), cm.textAlign('left'))}
            >
              <thead>
                <tr
                  className={cm.cn(
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface'),
                  )}
                >
                  <th
                    className={cm.cn(
                      cm.sp('py', 4),
                      cm.sp('px', 6),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                    )}
                  >
                    {tr('pricing.matrix.th1', 'Capability & Service Standard')}
                  </th>
                  <th className={cnTh(cm)}>{tr('pricing.matrix.th2', 'Resident Portal')}</th>
                  <th className={cnTh(cm)}>{tr('pricing.matrix.th3', 'Departmental')}</th>
                  <th className={cnTh(cm, 'bg-primary-container/10 text-primary')}>
                    {tr('pricing.matrix.th4', 'Precinct Enterprise')}
                  </th>
                </tr>
              </thead>
              <tbody
                className={cm.cn(
                  cm.divider('y'),
                  cm.dividerColor('outline-variant', 30),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {FEATURE_MATRIX.map((row, i) =>
                  row.category ? (
                    <tr
                      key={i}
                      className={cm.cn(
                        cm.bgColor('surface-container-low'),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      <td
                        className={cm.cn(
                          cm.sp('py', 3),
                          cm.sp('px', 6),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                        )}
                        colSpan={4}
                      >
                        {tr(`pricing.matrix.cat${i}`, row.category)}
                      </td>
                    </tr>
                  ) : (
                    <tr
                      key={i}
                      className={cm.cn(
                        cm.transition('colors'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      )}
                    >
                      <td
                        className={cm.cn(
                          cm.sp('py', 4),
                          cm.sp('px', 6),
                          cm.fontWeight('medium'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {tr(`pricing.matrix.r${i}.cap`, row.capability ?? '')}
                      </td>
                      <td className={cnTd(cm)}>
                        {tr(`pricing.matrix.r${i}.res`, row.resident ?? '')}
                      </td>
                      <td className={cnTd(cm)}>
                        {tr(`pricing.matrix.r${i}.dep`, row.departmental ?? '')}
                      </td>
                      <td className={cnTd(cm, 'bg-primary-container/5 text-primary font-semibold')}>
                        {tr(`pricing.matrix.r${i}.ent`, row.enterprise ?? '')}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* RFP packet band */}
        <section data-mol-id="pricing-rfp" id="rfp" className={cnSection(cm)}>
          <div
            className={cm.cn(
              cm.sp('p', 8),
              cm.flex({ direction: 'col', align: 'center', justify: 'between', gap: 'lg' }),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface-container'),
              cm.when({ from: 'lg' }).flexDirection('row'),
            )}
          >
            <div className={cm.stack(4)}>
              <div className={cm.flex({ gap: 'sm', wrap: 'wrap' })}>
                {(
                  [
                    ['gsa', 'GSA Schedule 70'],
                    ['title65', 'PA Title 65 Compliant'],
                    ['cjis', 'CJIS Level 3 Certified'],
                    ['soc2', 'SOC-2 Type II Certified'],
                  ] as const
                ).map(([id, badge]) => (
                  <span
                    key={id}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.cornerRadius('md'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.bgColor('surface-container-lowest'),
                      cm.fontFamily('mono'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {tr(`pricing.rfp.badge.${id}`, badge)}
                  </span>
                ))}
              </div>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                )}
              >
                {tr('pricing.rfp.title', 'Sole Source Justification & Municipal RFP Packet')}
              </h2>
              <p className={cnSectionBody(cm, 'text-left')}>
                {tr(
                  'pricing.rfp.body',
                  'Riverton City Managers, Ward Comptrollers, and DPW Directors can download pre-populated procurement justifications, contract boilerplate, and municipal budget line-item codes (Object Class 3110 / Software Services).',
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.stack(3),
                cm.w('full'),
                cm.flexShrink(0),
                cm.when({ from: 'sm' }).w('auto'),
              )}
            >
              <a
                data-mol-id="pricing-rfp-download"
                className={cnBtnPrimary(cm)}
                href="mailto:procurement@rivertonpa.gov?subject=RFP%20Packet"
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>download</span>
                {tr('pricing.rfp.download', 'Download RFP & Sole Source Packet')}
              </a>
              <a
                data-mol-id="pricing-rfp-briefing"
                className={cnBtnOutline(cm)}
                href="mailto:procurement@rivertonpa.gov?subject=Briefing"
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>schedule</span>
                {tr('pricing.rfp.briefing', 'Schedule Legal/Procurement Briefing')}
              </a>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section data-mol-id="pricing-faq" className={cnSection(cm)}>
          <div className={cnSectionHead(cm)}>
            <span className={eyebrow}>{tr('pricing.faq.eyebrow', 'Municipal Inquiries')}</span>
            <h2 className={cm.cn(h2, cm.sp('mt', 1), cm.sp('mb', 2))}>
              {tr('pricing.faq.title', 'Frequently Answered Questions')}
            </h2>
            <p className={cnSectionBody(cm)}>
              {tr(
                'pricing.faq.subtitle',
                'Common procedural questions regarding Riverton municipal contracting and technical deployment.',
              )}
            </p>
          </div>
          <div className={cm.stack(4)}>
            {FAQS.map((faq, i) => (
              <details
                key={faq.id}
                className={cm.cn(
                  'group',
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.bgColor('surface-container-lowest'),
                  cm.sp('p', 5),
                  cm.transition('all'),
                  cm.appStyle('hide-summary-marker'),
                )}
                open={i === 0}
              >
                <summary
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                    cm.cursor('pointer'),
                    cm.textSize('base'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  <span>{tr(`pricing.faq.${faq.id}.q`, faq.q)}</span>
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.flexShrink(0),
                      cm.textColor('on-surface-variant'),
                      cm.transition('transform'),
                      cm.when({ group: 'open' }).rotate(180),
                    )}
                  >
                    expand_more
                  </span>
                </summary>
                <div
                  className={cm.cn(
                    cm.sp('mt', 4),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.sp('pt', 2),
                    cm.textSize('sm'),
                    cm.lineHeight('relaxed'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {tr(`pricing.faq.${faq.id}.a`, faq.a)}
                </div>
              </details>
            ))}
          </div>
        </section>
      </div>
    </ContentPageShell>
  )
}

/* ── small class helpers ── */

const cnToggle = (cm: ReturnType<typeof getClassMap>, active: boolean): string =>
  cm.cn(
    cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
    cm.sp('px', 5),
    cm.sp('py', 3),
    cm.roundedFull,
    cm.textSize('sm'),
    cm.transition('all'),
    active
      ? cm.cn(
          cm.bgColor('surface-container-lowest'),
          cm.fontWeight('semibold'),
          cm.textColor('primary'),
          cm.shadow('sm'),
        )
      : cm.cn(
          cm.fontWeight('medium'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('on-surface'),
        ),
  )

const cnPrice = (cm: ReturnType<typeof getClassMap>, size: string, primary = false): string =>
  cm.cn(size, cm.fontWeight('bold'), primary ? cm.textColor('primary') : cm.textColor('on-surface'))

const cnFeaturedBadge = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(
    cm.sp('px', 3),
    cm.sp('py', 1),
    cm.position('absolute'),
    cm.offset('top', -3.5),
    cm.offset('left', '1/2'),
    cm.translateX('-1/2'),
    cm.cornerRadius('full'),
    cm.bgColor('primary'),
    cm.textSize('xs'),
    cm.fontWeight('bold'),
    cm.textTransform('uppercase'),
    cm.letterSpacing('wide'),
    cm.textColor('on-primary'),
    cm.shadow('sm'),
  )

const cnTierCta = (
  cm: ReturnType<typeof getClassMap>,
  featured: boolean,
  free: boolean,
  regional: boolean,
): string =>
  cm.cn(
    cm.w('full'),
    cm.textCenter,
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.cornerRadius('lg'),
    cm.textSize('sm'),
    cm.fontWeight('semibold'),
    cm.transition('colors'),
    featured
      ? cm.cn(
          cm.bgColor('primary'),
          cm.textColor('on-primary'),
          cm.shadow('sm'),
          cm.when({ on: 'hover' }).bgColor('primary-container'),
        )
      : free
        ? cm.cn(
            cm.borderWidth(),
            cm.borderColor('primary'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
          )
        : regional
          ? cm.cn(
              cm.borderWidth(),
              cm.borderColor('secondary'),
              cm.textColor('secondary'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
            )
          : cm.cn(
              cm.bgColor('surface-container'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
            ),
  )

const cnSection = (cm: ReturnType<typeof getClassMap>, extra = ''): string =>
  cm.cn(extra || cm.sp('py', 16))

const cnSectionHead = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(cm.sp('mx', 'auto'), cm.sp('mb', 12), cm.maxW('3xl'), cm.textAlign('center'))

const cnSectionBody = (cm: ReturnType<typeof getClassMap>, extra = ''): string =>
  cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'), extra)

const cnSliderLabel = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(cm.textSize('sm'), cm.fontWeight('medium'), cm.textColor('on-surface'))

const cnSliderValue = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(cm.textSize('sm'), cm.fontFamily('mono'), cm.fontWeight('bold'), cm.textColor('primary'))

const cnWell = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(
    cm.borderWidth(undefined, 'top'),
    cm.borderColor('outline-variant', undefined, 40),
    cm.sp('pt', 4),
  )

const cnPreset = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(
    cm.sp('px', 3),
    cm.sp('py', 1),
    cm.textSize('xs'),
    cm.fontWeight('medium'),
    cm.cornerRadius('md'),
    cm.bgColor('surface-container'),
    cm.textColor('on-surface-variant'),
    cm.transition('colors'),
    cm.when({ on: 'hover' }).bgColor('surface-variant'),
    cm.when({ on: 'hover' }).textColor('on-surface'),
  )

const cnTh = (cm: ReturnType<typeof getClassMap>, extra = ''): string =>
  cm.cn(
    cm.sp('py', 4),
    cm.sp('px', 4),
    cm.textSize('sm'),
    cm.fontWeight('semibold'),
    cm.textAlign('center'),
    extra,
  )

const cnTd = (cm: ReturnType<typeof getClassMap>, extra = ''): string =>
  cm.cn(cm.sp('py', 4), cm.sp('px', 4), cm.textAlign('center'), extra)

const cnBtnPrimary = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(
    cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
    cm.sp('px', 6),
    cm.sp('py', 3),
    cm.cornerRadius('lg'),
    cm.textSize('sm'),
    cm.fontWeight('semibold'),
    cm.bgColor('primary'),
    cm.textColor('on-primary'),
    cm.shadow('sm'),
    cm.transition('colors'),
    cm.when({ on: 'hover' }).bgColor('primary-container'),
  )

const cnBtnOutline = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(
    cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
    cm.sp('px', 6),
    cm.sp('py', 3),
    cm.cornerRadius('lg'),
    cm.textSize('sm'),
    cm.fontWeight('semibold'),
    cm.borderWidth(),
    cm.borderColor('outline-variant'),
    cm.bgColor('surface-container-lowest'),
    cm.textColor('on-surface'),
    cm.transition('colors'),
    cm.when({ on: 'hover' }).bgColor('surface-container'),
  )

const formatNum = (n: number): string => (n >= 999_999 ? '∞' : n.toLocaleString())

const read = (limits: unknown, key: string): never => {
  if (limits != null && typeof limits === 'object' && key in (limits as Record<string, unknown>)) {
    return (limits as Record<string, unknown>)[key] as never
  }
  return 0 as never
}
